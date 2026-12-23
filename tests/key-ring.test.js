/** The Key Ring (I740, a Testers' Lab opt-in): what hangs on it, and that no key or ticket is ever lost or made. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutPack, normalizePrefs, ringPutOn, ringTakeOut, roomFor, slotsFilled, takeBag, giveBag, moveStack } from '../public/js/pack-slots.js?v=7a0cae5b';
import { ITEM_CATALOG } from '../public/js/inventory.js?v=f2b875a0';
import { isRingClass, keyDoorRows, keyRingEnabled, keyRingPack, paperRows, ringDoorLine, setKeyRingChoice, ticketRows, cleanKeyRingSave, doorKeyRows, heldLine } from '../public/js/key-ring.js?v=34eb1660';

const ring = (auto = true) => ({ takes: isRingClass, auto });
const O = (extra = {}) => ({ capacity: 16, catalog: ITEM_CATALOG, packing: 'tight', ...extra });
const ON = (extra = {}) => O({ ring: ring(), ...extra });
const total = (l, cls) => (l.ring[cls] || 0) + (l.slotted[cls] || 0) + (l.rock[cls] || 0);

test('off: the pack lays out exactly as before, and a saved ring goes back to the slots', () => {
  const inv = { door_key_1: 3, apple: 5, gameshow_ticket: 1 };
  const plain = layoutPack(inv, null, O());
  assert.deepEqual(plain.ring, {});
  assert.equal(plain.prefs.ring, undefined);
  assert.equal(plain.used, 3);
  const on = layoutPack(inv, plain.prefs, ON());
  assert.deepEqual(on.prefs.ring, undefined, 'things already in slots stay until they are hung up');
  const hung = layoutPack(inv, null, ON());
  assert.deepEqual(hung.ring, { door_key_1: 3, gameshow_ticket: 1 });
  assert.equal(hung.used, 1);
  const off = layoutPack(inv, hung.prefs, O());
  assert.equal(off.prefs.ring, undefined);
  assert.equal(off.slotted.door_key_1, 3);
  assert.equal(off.slotted.gameshow_ticket, 1);
});

test('a key picked up hangs on the ring; a door takes it from there, then from the pack', () => {
  let p = layoutPack({ door_key_4: 1 }, null, ON()).prefs;
  let l = layoutPack({ door_key_4: 3 }, p, ON());
  assert.deepEqual([l.ring.door_key_4, l.used], [3, 0]);
  p = ringTakeOut({ door_key_4: 3 }, l.prefs, 'door_key_4', 1, ON()).prefs;
  l = layoutPack({ door_key_4: 3 }, p, ON());
  assert.deepEqual([l.ring.door_key_4, l.slotted.door_key_4], [2, 1], 'taken out, it stays out');
  l = layoutPack({ door_key_4: 2 }, l.prefs, ON());
  assert.deepEqual([l.ring.door_key_4, l.slotted.door_key_4], [1, 1]);
  l = layoutPack({ door_key_4: 0 }, layoutPack({ door_key_4: 1 }, l.prefs, ON()).prefs, ON());
  assert.deepEqual([l.ring, l.used], [{}, 0]);
});

test('a drop of the stack in the pack takes that one, not one on the ring', () => {
  const inv = { drink_ticket: 3 };
  const out = ringTakeOut(inv, layoutPack(inv, null, ON()).prefs, 'drink_ticket', 1, ON());
  const l = layoutPack({ drink_ticket: 2 }, out.prefs, ON({ takeFirst: [{ cls: 'drink_ticket', container: 'pack', index: 0, n: 1 }] }));
  assert.deepEqual([l.ring.drink_ticket, l.slotted.drink_ticket || 0], [2, 0]);
});

test('with the switch off new ones go in the pack, and what hangs there stays', () => {
  const off = O({ ring: ring(false) });
  const p = layoutPack({ door_key_2: 2 }, null, ON()).prefs;
  const l = layoutPack({ door_key_2: 5 }, p, off);
  assert.deepEqual([l.ring.door_key_2, l.slotted.door_key_2], [2, 3]);
  const back = ringPutOn({ door_key_2: 5 }, l.prefs, 'door_key_2', null, off);
  assert.equal(back.moved, 3);
  assert.deepEqual(layoutPack({ door_key_2: 5 }, back.prefs, off).ring, { door_key_2: 5 });
});

test('a full pack: keys still come, take no slot, and none comes out without room', () => {
  const inv = {};
  for (let i = 1; i <= 16; i += 1) inv[`a_thing_${i}`] = 1;
  assert.equal(Object.keys(inv).length, 16);
  const base = layoutPack(inv, null, ON());
  assert.equal(base.used, 16);
  assert.equal(roomFor(inv, base.prefs, 'door_key_3', 4, ON()), 4);
  assert.equal(slotsFilled(inv, base.prefs, 'door_key_3', 4, ON()), 0);
  assert.equal(roomFor(inv, base.prefs, 'door_key_3', 4, O()), 0);
  const held = { ...inv, door_key_3: 4 };
  const l = layoutPack(held, base.prefs, ON());
  assert.deepEqual([l.ring.door_key_3, l.rockStacks], [4, 0]);
  const res = ringTakeOut(held, l.prefs, 'door_key_3', 1, ON());
  assert.equal(res.ok, false);
  assert.match(res.reason, /no room/);
});

test('a bag that holds a key keeps it through a drop and a pick up', () => {
  const inv = { bag_generic: 1, door_key_5: 3 };
  let p = ringTakeOut(inv, layoutPack(inv, null, ON()).prefs, 'door_key_5', 2, ON()).prefs;
  const from = layoutPack(inv, p, ON());
  const at = from.pack.slots.findIndex((s) => s.cls === 'door_key_5');
  p = moveStack(inv, p, { container: 'pack', index: at }, { bag: 'b1' }, ON()).prefs;
  const gone = takeBag(inv, p, 'b1', ON());
  assert.deepEqual(gone.contents.map((c) => [c.cls, c.count]), [['door_key_5', 2]]);
  const left = { door_key_5: 1 };
  let l = layoutPack(left, gone.prefs, ON());
  assert.deepEqual([l.ring.door_key_5, l.used], [1, 0]);
  const back = giveBag(left, l.prefs, 'bag_generic', [{ cls: 'door_key_5', count: 2 }], ON());
  assert.equal(back.ok, true);
  l = layoutPack(inv, back.prefs, ON());
  assert.deepEqual([l.ring.door_key_5, l.slotted.door_key_5], [1, 2]);
});

test('any run of finds, uses, moves and switches keeps every count exact', () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const classes = ['door_key_1', 'door_key_9', 'race_ticket', 'drink_ticket', 'apple'];
  const inv = { bag_generic: 1 };
  let prefs = null;
  let mode = ON();
  for (let i = 0; i < 1500; i += 1) {
    const cls = classes[rnd(classes.length)];
    const l0 = layoutPack(inv, prefs, mode);
    prefs = l0.prefs;
    switch (rnd(6)) {
      case 0: inv[cls] = (inv[cls] || 0) + 1 + rnd(12); break;
      case 1: inv[cls] = Math.max(0, (inv[cls] || 0) - 1 - rnd(6)); break;
      case 2: prefs = ringTakeOut(inv, prefs, cls, 1 + rnd(3), mode).prefs; break;
      case 3: prefs = ringPutOn(inv, prefs, cls, null, mode).prefs; break;
      case 4: { const k = l0.pack.slots.findIndex((s) => s.kind === 'stack'); if (k >= 0) prefs = moveStack(inv, prefs, { container: 'pack', index: k }, { bag: 'b1' }, mode).prefs; break; }
      default: mode = [ON(), O({ ring: ring(false) }), O(), ON({ packing: 'fixed' })][rnd(4)];
    }
    const l = layoutPack(inv, prefs, mode);
    for (const c of classes) assert.equal(total(l, c), inv[c] || 0, `${c} after step ${i}`);
    const again = layoutPack(inv, JSON.parse(JSON.stringify(l.prefs)), mode);
    assert.deepEqual(again.ring, l.ring, 'a reload changes nothing');
    assert.deepEqual(again.slotted, l.slotted);
    prefs = l.prefs;
  }
});

test('a saved ring is cleaned', () => {
  assert.deepEqual(normalizePrefs({ ring: { door_key_1: 2.7, 'x"><': -4, bag_generic: 3, apple: 'no' } }).ring, { door_key_1: 2 });
  assert.equal(normalizePrefs({ ring: [1, 2] }).ring, undefined);
  // More on the ring than the character holds: never more than are held.
  assert.deepEqual(layoutPack({ door_key_1: 1 }, { ring: { door_key_1: 99 } }, ON()).ring, { door_key_1: 1 });
  assert.deepEqual(layoutPack({ apple: 1 }, { ring: { apple: 1 } }, ON()).ring, {}, 'only keys and tickets');
});

test('opt-in: off for everyone, on only for a tester who turned it on, or solo QA', () => {
  setKeyRingChoice(cleanKeyRingSave(undefined));
  const mp = { mode: 'multiplayer', param: () => null };
  const boot = globalThis.GRODDLE_MP_BOOT;
  try {
    globalThis.GRODDLE_MP_BOOT = { testerPoints: 40, testerLab: true };
    assert.equal(keyRingEnabled(mp), false);
    setKeyRingChoice({ on: true });
    assert.equal(keyRingEnabled(mp), true);
    assert.equal(keyRingPack(mp).auto, true);
    globalThis.GRODDLE_MP_BOOT = { testerPoints: 3 };
    assert.equal(keyRingEnabled(mp), false, 'not a tester');
    assert.equal(keyRingPack(mp), null);
    assert.equal(keyRingEnabled({ mode: 'multiplayer', param: () => '1' }), false, 'no address turns it on online');
  } finally {
    globalThis.GRODDLE_MP_BOOT = boot;
    setKeyRingChoice(cleanKeyRingSave(undefined));
  }
  assert.equal(keyRingEnabled({ mode: 'solo', param: (k) => (k === 'keyring' ? '1' : null) }), true);
  assert.deepEqual(cleanKeyRingSave({ on: 'yes', auto: false }), { on: false, auto: false });
});

test('what hangs on it, and the words beside each', () => {
  for (const cls of ['door_key_1', 'door_key_12', 'drink_ticket', 'gameshow_ticket', 'race_ticket', 'race_ticket_it_game']) assert.ok(isRingClass(cls), cls);
  for (const cls of ['race_ticket_dispenser', 'homestreet_ticket', 'your_papers', 'card_carrying_qualification', 'general_building_permit', 'door_key_13', 'apple']) assert.ok(!isRingClass(cls), cls);
  assert.equal(doorKeyRows({}).length, 12);
  assert.deepEqual(keyDoorRows('door_key_1').at(-1), { hidden: true });
  assert.ok(keyDoorRows('door_key_1').filter((d) => !d.hidden).every((d) => d.into && d.at && d.hubId && d.street));
  assert.match(heldLine({ n: 2, pack: 1 }), /^You have 2\. .* 1 more is in your pack\.$/);
  assert.equal(ringDoorLine({ key_id: 1 }, { door_key_1: 2 }, { door_key_1: 2 }), 'Yellow-Purple Triangle Key: 2 on your ring. This uses one.');
  assert.equal(ringDoorLine({ key_id: 1 }, {}, {}), 'Locked: needs a Yellow-Purple Triangle Key');
  assert.equal(ringDoorLine({}, {}, {}), '');
  assert.deepEqual(ticketRows({ race_ticket: 2, apple: 4 }, { race_ticket: 1 }), [{ cls: 'race_ticket', name: 'race_ticket', n: 1, pack: 1 }]);
  assert.deepEqual(paperRows(['you_have_papers'], { card_carrying_qualification: 1 }).map((r) => r.state), ['In your pack', 'In order', 'Not yet']);
});
