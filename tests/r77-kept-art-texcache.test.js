/**
 * R77 (#1284's siblings, lane texcache): art a module keeps in a cache of its own must not keep a
 * failed first load for the session. #1284 (a yard Patch drawn on nothing all day) was fixed in
 * patches-feature; the same shape stood in the /code laptop's pictures (code-mode-feature loadArt), the
 * apartment marks (apartment-tower-look MARKS), the playing decos' timelines and strips (deco-anim,
 * deco-vector), the look portraits (game.js lookPortraits), the upgrade reveal's art measure
 * (img-reveal measureArt), the Snap filter thumbnail (snaps-feature) and the street extensions' index
 * (street-ext). They now share js/late-art.js createKeptCache (js/textures.js createKeptTextures for
 * pictures): a failure is not kept, the next ask after a wait asks again, and a caller drawn without
 * its art hears it land.
 *
 * - the scan: no cache in public/js or game.js keeps a failure (`cache.set(k, load().catch(() => null))`,
 *   `slot ||= load().catch(() => null)`, a whole set kept from `Promise.all` of null-on-failure loads);
 * - createKeptCache itself: no failure kept, its waits, whenArrives and its own asks;
 * - the laptop: its pictures fail their first load, then land, and the lid is drawn;
 * - an apartment mark: its decos fail first, then land, and the mark gets its picture;
 * - a playing deco: its timeline fetch fails first, then lands, and the strip plays.
 * Run: node --test tests/r77-kept-art-texcache.test.js
 */
