/**
 * #1343: Mountain Climbing Track (climb-lab-feature.js) threw ReferenceError: CLIMB_TUNING is not
 * defined in onStreetEnter, causing game.js to fall back to Hechey Track.
 *
 * Run: node --test tests/climb-lab-1343.test.js
 */
import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { CLIMB_LAB_TSID, CLIMB_TUNING } from '../public/js/climb-lab.js?v=2383f756';
import { startClimbLab } from '../public/js/climb-lab-boot.js?v=9e397b11';
import { climbLabStreet } from '../public/js/climb-lab-street.js?v=f4b46efc';
import { climbLabFeature, climbLabFeatureState } from '../public/js/features/climb-lab-feature.js?v=17f0c5ee';
import { countItem } from '../public/js/inventory.js?v=222eac99';
import { fakePixi } from './fake-scene.js';

const root = join(import.meta.dirname, '..');
const DATA = JSON.parse(readFileSync(join(root, 'public/assets/lab/climb-lab.json'), 'utf8'));

function makeEngine() {
  const data = {};
  const targets = [];
  let packRefreshed = 0;
  return {
    streetTsid: CLIMB_LAB_TSID,
    PIXI: fakePixi,
    entityLayer: new fakePixi.Container(),
    inv: {},
    player: { x: 200, y: Number(DATA.height) + Number(DATA.groundY || 0), vx: 0, vy: 0, rotation: 0, onGround: true, scale: { x: 1, y: 1 } },
    setData: (k, v) => { data[k] = v; },
    refreshPack: () => { packRefreshed += 1; },
    register: (t) => { targets.push(t); return t; },
    unregister: (t) => { const i = targets.indexOf(t); if (i >= 0) targets.splice(i, 1); },
    toast: () => {},
    get data() { return data; },
    get targets() { return targets; },
    get packRefreshed() { return packRefreshed; },
  };
}

let lastEngine = null;
afterEach(() => {
  if (lastEngine) climbLabFeature.onStreetClear(lastEngine);
  climbLabFeatureState.on = false;
  lastEngine = null;
});

describe('#1343: climbLabFeature.onStreetEnter enters the Mountain Climbing Track cleanly', () => {
  it('does not throw ReferenceError and grants CLIMB_TUNING.novice.needs items', async () => {
    const prevPixi = globalThis.PIXI;
    globalThis.PIXI = fakePixi;
    try {
      const started = await startClimbLab('?climblab=novice&climbpanel=0', {
        mode: 'solo',
        fetchJson: async () => DATA,
      });
      assert.equal(started?.tsid, CLIMB_LAB_TSID);

      const street = climbLabStreet(DATA);
      const engine = makeEngine();
      lastEngine = engine;

      assert.doesNotThrow(() => climbLabFeature.onStreetEnter(street, engine));
      assert.equal(engine.data.climbLab, '1');
      assert.equal(engine.data.climbTier, 'novice');
      assert.ok(engine.packRefreshed >= 1, 'refreshPack called after granting starter gear');
      for (const id of CLIMB_TUNING.novice.needs) {
        assert.ok(countItem(engine.inv, id) >= 1, `novice starter item granted: ${id}`);
      }
      assert.ok(engine.targets.length >= 1, 'rock wall target registered');
    } finally {
      globalThis.PIXI = prevPixi;
    }
  });
});
