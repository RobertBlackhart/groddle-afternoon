/**
 * Verification for Resource Finder (Testers' Lab Beta, behind Lab-only feature flag):
 * - finder.json catalog parity & verified CC0 icons on disk
 * - Search ranking, item-to-source, made-not-found, and 1-typo fuzzy suggestions
 * - Real Otterlane distance ranking (Open / Being built / Unreachable)
 * - Strict Lab-only feature flag gating (off by default, requires Lab eligibility + flag)
 * - Testers' Lab Prototype Teleporter + Map + Route note + Item Info wiring
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { streetGraph } from '../public/js/street-graph.js?v=ff2ae4b9';
import {
  FINDER_FLAG_KEY,
  FINDER_HARVEST_KEY,
  FINDER_KIND_ORDER,
  FINDER_TEXT,
  finderEnabled,
  finderForItem,
  finderThingFromEvent,
  loadFinderHarvests,
  rankFinderStreets,
  recordFinderHarvest,
  searchFinder,
  setFinderFlag,
  streetHarvestStatus,
} from '../public/js/finder.js?v=3d067dca';
import { GAME_DAY_MS } from '../public/js/game-day.js?v=1da69ef4';
import { finderFeature } from '../public/js/features/finder-feature.js?v=9d1686eb';
import { TESTER_LAB_PROTOTYPES } from '../public/js/tester-lab.js?v=7a03cdbf';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
const catalog = JSON.parse(readFileSync(join(pub, 'assets/content/finder.json'), 'utf8'));
const idx = JSON.parse(readFileSync(join(pub, 'assets/streets/index.json'), 'utf8'));
const rawGraph = JSON.parse(readFileSync(join(pub, 'assets/content/signpost-graph.json'), 'utf8'));
const DASH = /[—–]/;

describe('Resource Finder catalog & pure rules', () => {
  it('ships finder.json with 294 Metal Rock streets in 24 regions, butterflies, jellisac_clump, and verified CC0 icons on disk', () => {
    const metal = catalog.things.find((t) => t.id === 'rock_metal_1');
    assert.ok(metal);
    assert.equal(metal.streets.length, 294);
    // #1392: Butterfly uses flyingButterflies (was 0 streets) and Jellisac yields jellisac_clump.
    const butterfly = catalog.things.find((t) => t.id === 'npc_butterfly');
    assert.ok(butterfly && butterfly.streets.length > 500, `expected >500 Butterfly streets, got ${butterfly?.streets?.length}`);
    const jellisac = catalog.things.find((t) => t.id === 'jellisac');
    assert.ok(jellisac && jellisac.streets.length > 0);
    // #1447: capped resource node counts match populationForStreet().resourceNodeClasses (e.g. Fjarcke = 14).
    const fjarcke = jellisac.streets.find(([tsid]) => tsid === 'GTJ12E6VSFQ1V4E');
    assert.deepEqual(fjarcke, ['GTJ12E6VSFQ1V4E', 14]);
    // #1455: Gentle Island / Bag Vendor excluded from finder.json.
    assert.equal(catalog.things.some((t) => t.id === 'vendor_bags'), false);
    assert.equal(jellisac.gives[0]?.id, 'jellisac_clump');
    assert.ok(catalog.items.jellisac_clump?.sources?.includes('jellisac'));
    assert.equal(catalog.items.jellisac_mound, undefined);
    for (const th of catalog.things) {
      assert.ok(th.streets.length > 0, `thing ${th.id} has 0 streets`);
      assert.ok(existsSync(join(pub, th.icon)), `missing icon ${th.icon} for ${th.id}`);
    }
    for (const m of Object.values(catalog.made)) {
      assert.ok(existsSync(join(pub, m.icon)), `missing made icon ${m.icon}`);
    }
  });

  it('lists all indexed resources grouped by kind on empty query, raises search cap, and deduplicates exact item+thing matches (#1392)', () => {
    const empty = searchFinder(catalog, '');
    assert.equal(empty.hits.length, catalog.things.length, 'empty query includes all indexed resources');
    for (const mustHave of ['jellisac', 'mortar_barnacle', 'rock_sparkly_1', 'npc_butterfly']) {
      assert.ok(empty.hits.some((h) => h.id === mustHave), `empty dropdown includes ${mustHave}`);
    }
    // Verify grouped kind ordering
    let lastRank = -1;
    for (const h of empty.hits) {
      const rank = FINDER_KIND_ORDER.indexOf(h.thing.kind);
      assert.ok(rank >= lastRank, `expected kind order non-decreasing at ${h.id} (${h.thing.kind})`);
      lastRank = rank;
    }

    // Typed query is not capped to 6
    const shrines = searchFinder(catalog, 'shrine');
    assert.ok(shrines.hits.length >= 11, `expected >=11 shrines, got ${shrines.hits.length}`);

    // Deduplicated exact item+thing matches: each thing.id appears at most once across thing + item hits
    for (const q of ['salmon', 'firefly', 'plank', 'metal rock', 'barnacle', 'ice', 'jellisac', 'jellisac clump', 'butterfly']) {
      const { hits } = searchFinder(catalog, q);
      assert.ok(hits.length > 0, `expected hits for "${q}"`);
      const nonMade = hits.filter((h) => h.type !== 'made').map((h) => h.thing?.id);
      assert.equal(new Set(nonMade).size, nonMade.length, `duplicate thing hits for "${q}": ${nonMade.join(', ')}`);
    }
  });

  it('inserts .rf-pin-layer before .map-you so finder pins never cover the red player star (#1392)', () => {
    const featSrc = readFileSync(join(pub, 'js/features/finder-feature.js'), 'utf8');
    assert.match(featSrc, /svg\.querySelector\('\.map-you'\)\s*\|\|\s*svg\.querySelector\('g\.map-hub-go'\)/);
    assert.match(featSrc, /svg\.insertBefore\(layer,\s*before\)/);
  });

  it('tracks per-street daily harvests and attaches Harvested today / Ready status badges (I511)', () => {
    assert.equal(finderThingFromEvent('nodes_mined:metal_rock'), 'rock_metal_1');
    assert.equal(finderThingFromEvent('rock_dullite_2:mine'), 'rock_dullite_1');
    assert.equal(finderThingFromEvent('trants_harvested:trant_fruit'), 'trant_fruit');
    assert.equal(finderThingFromEvent('completed_harvest:wood_tree'), 'wood_tree');
    assert.equal(finderThingFromEvent('jellisac:scoop'), 'jellisac');
    assert.equal(finderThingFromEvent('npc_butterfly:milk'), 'npc_butterfly');
    assert.equal(finderThingFromEvent('garden_harvest:tomato'), 'community_garden');
    assert.equal(finderThingFromEvent('movement:jumped'), null);

    const store = new Map();
    const storage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    };
    const now = Date.UTC(2026, 11, 15, 12, 0, 0);
    const otterlane = Object.entries(idx.streets).find(([, s]) => s.label === 'Otterlane')[0];
    const bmb = Object.entries(idx.streets).find(([, s]) => s.label === 'Blue Mountain Bore')[0];

    const h0 = loadFinderHarvests(now, storage);
    assert.equal(streetHarvestStatus(h0, bmb, 'rock_metal_1', { now }), 'ready');

    recordFinderHarvest(bmb, 'rock_metal_1', { now, storage });
    assert.ok(store.has(FINDER_HARVEST_KEY));
    const h1 = loadFinderHarvests(now, storage);
    assert.equal(streetHarvestStatus(h1, bmb, 'rock_metal_1', { now }), 'harvested');
    assert.equal(streetHarvestStatus(h1, bmb, 'rock_beryl_1', { now }), 'ready');

    // Resets automatically on the next game day
    const nextDay = now + GAME_DAY_MS + 1000;
    assert.equal(streetHarvestStatus(h1, bmb, 'rock_metal_1', { now: nextDay }), 'ready');
    const hNext = loadFinderHarvests(nextDay, storage);
    assert.deepEqual(hNext.streets, {});

    // rankFinderStreets populates harvestStatus for harvestable things and null for vendors
    const g = streetGraph(rawGraph, { closed: [] });
    const ranked = rankFinderStreets(catalog, 'rock_metal_1', { graph: g, fromTsid: otterlane, streetIndex: idx, harvests: h1, now });
    const bmbRow = ranked.open.find((r) => r.tsid === bmb);
    assert.equal(bmbRow?.harvestStatus, 'harvested');
    const otherRow = ranked.open.find((r) => r.tsid !== bmb);
    assert.equal(otherRow?.harvestStatus, 'ready');

    const vendorThing = catalog.things.find((t) => t.kind === 'Vendors');
    const vendorRanked = rankFinderStreets(catalog, vendorThing.id, { graph: g, fromTsid: otterlane, streetIndex: idx, harvests: h1, now });
    assert.equal(vendorRanked.open[0]?.harvestStatus, null);

    // finderFeature.onEvent records harvests on public streets and skips scenes
    const prevStorage = globalThis.localStorage;
    globalThis.localStorage = storage;
    try {
      store.clear();
      finderFeature.onEvent('jellisac:scoop', 1, { streetTsid: bmb, inScene: () => false });
      assert.equal(streetHarvestStatus(loadFinderHarvests(), bmb, 'jellisac'), 'harvested');
      finderFeature.onEvent('nodes_mined:beryl', 1, { streetTsid: bmb, inScene: () => true });
      assert.equal(streetHarvestStatus(loadFinderHarvests(), bmb, 'rock_beryl_1'), 'ready');
    } finally {
      globalThis.localStorage = prevStorage;
    }
  });

  it('searches things, yielded items, made-not-found, and 1-typo fuzzy suggestions', () => {
    const rMetal = searchFinder(catalog, 'metal rock');
    assert.equal(rMetal.hits[0]?.thing?.id, 'rock_metal_1');

    const rChunk = searchFinder(catalog, 'Chunk of Metal Rock');
    assert.equal(rChunk.hits[0]?.thing?.id, 'rock_metal_1');

    const rPlank = searchFinder(catalog, 'plank');
    assert.equal(rPlank.hits[0]?.thing?.id, 'wood_tree');

    const rMade = searchFinder(catalog, 'plain metal');
    assert.equal(rMade.hits[0]?.type, 'made');
    assert.equal(rMade.hits[0]?.thing?.id, 'rock_metal_1');

    const rTypo = searchFinder(catalog, 'metl');
    assert.equal(rTypo.hits.length, 0);
    assert.equal(rTypo.didYouMean?.id, 'rock_metal_1');
  });

  it('ranks Metal Rocks from Otterlane into Open vs Being built and resolves Item Info card lookup', () => {
    const otterlane = Object.entries(idx.streets).find(([, s]) => s.label === 'Otterlane')[0];
    const wickdoon = Object.entries(idx.streets).find(([, s]) => s.label === 'Wickdoon Mood')[0];
    const g = streetGraph(rawGraph, { closed: [wickdoon] });
    const ranked = rankFinderStreets(catalog, 'rock_metal_1', { graph: g, fromTsid: otterlane, streetIndex: idx });
    assert.equal(ranked.totalStreets, 294);
    assert.equal(ranked.totalRegions, 24);
    assert.equal(ranked.nearest?.label, 'Blue Mountain Bore');
    assert.equal(ranked.nearest?.hops, 4);
    assert.ok(ranked.building.some((r) => r.label === 'Wickdoon Mood'));

    const itemHit = finderForItem(catalog, 'metal_rock', { graph: g, fromTsid: otterlane, streetIndex: idx });
    assert.equal(itemHit?.thing?.id, 'rock_metal_1');
    assert.equal(itemHit?.nearest?.label, 'Blue Mountain Bore');
  });

  it('enforces Lab-only feature flag gating (OFF by default, never enabled for non-Lab online players)', () => {
    const store = new Map();
    const prev = globalThis.localStorage;
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    };
    const prevBoot = globalThis.GRODDLE_MP_BOOT;
    try {
      const plainOnline = { mode: 'multiplayer' };
      const testerOnline = { mode: 'multiplayer' };
      const soloQa = { mode: 'solo', param: (k) => (k === 'finder' ? '1' : '') };

      globalThis.GRODDLE_MP_BOOT = { testerLab: false, testerTier: 0, isAdmin: false };
      assert.equal(finderEnabled(plainOnline), false);

      globalThis.GRODDLE_MP_BOOT = { testerLab: true, testerTier: 1, isAdmin: false };
      assert.equal(finderEnabled(testerOnline), false, 'OFF by default even for testers');

      setFinderFlag(true);
      assert.equal(store.get(FINDER_FLAG_KEY), '1');

      globalThis.GRODDLE_MP_BOOT = { testerLab: false, testerTier: 0, isAdmin: false };
      assert.equal(finderEnabled(plainOnline), false, 'still OFF for non-Lab online players even with localStorage set');

      globalThis.GRODDLE_MP_BOOT = { testerLab: true, testerTier: 1, isAdmin: false };
      assert.equal(finderEnabled(testerOnline), true, 'ON for Lab-eligible tester once enabled');

      assert.equal(finderEnabled(soloQa), true, 'ON for explicit solo ?finder=1 QA');
      setFinderFlag(false);
      assert.equal(finderEnabled(testerOnline), false);
    } finally {
      globalThis.localStorage = prev;
      globalThis.GRODDLE_MP_BOOT = prevBoot;
    }
  });

  it('wires Testers Lab Prototype Teleporter, Map, route note, and Item Info cleanly with dash-free copy', () => {
    for (const [k, v] of Object.entries(FINDER_TEXT)) {
      if (typeof v === 'string') assert.doesNotMatch(v, DASH, `dash in FINDER_TEXT.${k}`);
    }
    assert.equal('readyTag' in FINDER_TEXT, false, '#1439: no misleading Ready tag');
    const foot = FINDER_TEXT.footer('Otterlane');
    assert.doesNotMatch(foot, DASH);
    assert.match(foot, /online streets are shared/);
    assert.ok(TESTER_LAB_PROTOTYPES.some((p) => p.id === 'resource-finder'));
    const labSrc = readFileSync(join(pub, 'js/features/tester-lab-feature.js'), 'utf8');
    assert.match(labSrc, /data-tlab-finder-toggle/);
    assert.match(labSrc, /data-tlab-launch-finder/);
    const idxSrc = readFileSync(join(pub, 'js/features/index.js'), 'utf8');
    assert.match(idxSrc, /finderFeature/);
    const itemSrc = readFileSync(join(pub, 'js/ui/item-info-window.js'), 'utf8');
    assert.match(itemSrc, /item-info-finder/);
    const routeSrc = readFileSync(join(pub, 'js/features/map-routes-feature.js'), 'utf8');
    assert.match(routeSrc, /findNote/);
  });
});
