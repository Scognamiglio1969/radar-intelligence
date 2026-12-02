// ---------------------------------------------------------------------------
// Feltöltött e-lap (PDF) → "Print press" említések.
//
// A PDF-ből kinyert cikkek közül alapból csak azok kerülnek be, amelyek
// illeszkednek a projekt kulcsszavaira (vagy a lekérdezési tervére) — ugyanaz
// a szabály, mint a többi forrásnál. Kérésre a lap minden cikke bekerülhet.
//
// A PDF-et nem tároljuk: csak a cikkek szövege kerül az adatbázisba. Ugyanaz
// a fájl kétszer feltöltve nem duplikál (a fájl ujjlenyomata az azonosító része).
// ---------------------------------------------------------------------------

import { createHash } from 'node:crypto';
import { getDb, getMeta, setMeta } from '@/lib/db';
import { mentions, type projects } from '@/lib/db/schema';
import { compilePlan, queriesMatching, validatePlan } from '@/lib/query-plan';
import { fold, hasTermFolded } from '@/lib/text-match';
import { excerptAround, truncate } from '@/lib/connectors/util';
import { readPrintPdf, type PrintArticle } from '@/lib/print-pdf';

type Project = typeof projects.$inferSelect;

export type PrintUploadResult = {
  fileName: string;
  outlet: string;
  date: string;          // YYYY-MM-DD
  pages: number;
  scanned: number[];     // szövegréteg nélküli oldalak
  articles: number;      // felismert cikkek
  matched: number;       // ebből illeszkedik a projektre (vagy mind, ha matchAll)
  inserted: number;      // új említés (a már feltöltöttek nem duplikálódnak)
  at: string;
};

const MAX_ARTICLE_CHARS = 20_000;
const HISTORY = 50;

/** A projekt szűrője: lekérdezési terv, vagy kulcsszavak + kötelező/kizáró szavak. */
function projectFilter(project: Project) {
  const plan = project.queryPlan ? validatePlan(project.queryPlan).plan : null;
  const compiled = plan ? compilePlan(plan) : null;
  const any = project.keywords ?? [];
  const all = project.allTerms ?? [];
  const exclude = project.excludeTerms ?? [];
  return {
    compiled,
    /** A cikk illeszkedik? És ha igen, melyik kifejezés miatt (a kivonathoz). */
    match(text: string): { ok: boolean; term?: string; queryIds: string[] } {
      if (compiled) {
        const queryIds = queriesMatching(compiled, text);
        const t = fold(text);
        const term = compiled.flatMap((q) => q.anchor).find((x) => hasTermFolded(t, x));
        return { ok: queryIds.length > 0, term, queryIds };
      }
      const t = fold(text);
      const term = any.find((x) => hasTermFolded(t, x));
      const ok = (any.length === 0 || Boolean(term))
        && all.every((x) => hasTermFolded(t, x))
        && !exclude.some((x) => hasTermFolded(t, x));
      return { ok, term, queryIds: [] };
    },
  };
}

function toRow(project: Project, a: PrintArticle, i: number, fileKey: string, outlet: string, publishedAt: Date, term: string | undefined, queryIds: string[]) {
  const body = a.text.slice(0, MAX_ARTICLE_CHARS);
  const title = a.heading ?? truncate(body, 90);
  const lead = term ? excerptAround(body, term, 1000) : truncate(body, 1000);
  return {
    projectId: project.id,
    source: 'print',
    kind: 'article' as const,
    externalId: `pdf:${fileKey}:p${a.page}:${i}`,
    url: null,
    title: truncate(title, 300),
    content: `[${a.page}. oldal] ${lead}`,
    author: outlet,
    community: outlet,
    publishedAt,
    language: 'hu',
    country: 'HU',
    engagementScore: 0,
    // A teljes cikkszöveg megvan: az elemzés ezen fut, és a weboldal-letöltés
    // (article-enrich) kihagyja, hiszen nincs mit letölteni.
    articleText: body,
    articleAt: new Date(),
    queryIds,
  };
}

export async function ingestPrintPdf(opts: {
  project: Project;
  data: Uint8Array;
  fileName: string;
  outlet: string;
  date: string;
  matchAll?: boolean;
}): Promise<PrintUploadResult> {
  const { project, data, fileName, outlet } = opts;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(opts.date) ? opts.date : new Date().toISOString().slice(0, 10);
  // Dél a megjelenés napján (helyi idő szerint is ugyanaz a nap marad).
  const publishedAt = new Date(`${date}T12:00:00Z`);
  const fileKey = createHash('sha256').update(data).digest('hex').slice(0, 16);

  const { pages, scanned, articles } = await readPrintPdf(data);
  const filter = projectFilter(opts.project);

  const rows = articles.flatMap((a, i) => {
    const m = filter.match(`${a.heading ?? ''} ${a.text}`);
    if (!opts.matchAll && !m.ok) return [];
    return [toRow(project, a, i, fileKey, outlet, publishedAt, m.term, m.queryIds)];
  });

  let inserted = 0;
  const db = await getDb();
  for (let j = 0; j < rows.length; j += 100) {
    const res = await db.insert(mentions).values(rows.slice(j, j + 100))
      .onConflictDoNothing().returning({ id: mentions.id });
    inserted += res.length;
  }

  const result: PrintUploadResult = {
    fileName, outlet, date, pages, scanned,
    articles: articles.length, matched: rows.length, inserted,
    at: new Date().toISOString(),
  };
  const key = `print_uploads_${project.id}`;
  const history = (await getMeta<PrintUploadResult[]>(key)) ?? [];
  await setMeta(key, [result, ...history].slice(0, HISTORY));
  return result;
}

export async function listPrintUploads(projectId: number): Promise<PrintUploadResult[]> {
  return (await getMeta<PrintUploadResult[]>(`print_uploads_${projectId}`)) ?? [];
}
