// #1567 (Dr Flavius; Austin 2026-12-19, Explainer dec-19-afternoon-check call 3, option A): the roads of
// Ur (/world/) carry the secret ways Glitch's own map never drew (the walk-in teleporters, the doors that
// pick a street at random, the Stoot crawlspace) as their own list, apart from the roads, and the page
// draws them only with its "Secret ways" switch on, off by default, kept in localStorage.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findRoute, randomWalk, seeded, worldGraph } from '../public/world/world-core.js?v=3de93652';

const pub = join(import.meta.dirname, '..', 'public');
const data = JSON.parse(readFileSync(join(pub, 'world/data.json'), 'utf8'));
const html = readFileSync(join(pub, 'world/index.html'), 'utf8');
const js = readFileSync(join(pub, 'world/world.js'), 'utf8');
const css = readFileSync(join(pub, 'world/world.css'), 'utf8');
const idx = (name) => data.streets.findIndex((s) => s[1] === name);
const has = (from, to, kind) => data.secret.some((w) => w[0] === idx(from) && w[1] === idx(to) && w[2] === kind);

describe('world secret ways data (#1567)', () => {
  it('lists 15 teleporters, 45 random doors and the crawlspace both ways, as counted', () => {
    const n = (k) => data.secret.filter((w) => w[2] === k).length;
    assert.equal(n('teleporter'), 15);
    assert.equal(n('random'), 45);
    assert.equal(n('crawlspace'), 2);
    assert.equal(data.counts.secretTeleporters, 15);
    assert.equal(data.counts.secretRandomDoors, 45);
    assert.equal(data.counts.secretCrawlspace, 2);
    assert.equal(data.secret.length, 62);
  });

  it('names real streets, never a street to itself, never a way a signpost or door already gives', () => {
    const seen = new Set();
    for (const [a, b, kind, key] of data.secret) {
      assert.ok(Number.isInteger(a) && a >= 0 && a < data.streets.length);
      assert.ok(Number.isInteger(b) && b >= 0 && b < data.streets.length);
      assert.notEqual(a, b);
      assert.ok(['teleporter', 'random', 'crawlspace'].includes(kind), kind);
      assert.ok(!data.roads[a].includes(b), `${data.streets[a][1]} > ${data.streets[b][1]} is already a road`);
      assert.ok(!seen.has(`${a}>${b}`));
      seen.add(`${a}>${b}`);
      if (key !== undefined) assert.ok(kind === 'random' && key >= 1 && key <= 5, `${kind} key ${key}`);
    }
  });

  it('has the ways players know', () => {
    assert.ok(has('Mezzanine', 'unnnn', 'crawlspace'));
    assert.ok(has('unnnn', 'Mezzanine', 'crawlspace'));
    assert.ok(has('Goorsh Gam', 'The lost floor', 'teleporter'));
    assert.ok(has('Koulato Cluster', 'Ruta Asuncion', 'teleporter'));
    assert.ok(has('Northwest Passage', 'Wintry Place', 'teleporter'));
    assert.ok(has('Hauki Seeks Manor Basement', 'Purplysa', 'random'));
    assert.ok(has('Purplysa', 'Gregarious Towers Basement', 'random'));
    // The basements' doors are locked (keys 1-5); the puzzles' exits are not.
    const keys = new Set(data.secret.filter((w) => w[2] === 'random' && /Basement$/.test(data.streets[w[0]][1])).map((w) => w[3]));
    assert.deepEqual([...keys].sort(), [1, 2, 3, 4, 5]);
    // Amberlyza's door is hidden (drawn by no one), so it is not a way out.
    assert.ok(!data.secret.some((w) => data.streets[w[0]][1] === 'Amberlyza'));
  });

  it('stays out of routes and random walks: the graph is the roads alone', () => {
    const g = worldGraph(data);
    assert.equal(g.out.reduce((n, l) => n + l.length, 0), data.counts.roads);
    const mezz = idx('Mezzanine');
    const r = findRoute(g, mezz, idx('unnnn'));
    if (r) for (let k = 1; k < r.path.length; k++) assert.ok(r.ride[k] || g.out[r.path[k - 1]].includes(r.path[k]));
    const walk = randomWalk(g, mezz, 40, { rnd: seeded(3) });
    for (let k = 1; k < walk.length; k++) assert.ok(g.out[walk[k - 1]].includes(walk[k]));
  });
});

describe('world secret ways switch (#1567)', () => {
  it('is a switch on the page, off by default', () => {
    const tag = /<input[^>]*id="wr-secret"[^>]*>/.exec(html)?.[0];
    assert.ok(tag, 'no #wr-secret');
    assert.match(tag, /type="checkbox"/);
    assert.match(tag, /role="switch"/);
    assert.doesNotMatch(tag, /checked/);
    assert.match(html, /Secret ways/);
  });
  it('is drawn only when on, in its own colour, and remembered', () => {
    assert.match(js, /if \(secretOn\) drawSecret\(t\)/);
    assert.match(js, /localStorage\.getItem\(SECRET_KEY\) === '1'/);
    assert.match(js, /const SECRET_KEY = 'groddle-world-secret'/);
    assert.match(js, /colours\.secret/);
    assert.equal((css.match(/--secret:/g) || []).length, 3, 'light, dark by preference and dark by choice');
  });
  it('has no em or en dashes in what players read', () => {
    assert.doesNotMatch(html, /[–—]/);
    assert.doesNotMatch(js, /[–—]/);
  });
});
