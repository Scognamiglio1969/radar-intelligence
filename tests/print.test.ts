import { test } from 'node:test';
import assert from 'node:assert/strict';
import PDFDocument from 'pdfkit';
import { joinLines, readPrintPdf, segmentPage } from '../lib/print-pdf';

/** Kis e-lap a memóriában: két cikk címmel, egy üres (kép nélküli, "szkennelt") oldal. */
function samplePdf(): Promise<Uint8Array> {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(new Uint8Array(Buffer.concat(chunks))));
    const body = (t: string) => { doc.font('Helvetica').fontSize(9.5).text(t, { width: 500 }); doc.moveDown(); };
    doc.font('Helvetica-Bold').fontSize(18).text('MOL opens a new biomethane plant');
    body('The MOL group opened its first biomethane plant on Tuesday. The investment is worth several billion forints and the plant will produce about ten million cubic metres of renewable gas a year from agricultural by-products.');
    doc.font('Helvetica-Bold').fontSize(18).text('Bus fares go up in January');
    body('Intercity bus tickets will cost seven per cent more on average from January. The operators point to rising fuel and wage costs, while passenger groups say commuters in the countryside will be hit hardest.');
    doc.addPage();
    doc.end();
  });
}

test('e-lap PDF: cikkek a címek mentén, a szöveg nélküli oldal szkenneltként jelölve', async () => {
  const r = await readPrintPdf(await samplePdf());
  assert.equal(r.pages, 2);
  assert.deepEqual(r.scanned, [2]);
  assert.equal(r.articles.length, 2);
  assert.equal(r.articles[0].heading, 'MOL opens a new biomethane plant');
  assert.match(r.articles[0].text, /^The MOL group opened/);
  assert.equal(r.articles[1].heading, 'Bus fares go up in January');
  assert.equal(r.articles.every((a) => a.page === 1), true);
});

test('sorok összefűzése: a sorvégi elválasztás visszaragad, a kötőjeles szó megmarad', () => {
  assert.equal(joinLines(['A társaság szerint további üzemek épül-', 'hetnek az Alföldön.']), 'A társaság szerint további üzemek épülhetnek az Alföldön.');
  assert.equal(joinLines(['A MOL-', 'csoport']), 'A MOL-csoport'); // rövidítés után a kötőjel marad
  assert.equal(joinLines(['Budapest-', 'Debrecen']), 'Budapest- Debrecen'); // nagybetűs folytatás: nem ragaszt
  assert.equal(joinLines(['', '  egy  ', 'kettő']), 'egy kettő');
});

test('cím nélküli oldal: az egész oldal egy egység', () => {
  const lines = Array.from({ length: 5 }, (_, i) => ({ text: `Ez a ${i + 1}. sor egy cím nélküli rövid hírben, ugyanazzal a betűmérettel.`, size: 10 }));
  const out = segmentPage({ page: 3, lines, chars: lines.reduce((n, l) => n + l.text.length, 0) });
  assert.equal(out.length, 1);
  assert.equal(out[0].heading, null);
  assert.equal(out[0].page, 3);
});
