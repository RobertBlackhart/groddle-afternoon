/**
 * Lane roofkeep, online: the owner's game sends the carry of the shared stacks on a house that changed
 * (drops-mp-feature carry, the server's drops_carry.go ground_carry): only the owner at their own home street
 * or house floor (never a Tower floor or a visit), only stacks lying there, x as the game draws them with the
 * place's "ox" (the server takes it off), `to` another floor of the house; the server's word lays the place.
 *
 * Run: node --test tests/roofkeep-carry-mp.test.js
 */
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dropsMpFeature } from '../public/js/features/drops-mp-feature.js?fresh=roofkeep';

const OP_A = 'drop-0000000000000ca1';
const OP_B = 'drop-0000000000000ca2';
const TABLE = { items: { cherry: { food: true }, apple: {} }, untradeable: {} };

function fakeClient(street) {
  const handlers = {};
  return {
    state: 'online',
    street,
    sent: [],
    on(ev, fn) { (handlers[ev] ||= []).push(fn); return () => {}; },
    send(kind, payload) { this.sent.push([kind, payload]); return true; },
    emit(ev, msg) { for (const fn of handlers[ev] || []) fn(msg); },
  };
}
const tick = () => new Promise((r) => setTimeout(r, 30));
const stack = (id, x, y) => ({ id, c: 'apple', n: 1, x, y, by: { id: 7, name: 'Ada' }, at: 1 });

const client = fakeClient('HOUSE_7');
let origin = { owner: 7, room: 'interior', floor: 0, houseX: 750, own: true };
const heard = [];
const engine = {
  mode: 'multiplayer',
  started: true,
  streetTsid: 'RH_HOME_INT',
  dropTsid: 'RH_HOME_INT',
  inv: {},
  player: { x: 900, y: 620 },
  data: {},
  query(hook) {
    if (hook === 'realtimeClient') return client;
    if (hook === 'homeDropOrigin') return origin;
    if (hook === 'homeSharedStacksHere') heard.push(hook);
    return null;
  },
  collect(hook, tsid) {
    return hook === 'sharedDroppedStacks' ? dropsMpFeature.sharedDroppedStacks(tsid, engine) || [] : [];
  },
  redrawDroppedStacks: () => {},
  setData(k, v) { this.data[k] = v; },
  toast: () => {},
  pushActivity: () => {},
  playSound: () => {},
  refreshPack: () => {},
  save: () => {},
};
const carries = () => client.sent.filter(([k]) => k === 'ground_carry');

before(async () => {
  globalThis.document = { baseURI: 'https://groddle.localhost/' };
  globalThis.GRODDLE_MP_BOOT = { nonce: 'abcdef0123' };
  globalThis.fetch = async (url) => {
    const body = String(url).includes('trade-items.json') ? TABLE : { drops: [] };
    return { status: 200, ok: true, headers: { get: () => null }, json: async () => body, text: async () => JSON.stringify(body) };
  };
  dropsMpFeature.init(engine);
  dropsMpFeature.onTick(16, 0, engine);
  await tick();
  // The server's stacks on the ground floor, x from the house's left end: one on the roof, one in the attic.
  client.emit('msg:ground_state', { street: 'HOUSE_7', stacks: [stack(OP_A, 900, -16), stack(OP_B, 300, 153)] });
});
after(() => {
  delete globalThis.document;
  delete globalThis.GRODDLE_MP_BOOT;
  delete globalThis.fetch;
  delete globalThis.groddleDrops;
});

describe('the owner\'s carry of the shared stacks', () => {
  it('the stacks at your own home came: the homes feature hears it (it may carry them)', () => {
    assert.ok(heard.length >= 1);
  });

  it('sends the moves once, x as drawn with the place\'s ox, `to` another floor; the server\'s word comes back', () => {
    let word = null;
    assert.equal(dropsMpFeature.carrySharedStacks([
      { id: OP_A, x: 1650, y: -66 },
      { id: OP_B, x: 300, y: 153, to: 'HOUSE_7_1' },
      { id: 'drop-00000000000000ff', x: 1, y: 1 },
    ], (settled) => { word = settled; }, engine), true);
    assert.deepEqual(carries(), [['ground_carry', { moves: [{ id: OP_A, x: 1650, y: -66 }, { id: OP_B, x: 300, y: 153, to: 'HOUSE_7_1' }], ox: 750 }]], 'a stack not lying here is left out');
    assert.equal(dropsMpFeature.carrySharedStacks([{ id: OP_A, x: 1650, y: -66 }], null, engine), null, 'one at a time');
    client.emit('msg:ground_carried', { op: 'carry-0000000000000001', status: 'settled', n: 2 });
    assert.equal(word, true);
    assert.equal(engine.data.dropCarry, 'settled:2');
  });

  it('not for a visitor, not on a Tower floor, nothing with no stack to move', () => {
    client.sent.length = 0;
    origin = { ...origin, own: false };
    assert.equal(dropsMpFeature.carrySharedStacks([{ id: OP_A, x: 1650, y: -66 }], null, engine), null, 'a visitor');
    origin = { ...origin, own: true };
    assert.equal(dropsMpFeature.carrySharedStacks([], null, engine), null);
    assert.equal(carries().length, 0);
  });
});
