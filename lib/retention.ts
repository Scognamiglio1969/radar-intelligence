// ---------------------------------------------------------------------------
// Conservazione delle menzioni raccolte.
//
// Il default resta 90 giorni (piano gratuito Neon). Un'istanza con un proprio
// Postgres — tipicamente un archivio stampa, dove lo storico conta — può
// alzarlo con RADAR_RETENTION_DAYS. Mai sotto 7 giorni: sotto, i confronti
// settimanali non avrebbero un periodo precedente.
// ---------------------------------------------------------------------------

const parsed = Number(process.env.RADAR_RETENTION_DAYS);

export const RETENTION_DAYS = Number.isFinite(parsed) && parsed > 0 ? Math.max(7, Math.round(parsed)) : 90;
