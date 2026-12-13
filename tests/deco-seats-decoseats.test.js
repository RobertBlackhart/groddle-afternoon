/**
 * Lane decoseats (Austin 2026-12-13 in Snowed In: "Is it possible to make this chair and stool sittable?"):
 * the street decos named in js/deco-seats.js (the wooden chair and the wooden stool, wherever they stand)
 * are seat pieces: Sit (Face the other way, Get up) at the seat their art draws, one sitter at a time,
 * /sit takes them, a stool in a layer over the avatars draws under its sitter, and online the seat
 * message's f is the deco (d:<id>, else d:<x>_<y>), a key seats.go takes.
 *
 * Run: node --test tests/deco-seats-decoseats.test.js
 */
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';

import { Display } from './fake-scene.js';
import { DECO_SEATS, decoSeatRow, streetDecoSeats } from '../public/js/deco-seats.js?v=fe910e18';
import { SEAT_CLASSES, hasSeat, seatCommand, seatFor, seatTaken, seatVerbs } from '../public/js/sit-lie.js?v=cbdb2133';
import { SNOWED_IN_FLOOR_Y, SNOWED_IN_BOUNDS } from '../public/js/rebuilt-rooms.js?v=5ef5618f';
import { seatsFeature } from '../public/js/features/seats-feature.js?v=811fa1a4';
import { serverPath, skipWithoutServer } from '../tools/repos.mjs';

const street = (tsid) => JSON.parse(readFileSync(new URL(`../public/assets/streets/${tsid}.json`, import.meta.url), 'utf8'));
const SNOWED_IN = street('GA9RLGSQ05F3Q69');
const GROWING = street('GA9S2N3F15F3JD3');
const CHAIR = 'deco_chair_wooden_ghtest';
const STOOL = 'deco_stool_wooden_ghtest';
/** The walk line in Snowed In's screen px. */
const FLOOR = SNOWED_IN_FLOOR_Y - SNOWED_IN_BOUNDS.t;
const KEY_RE = /^[A-Za-z0-9:_-]{1,48}$/;

