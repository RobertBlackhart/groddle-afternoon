// The roads of Ur (/world/, Austin 2026-12-18): tools/world-map/build.mjs keeps public/world/data.json
// current, its streets are the Encyclopedia's, and public/world/world-core.js finds routes and walks
// only along real roads.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BOARD_STREETS, FLAG, findRoute, findStreets, randomWalk, seeded, worldGraph } from '../public/world/world-core.js?v=3de93652';

const root = join(import.meta.dirname, '..');
const pub = join(root, 'public');
const data = JSON.parse(readFileSync(join(pub, 'world/data.json'), 'utf8'));
const graph = worldGraph(data);
const byName = (name) => data.streets.findIndex((s) => s[1] === name);

describe('world routes data', () => {
  it('is current (node tools/world-map/build.mjs --check)', () => {
    const run = spawnSync(process.execPath, ['tools/world-map/build.mjs', '--check'], { cwd: root, encoding: 'utf8', timeout: 120000 });
    assert.equal(run.status, 0, run.stderr || run.stdout);
  });

  it('has exactly the Encyclopedia map\'s streets, each linking a page that exists', () => {
    const ency = JSON.parse(readFileSync(join(pub, 'encyclopedia/map/streets.json'), 'utf8'));
    assert.deepEqual(new Set(data.streets.map((s) => s[0])), new Set(ency.streets.map((s) => s[0])));
    assert.equal(data.counts.streets, data.streets.length);
    for (const [slug, , , , , , , flags] of data.streets) {
      if (flags & FLAG.page) assert.ok(existsSync(join(pub, 'encyclopedia/streets', slug, 'index.html')), slug);
    }
  });

  it('places every region, and every road and subway stop names a real street', () => {
    assert.equal(data.regions.length, data.counts.regions);
    for (const r of data.regions) {
      assert.equal(r.at.length, 3, r.name);
      assert.ok(r.at.every(Number.isFinite), r.name);
      if (r.thumb) assert.ok(existsSync(join(pub, r.thumb)), r.thumb);
    }
    assert.equal(data.roads.length, data.streets.length);
    let n = 0;
    for (const [i, list] of data.roads.entries()) for (const j of list) { assert.ok(j >= 0 && j < data.streets.length && j !== i); n++; }
    assert.equal(n, data.counts.roads);
    assert.equal(data.subway.stations.length, data.counts.stations);
    for (const st of data.subway.stations) { assert.ok(Number.isInteger(st.street)); assert.ok(Number.isInteger(st.surface)); }
    // Close-up paintings: the game's own region map art (js/hub-map-backgrounds.js), both sizes on disk.
    const withArt = data.regions.filter((r) => r.bg);
    assert.ok(withArt.length >= 40, `only ${withArt.length} regions have a close-up painting`);
    for (const r of withArt) {
      assert.match(r.bg[0], /^assets\/maps\/art\/bg\/[a-z0-9]+\.webp$/, r.name);
      assert.equal(r.bg[1], r.bg[0].replace('.webp', '@2x.webp'), r.name);
      for (const f of r.bg) assert.ok(existsSync(join(pub, f)), f);
    }
    assert.equal(data.world.hubW, 760);
    assert.equal(data.world.hubH, 460);
    const under = data.regions.filter((r) => r.where === 'under').map((r) => r.name).sort();
    assert.deepEqual(under, ['Ilmenskie Caverns', 'Ilmenskie Deeps']);
  });
});

