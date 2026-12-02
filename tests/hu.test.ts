import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DICT, LOCALES, parseLocale, localeTag } from '../lib/i18n-dict';
import { BY_COUNTRY } from '../lib/connectors/googlenews';
import { wantsPgDriver } from '../lib/db';
import { localeDirective, parseContentLocale, contentLocaleName } from '../lib/content-locale';
import { parseLanguage } from '../lib/import-normalize';

test('a magyar szótár ugyanazokat a kulcsokat fordítja, mint az olasz', () => {
  const it = Object.keys(DICT.it).sort();
  const hu = Object.keys(DICT.hu).sort();
  assert.deepEqual(hu.filter((k) => !it.includes(k)), [], 'csak a magyarban létező kulcs');
  assert.deepEqual(it.filter((k) => !hu.includes(k)), [], 'hiányzó magyar fordítás');
  for (const [k, v] of Object.entries(DICT.hu)) assert.ok(v.trim(), `üres fordítás: ${k}`);
});

test('a felület és az AI-szövegek nyelve: magyar is választható', () => {
  assert.ok(LOCALES.some((l) => l.code === 'hu'));
  assert.equal(parseLocale('hu'), 'hu');
  assert.equal(parseLocale('it'), 'it');
  assert.equal(parseLocale('xx'), 'en');
  assert.equal(parseLocale(undefined), 'en');
  assert.equal(localeTag('hu'), 'hu-HU');
  assert.equal(parseContentLocale('hu'), 'hu');
  assert.equal(parseContentLocale('toString'), 'en');
  assert.equal(contentLocaleName('hu'), 'Hungarian');
  assert.match(localeDirective('hu'), /in Hungarian\./);
  assert.equal(localeDirective('en'), '');
});

test('Google News: magyar kiadás', () => {
  assert.deepEqual(BY_COUNTRY.HU, { hl: 'hu', gl: 'HU', ceid: 'HU:hu' });
});

test('importált fájl: a "magyar" nyelvnév felismerése', () => {
  assert.equal(parseLanguage('magyar'), 'hu');
  assert.equal(parseLanguage('Hungarian'), 'hu');
});

test('adatbázis-meghajtó: Neon esetén HTTP, minden más Postgresnél pg', () => {
  assert.equal(wantsPgDriver('postgresql://u:p@ep-cool-1.eu-central-1.aws.neon.tech/db', ''), false);
  assert.equal(wantsPgDriver('postgresql://radar:x@db:5432/radar', ''), true);
  assert.equal(wantsPgDriver('postgresql://u:p@ep-cool-1.eu-central-1.aws.neon.tech/db', 'pg'), true);
  assert.equal(wantsPgDriver('postgresql://radar:x@db:5432/radar', 'neon'), false);
});

test('magyar RSS-lista: csak érvényes, ismétlődés nélküli címek', () => {
  const feeds = readFileSync('docs/hu/rss-forrasok.txt', 'utf8').split('\n').filter(Boolean);
  assert.ok(feeds.length >= 20);
  assert.equal(new Set(feeds).size, feeds.length);
  for (const f of feeds) assert.match(f, /^https:\/\/\S+$/);
});

test('RSS-szűrés: a kifejezés szó elején, toldalékkal is egyezik', async () => {
  const { rssMatches } = await import('../lib/connectors/rss');
  const q = { anyTerms: ['MOL', 'Richter Gedeon'] };
  assert.equal(rssMatches({ title: 'A MOL-nál új vezérigazgató', content: '' }, q), true);
  assert.equal(rssMatches({ title: 'Bővít a Mollal együttműködő cég', content: '' }, q), true);
  assert.equal(rssMatches({ title: 'Semmi köze', content: 'a Richter Gedeonnál bejelentették' }, q), true);
  assert.equal(rssMatches({ title: 'Kamolt a hír', content: '' }, q), false);
  assert.equal(rssMatches({ title: 'Időjárás', content: 'eső várható' }, q), false);
  assert.equal(rssMatches({ title: 'bármi', content: '' }, { anyTerms: [] }), true);
  // ékezet nélkül írt kifejezés is megtalálja az ékezeteset, és fordítva
  assert.equal(rssMatches({ title: 'Ötös lottó', content: '' }, { anyTerms: ['otos lotto'] }), true);
  assert.equal(rssMatches({ title: 'Otos lotto', content: '' }, { anyTerms: ['Ötös lottó'] }), true);
});