describe('decoseats: the list and the seats (pure)', () => {
  it('the list names the wooden chair and stool, each Sit as on a stool (one sitter, your facing kept)', () => {
    assert.deepEqual(Object.keys(DECO_SEATS).sort(), [CHAIR, STOOL]);
    for (const cls of [CHAIR, STOOL]) {
      assert.deepEqual(seatVerbs(cls).map((v) => v.id), ['seat_sit'], cls);
      assert.equal(SEAT_CLASSES[cls].kind, 'stool', cls);
      assert.equal(SEAT_CLASSES[cls].verbs.sit, 'sit_chair', cls);
    }
  });

  it('Snowed In: the chair (middleground, behind the walk line) and the stool (its front layer)', () => {
    const seats = streetDecoSeats(SNOWED_IN);
    assert.deepEqual(seats.map((s) => [s.row.classTsid, s.front]).sort(), [[CHAIR, false], [STOOL, true]]);
    for (const s of seats) assert.match(s.key, KEY_RE, `${s.key}: a key seats.go takes`);
    const chair = seats.find((s) => s.row.classTsid === CHAIR).row;
    const stool = seats.find((s) => s.row.classTsid === STOOL).row;
    // The chair's foot is 7 px behind the walk line; its seat board 46% up its art, over the walk line.
    assert.equal(chair.y, -122 - SNOWED_IN_BOUNDS.t);
    assert.equal(chair.lines[0][1], Math.round(chair.y - 0.461 * 76));
    assert.ok(chair.lines[0][1] < FLOOR, 'the chair\'s seat is over the walk line, as drawn');
    // The stool stands in front: its top is its seat.
    assert.equal(stool.lines[0][1], Math.round(stool.y - 0.858 * 38));
    for (const r of [chair, stool]) {
      assert.ok(r.lines[0][0] > r.x - r.w / 2 && r.lines[0][2] < r.x + r.w / 2, 'the seat line within the art');
      assert.equal(hasSeat(r), true);
    }
  });

  it('Growing Stuff\'s stool, with its own id: d:stool', () => {
    assert.deepEqual(streetDecoSeats(GROWING).map((s) => s.key), ['d:stool']);
  });

  it('a seat: the line\'s middle, your facing kept, up again where you stood', () => {
    const stool = streetDecoSeats(SNOWED_IN).find((s) => s.row.classTsid === STOOL).row;
    const mid = (stool.lines[0][0] + stool.lines[0][2]) / 2;
    for (const facing of [1, -1]) {
      const at = seatFor(stool, 'seat_sit', { fromX: stool.x - 60, fromY: FLOOR, facing });
      assert.equal(at.pose, 'sit_chair');
      assert.equal(at.x, Math.round(mid));
      assert.equal(at.y, stool.lines[0][1]);
      assert.equal(at.facing, facing);
      assert.equal(at.standY, FLOOR);
    }
  });

  it('a flipped deco mirrors its seat; a hidden one, or one in a layer that slides against the ground, seats no one', () => {
    const deco = { sprite: STOOL, x: 500, y: 600, w: 100, h: 60 };
    const plain = decoSeatRow(deco, { x: 500, y: 600 });
    const flipped = decoSeatRow({ ...deco, flip: true }, { x: 500, y: 600 });
    assert.equal(plain.lines[0][0] - 500, -(flipped.lines[0][2] - 500));
    const mk = (layer) => ({ tsid: 'GX', bounds: { l: 0, r: 1000, t: -700, b: 0 }, layers: [{ id: 'middleground', z: 0, w: 1000, h: 700, decos: [] }, layer] });
    assert.equal(streetDecoSeats(mk({ id: 'T_x', z: 1, w: 1000, h: 700, decos: [deco] })).length, 1, 'a layer the street\'s size');
    assert.equal(streetDecoSeats(mk({ id: 'T_x', z: 1, w: 1000, h: 700, decos: [{ ...deco, hidden: true }] })).length, 0, 'hidden');
    assert.equal(streetDecoSeats(mk({ id: 'bg_1', z: -1, w: 800, h: 500, decos: [deco] })).length, 0, 'parallax');
    assert.equal(streetDecoSeats(mk({ id: 'T_x', z: 1, w: 1000, h: 700, hidden: true, decos: [deco] })).length, 0, 'a hidden layer');
  });

  it('one sitter: taken once anyone sits; /sit then sits you on the ground instead', () => {
    assert.equal(seatTaken(STOOL, 'sit', []), false);
    assert.equal(seatTaken(STOOL, 'sit', ['sit_chair']), true);
    assert.equal(seatTaken(CHAIR, 'sit', ['sit_chair']), true);
    const seats = [{ key: 'd:2497_568', classTsid: STOOL, dist: 5, inReach: true, fits: { sit: true }, taken: { sit: true } }];
    assert.deepEqual(seatCommand('sit', { seated: null, body: { onGround: true }, seats }), { ground: true });
    seats[0].taken.sit = false;
    assert.deepEqual(seatCommand('sit', { seated: null, body: { onGround: true }, seats }), { seat: 'd:2497_568', verbId: 'seat_sit' });
  });

  it('the server takes a street seat\'s f: it checks only the key\'s shape (seats.go)', { skip: skipWithoutServer }, () => {
    const go = readFileSync(serverPath('seats.go'), 'utf8');
    const re = new RegExp(go.match(/seatFurnitureRe = regexp\.MustCompile\(`([^`]+)`\)/)[1]);
    for (const s of [...streetDecoSeats(SNOWED_IN), ...streetDecoSeats(GROWING)]) assert.match(s.key, re, s.key);
  });
});

/* ------------------------------------------------------------------ */
/* The feature on Snowed In (Node)                                     */
/* ------------------------------------------------------------------ */

class FakeSprite extends Display {
  constructor(texture) {
    super();
    this.texture = texture;
    this.renderable = true;
  }
}
const PIXI = { Sprite: FakeSprite, Container: Display, Graphics: Display };

/** Snowed In's street view as street-render draws it: its layers' containers, the front one in frontView. */
function streetView(st) {
  const root = new Display();
  root.frontView = new Display();
  for (const layer of st.layers) {
    const lc = new Display();
    lc.label = layer.id;
    (layer.id === 'middleground' ? root : root.frontView).addChild(lc);
    for (const d of layer.decos || []) {
      const spr = new FakeSprite({ id: d.sprite });
      const local = layer.id !== 'middleground';
      spr.x = local ? d.x : d.x - st.bounds.l;
      spr.y = local ? d.y : d.y - st.bounds.t;
      spr.glitchDecoSprite = d.sprite;
      lc.addChild(spr);
    }
  }
  return root;
}

function snowedEngine() {
  const handlers = {};
  const sent = [];
  const client = { street: SNOWED_IN.tsid, send: (kind, payload) => { sent.push([kind, payload]); return true; }, on: (ev, fn) => { handlers[ev] = fn; } };
  let seat = null;
  const e = {
    mode: 'solo',
    street: SNOWED_IN,
    streetTsid: SNOWED_IN.tsid,
    streetView: streetView(SNOWED_IN),
    PIXI,
    entityLayer: new Display(),
    player: { x: 0, y: FLOOR, zIndex: 50, facing: 'right' },
    targets: [],
    toasts: [],
    data: {},
    sent,
    handlers,
    setData(k, v) { e.data[k] = v; },
    toast(t) { e.toasts.push(t); },
    homeContext: () => ({ inHome: false }),
    query: (hook) => (hook === 'realtimeClient' && e.mode === 'multiplayer' ? client : null),
    register(t) { e.targets.push(t); return t; },
    unregister(t) { e.targets = e.targets.filter((x) => x !== t); },
    seatPlayer: (at) => { seat = { ...at, active: true }; seatsFeature.seatChanged(seat, e); return true; },
    standPlayer: (how) => { if (!seat) return false; seat = null; seatsFeature.seatChanged({ active: false, how }, e); return true; },
    turnSeated: () => { if (!seat) return false; seat = { ...seat, facing: -seat.facing, side: -seat.side }; return true; },
    playerSeat: () => seat,
    seatBody: () => ({ onGround: true }),
    verbInReach: () => true,
  };
  return e;
}
const targetOf = (e, cls) => e.targets.find((t) => t.classId === 'home_seat' && t.state.itemClass === cls);
const layerSprite = (e, cls) => [...e.streetView.children, ...e.streetView.frontView.children].flatMap((lc) => lc.children).find((s) => s.glitchDecoSprite === cls);

describe('decoseats: sitting in Snowed In', () => {
  let e;
  beforeEach(() => {
    seatsFeature.onStreetClear(snowedEngine());
    seatsFeature.restore(null);
    e = snowedEngine();
    seatsFeature.onStreetEnter();
    seatsFeature.onTick(16, Date.now(), e);
  });

  it('the chair and the stool offer Sit; you sit on each, Face the other way and Get up', () => {
    const chair = targetOf(e, CHAIR);
    const stool = targetOf(e, STOOL);
    assert.equal(chair.label, 'Chair');
    assert.equal(stool.label, 'Stool');
    assert.equal(chair.subtitle, 'Snowed In');
    assert.deepEqual(seatsFeature.verbsFor(stool, e).map((v) => v.id), ['seat_sit']);
    e.player.x = stool.sprite.x - 40;
    seatsFeature.runVerb(stool, 'seat_sit', e);
    assert.equal(e.playerSeat().id, stool.state.key);
    assert.equal(e.playerSeat().pose, 'sit_chair');
    const rows = seatsFeature.verbsFor(stool, e);
    assert.deepEqual(rows.map((v) => `${v.id}${v.enabled ? '' : '-'}`), ['seat_stand', 'seat_sit']);
    assert.equal(rows[1].tooltip, 'Face the other way');
    seatsFeature.runVerb(stool, 'seat_sit', e);
    assert.equal(e.playerSeat().facing, -1, 'turned round on the stool');
    seatsFeature.runVerb(stool, 'seat_stand', e);
    assert.equal(e.playerSeat(), null);
    seatsFeature.runVerb(chair, 'seat_sit', e);
    assert.equal(e.playerSeat().id, chair.state.key);
    assert.ok(e.playerSeat().y < FLOOR, 'on the chair\'s seat, over the walk line');
  });

  it('/sit takes the stool in reach', () => {
    e.player.x = targetOf(e, STOOL).sprite.x - 30;
    const out = seatsFeature.seatCommand('sit', e);
    assert.equal(out.ok, true);
    assert.match(out.how, /^seat:d:/);
  });

  it('the stool draws over the avatars: while someone sits on it a copy draws under them, its own hidden', () => {
    const stool = targetOf(e, STOOL);
    const own = layerSprite(e, STOOL);
    seatsFeature.runVerb(targetOf(e, CHAIR), 'seat_sit', e);
    assert.equal(e.data.seatCopies || '', '', 'the chair draws behind the avatars already');
    seatsFeature.runVerb(stool, 'seat_sit', e);
    const copy = e.entityLayer.children.find((c) => c.label === 'deco-seat-copy');
    assert.ok(copy, 'a copy');
    assert.ok(copy.zIndex < e.player.zIndex, 'under your Glitch');
    assert.equal(copy.texture, own.texture);
    assert.deepEqual([copy.x, copy.y], [own.x, own.y]);
    assert.equal(own.visible, false);
    e.standPlayer('walk');
    seatsFeature.onTick(16, Date.now(), e);
    assert.equal(own.visible, true, 'back when nobody sits there');
    assert.equal(copy.destroyed, true);
  });

  it('a seat\'s glow traces a copy in its hit box, never inside the street\'s layers', () => {
    const chair = targetOf(e, CHAIR);
    const before = e.streetView.children.map((lc) => lc.children.length);
    const trace = chair.sprite.rimArt();
    assert.ok(trace);
    assert.equal(trace.parent, chair.sprite);
    assert.deepEqual([trace.x + chair.sprite.x, trace.y + chair.sprite.y], [layerSprite(e, CHAIR).x, layerSprite(e, CHAIR).y], 'on the deco\'s own spot');
    assert.equal(trace.texture, layerSprite(e, CHAIR).texture);
    assert.deepEqual(e.streetView.children.map((lc) => lc.children.length), before);
  });

  it('online: the seat message carries d:<x>_<y>; someone else on a seat takes it, and draws over the stool', () => {
    e.mode = 'multiplayer';
    seatsFeature.onTick(16, Date.now(), e);
    const chair = targetOf(e, CHAIR);
    const stool = targetOf(e, STOOL);
    seatsFeature.runVerb(chair, 'seat_sit', e);
    seatsFeature.onTick(16, Date.now(), e);
    const msg = e.sent.filter(([k]) => k === 'seat').at(-1)[1];
    assert.deepEqual(msg, { f: chair.state.key, pose: 'sit_chair', side: e.playerSeat().side });
    assert.match(msg.f, KEY_RE);
    e.standPlayer('walk');
    // Another player sits on the stool.
    e.handlers['msg:seated']({ id: 9, seat: { f: stool.state.key, pose: 'sit_chair', side: 1 } });
    const sit = seatsFeature.verbsFor(stool, e).find((v) => v.id === 'seat_sit');
    assert.equal(sit.enabled, false);
    assert.equal(sit.reason, "Someone's already there.");
    seatsFeature.runVerb(stool, 'seat_sit', e);
    assert.equal(e.playerSeat(), null, 'one sitter');
    assert.equal(e.data.seatCopies, stool.state.key, 'their Glitch draws over the stool');
    e.handlers['msg:seated']({ id: 9, seat: null });
    assert.equal(e.data.seatCopies, '');
    assert.equal(seatsFeature.verbsFor(stool, e).find((v) => v.id === 'seat_sit').enabled, true);
  });
});
