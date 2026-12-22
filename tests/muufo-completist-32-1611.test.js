/**
 * #1611 (call 185, Austin 2026-12-20: nobody misses a badge for a secret). Muufo Completist asks for
 * Glitch's 32 streets (achievements/muufo_completist.js:17-22), not #441's 35, so the forgotten floor
 * (Odena Odes' ceiling pocket) is never needed. Its siblings with a hidden floor, Tamila (the lost
 * floor) and Uralia (the missing floor), go back to Glitch's 31 and 4 the same way. A save that already
 * has the streets gets the badge on its next load (exploration.js topUpCompletists); a badge earned
 * under the old count stays.
 * Run: node --test tests/muufo-completist-32-1611.test.js
 */
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createAchievementState, applyAchievementProgress, unlockAchievement, achievementConditionParts, achievementPartsNote,
} from '../public/js/achievements.js?v=18c96628';
import { loadContentCatalogsFromDir, getAchievementCatalog } from '../public/js/content-catalogs.js?v=ac045fa1';
import { applyStreetVisit, availableHubStreets, topUpCompletists } from '../public/js/exploration.js?v=7dd8c1ab';
import { HIDDEN_FLOOR_TSIDS } from '../public/js/hidden-floors.js?v=b1c7b6cb';
import { ACHIEVEMENT_CONDITION_OVERRIDES } from '../tools/achievement-overrides.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const publicRoot = join(root, 'public');
const index = JSON.parse(readFileSync(join(publicRoot, 'assets/streets/index.json'), 'utf8')).streets;
const gsjs = join(root, '../glitch-GameServerJS');

before(async () => {
  await loadContentCatalogsFromDir(join(publicRoot, 'assets/content'));
});

const FORGOTTEN = 'GDOOSA8V29J24I3';
// Every hub holding a hidden floor, with Glitch's own count.
const HIDDEN = { muufo_completist: ['97', 32], tamila_completist: ['92', 31], uralia_completist: ['51', 4] };
const hubCondition = (def) => (def.conditions || []).find((c) => c.group === 'streets_visited_in_hub' && /^number_\d+$/.test(c.name));
const walk = (state, hub, streets) => streets.flatMap((tsid) => applyStreetVisit({ state, tsid, hubId: hub, indexStreets: index, apply: (c, n) => applyAchievementProgress(state, c, n) }));
const load = (state) => topUpCompletists({ state, catalog: getAchievementCatalog(), indexStreets: index, unlock: (id) => unlockAchievement(state, id, null) });
const muufoStreets = () => availableHubStreets('97', index).filter((t) => t !== FORGOTTEN);

describe('#1611 Muufo Completist: Glitch\'s 32, the forgotten floor not needed', () => {
  it('asks 32, same condition id and counter; the forgotten floor is one of its hub\'s 35 streets', () => {
    const c = hubCondition(getAchievementCatalog().muufo_completist);
    assert.deepEqual([c.id, c.name, c.num], ['599', 'number_97', 32]);
    assert.equal(ACHIEVEMENT_CONDITION_OVERRIDES.muufo_completist, undefined, 'no #441 row raises it');
    const all = availableHubStreets('97', index);
    assert.equal(all.length, 35);
    assert.ok(all.includes(FORGOTTEN));
  });

  it('every hub with a hidden floor keeps Glitch\'s count; no other Completist counts a hidden floor', () => {
    const floorHubs = new Set(HIDDEN_FLOOR_TSIDS.map((t) => index[t.replace(/^L/, 'G')]?.hubId));
    assert.deepEqual([...floorHubs].sort(), ['51', '92', '97']);
    for (const [id, def] of Object.entries(getAchievementCatalog())) {
      const c = hubCondition(def);
      if (!c) continue;
      const hub = c.name.slice('number_'.length);
      if (!floorHubs.has(hub)) continue;
      assert.deepEqual(HIDDEN[id], [hub, c.num], `${id} asks ${c.num}`);
      assert.ok(c.num < availableHubStreets(hub, index).length, `${id}: earned without the floor`);
    }
  });

  it('Tiny Speck\'s files ask for these counts', { skip: !existsSync(gsjs) && 'no GSJS checkout' }, () => {
    for (const [id, [hub, num]] of Object.entries(HIDDEN)) {
      const src = readFileSync(join(gsjs, `achievements/${id}.js`), 'utf8');
      assert.match(src, new RegExp(`label\\s*: "number_${hub}",\\s*value\\s*: "${num}"`), id);
    }
  });

  it('Uralia\'s badge says four streets again, as Tiny Speck wrote it', () => {
    const text = getAchievementCatalog().uralia_completist.statusText;
    assert.match(text, /roamed four streets… but what a glorious four streets/);
  });

  it('the parts list says any 32 of the 35 earn it', () => {
    const parts = achievementConditionParts(hubCondition(getAchievementCatalog().muufo_completist), null);
    assert.equal(parts.parts.length, 35);
    assert.equal(parts.any, 32);
    assert.equal(achievementPartsNote(parts), 'Any 32 of these 35 earn it.');
  });

  it('32 streets walked, never the forgotten floor, earn it on the 32nd', () => {
    const state = createAchievementState();
    const streets = muufoStreets();
    walk(state, '97', streets.slice(0, 31));
    assert.equal(state.unlocked.includes('muufo_completist'), false);
    const updates = walk(state, '97', streets.slice(31, 32));
    assert.ok(state.unlocked.includes('muufo_completist'));
    assert.ok(updates.some((u) => u.classTsid === 'muufo_completist' && u.unlocked));
  });

  it('a save that already walked 32 (or all 34) without the floor gets it on its next load', () => {
    for (const n of [32, 34]) {
      const state = createAchievementState();
      state.groups.streets_visited_in_hub_97 = muufoStreets().slice(0, n);
      // What the save held under the 35-street rule: the count, short of 35, never unlocked.
      state.progress.muufo_completist = { progress: { number_97: n } };
      const row = load(state).find((u) => u.classTsid === 'muufo_completist');
      assert.ok(row?.unlocked, `${n} streets`);
      assert.ok(state.unlocked.includes('muufo_completist'));
    }
  });

  it('31 streets do not earn it on load; an earned badge stays', () => {
    const state = createAchievementState();
    state.groups.streets_visited_in_hub_97 = muufoStreets().slice(0, 31);
    state.progress.muufo_completist = { progress: { number_97: 31 } };
    load(state);
    assert.equal(state.unlocked.includes('muufo_completist'), false);

    const earned = createAchievementState();
    unlockAchievement(earned, 'muufo_completist', null);
    load(earned);
    assert.ok(earned.unlocked.includes('muufo_completist'));
  });

  it('Tamila and Uralia: Glitch\'s count without the floor earns it, on a walk and on load', () => {
    for (const [id, [hub, num]] of Object.entries(HIDDEN)) {
      if (hub === '97') continue;
      const floors = new Set(HIDDEN_FLOOR_TSIDS.map((t) => t.replace(/^L/, 'G')));
      const streets = availableHubStreets(hub, index).filter((t) => !floors.has(t));
      const state = createAchievementState();
      walk(state, hub, streets.slice(0, num));
      assert.ok(state.unlocked.includes(id), `${id} walked`);
      const saved = createAchievementState();
      saved.groups[`streets_visited_in_hub_${hub}`] = streets.slice(0, num);
      saved.progress[id] = { progress: { [`number_${hub}`]: num } };
      load(saved);
      assert.ok(saved.unlocked.includes(id), `${id} on load`);
    }
  });
});
