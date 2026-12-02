// ---------------------------------------------------------------------------
// Confronto fra un termine di ricerca e un testo, uguale per tutte le fonti.
//
// Minuscole e senza accenti ("Molnál" = "MOLNAL"), e il termine deve stare
// all'INIZIO di una parola. Così regge le lingue a suffissi — l'ungherese
// "MOL" trova "MOL-nál", "Mollal" — ma non pesca il termine a metà parola:
// "race" non trova più "embrace", "MOL" non trova "kamoly". Prima era una
// semplice ricerca di sottostringa.
//
// Limite noto: un termine corto trova anche le parole che cominciano allo
// stesso modo ("MOL" → "Molnár"). Per quelle servono i termini da escludere.
// ---------------------------------------------------------------------------

/** Minuscole e senza segni diacritici. */
export const fold = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cache = new Map<string, RegExp>();

function termRe(term: string): RegExp {
  const key = fold(term.trim());
  let re = cache.get(key);
  if (!re) {
    re = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(key)}`, 'u');
    if (cache.size > 5000) cache.clear();
    cache.set(key, re);
  }
  return re;
}

/** Il termine compare all'inizio di una parola del testo? `foldedText` va già passato per fold(). */
export function hasTermFolded(foldedText: string, term: string): boolean {
  if (!term.trim()) return false;
  return termRe(term).test(foldedText);
}

/** Come hasTermFolded, ma su testo grezzo. */
export const hasTerm = (text: string, term: string): boolean => hasTermFolded(fold(text), term);
