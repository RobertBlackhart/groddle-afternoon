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
  FINDER_TEXT,
  finderEnabled,
  finderForItem,
  rankFinderStreets,
  searchFinder,
  setFinderFlag,
} from '../public/js/finder.js?v=4db184a8';
import { TESTER_LAB_PROTOTYPES } from '../public/js/tester-lab.js?v=46a396d3';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
const catalog = JSON.parse(readFileSync(join(pub, 'assets/content/finder.json'), 'utf8'));
const idx = JSON.parse(readFileSync(join(pub, 'assets/streets/index.json'), 'utf8'));
const rawGraph = JSON.parse(readFileSync(join(pub, 'assets/content/signpost-graph.json'), 'utf8'));
const DASH = /[—–]/;

describe('Resource Finder catalog & pure rules', () => {
  it('ships finder.json with 294 Metal Rock streets in 24 regions and verified CC0 icons on disk', () => {
    const metal = catalog.things.find((t) => t.id === 'rock_metal_1');
    assert.ok(metal);
    assert.equal(metal.streets.length, 294);
    for (const th of catalog.things) {
      assert.ok(existsSync(join(pub, th.icon)), `missing icon ${th.icon} for ${th.id}`);
    }
    for (const m of Object.values(catalog.made)) {
      assert.ok(existsSync(join(pub, m.icon)), `missing made icon ${m.icon}`);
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
