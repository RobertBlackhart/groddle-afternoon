/**
 * Lane upkeep (Austin 2026-12-17; ours: Glitch had no upkeep projects). Every street is built, so the realtime server
 * runs a cleanup each morning as the featured project (its upkeep.go: Saturday a restored apartment tower in turn,
 * Sunday to Friday one of the busy streets; nothing new while the featured project is unfinished). js/upkeep.js holds
 * the jobs, their stages (sized as a tower restoration's stage) and the dirt each lays on its street, which clears a
 * piece at a time as the cleanup comes along (features/upkeep-feature.js). Dirty, not run down (Austin).
 * Run: node --test tests/upkeep.test.js
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  applyUpkeepDirt,
  DIRT_PREFIX,
  isUpkeepJob,
  mergeUpkeep,
  qaUpkeep,
  setUpkeepRunning,
  UPKEEP_CLASSES,
  UPKEEP_IDS,
  UPKEEP_JOBS,
  UPKEEP_STREETS,
  UPKEEP_TOWERS,
  upkeepDirt,
  upkeepForStreet,
  upkeepJob,
  upkeepOffer,
  upkeepProgress,
  upkeepRunning,
} from '../public/js/upkeep.js?v=2e777ced';
import { applyTowerLobbyLook, TOWER_RESTORE_CLASSES, TOWER_RESTORES } from '../public/js/apartment-tower-restore.js?v=57550ca8';
import { featuredTitle } from '../public/js/featured-project.js?v=0bff6fbb';
import { isSharedJob } from '../public/js/street-jobs-mp.js?v=2d8bb9d7';

const ROOT = new URL('..', import.meta.url).pathname;
const street = (tsid) => JSON.parse(readFileSync(join(ROOT, 'public/assets/streets', `${tsid}.json`), 'utf8'));
const LOUISE_PASTURE = 'GLI1BQA9PUH16A0';

const decoNames = (() => {
  const names = new Set();
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(webp|svg|png)$/.test(f)) names.add(f.replace(/(@[\d.]+x)?\.(webp|svg|png)$/, ''));
    }
  };
  walk(join(ROOT, 'public/assets/decos'));
  return names;
})();

const stageCost = (cls) => cls.requirements.reduce((sum, r) => sum + r.num * r.baseCost, 0);

test('the cleanups: two towers and 24 busy streets, none a hall, a tower street or Louise Pasture', () => {
  assert.equal(Object.keys(UPKEEP_TOWERS).length, 2);
  assert.equal(UPKEEP_STREETS.length, 24);
  assert.equal(UPKEEP_IDS.length, 26);
  const towerStreets = new Set(Object.values(TOWER_RESTORES).flatMap((r) => [r.street, r.lobby]));
  for (const id of UPKEEP_IDS) {
    assert.ok(id.length <= 16, `${id} fits a message's job id`);
    const u = UPKEEP_JOBS[id];
    assert.ok(existsSync(join(ROOT, 'public/assets/streets', `${u.tsid}.json`)), `${id}: ${u.tsid} is a street`);
    assert.ok(u.label && u.hub, `${id} has its words`);
    if (u.kind === 'street') {
      assert.ok(!towerStreets.has(u.tsid), `${id} is not a tower's street`);
      assert.notEqual(u.tsid, LOUISE_PASTURE, 'Louise Pasture stays as it is (kevbob, 2026-12-17)');
      assert.ok(street(u.tsid).layers.some((l) => l.id === 'middleground'), `${id} has a middleground for its dirt`);
    }
  }
  assert.equal(new Set(UPKEEP_STREETS.map((s) => s.tsid)).size, 24, 'no street twice');
});

test('each stage is a tower restoration stage in size, with tools anyone can use', () => {
  const towerStage = stageCost(Object.values(TOWER_RESTORE_CLASSES)[0]);
  for (const [cls, def] of Object.entries(UPKEEP_CLASSES)) {
    const cost = stageCost(def);
    assert.ok(Math.abs(cost - towerStage) / towerStage < 0.15, `${cls}: ${cost} against a tower stage's ${towerStage}`);
    for (const r of def.requirements) assert.ok(!r.skill && !r.skills, `${cls} ${r.id} needs no skill`);
  }
  const tower = upkeepJob('clean-gregarious', { online: true });
  assert.equal(tower.kind, 'upkeep');
  assert.equal(tower.phases.length, 3);
  assert.equal(tower.divisor, 10);
  assert.deepEqual(tower.phases.map((p) => p.delaySeconds), [0, 28800, 28800]);
  assert.equal(upkeepJob('clean-s01').phases.length, 1);
  assert.deepEqual(upkeepOffer('clean-gregarious'), ['GLI32G3NUTD100I', 'GA5134UPLRU29OH']);
});

test('only the running cleanup is on a board, and the last one leaves when another starts', () => {
  const catalog = { jobs: { other: { kind: 'street' } }, classes: {}, byStreet: { GCR3MQK9NPJ191K: ['other'] } };
  assert.equal(mergeUpkeep(catalog, ''), false);
  assert.ok(mergeUpkeep(catalog, 'clean-s01'));
  assert.deepEqual(catalog.byStreet.GCR3MQK9NPJ191K, ['clean-s01', 'other']);
  assert.ok(catalog.classes.job_upkeep_street_1);
  assert.equal(mergeUpkeep(catalog, 'clean-s01'), false, 'as often as asked');
  assert.ok(mergeUpkeep(catalog, 'clean-gregarious'));
  assert.equal(catalog.jobs['clean-s01'], undefined);
  assert.deepEqual(catalog.byStreet.GCR3MQK9NPJ191K, ['other']);
  assert.deepEqual(catalog.byStreet.GA5134UPLRU29OH, ['clean-gregarious']);
  assert.ok(isSharedJob(catalog, 'clean-gregarious'), "online it is the server's project");
  mergeUpkeep(catalog, '');
  assert.equal(catalog.jobs['clean-gregarious'], undefined);
  assert.equal(catalog.byStreet.GA5134UPLRU29OH, undefined);
});

test('the running cleanup follows the server (or QA), and only known ids', () => {
  setUpkeepRunning('');
  assert.ok(setUpkeepRunning('clean-s05'));
  assert.equal(upkeepRunning(), 'clean-s05');
  assert.equal(setUpkeepRunning('clean-s05'), false);
  assert.ok(setUpkeepRunning('nope'));
  assert.equal(upkeepRunning(), '');
  assert.ok(isUpkeepJob('clean-sabudana') && !isUpkeepJob('apt-sabudana'));
  assert.deepEqual(qaUpkeep('clean-gregarious', '2'), { id: 'clean-gregarious', progress: 2 / 3 });
  assert.deepEqual(qaUpkeep('clean-s01', '0.5'), { id: 'clean-s01', progress: 0.5 });
  assert.equal(qaUpkeep('clean-zz', '1'), null);
});

test('progress: stages done plus the current share; a stage waiting to open counts nothing more', () => {
  assert.equal(upkeepProgress(null, 0, 3), 0);
  assert.equal(upkeepProgress({ status: 'active', phase: 0 }, 0.5, 3), 0.5 / 3);
  assert.equal(upkeepProgress({ status: 'delayed', phase: 1 }, 1, 3), 1 / 3);
  assert.equal(upkeepProgress({ status: 'active', phase: 2 }, 1, 3), 1);
  assert.equal(upkeepProgress({ status: 'done', phase: 0 }, 0, 1), 1);
});

test("a street's dirt: the same for everyone, on its floors, every piece real art, gone at the end", () => {
  for (const { id } of UPKEEP_STREETS.map((s) => ({ id: Object.keys(UPKEEP_JOBS).find((k) => UPKEEP_JOBS[k].tsid === s.tsid) }))) {
    const st = street(UPKEEP_JOBS[id].tsid);
    const a = upkeepDirt(st, id);
    assert.deepEqual(upkeepDirt(street(UPKEEP_JOBS[id].tsid), id), a, `${id} is seeded`);
    assert.ok(a.length >= 8, `${id}: ${a.length} pieces`);
    for (const p of a) {
      assert.ok(decoNames.has(p.sprite), `${id}: ${p.sprite} is CC0 deco art`);
      assert.ok(p.clearAt > 0 && p.clearAt <= 1, `${id}: ${p.id} clears in the cleanup`);
      assert.equal(p.layer, 'middleground');
    }
    const big = a.filter((p) => /pizzabox|k04_box/.test(p.sprite)).length;
    assert.ok(big <= 2, `${id}: the big trash stays rare (${big})`);
  }
  assert.deepEqual(upkeepDirt(street('GCR3MQK9NPJ191K'), 'clean-s05'), [], 'no dirt on another street');
});

test('laying the dirt in: hidden as the cleanup passes each piece, replaced, and taken out', () => {
  const st = street('GCR3MQK9NPJ191K');
  const before = st.layers.find((l) => l.id === 'middleground').decos.length;
  const n = applyUpkeepDirt(st, 'clean-s01', 0);
  const mine = () => st.layers.find((l) => l.id === 'middleground').decos.filter((d) => String(d.id || '').startsWith(DIRT_PREFIX));
  assert.equal(mine().length, n);
  assert.ok(mine().every((d) => !d.hidden));
  applyUpkeepDirt(st, 'clean-s01', 0.5);
  const hidden = mine().filter((d) => d.hidden).length;
  assert.ok(hidden > 0 && hidden < n, `about half gone (${hidden} of ${n})`);
  applyUpkeepDirt(st, 'clean-s01', 1);
  assert.ok(mine().every((d) => d.hidden));
  applyUpkeepDirt(st, '', 0);
  assert.equal(st.layers.find((l) => l.id === 'middleground').decos.length, before, 'the street as it was');
});

test("a tower's three stages: ground, then walls, then moss, outside and in its lobby", () => {
  for (const u of Object.values(UPKEEP_TOWERS)) {
    const { id } = u;
    const front = upkeepDirt(street(u.tsid), id);
    const lobbyStreet = street(u.lobby);
    applyTowerLobbyLook(lobbyStreet, true);
    const lobby = upkeepDirt(lobbyStreet, id);
    for (const [where, pieces] of [['front', front], ['lobby', lobby]]) {
      for (let stage = 0; stage < 3; stage += 1) {
        const n = pieces.filter((p) => p.clearAt > stage / 3 && p.clearAt <= (stage + 1) / 3).length;
        assert.ok(n >= 3, `${id} ${where}: stage ${stage + 1} clears ${n} pieces`);
      }
      for (const p of pieces) assert.ok(decoNames.has(p.sprite), `${id} ${where}: ${p.sprite} is CC0 deco art`);
    }
    assert.ok(lobby.some((p) => p.layer === 'middleground') && lobby.some((p) => p.layer === 'T_apttower_hall'), 'floor on the walk line, walls in the hall');
    assert.deepEqual(upkeepForStreet(id, u.lobby)?.where, 'lobby');
  }
});

test('the featured line names a cleanup by its board', () => {
  assert.equal(featuredTitle({ kind: 'upkeep', jobId: 'clean-s01', label: 'Alpine Vista' }), 'Clean Up Alpine Vista');
  const src = readFileSync(join(ROOT, 'public/js/featured-project.js'), 'utf8');
  assert.match(src, /cleanup of \$\{p\.label\}/);
});