import { after, before, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';

import * as T from '../public/js/textures.js?v=3876d3b4';
import { createKeptCache, KEPT_ART_WAITS_MS } from '../public/js/late-art.js?v=7bbbeb5f';
import { CODE_ART, CODE_FX } from '../public/js/code-mode.js?v=247e578b';
import { codeModeFeature, _resetCodeMode } from '../public/js/features/code-mode-feature.js?v=3fb7ea21';
import { towerMark } from '../public/js/apartment-tower-look.js?v=85760879';
import { attachAnim } from '../public/js/deco-anim.js?v=fc107d1a';
import { Display, fakePixi } from './fake-scene.js';

const flush = async (n = 16) => {
  for (let i = 0; i < n; i += 1) await new Promise((r) => setImmediate(r));
};

/* ------------------------------------------------------------------ */
/* createKeptCache                                                     */
/* ------------------------------------------------------------------ */

describe('js/late-art.js createKeptCache', () => {
  it('keeps what lands, never a failure, and waits before asking again', async () => {
    let clock = 0;
    const answers = [null, Promise.reject(new Error('dropped')), 'art'];
    let asks = 0;
    const cache = createKeptCache(() => answers[asks++], { now: () => clock, later: () => null });
    assert.equal(await cache.get('k'), null, 'a null answer is a failure');
    assert.equal(cache.misses('k'), 1);
    assert.equal(await cache.get('k'), null, 'within the wait: not asked');
    assert.equal(asks, 1);
    clock += KEPT_ART_WAITS_MS[0];
    assert.equal(await cache.get('k'), null, 'a rejection is a failure too');
    assert.equal(asks, 2);
    clock += KEPT_ART_WAITS_MS[0];
    assert.equal(await cache.get('k'), null, 'the second wait is longer');
    clock += KEPT_ART_WAITS_MS[1];
    assert.equal(await cache.get('k'), 'art');
    assert.equal(await cache.get('k'), 'art');
    assert.equal(asks, 3, 'kept once in');
    assert.equal(cache.misses('k'), 0);
  });

  it('whenArrives: the cache asks again by itself while someone waits, and stops for the gone', async () => {
    let clock = 0;
    const timers = [];
    let ok = false;
    const cache = createKeptCache(() => (ok ? 'art' : null), { now: () => clock, later: (fn, ms) => timers.push({ fn, ms }) });
    assert.equal(await cache.get('k'), null);
    assert.equal(timers.length, 0, 'nobody waits: no ask of its own');
    let got = null;
    let alive = true;
    cache.whenArrives('k', (v) => (got = v), { alive: () => alive });
    assert.deepEqual(timers.map((t) => t.ms), [KEPT_ART_WAITS_MS[0]]);
    clock += timers[0].ms;
    timers.shift().fn();
    await flush();
    assert.equal(got, null, 'still failing');
    assert.deepEqual(timers.map((t) => t.ms), [KEPT_ART_WAITS_MS[1]]);
    ok = true;
    clock += timers[0].ms;
    timers.shift().fn();
    await flush();
    assert.equal(got, 'art', 'landed and heard');
    // A waiter whose sprite is gone is dropped, and no ask is made for it alone.
    const other = createKeptCache(() => null, { now: () => clock, later: (fn, ms) => timers.push({ fn, ms }) });
    await other.get('k');
    other.whenArrives('k', () => assert.fail('gone'), { alive: () => alive });
    alive = false;
    clock += timers[0].ms;
    const was = timers.shift();
    const before = other.misses('k');
    was.fn();
    await flush();
    assert.equal(other.misses('k'), before, 'not asked again for a gone waiter');
  });

  it('a late landing (a picture\'s own retry) fills the cache', async () => {
    let landedBy = null;
    const cache = createKeptCache((key, landed) => {
      landedBy = landed;
      return null;
    }, { later: () => null });
    assert.equal(await cache.get('k'), null);
    let heard = null;
    cache.whenArrives('k', (v) => (heard = v));
    landedBy('late art');
    assert.equal(heard, 'late art');
    assert.equal(cache.peek('k'), 'late art');
  });
});

/* ------------------------------------------------------------------ */
/* Behaviour: a fake Pixi whose first request for each file fails       */
/* ------------------------------------------------------------------ */

class Emitter {
  constructor() { this.handlers = new Map(); }
  on(ev, fn, ctx) { (this.handlers.get(ev) || this.handlers.set(ev, []).get(ev)).push([fn, ctx]); return this; }
  off(ev, fn) { this.handlers.set(ev, (this.handlers.get(ev) || []).filter(([f]) => f !== fn)); return this; }
  emit(ev, ...a) { for (const [fn, ctx] of [...(this.handlers.get(ev) || [])]) fn.apply(ctx, a); return this; }
}
let uid = 0;
class ImageSource extends Emitter {
  constructor({ resource, label, resolution = 1 }) {
    super();
    Object.assign(this, { uid: ++uid, resource, label, resolution, width: 1, height: 1, pixelWidth: 1, pixelHeight: 1 });
  }
  resize(w, h, res) { const c = w !== this.width; Object.assign(this, { width: w, height: h, resolution: res, pixelWidth: w * res, pixelHeight: h * res }); if (c) this.emit('resize', this); return c; }
  update() {}
}
class Texture { constructor({ source, label, dynamic, frame } = {}) { Object.assign(this, { source, label, dynamic, frame }); } }
Texture.EMPTY = new Texture({ label: 'EMPTY' });
Texture.from = (canvas) => new Texture({ source: canvas, label: 'canvas' });
class Rectangle { constructor(x, y, width, height) { Object.assign(this, { x, y, width, height }); } }

/** The first request for each of these files fails (a dropped request on a phone); later ones load. */
const failFirst = new Set();
const asked = [];
const bare = (url) => String(url).replace(/[?&]retry=\d+$/, '');
class FakeImage {
  set src(url) {
    this._src = url;
    if (!url) return;
    asked.push(bare(url));
    const file = bare(url);
    if (failFirst.has(file)) {
      failFirst.delete(file);
      setImmediate(() => this.onerror?.(new Error('dropped')));
      return;
    }
    setImmediate(() => { this.naturalWidth = 120; this.naturalHeight = 90; this.width = 120; this.height = 90; this.onload?.(); });
  }
  get src() { return this._src; }
  decode() { return Promise.resolve(); }
}

const saved = {};
before(() => {
  for (const k of ['PIXI', 'Image', 'document', 'fetch']) saved[k] = globalThis[k];
  globalThis.PIXI = { ImageSource, Texture, Rectangle, Sprite: Display, Container: Display };
  globalThis.Image = FakeImage;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(0) }) }) }) };
});
after(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete globalThis[k];
    else globalThis[k] = v;
  }
});

