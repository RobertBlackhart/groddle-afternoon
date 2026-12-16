/**
 * H4: Rube Lure F5 Reload Loop regression test.
 * When a summoned Rube spawns and clears state.lureActive = false, rube-feature.js must
 * immediately persist (engine.save + saveStore.flush) so pressing F5 after Offer 5/5 cannot
 * reload lureActive: true and respawn a free summoned Rube.
 *
 * Run: node --test tests/rube-lure-reload-h4.test.js
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rubeFeature } from '../public/js/features/rube-feature.js?fresh=h4';

const root = join(import.meta.dirname, '..');

function makePixi() {
  class Rectangle {
    constructor(x, y, width, height) { this.x = x; this.y = y; this.width = width; this.height = height; }
  }
  class ImageSource {
    constructor(opts = {}) { Object.assign(this, opts); this.destroyed = false; }
  }
  class Texture {
    constructor(opts = {}) {
      this.source = opts.source || new ImageSource();
      this.frame = opts.frame || new Rectangle(0, 0, 1, 1);
      this.label = opts.label || '';
      this.destroyed = false;
    }
  }
  class AnimatedSprite {
    constructor(textures = []) {
      this.textures = textures;
      this.texture = textures[0] || new Texture();
      this.x = 0;
      this.y = 0;
      this.zIndex = 0;
      this.visible = true;
      this.loop = false;
      this.animationSpeed = 1;
      this.destroyed = false;
      this.anchor = { x: 0, y: 0, set(x, y = x) { this.x = x; this.y = y; } };
      this.scale = { x: 1, y: 1, set(x, y = x) { this.x = x; this.y = y; } };
      this.parent = null;
    }
    gotoAndPlay() {}
    destroy() { this.destroyed = true; }
  }
  class Container {
    constructor() { this.children = []; }
    addChild(c) { c.parent = this; this.children.push(c); return c; }
  }
  return { Rectangle, ImageSource, Texture, AnimatedSprite, Container };
}

describe('H4 Rube Lure F5 Reload Loop', () => {
  it('calls engine.save immediately when summoned Rube spawns and clears lureActive', async () => {
    const prevPixi = globalThis.PIXI;
    const prevFetch = globalThis.fetch;
    const PIXI = makePixi();
    globalThis.PIXI = PIXI;
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ items: { cherry: { baseCost: 5, art: true, name: 'Cherry', plural: 'Cherries' } } }),
    });

    const saveCalls = [];
    const data = {};
    const targets = [];
    const engine = {
      PIXI,
      entityLayer: new PIXI.Container(),
      streetTsid: 'GLI2V0UN7RD1T2J',
      street: { hubId: '58' },
      worldW: 2000,
      platforms: [{ x1: 0, y1: 600, x2: 2000, y2: 600 }],
      player: { x: 600, y: 600 },
      pc: { level: 10, imaginationUpgrades: [] },
      inv: { essence_of_rubeweed: 1, cherry: 5 },
      transientInstance: () => false,
      homeContext: () => ({ inHome: false }),
      register(t) { targets.push(t); return t; },
      unregister(t) { const i = targets.indexOf(t); if (i >= 0) targets.splice(i, 1); },
      playSound() {},
      playSoundLoop() { return { stop() {} }; },
      pushActivity() {},
      toast() {},
      refreshPack() {},
      setData(k, v) { data[k] = v; },
      save(opts) {
        const snap = rubeFeature.save();
        saveCalls.push({ opts, lureActive: snap.lureActive });
      },
    };

    try {
      rubeFeature.restore({});
      // 1. Imbibe Essence of Rubeweed -> sets lureActive = true and loads catalog
      assert.equal(rubeFeature.runPackVerb('essence_of_rubeweed', 'imbibe', engine), true);
      assert.equal(rubeFeature._state().state.lureActive, true);
      await new Promise((r) => setTimeout(r, 10));

      const savesAfterImbibe = saveCalls.length;
      assert.equal(savesAfterImbibe, 1, 'imbibe saves once with lureActive=true');
      assert.equal(saveCalls[0].lureActive, true);

      // 2. Next lure tick spawns summoned Rube -> clears lureActive AND immediately persists
      rubeFeature.onTick(16, Date.now() + 10_000, engine);
      assert.ok(rubeFeature._state().rube, 'summoned Rube spawned');
      assert.equal(rubeFeature._state().state.lureActive, false, 'lureActive cleared on spawn');
      assert.equal(saveCalls.length, savesAfterImbibe + 1, 'engine.save called immediately when lureActive becomes false');
      assert.equal(saveCalls[saveCalls.length - 1].lureActive, false, 'saved slice persists lureActive=false');
      assert.equal(saveCalls[saveCalls.length - 1].opts?.flush, true, 'requests immediate flush');
      assert.equal(data.rubeLure, 'used', 'canvas state reflects lure used');

      // 3. Also verify source flushes multiplayer saveStore
      const src = readFileSync(join(root, 'public/js/features/rube-feature.js'), 'utf8');
      assert.match(src, /state\.lureActive = false;[\s\S]{0,200}engine\.save\?\.\(\{ flush: true \}\);[\s\S]{0,120}saveStore\?\.flush\?\.\(\)/);
    } finally {
      rubeFeature.onStreetClear(engine);
      rubeFeature.restore({});
      globalThis.PIXI = prevPixi;
      globalThis.fetch = prevFetch;
    }
  });
});
