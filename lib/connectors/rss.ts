import { XMLParser } from 'fast-xml-parser';
import type { Connector, ListeningQuery, RawMention } from './types';
import { fetchText, stripHtml, truncate } from './util';
import { isPrint, outletFor } from '@/lib/hu-media';
import { fold, hasTermFolded } from '@/lib/text-match';

// Feed RSS/Atom personalizzati: qualsiasi sito che espone un feed
// (testate, blog, Google Alerts, subreddit, canali YouTube…).
// Modello watchlist: i feed si configurano per progetto in Gestione progetti.

let watchedFeeds: string[] = [];

/**
 * Quanti feed per progetto. In origine 15; una rassegna stampa nazionale ne
 * richiede molti di più (ogni testata, spesso per rubrica). Configurabile con
 * RSS_MAX_FEEDS, default 150.
 */
export const RSS_MAX_FEEDS = Math.max(1, Number(process.env.RSS_MAX_FEEDS) || 150);
/** Richieste contemporanee: tanti feed non devono partire tutti insieme. */
const CONCURRENCY = Math.max(1, Number(process.env.RSS_CONCURRENCY) || 8);

/** Esegue `fn` su tutti gli elementi, al massimo `limit` alla volta; i fallimenti si ignorano. */
async function mapPooled<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R[]>): Promise<R[]> {
  const out: R[] = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      try { out.push(...await fn(item)); } catch { /* un feed rotto non ferma gli altri */ }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** Impostato dall'ingest prima del fetch, coi feed del progetto corrente. */
export function setRssFeeds(feeds: string[]) {
  watchedFeeds = feeds.filter((f) => /^https?:\/\//i.test(f.trim())).map((f) => f.trim());
}

type RssItem = {
  title?: unknown; link?: unknown; pubDate?: string; description?: unknown;
  'content:encoded'?: unknown; guid?: unknown; 'dc:creator'?: unknown; author?: unknown;
  // Atom
  updated?: string; published?: string; summary?: unknown; content?: unknown; id?: string;
};

const text = (v: unknown): string => {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'object' && '#text' in (v as Record<string, unknown>)) {
    return String((v as Record<string, unknown>)['#text'] ?? '');
  }
  return String(v);
};

function atomLink(link: unknown): string {
  if (typeof link === 'string') return link;
  const links = Array.isArray(link) ? link : [link];
  for (const l of links) {
    const o = l as Record<string, unknown> | null;
    if (o?.['@_href'] && (!o['@_rel'] || o['@_rel'] === 'alternate')) return String(o['@_href']);
  }
  return '';
}

/**
 * RSS 2.0 <author> è un indirizzo email ("redazione@x.hu (Nome)"): si tiene il
 * nome tra parentesi se c'è, altrimenti niente — un indirizzo non è un autore.
 */
function cleanByline(s: string): string {
  const named = s.match(/\(([^)]+)\)/)?.[1]?.trim();
  if (named) return named.slice(0, 120);
  return s.includes('@') ? '' : s.slice(0, 120);
}

async function fetchFeed(url: string): Promise<RawMention[]> {
  const xml = await fetchText(url);
  const parsed = new XMLParser({ ignoreAttributes: false }).parse(xml);
  const feedHost = new URL(url).host.replace(/^www\./, '');

  // RSS 2.0 oppure Atom
  let items: RssItem[] = parsed?.rss?.channel?.item ?? parsed?.feed?.entry ?? [];
  if (!Array.isArray(items)) items = [items];
  const feedTitle = text(parsed?.rss?.channel?.title ?? parsed?.feed?.title) || feedHost;
  // Lapregiszter: a nyomtatott lapok online kiadásai "print" forrásként
  // kerülnek be, és mindenhol a lap rendes nevét viselik a csatorna címe helyett.
  const outlet = outletFor(url);
  const source = isPrint(outlet) ? 'print' : 'rss';
  const outletName = outlet?.name ?? feedTitle;

  return items.slice(0, 40).map((it) => {
    const title = stripHtml(text(it.title));
    const link = text(it.link) || atomLink(it.link) || text(it.guid) || it.id || '';
    const body = stripHtml(text(it['content:encoded']) || text(it.description) || text(it.summary) || text(it.content));
    const date = it.pubDate ?? it.published ?? it.updated;
    // Szerző: az újságíró, ha a csatorna megadja (dc:creator, Atom author), különben a lap.
    const byline = cleanByline(stripHtml(text(it['dc:creator']) || text((it.author as { name?: unknown } | undefined)?.name ?? it.author)));
    return {
      source,
      externalId: link || `${feedHost}:${title}`,
      url: link || undefined,
      title,
      content: truncate(body || title, 1000),
      author: byline || outletName,
      community: outletName,
      publishedAt: date ? new Date(date) : new Date(),
      ...(outlet ? { country: 'HU' } : {}),
    } satisfies RawMention;
  }).filter((m) => m.title && !Number.isNaN(m.publishedAt.getTime()));
}

/**
 * Il feed di una testata porta TUTTI i suoi articoli, non solo quelli sul tema:
 * senza filtro una rassegna di 20 testate riempie il progetto di centinaia di
 * pezzi estranei a ogni giro. Si tengono gli articoli in cui almeno un termine
 * compare all'INIZIO di una parola (titolo o sommario): così regge le lingue a
 * suffissi — "Mol" trova "Molnál", "MOL-t" — ma non "kamol" a metà parola.
 * Limite: si legge il sommario del feed, non l'articolo intero.
 *
 * I feed già filtrati alla fonte (Google Alerts) passano comunque, perché il
 * termine è nel titolo o nel sommario. RSS_FILTER=0 ripristina il comportamento
 * originale (tutto il feed).
 */
export function rssMatches(m: Pick<RawMention, 'title' | 'content'>, q: Pick<ListeningQuery, 'anyTerms'>): boolean {
  const terms = q.anyTerms.filter((t) => t.trim());
  if (terms.length === 0) return true;
  const text = fold(`${m.title ?? ''} ${m.content}`);
  return terms.some((t) => hasTermFolded(text, t));
}

const FILTER = process.env.RSS_FILTER !== '0';

/**
 * Con un piano d'ascolto ogni query interroga la fonte: senza memoria ogni
 * feed si scaricherebbe una volta per query nello stesso giro. Si riusa il
 * risultato per due minuti — meno della frequenza minima di raccolta.
 */
const FEED_TTL_MS = 120_000;
const feedCache = new Map<string, { at: number; items: Promise<RawMention[]> }>();
function fetchFeedCached(url: string): Promise<RawMention[]> {
  const hit = feedCache.get(url);
  if (hit && Date.now() - hit.at < FEED_TTL_MS) return hit.items;
  const items = fetchFeed(url);
  feedCache.set(url, { at: Date.now(), items });
  items.catch(() => feedCache.delete(url));
  return items;
}

export const rss: Connector = {
  id: 'rss',
  label: 'Custom RSS feeds',
  tier: 'free',
  enabled: () => true,
  async fetchMentions(q) {
    if (watchedFeeds.length === 0) return [];
    const all = await mapPooled(watchedFeeds.slice(0, RSS_MAX_FEEDS), CONCURRENCY, fetchFeedCached);
    return FILTER ? all.filter((m) => rssMatches(m, q)) : all;
  },
};
