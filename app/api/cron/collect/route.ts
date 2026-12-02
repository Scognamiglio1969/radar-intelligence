import { NextResponse } from 'next/server';
import { runPipeline } from '@/lib/pipeline';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

/**
 * Raccolta frequente (ogni 15–30 minuti), per una rassegna stampa che deve
 * segnalare un articolo poco dopo l'uscita, non la mattina dopo.
 *
 * Fa la parte leggera della pipeline: ingestion, testo degli articoli, analisi
 * AI delle nuove menzioni e allerte (con notifica). Brief, narrazioni, storie e
 * Point of View restano al ciclo giornaliero (/api/cron/daily), perché costano
 * AI e non cambiano di ora in ora.
 *
 * Su Vercel il piano gratuito consente un cron al giorno: questo endpoint è
 * pensato per l'installazione su server proprio (si veda docker-compose.yml e
 * scripts/scheduler.mjs), ma funziona con qualsiasi pianificatore che lo chiami.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'non autorizzato' }, { status: 401 });
  }
  try {
    const result = await runPipeline({ full: false, digest: false });
    return NextResponse.json(result);
  } catch (e) {
    console.error('Raccolta frequente fallita:', e);
    return NextResponse.json({ error: String((e as Error).message) }, { status: 500 });
  }
}
