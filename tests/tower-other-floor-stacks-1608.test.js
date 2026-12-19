/**
 * Report #1608: online, a stack picked up on an upper floor of my Tower still drew on that floor when
 * seen from the floor under it (homes-feature towerUpstairsLayer -> floorShotContainer -> the
 * homeShotDrops query). That query answered from drops-mp-feature's shotRows, the site's list of my
 * floors read only before a whole-home picture (prepareShot: the profile's Tower picture, a snap), so
 * it kept a stack the realtime server had since given to me. Drawing only: the layer is never a
 * target, and the stack was gone from the server, the site and the floor itself.
 *
 * Now the floor I stood on is answered from what the realtime server told me there: live while I am
 * still on it, and as I left it once I am gone (until the next read of the site's list).
 *
 * Run: node --test tests/tower-other-floor-stacks-1608.test.js
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { dropsMpFeature } from '../public/js/features/drops-mp-feature.js?fresh=r1608';

const ME = 7;
const op = (n) => `drop-${String(n).padStart(16, '0')}`;
const siteRow = (n, street, x, c = 'swf', count = 1) => ({ id: op(n), by: ME, name: 'Ada', street, x, y: 600, c, n: count, at: 1 });
const liveRow = (n, x, c = 'swf', count = 1) => ({ id: op(n), by: { id: ME, name: 'Ada' }, x, y: 600, c, n: count, at: 1 });

describe('#1608 a floor of my Tower seen from another floor draws what lies there now', () => {
  const saved = {};
  const handlers = new Map();
  let site = [];
  const client = {
    state: 'online',
    street: 'TOWER_7_1',
    me: { id: ME, name: 'Ada' },
    on(name, fn) {
      if (!handlers.has(name)) handlers.set(name, []);
      handlers.get(name).push(fn);
      return () => {};
    },
    send() { return true; },
  };
  const emit = (name, msg) => { for (const fn of handlers.get(name) || []) fn(msg); };
  const engine = {
    mode: 'multiplayer',
    started: true,
    streetTsid: 'RH_HOME_TOWER_1',
    inv: {},
    player: { x: 0, y: 0 },
    query: (hook) => (hook === 'realtimeClient' ? client : hook === 'homeDropOrigin' ? { owner: ME, room: 'tower', floor: 1, own: true, houseX: 0 } : null),
    redrawDroppedStacks() {}, setData() {}, toast() {}, pushActivity() {}, playSound() {}, save() {}, refreshPack() {},
  };
  const at = (floor) => dropsMpFeature.homeShotDrops({ room: 'tower', floor }, engine).map((s) => [s.id, s.classTsid, s.count, s.x]).sort();

  before(() => {
    for (const k of ['document', 'fetch', 'GRODDLE_MP_BOOT', 'groddleDrops', 'requestAnimationFrame']) saved[k] = globalThis[k];
    globalThis.document = { baseURI: 'https://groddle.localhost/', hidden: true };
    globalThis.GRODDLE_MP_BOOT = { nonce: 'abcdef0123' };
    globalThis.fetch = async (url) => {
      const path = String(url).replace('https://groddle.localhost/wp-json/groddle/v1/', '');
      const body = path === 'homes/drops' ? { stacks: site } : String(url).includes('trade-items.json') ? { items: {}, untradeable: {} } : { drops: [] };
      return { status: 200, ok: true, headers: { get: () => null }, json: async () => body, text: async () => JSON.stringify(body) };
    };
    dropsMpFeature.init(engine);
    dropsMpFeature.onTick(16, 0, engine);
  });
  after(() => {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
  });

  it('the site lists three SWFs on the 2nd floor and a cherry downstairs (an earlier picture read it)', async () => {
    site = [siteRow(1, 'TOWER-7-1', 300), siteRow(2, 'TOWER-7-1', 500), siteRow(3, 'TOWER-7-1', 700), siteRow(4, 'TOWER-7-0', 400, 'cherry', 3)];
    await Promise.all(dropsMpFeature.homeShotPrepare(engine));
    assert.deepEqual(at(1).map((r) => r[0]), [op(1), op(2), op(3)]);
  });

  it('on the 2nd floor, a fourth SWF lands and I pick them all up but one: the floor is drawn as the server keeps it', () => {
    emit('msg:ground_state', { street: 'TOWER_7_1', stacks: [liveRow(1, 300), liveRow(2, 500), liveRow(3, 700), liveRow(5, 900)] });
    emit('msg:ground_gone', { id: op(1) });
    emit('msg:ground_gone', { id: op(2) });
    emit('msg:ground_gone', { id: op(5) });
    // Still on that floor (the floor under it is built before the server moves me): what lies there now.
    assert.deepEqual(at(1), [[op(3), 'swf', 1, 700]]);
  });

  it('the last one too, then downstairs: the 2nd floor seen from below has nothing on it', () => {
    emit('msg:ground_gone', { id: op(3) });
    assert.deepEqual(at(1), [], 'while the page still stands on the 2nd floor');
    client.street = 'TOWER_7_0';
    dropsMpFeature.onTick(16, 0, engine);
    assert.deepEqual(at(1), [], 'once the page has left it');
    emit('msg:ground_state', { street: 'TOWER_7_0', stacks: [liveRow(4, 400, 'cherry', 3)] });
    assert.deepEqual(at(1), [], 'and after the ground floor is listed');
    assert.deepEqual(at(0), [[op(4), 'cherry', 3, 400]], 'the floor I stand on, as the server keeps it');
  });

  it('a later read of the site\'s list is newer than what I saw, and wins', async () => {
    site = [siteRow(6, 'TOWER-7-1', 650)];
    await Promise.all(dropsMpFeature.homeShotPrepare(engine));
    assert.deepEqual(at(1), [[op(6), 'swf', 1, 650]]);
  });

  it('a floor of someone else\'s Tower I visited is never put in my own home\'s list', () => {
    client.street = 'TOWER_9_1';
    dropsMpFeature.onTick(16, 0, engine);
    emit('msg:ground_state', { street: 'TOWER_9_1', stacks: [liveRow(8, 300)] });
    client.street = 'TOWER_7_0';
    dropsMpFeature.onTick(16, 0, engine);
    assert.deepEqual(at(1), [[op(6), 'swf', 1, 650]]);
  });
});
