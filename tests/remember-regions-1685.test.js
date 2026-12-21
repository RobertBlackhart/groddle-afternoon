/**
 * #1685 (Yen; Austin 2026-12-21, Explainer dec-21-morning-calls call 6): Remember the Rememberable's
 * card names the regions of the haunts still to remember, as Notice the Unnoticeable's Cold spots line
 * does (#801), never the streets.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OFFICIAL_PHANTOM_HAUNTS, phantomHauntPool, rememberRegionsLine } from '../public/js/ghost-quest.js?v=d29a8e5a';

const root = join(import.meta.dirname, '..');
const index = JSON.parse(readFileSync(join(root, 'public/assets/streets/index.json'), 'utf8')).streets;
const available = Object.keys(index);
const info = (t) => index[t] || null;
const total = (line) => line.split(' · ').reduce((n, part) => n + Number(part.split(' in ')[0]), 0);

test('a fresh hunt counts every official haunt in the catalog, by region only', () => {
  const pool = phantomHauntPool(available);
  const line = rememberRegionsLine({}, available, info);
  assert.equal(total(line), pool.length);
  assert.ok(pool.length >= 40 && pool.length <= OFFICIAL_PHANTOM_HAUNTS.length);
  for (const id of pool) assert.ok(!line.includes(String(index[id]?.label || '@@')), `no street name (${index[id]?.label})`);
});

test('remembered haunts drop out, in either tsid form', () => {
  const pool = phantomHauntPool(available);
  const asL = (t) => `L${t.slice(1)}`;
  const line = rememberRegionsLine({ rememberedStreets: [pool[0], asL(pool[1])] }, available, info);
  assert.equal(total(line), pool.length - 2);
});

test('only haunts a road reaches count once reach is known; the own cold spots count too', () => {
  const pool = phantomHauntPool(available);
  const reach = new Set(pool.slice(0, 3));
  assert.equal(total(rememberRegionsLine({}, available, info, reach)), 3);
  const own = available.find((t) => !pool.includes(t) && index[t]?.hubName);
  reach.add(own);
  assert.equal(total(rememberRegionsLine({ hauntStreets: [own] }, available, info, reach)), 4);
});

test('nothing left: no line', () => {
  const pool = phantomHauntPool(available);
  assert.equal(rememberRegionsLine({ rememberedStreets: pool }, available, info), '');
});

test('the quest card shows it on the active Remember the Rememberable card', () => {
  const game = readFileSync(join(root, 'public/game.js'), 'utf8');
  assert.match(game, /p\.def\.classTsid === REMEMBER_QUEST_ID\) \{\n\s+const line = rememberRegionsLine\(/);
  assert.match(game, /Haunts to remember: \$\{line\}/);
});