describe('the laptop (/code): its pictures fail their first load', () => {
  it('the lid is drawn once they land, opened after its time', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 9_000_000 });
    _resetCodeMode();
    try {
      const files = [CODE_ART.laptopOpen, CODE_ART.laptopClosed, CODE_ART.bug, ...CODE_ART.glyphs].map((f) => `${CODE_ART.dir}${f}`);
      for (const f of files) failFirst.add(T.routeUrl(f));
      globalThis.location = { hostname: 'groddle.localhost' };
      const seats = { now: null };
      const player = Object.assign(new Display(), { x: 400, y: 600, facing: 'right', zIndex: 50 });
      const engine = {
        mode: 'solo', started: true, PIXI: { ...fakePixi, Container: Display, Graphics: Display, Sprite: Display, Texture },
        player, entityLayer: new Display(),
        param: (k) => (k === 'teamlook' ? '1' : null),
        setData() {},
        toast() {},
        seatPlayer: (at) => ((seats.now = { ...at, since: 1 }), true),
        standPlayer: () => ((seats.now = null), true),
        playerSeat: () => (seats.now ? { ...seats.now } : null),
        seatBody: () => ({ onGround: true, climbing: false, water: false, moving: false, acting: false }),
        query: () => null,
      };
      assert.equal(codeModeFeature.codeCommand(engine).ok, true);
      codeModeFeature.onTick(16, 0, engine);
      await flush();
      codeModeFeature.onTick(16, 16, engine);
      const laptop = engine.entityLayer.children.find((c) => c.label === 'code-laptop');
      assert.ok(laptop, 'the laptop view is up');
      const lid = laptop.children[1];
      assert.ok(!(lid.texture?.source instanceof ImageSource) || !T.isLoaded(lid.texture), 'its pictures failed: no lid yet');
      // The pictures ask again by themselves (textures.js keepRetrying) and land.
      mock.timers.tick(T.RETRY_WAIT_MS[0]);
      await flush();
      for (let t = 32; t < 32 + 4 * 16; t += 16) {
        codeModeFeature.onTick(16, t, engine);
        await flush();
      }
      assert.ok(T.isLoaded(lid.texture), 'the closed lid is drawn');
      assert.equal(T.askedUrl(lid.texture), `${CODE_ART.dir}${CODE_ART.laptopClosed}`);
      for (let t = 0; t < CODE_FX.openMs + 50; t += 16) codeModeFeature.onTick(16, 200 + t, engine);
      assert.equal(T.askedUrl(lid.texture), `${CODE_ART.dir}${CODE_ART.laptopOpen}`, 'and opened');
    } finally {
      _resetCodeMode();
      delete globalThis.location;
      mock.timers.reset();
    }
  });
});

describe('an apartment mark: its decos fail their first load', () => {
  it('the mark gets its picture when the decos land', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 10_000_000 });
    try {
      asked.length = 0;
      const PIXI = { Container: Display, Sprite: Display, Texture };
      // Every deco of the tower fails its first request.
      const probe = towerMark(PIXI, 'gregarious', { h: 41, res: 2 });
      await flush();
      const files = [...new Set(asked)];
      assert.ok(files.length >= 3, 'the tower is drawn from its decos');
      assert.equal(probe.children.length, 1, 'with nothing failing, the mark is drawn');
      for (const f of files) failFirst.add(f);
      const mark = towerMark(PIXI, 'gregarious', { h: 43, res: 2 });
      await flush();
      assert.equal(mark.children.length, 0, 'its decos failed: no picture yet');
      // The kept cache asks again by itself after its first wait, for the mark still on the street.
      mock.timers.tick(KEPT_ART_WAITS_MS[0]);
      await flush();
      assert.equal(mark.children.length, 1, 'drawn when the decos landed');
      // The next mark of that size is drawn from the kept canvas at once.
      const again = towerMark(PIXI, 'gregarious', { h: 43, res: 2 });
      await flush();
      assert.equal(again.children.length, 1);
    } finally {
      mock.timers.reset();
    }
  });
});

describe('a playing deco: its timeline fails its first fetch', () => {
  it('the strip plays when the timeline lands', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 11_000_000 });
    const base = 'assets/decos/animated/';
    const name = 'r77_texcache_deco';
    let fetches = 0;
    globalThis.fetch = async (url) => {
      assert.equal(String(url), `${base}${name}.json`);
      fetches += 1;
      if (fetches === 1) throw new TypeError('Failed to fetch');
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        body: null,
        json: async () => ({ size: [60, 40], seq: [0, 1], frames: 2, loopFrom: 0, strips: [{ density: 1, res: 1, file: `${name}.webp`, rects: [[0, 0, 60, 40, 0, 0], [60, 0, 60, 40, 0, 0]] }] }),
      };
    };
    try {
      const spr = new Display();
      const anim = attachAnim(globalThis.PIXI, spr, name, { clock: 0, base });
      await flush();
      assert.equal(fetches, 1);
      assert.equal(anim.ready, false, 'its timeline failed: the still shows');
      mock.timers.tick(KEPT_ART_WAITS_MS[0]);
      await flush(30);
      assert.equal(fetches, 2, 'asked again by itself after its wait');
      assert.equal(anim.ready, true, 'the strip is in');
      assert.equal(spr.textures?.length, 2, 'and the deco plays its loop');
    } finally {
      globalThis.fetch = saved.fetch;
      mock.timers.reset();
    }
  });
});
