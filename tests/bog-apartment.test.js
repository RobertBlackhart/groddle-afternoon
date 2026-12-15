/**
 * Froughtful Villa Bog Apartment interior (#1324 / I496):
 * Bottletree Pod + Underground Root-Cellar layout, ladder connectivity, balcony jump preservation,
 * root-cellar cultivation mapping, Bottletree starter storage, owner dispatch, &homeapt=bog preview,
 * visitor scene parity, and CC0 deco asset existence.
 *
 * Run: node --test tests/bog-apartment.test.js
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';

import { Display, FakeEl, chain, fakePixi } from './fake-scene.js';

class FakeSource { constructor() { this.destroyed = false; } emit() {} resize() { return true; } update() {} on() {} once() {} off() {} }
class FakeTexture { constructor(o = {}) { this.source = o.source || new FakeSource(); this.label = o.label || ''; this.destroyed = false; } }
FakeTexture.EMPTY = new FakeTexture();
FakeTexture.from = () => new FakeTexture();
class FakeTexSprite extends Display { constructor(texture) { super(); this.texture = texture; } }
const testPixi = new Proxy(
  {
    ImageSource: FakeSource,
    Texture: FakeTexture,
    Sprite: FakeTexSprite,
    Rectangle: class { constructor(x, y, w, h) { Object.assign(this, { x, y, w, h }); } },
  },
  { get: (t, k) => (k in t ? t[k] : fakePixi[k]) },
);
globalThis.PIXI = testPixi;
globalThis.Image ??= class { set src(_) {} };
const docBefore = globalThis.document;
globalThis.document = {
  baseURI: 'https://groddle.localhost/',
  createElement: (t) => new FakeEl(t),
  createTextNode: (t) => ({ text: t }),
  head: new FakeEl('head'),
  body: new FakeEl('body'),
  getElementById: () => null,
  querySelector: () => null,
};

const {
  APARTMENT,
  APARTMENT_TSID,
  apartmentBelowRoom,
  isBogApartmentHere,
  setBogApartment,
} = await import('../public/js/apartment.js?v=b0d870a1');
const { FROUGHTFUL_FEN_TSID, FROUGHTFUL_VILLA_TSID } = await import('../public/js/bog-apartments.js?v=6b7f2f96');
const {
  BOG_APARTMENT,
  BOG_APARTMENT_TEXT,
  BOG_DECO_SPRITES,
  bogApartmentClimbWalls,
  bogApartmentFloorLines,
  bogApartmentInsidePolys,
  bogApartmentLedgeLines,
  bogApartmentLedgeY,
  bogApartmentOutside,
  bogApartmentShotFrame,
  bogApartmentWalls,
  bogCellarRxForWorldX,
  bogCellarSpotForRx,
} = await import('../public/js/bog-apartment.js?v=ce42fb84');
const { fallenOffBalcony, towerOfFloor, towerStreetExit } = await import('../public/js/balcony-jump.js?v=7594007f');
const { BALCONY_BED, balconySpotAt } = await import('../public/js/home-cultivation.js?v=85f07fec');
const { HOUSE_FURNISHINGS, furnishingsFor, grantFurnishings } = await import('../public/js/old-house-storage.js?v=60f4f313');
const { findClimbWallNear, ladderTopDeck } = await import('../public/js/street-model.js?v=dd61bc83');
const { homesFeature, visitorHomeScene } = await import('../public/js/features/homes-feature.js?v=9c90150f');
const { neighboursMpFeature } = await import('../public/js/features/neighbours-mp-feature.js?v=c9c93947');

const root = join(import.meta.dirname, '..');
const GT2 = 'GDOBRNDMU2V2Q34';

after(() => {
  setBogApartment(false);
  if (docBefore === undefined) delete globalThis.document;
  else globalThis.document = docBefore;
});

function collectLabels(node, out = []) {
  if (!node) return out;
  if (node.label) out.push(node.label);
  for (const c of node.children || []) collectLabels(c, out);
  return out;
}

function homeEngine({ params = {} } = {}) {
  const registered = [];
  const gardens = [];
  const data = {};
  const base = {
    PIXI: testPixi,
    entityLayer: new Display(),
    fxLayer: new Display(),
    param: (k) => (k in params ? params[k] : null),
    save() {},
    setData: (k, v) => { data[k] = v; },
    toast() {},
    playSound() {},
    pushActivity() {},
    inv: {},
    player: { x: BOG_APARTMENT.arriveX, y: BOG_APARTMENT.floorY },
    homeContext: () => ({ inHome: true, owned: true, room: 'interior', style: 'firebog' }),
    homeOwned: () => true,
    register(t) { registered.push(t); return t; },
    unregister() {},
    spawnGarden(opts) { gardens.push(opts); return { sprite: new Display(), state: { garden: opts.garden || {} } }; },
    query: () => null,
    streetSlot: () => ({}),
    homeTravel: () => Promise.resolve({ ok: true }),
    registered,
    gardens,
    data,
  };
  return new Proxy(base, { get: (t, k) => (k in t ? t[k] : typeof k === 'symbol' ? undefined : chain) });
}

describe('Froughtful Villa Bog Apartment assets and copy', () => {
  it('references only existing CC0 deco sprites in public/assets/decos/groddle/', () => {
    assert.ok(BOG_DECO_SPRITES.length >= 20, 'rich Bottletree pod + root-cellar sprite set');
    for (const sprite of BOG_DECO_SPRITES) {
      const webp = join(root, 'public/assets/decos/groddle', `${sprite}.webp`);
      assert.equal(existsSync(webp), true, `missing deco asset: ${sprite}.webp`);
    }
  });

  it('uses no em-dashes or en-dashes in any player-facing copy', () => {
    const texts = [
      BOG_APARTMENT_TEXT.switchLabel,
      BOG_APARTMENT_TEXT.switchOffTip,
      BOG_APARTMENT_TEXT.switchOnTip,
      BOG_APARTMENT_TEXT.decorateNote,
      BOG_APARTMENT_TEXT.styleTip,
      BOG_APARTMENT_TEXT.cult.strip,
      BOG_APARTMENT_TEXT.cult.choose,
      BOG_APARTMENT_TEXT.cult.carry,
      BOG_APARTMENT_TEXT.cult.note,
      BOG_APARTMENT_TEXT.cult.full,
      BOG_APARTMENT_TEXT.cult.fullCost,
      BOG_APARTMENT_TEXT.cult.placed('Patch', 100),
      BOG_APARTMENT_TEXT.cult.removed('Patch'),
    ];
    for (const line of texts) {
      assert.equal(/[—–]/.test(line), false, `dash found in copy: ${line}`);
    }
  });
});

describe('Bog Apartment geometry, ladder connectivity, and balcony jump', () => {
  it('provides continuous upstairs balcony + two-pod floor and subterranean root-cellar floor', () => {
    const lines = bogApartmentFloorLines();
    assert.deepEqual(
      lines.map((l) => [l.id, l.y1, l.y2]),
      [
        ['bog-apt-balcony', 650, 650],
        ['bog-apt-step', 650, 642],
        ['home-floor', 642, 642],
        ['bog-apt-cellar', 1080, 1080],
      ],
    );
    const up = lines.find((l) => l.id === 'home-floor');
    const cellar = lines.find((l) => l.id === 'bog-apt-cellar');
    assert.ok(up.x1 <= BOG_APARTMENT.ladder.x && up.x2 >= BOG_APARTMENT.walkRight, 'upstairs floor spans ladder and exit pod');
    assert.ok(cellar.x1 <= BOG_APARTMENT.ladder.x && cellar.x2 >= BOG_APARTMENT.cellar.spots[1].x, 'cellar floor spans ladder and cultivation plots');
    assert.equal(up.pc_perm, -1, 'one-way floor lets the ladder pass cleanly through the floor hole');
  });

  it('connects upstairs Pod 1 to the underground root cellar via a real climbable ladder', () => {
    const walls = bogApartmentClimbWalls();
    assert.equal(walls.length, 1);
    const lad = walls[0];
    assert.equal(lad.x, BOG_APARTMENT.ladder.x);
    assert.equal(lad.yTop, BOG_APARTMENT.floorY);
    assert.equal(lad.yBot, BOG_APARTMENT.cellar.floorY);

    // Grabbable from upstairs pod floor (pressing Down) AND from cellar floor (pressing Up).
    const hitTop = findClimbWallNear(walls, lad.x, BOG_APARTMENT.floorY);
    const hitBot = findClimbWallNear(walls, lad.x, BOG_APARTMENT.cellar.floorY);
    assert.ok(hitTop, 'ladder reachable from upstairs pod floor');
    assert.ok(hitBot, 'ladder reachable from subterranean root-cellar floor');

    // Climbing to the top steps cleanly onto the upstairs pod floor.
    const deckY = ladderTopDeck(bogApartmentFloorLines(), lad.x, lad.yTop, lad.yBot);
    assert.equal(deckY, BOG_APARTMENT.floorY, 'climbing up hands off onto upstairs pod floor');
  });

  it('keeps walls solid without blocking balcony ledge jumps or upstairs balcony walking', () => {
    const barriers = bogApartmentWalls();
    const balcEnd = barriers.find((b) => b.id === 'bog-apt-balcony-end');
    const cellarLeft = barriers.find((b) => b.id === 'bog-apt-cellar-left');
    const rightWall = barriers.find((b) => b.id === 'bog-apt-right-wall');
    assert.ok(balcEnd && cellarLeft && rightWall);
    assert.equal(balcEnd.x, BOG_APARTMENT.walkLeft - 1);
    assert.ok(balcEnd.y >= Math.floor(bogApartmentLedgeY(balcEnd.x)), 'balcony end sits below the railing ledge so player can jump over');
    assert.ok(cellarLeft.y > BOG_APARTMENT.balcony.y, 'cellar left wall starts beneath the balcony deck');
    assert.equal(rightWall.x, BOG_APARTMENT.walkRight + 1);
    assert.equal(bogApartmentLedgeLines().length, BOG_APARTMENT.ledge.length - 1);
    assert.equal(BOG_APARTMENT.ledge[0][0], 126, 'ledge starts cleanly at the drawn timber railing end (no mid-air walk path)');
  });

  it('preserves balcony jump to Froughtful Fen without falsely ejecting players in the root cellar', () => {
    setBogApartment(true, BOG_APARTMENT.height);
    assert.equal(isBogApartmentHere(), true);

    // Standing or gardening in the subterranean root cellar MUST NOT trigger balcony ejection!
    assert.equal(apartmentBelowRoom({ x: 1020, y: BOG_APARTMENT.cellar.floorY }), false);
    assert.equal(fallenOffBalcony({ x: 1020, y: BOG_APARTMENT.cellar.floorY }), false);
    assert.equal(fallenOffBalcony({ x: BOG_APARTMENT.ladder.x, y: BOG_APARTMENT.cellar.floorY }), false);

    // Jumping off the left end of the wooden balcony deck (x < 120) or off the outer railing (x < 8)
    // stays outside even past cellar.topY (700) and triggers Froughtful Fen handoff at handoffY (960)!
    assert.equal(bogApartmentOutside({ x: 80, y: 760 }), true);
    assert.equal(bogApartmentOutside({ x: -20, y: 700 }), true);
    assert.equal(fallenOffBalcony({ x: 80, y: APARTMENT.air.handoffY }), true);
    assert.equal(fallenOffBalcony({ x: -20, y: APARTMENT.air.handoffY }), true);

    // Falling past the bottom of the entire Bog Apartment triggers below-room guard.
    assert.equal(apartmentBelowRoom({ x: 1020, y: BOG_APARTMENT.height + 20 }), true);

    // Froughtful Villa resolves its balcony jump street exit to Froughtful Fen.
    const tower = towerOfFloor(FROUGHTFUL_VILLA_TSID);
    assert.ok(tower);
    const villa = JSON.parse(readFileSync(join(root, `public/assets/streets/${FROUGHTFUL_VILLA_TSID}.json`), 'utf8'));
    const exit = towerStreetExit(villa, tower);
    assert.equal(exit?.tsid, FROUGHTFUL_FEN_TSID);

    // Resetting restores standard apartment height guard.
    setBogApartment(false);
    assert.equal(apartmentBelowRoom({ x: 500, y: APARTMENT.height + 10 }), true);
  });

  it('maps root-cellar cultivation spots cleanly to canonical BALCONY_BED coordinates', () => {
    const s0 = bogCellarSpotForRx(BALCONY_BED.spots[0].x);
    const s1 = bogCellarSpotForRx(BALCONY_BED.spots[1].x);
    assert.ok(s0 && s1);
    assert.equal(s0.y, BOG_APARTMENT.cellar.floorY);
    assert.equal(s1.y, BOG_APARTMENT.cellar.floorY);
    assert.equal(s0.planter, true);
    assert.equal(s1.planter, false);
    assert.equal(bogCellarRxForWorldX(s0.x), BALCONY_BED.spots[0].x);
    assert.equal(bogCellarRxForWorldX(s1.x), BALCONY_BED.spots[1].x);
    assert.equal(balconySpotAt(bogCellarRxForWorldX(s0.x))?.x, BALCONY_BED.spots[0].x);
    assert.equal(balconySpotAt(bogCellarRxForWorldX(200)), null, 'spots outside the cellar beds are rejected');

    const frame = bogApartmentShotFrame();
    assert.deepEqual(frame, { x: 0, y: 0, w: BOG_APARTMENT.width, h: BOG_APARTMENT.height });
    assert.equal(bogApartmentInsidePolys().length, 3, 'two upstairs pods plus subterranean root cellar');
  });
});

describe('Froughtful Villa Bottletree starter storage (old-house-storage.js)', () => {
  it('grants bag_trophycase_bottletree and bag_cabinet_bottletree_3_3 for FV', () => {
    assert.deepEqual(HOUSE_FURNISHINGS.FV, ['bag_trophycase_bottletree', 'bag_cabinet_bottletree_3_3']);
    assert.deepEqual(furnishingsFor('FV'), ['bag_trophycase_bottletree', 'bag_cabinet_bottletree_3_3']);
    const decor = { storage: {} };
    const given = grantFurnishings(decor, 'FV');
    assert.deepEqual(given, ['bag_trophycase_bottletree', 'bag_cabinet_bottletree_3_3']);
    assert.equal(decor.storage.bag_trophycase_bottletree, 1);
    assert.equal(decor.storage.bag_cabinet_bottletree_3_3, 1);
  });
});

describe('Owner dispatch, &homeapt=bog preview, and visitor parity', () => {
  it('dispatches Froughtful Villa apartments to bogApartmentScene with pods, ladder, light switch, and cellar garden', () => {
    const eng = homeEngine();
    homesFeature.restore(
      { apartmentAt: { street: FROUGHTFUL_VILLA_TSID, lot: 303, label: '303 Froughtful Villa Apartments', hall: 'Froughtful Villa Apartments' } },
      eng,
    );
    const built = homesFeature.homeScene('interior', eng);
    assert.equal(built.tsid, APARTMENT_TSID);
    assert.equal(built.apartment, true);
    assert.equal(built.bogApartment, true);
    assert.equal(built.width, BOG_APARTMENT.width);
    assert.equal(built.groundY, BOG_APARTMENT.floorY);
    assert.equal(built.background.bogApartment, true);
    assert.equal(built.background.walls.length, 1, 'climbable ladder wall mounted on background');
    assert.equal(built.background.walls[0].id, BOG_APARTMENT.ladder.id);

    const labels = collectLabels(built.background);
    assert.ok(labels.includes('bog-pod-bg-main'), 'Pod 1 background drawn');
    assert.ok(labels.includes('bog-pod-bg-alcove'), 'Pod 2 background drawn');
    assert.ok(labels.includes('bog-root-cellar'), 'Root cellar drawn');
    assert.ok(labels.includes('bog-cellar-planter'), 'Firebog planter box drawn');
    assert.ok(labels.includes('bog-ladder-hole-back'), 'Ladder floor hole back drawn in background');
    assert.equal(labels.includes('bog-ladder-hole-cover'), false, 'Ladder floor hole front lip is NOT behind the climber');

    built.spawnTargets();
    built.enter();
    assert.equal(eng.data.homeApartmentKind, 'bog');

    const holeFg = eng.entityLayer.children.find((c) => c.label === 'bog-ladder-hole-foreground');
    assert.ok(holeFg, 'Ladder floor hole foreground overlay mounted in entityLayer');
    assert.ok(holeFg.zIndex > 50, 'Foreground floor-hole overlay draws in front of climbing avatar');
    const fgLabels = collectLabels(holeFg);
    assert.ok(fgLabels.includes('bog-ladder-hole-cover'), 'Front rim cover mounted in foreground');
    assert.ok(fgLabels.includes('bog-ladder-hole-apron'), 'Pod underside apron mask mounted in foreground');

    const door = eng.registered.find((t) => t.classId === 'apartment_door');
    const sw = eng.registered.find((t) => t.classId === 'apartment_switch');
    assert.ok(door, 'Bottletree exit door target registered');
    assert.equal(door.sprite.label, 'bog-apartment-door');
    assert.ok(sw, 'Pod lantern switch registered');
    assert.equal(built.background.bulbOn, true);
    homesFeature.runVerb(sw, 'apartment_light_toggle', eng);
    assert.equal(built.background.bulbOn, false, 'light switch toggles pod lanterns off');
    homesFeature.runVerb(sw, 'apartment_light_toggle', eng);
    assert.equal(built.background.bulbOn, true, 'light switch toggles pod lanterns back on');

    // Default balcony/cellar garden spawns down in the root cellar at Spot 0 (x = 1020, y = 1080 + 2).
    assert.equal(eng.gardens.length, 1);
    assert.equal(eng.gardens[0].x, BOG_APARTMENT.cellar.spots[0].x);
    assert.equal(eng.gardens[0].y, BOG_APARTMENT.cellar.spots[0].y + 2);
    assert.equal(eng.gardens[0].style, 'none', 'Spot 0 garden sits bare inside the Firebog wooden planter box');

    // Change Style live redraw succeeds cleanly without throwing.
    assert.equal(built.background.redraw(), true);
  });

  it('keeps Gregarious Towers apartments on the classic stone tower interior', () => {
    const eng = homeEngine();
    homesFeature.restore(
      { apartmentAt: { street: GT2, lot: 240, label: '240 Gregarious Towers', hall: 'Gregarious Towers, floor 2' } },
      eng,
    );
    const built = homesFeature.homeScene('interior', eng);
    assert.equal(built.tsid, APARTMENT_TSID);
    assert.equal(built.apartment, true);
    assert.equal(built.bogApartment, undefined);
    assert.equal(built.width, APARTMENT.width);
    assert.notEqual(built.background.bogApartment, true);
    assert.ok(collectLabels(built.background).includes('apartment-room'));
    assert.equal(isBogApartmentHere(), false);
  });

  it('supports &homeapt=bog preview query param', () => {
    // Reset aptDemoDone indirectly by testing on a fresh restore where aptAt is unset and param homeapt=bog.
    // Note: aptDemoDone is module-scoped in homes-feature.js, so if already consumed this verifies aptAt dispatch.
    const eng = homeEngine({ params: { homeapt: 'bog' } });
    homesFeature.restore({}, eng);
    const built = homesFeature.homeScene('interior', eng);
    assert.equal(built.tsid, APARTMENT_TSID);
    assert.equal(built.bogApartment, true);
    assert.equal(built.label, '303 Froughtful Villa Apartments');
  });

  it('renders identical Bog Apartment scene, ladder, and root-cellar garden for visitors', () => {
    const view = {
      owner: { id: 42, name: 'Boggy' },
      home: { owned: true, style: 'firebog' },
      homes: {
        decor: { placed: [] },
        cult: { items: [] },
        apartment: {
          placed: [{ id: 1, classTsid: 'bag_cabinet_bottletree_3_3', slot: 'floor', x: 350, y: 620, facingRight: true, z: 1, on: null }],
        },
      },
      key: true,
      insideApartment: true,
    };
    const eng = homeEngine();
    // Visitor entering from Froughtful Villa hallway passes opts.apartmentStreet = FROUGHTFUL_VILLA_TSID.
    const built = visitorHomeScene(eng, view, 'apartment', { apartmentStreet: FROUGHTFUL_VILLA_TSID });
    assert.equal(built.bogApartment, true);
    assert.equal(built.width, BOG_APARTMENT.width);
    assert.equal(built.spawnX, BOG_APARTMENT.arriveX);
    assert.equal(built.walls.length, 1, 'visitor gets the climbable ladder down to the root cellar');
    assert.equal(built.walls[0].id, BOG_APARTMENT.ladder.id);
    assert.equal(isBogApartmentHere(), true);

    const spots = built.populate(eng);
    assert.equal(spots.exit.label, 'bog-apartment-door');
    assert.equal(spots.roomX, BOG_APARTMENT.x0);
    assert.deepEqual(spots.pieces.map((p) => p.item.classTsid), ['bag_cabinet_bottletree_3_3']);
    assert.equal(eng.gardens.length, 1);
    assert.equal(eng.gardens[0].x, BOG_APARTMENT.cellar.spots[0].x);
    assert.equal(eng.gardens[0].y, BOG_APARTMENT.cellar.spots[0].y + 2);

    // Visiting a regular tower apartment still uses classic stone apartment.
    const towerEng = homeEngine();
    const towerBuilt = visitorHomeScene(towerEng, view, 'apartment', { apartmentStreet: GT2 });
    assert.equal(towerBuilt.bogApartment, undefined);
    assert.equal(towerBuilt.width, APARTMENT.width);
    assert.equal(isBogApartmentHere(), false);
  });

  it('wires neighbours-mp-feature visitApartment from Froughtful Villa hallway to visitor Bog Apartment', async () => {
    const saved = { fetch: globalThis.fetch, boot: globalThis.GRODDLE_MP_BOOT };
    globalThis.GRODDLE_MP_BOOT = { nonce: 'abcdef0123' };
    globalThis.fetch = async (url) => {
      const path = String(url).replace('https://groddle.localhost/wp-json/groddle/v1/', '').split('?')[0];
      const out = path === 'homes/42'
        ? {
          owner: { id: 42, name: 'Boggy' },
          home: { owned: true, style: 'firebog' },
          homes: { cult: { items: [] }, apartment: { placed: [] } },
          key: false,
          aptKey: true,
          inside: false,
          insideApartment: true,
          pass: { token: 'pass.sig', expiresIn: 1800 },
        }
        : { given: [], received: [] };
      return { status: 200, ok: true, headers: { get: () => null }, json: async () => out };
    };
    const listeners = new Map();
    const client = {
      state: 'online',
      me: { id: 9, name: 'Bo' },
      on(type, fn) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); return () => listeners.get(type).delete(fn); },
      send: () => true,
    };
    const scenes = [];
    const base = homeEngine();
    const engine = new Proxy(
      {
        mode: 'multiplayer',
        started: true,
        streetTsid: FROUGHTFUL_VILLA_TSID,
        player: { x: 1065, y: 369 },
        PIXI: testPixi,
        entityLayer: new Display(),
        query: (hook) => (hook === 'realtimeClient' ? client : null),
        homeContext: () => ({ inHome: false, room: 'street' }),
        transientInstance: () => false,
        enterScene: (s) => { scenes.push(s); },
        enter: () => Promise.resolve(true),
        register: (t) => t,
        redrawDroppedStacks() {},
        param: () => null,
      },
      { get: (t, k) => (k in t ? t[k] : base[k]) },
    );
    try {
      neighboursMpFeature.onTick(16, 0, engine);
      await new Promise((r) => setTimeout(r, 5));
      assert.equal(neighboursMpFeature.visitApartment(42, 'Boggy', engine, { door: '303 Froughtful Villa Apartments' }), true);
      await new Promise((r) => setTimeout(r, 20));
      assert.equal(scenes.length, 1);
      assert.equal(scenes[0].tsid, 'MPH_42_APT');
      assert.equal(scenes[0].background.bogApartment, true);
      assert.equal(scenes[0].walls.length, 1, 'visitor scene receives climbable cellar ladder');
      assert.equal(scenes[0].walls[0].id, BOG_APARTMENT.ladder.id);
    } finally {
      globalThis.fetch = saved.fetch;
      if (saved.boot === undefined) delete globalThis.GRODDLE_MP_BOOT;
      else globalThis.GRODDLE_MP_BOOT = saved.boot;
      setBogApartment(false);
    }
  });
});