describe('world routes rules', () => {
  const walksRoads = (path, ride = []) => {
    for (let k = 1; k < path.length; k++) {
      if (ride[k]) assert.ok(graph.platforms.includes(path[k - 1]) && graph.platforms.includes(path[k]), `ride ${k}`);
      else assert.ok(graph.out[path[k - 1]].includes(path[k]), `${data.streets[path[k - 1]][1]} does not lead to ${data.streets[path[k]][1]}`);
    }
  };

  it('finds the fewest streets along signposts and doors', () => {
    const a = byName('Hechey Track');
    const b = byName('Akalet Moves');
    const r = findRoute(graph, a, b);
    assert.ok(r);
    assert.equal(r.path[0], a);
    assert.equal(r.path.at(-1), b);
    assert.equal(r.walked, r.path.length - 1);
    walksRoads(r.path, r.ride);
    // No shorter walk exists: a plain breadth-first search agrees.
    const dist = new Map([[a, 0]]);
    const q = [a];
    while (q.length) { const x = q.shift(); for (const y of graph.out[x]) if (!dist.has(y) && !graph.keyed.has(`${x}>${y}`)) { dist.set(y, dist.get(x) + 1); q.push(y); } }
    assert.equal(r.walked, dist.get(b));
  });

  it('rides the subway only when the ride beats the walk', () => {
    const a = byName('Gregarious Grange');
    const b = byName('Akalet Moves');
    const walk = findRoute(graph, a, b);
    const ride = findRoute(graph, a, b, { subway: true });
    walksRoads(ride.path, ride.ride);
    const cost = (r) => r.walked + r.ride.filter(Boolean).length * BOARD_STREETS + r.stops;
    assert.ok(cost(ride) <= walk.walked);
    if (ride.stops) assert.ok(cost(ride) < walk.walked);
  });

  it('says no way when nothing leads there, and you are there when from is to', () => {
    const lonely = data.streets.findIndex((s, i) => !data.roads.some((list) => list.includes(i)));
    if (lonely >= 0) assert.equal(findRoute(graph, byName('Hechey Track'), lonely), null);
    assert.deepEqual(findRoute(graph, 5, 5).path, [5]);
  });

  it('walks at random only along roads, the same walk for the same seed', () => {
    const start = byName('Hechey Track');
    const regionOf = (i) => data.streets[i][2];
    const one = randomWalk(graph, start, 30, { rnd: seeded(7), regionOf });
    const two = randomWalk(graph, start, 30, { rnd: seeded(7), regionOf });
    assert.deepEqual(one, two);
    assert.ok(one.length > 10);
    walksRoads(one);
    for (let k = 1; k < one.length; k++) assert.ok(!graph.keyed.has(`${one[k - 1]}>${one[k]}`));
  });

  it('finds streets by any part of their names', () => {
    const hits = findStreets(data, 'hechey');
    assert.equal(data.streets[hits[0]][1], 'Hechey Track');
    assert.deepEqual(findStreets(data, '   '), []);
  });
});

describe('world routes page', () => {
  const html = readFileSync(join(pub, 'world/index.html'), 'utf8');
  const js = readFileSync(join(pub, 'world/world.js'), 'utf8');
  it('loads nothing from another site', () => {
    assert.doesNotMatch(html, /(src|href)="(https?:)?\/\//);
    assert.doesNotMatch(js, /https?:\/\//);
    assert.deepEqual([...js.matchAll(/^import .* from '([^']+)'/gm)].map((m) => m[1].replace(/\?v=.*/, '')), ['./world-core.js']);
  });
  it('loads a region\'s full painting only up close, and lets go of it again', () => {
    // The far view and the first paint use the thumbnails; the paintings come from closeArt, with a cap.
    assert.match(js, /function closeArt\(/);
    assert.match(js, /function planArt\(/);
    assert.match(js, /r\.w \* cam\.k \* dpr < 300/);
    assert.match(js, /ART_CAP/);
    assert.match(js, /function sweepArt\(/);
    assert.match(js, /releaseArt/);
    assert.doesNotMatch(js, /picture\(ROOT \+ r\.bg/);
  });
  it('has no em or en dashes in what players read', () => {
    for (const [name, text] of [['index.html', html], ['world.js', js], ['world-core.js', readFileSync(join(pub, 'world/world-core.js'), 'utf8')]]) {
      assert.doesNotMatch(text, /[–—]/, name);
    }
  });
});
