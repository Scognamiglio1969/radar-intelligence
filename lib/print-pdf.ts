// ---------------------------------------------------------------------------
// E-lap (PDF) feldolgozása: szöveg oldalanként, cikkekre bontva.
//
// A digitális lapkiadások (Digitalstand, Laptapír, kiadói e-lap) PDF-jeiben
// rendszerint van szövegréteg: a nyomdai anyagból készülnek. Ezt olvassuk ki
// a pdf.js-szel, betűmérettel és pozícióval együtt, és a címeknél — a szöveg
// átlagánál jóval nagyobb betűvel szedett soroknál — új cikket kezdünk.
//
// Amit NEM csinál: képből szöveget (OCR). A szövegréteg nélküli, szkennelt
// oldalakat megszámolja és jelzi, hogy a felhasználó tudja, mi maradt ki.
// ---------------------------------------------------------------------------

export type PdfLine = { text: string; size: number };
export type PdfPage = { page: number; lines: PdfLine[]; chars: number };
export type PrintArticle = { page: number; heading: string | null; text: string };

/** Ennél kevesebb szöveg egy oldalon: szkennelt kép vagy hirdetés. */
const MIN_PAGE_CHARS = 40;
/** A medián betűméret hányszorosa számít címnek. */
const HEADING_RATIO = 1.35;
/** Ennél rövidebb szakasz nem cikk (rovatcím, képaláírás, oldalszám). */
const MIN_ARTICLE_CHARS = 120;

type TextItem = { str: string; transform: number[]; height: number; hasEOL?: boolean };

/** A PDF oldalai sorokra bontva, a tartalomfolyam sorrendjében. */
export async function extractPages(data: Uint8Array): Promise<PdfPage[]> {
  // A legacy build fut Node-ban (DOM nélkül); dinamikus import, hogy csak a
  // szerveren töltődjön be.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({
    data,
    useSystemFonts: false,
    disableFontFace: true,
    verbosity: 0,
  }).promise;

  const pages: PdfPage[] = [];
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const lines: PdfLine[] = [];
      let cur: { parts: string[]; sizes: number[]; y: number } | null = null;

      const flush = () => {
        if (!cur) return;
        const text = cur.parts.join('').replace(/\s+/g, ' ').trim();
        if (text) {
          const sizes = cur.sizes.sort((a, b) => a - b);
          lines.push({ text, size: sizes[Math.floor(sizes.length / 2)] ?? 0 });
        }
        cur = null;
      };

      for (const raw of content.items as TextItem[]) {
        if (typeof raw.str !== 'string') continue;
        const y = raw.transform[5];
        const size = Math.abs(raw.transform[3]) || raw.height || 0;
        // Új sor, ha a függőleges pozíció érdemben változik.
        if (cur && Math.abs(cur.y - y) > Math.max(2, size * 0.5)) flush();
        if (!cur) cur = { parts: [], sizes: [], y };
        cur.parts.push(raw.str);
        if (raw.str.trim()) cur.sizes.push(size);
        if (raw.hasEOL) flush();
      }
      flush();
      page.cleanup();
      pages.push({ page: p, lines, chars: lines.reduce((n, l) => n + l.text.length, 0) });
    }
  } finally {
    await doc.destroy();
  }
  return pages;
}

/**
 * Sorok összefűzése. Sorvégi kötőjel + kisbetűs folytatás:
 *  - kisbetű után elválasztás ("épül-" + "hetnek" → "épülhetnek"),
 *  - nagybetű után kötőjeles összetétel ("MOL-" + "csoport" → "MOL-csoport").
 */
export function joinLines(lines: string[]): string {
  let out = '';
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const continues = /^\p{Ll}/u.test(line);
    if (continues && /\p{Ll}-$/u.test(out)) out = out.slice(0, -1) + line;
    else if (continues && /\p{Lu}-$/u.test(out)) out += line;
    else out = out ? `${out} ${line}` : line;
  }
  return out;
}

/** Egy oldal cikkei: a címek (nagy betűs sorok) között álló szövegek. */
export function segmentPage(page: PdfPage): PrintArticle[] {
  if (page.chars < MIN_PAGE_CHARS || page.lines.length === 0) return [];
  const sizes = page.lines.map((l) => l.size).filter((s) => s > 0).sort((a, b) => a - b);
  const median = sizes[Math.floor(sizes.length / 2)] || 10;

  const out: PrintArticle[] = [];
  let heading: string[] = [];
  let body: string[] = [];
  const close = () => {
    const text = joinLines(body);
    if (text.length >= MIN_ARTICLE_CHARS) {
      out.push({ page: page.page, heading: heading.length ? joinLines(heading) : null, text });
    } else if (text && out.length) {
      // rövid maradék (pl. folytatás-jelzés): az előző cikkhez tartozik
      out[out.length - 1].text += ` ${text}`;
    }
    heading = [];
    body = [];
  };

  for (const line of page.lines) {
    const isHeading = line.size >= median * HEADING_RATIO && line.text.length <= 200;
    if (isHeading) {
      // Többsoros cím: egymás utáni nagy betűs sorok egy címhez tartoznak.
      if (body.length) close();
      heading.push(line.text);
    } else {
      body.push(line.text);
    }
  }
  close();

  // Ha nem talált címet, az egész oldal egy egység.
  if (out.length === 0) {
    const text = joinLines(page.lines.map((l) => l.text));
    if (text.length >= MIN_PAGE_CHARS) out.push({ page: page.page, heading: null, text });
  }
  return out;
}

/** A PDF összes cikke, plusz a szövegréteg nélküli (szkennelt) oldalak száma. */
export async function readPrintPdf(data: Uint8Array): Promise<{ pages: number; scanned: number[]; articles: PrintArticle[] }> {
  const pages = await extractPages(data);
  return {
    pages: pages.length,
    scanned: pages.filter((p) => p.chars < MIN_PAGE_CHARS).map((p) => p.page),
    articles: pages.flatMap(segmentPage),
  };
}
