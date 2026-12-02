#!/usr/bin/env node
// ---------------------------------------------------------------------------
// Pianificatore per l'installazione su server proprio (docker-compose.yml).
//
// Su Vercel i cron sono in vercel.json. Fuori da Vercel nessuno chiama gli
// endpoint /api/cron/*: questo processo lo fa, senza dipendenze.
//
//   /api/cron/collect  ogni RADAR_COLLECT_MINUTES minuti (default 15)
//   /api/cron/daily    ogni giorno alle RADAR_DAILY_AT (default 05:00)
//   /api/cron/reports  ogni giorno alle RADAR_REPORTS_AT (default 07:00)
//
// Gli orari sono nel fuso RADAR_TZ (default Europe/Budapest).
// ---------------------------------------------------------------------------

const BASE = (process.env.RADAR_URL ?? 'http://app:3000').replace(/\/$/, '');
const SECRET = process.env.CRON_SECRET ?? '';
const EVERY_MIN = Math.max(5, Number(process.env.RADAR_COLLECT_MINUTES) || 15);
const DAILY_AT = process.env.RADAR_DAILY_AT ?? '05:00';
const REPORTS_AT = process.env.RADAR_REPORTS_AT ?? '07:00';
const TZ = process.env.RADAR_TZ ?? 'Europe/Budapest';

if (!SECRET) {
  console.warn('[scheduler] CRON_SECRET non impostato: gli endpoint cron sono aperti a chiunque raggiunga il server.');
}

/** Ora locale "HH:MM" e data "YYYY-MM-DD" nel fuso configurato. */
function localNow() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

const running = new Set();

/** Chiama un endpoint; restituisce false se la pipeline era occupata (lock) o la chiamata è fallita. */
async function call(path) {
  if (running.has(path)) {
    console.log(`[scheduler] ${path}: il giro precedente è ancora in corso, salto`);
    return false;
  }
  running.add(path);
  const started = Date.now();
  try {
    const res = await fetch(`${BASE}${path}`, {
      headers: SECRET ? { authorization: `Bearer ${SECRET}` } : {},
      signal: AbortSignal.timeout(15 * 60_000),
    });
    const body = await res.text();
    console.log(`[scheduler] ${path} → ${res.status} in ${Math.round((Date.now() - started) / 1000)}s ${body.slice(0, 300)}`);
    return res.ok && !/"skipped"\s*:\s*true/.test(body);
  } catch (e) {
    console.error(`[scheduler] ${path} fallito:`, e instanceof Error ? e.message : e);
    return false;
  } finally {
    running.delete(path);
  }
}

const lastRun = { daily: '', reports: '' };
/** Dopo un fallimento si riprova fra 10 minuti, non a ogni tick. */
const RETRY_MS = 10 * 60_000;
const retryAt = { daily: 0, reports: 0 };
let lastCollect = 0;

async function tick() {
  const { date, time } = localNow();
  // Il giornaliero ha la precedenza: fa anche l'ingestion. Condivide il lock
  // della pipeline con la raccolta frequente, quindi si aspetta che questa
  // finisca; se trova comunque il lock occupato, si riprova al tick successivo.
  if (time >= DAILY_AT && lastRun.daily !== date && Date.now() >= retryAt.daily) {
    if (running.has('/api/cron/collect') || running.has('/api/cron/daily')) return;
    lastRun.daily = date;
    lastCollect = Date.now();
    void call('/api/cron/daily').then((ok) => { if (!ok) { lastRun.daily = ''; retryAt.daily = Date.now() + RETRY_MS; } });
    return;
  }
  if (Date.now() - lastCollect >= EVERY_MIN * 60_000 && !running.has('/api/cron/daily')) {
    lastCollect = Date.now();
    void call('/api/cron/collect');
  }
  if (time >= REPORTS_AT && lastRun.reports !== date && lastRun.daily === date
    && !running.has('/api/cron/daily') && Date.now() >= retryAt.reports) {
    lastRun.reports = date;
    void call('/api/cron/reports').then((ok) => { if (!ok) { lastRun.reports = ''; retryAt.reports = Date.now() + RETRY_MS; } });
  }
}

// All'avvio non si recupera il giornaliero di oggi se l'orario è già passato:
// un riavvio del container alle 14:00 non deve rigenerare il brief.
{
  const { date, time } = localNow();
  if (time >= DAILY_AT) lastRun.daily = date;
  if (time >= REPORTS_AT) lastRun.reports = date;
}

console.log(`[scheduler] ${BASE} — raccolta ogni ${EVERY_MIN} min, giornaliero ${DAILY_AT}, report ${REPORTS_AT} (${TZ})`);
// Prima raccolta dopo un minuto: si lascia all'app il tempo di avviarsi.
lastCollect = Date.now() - EVERY_MIN * 60_000 + 60_000;
setInterval(tick, 30_000);
void tick();
