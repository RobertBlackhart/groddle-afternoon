/**
 * Froughtful Villa Bog Apartment interiors (#1324 / I496):
 * all 3 authentic underground submarine-windowed Shimla Mirch layouts ('twin', 'stacked', 'grand'),
 * floor-matched defaults + Decorate Layout switcher persistence, zero outdoor balcony/sky,
 * foreground floor-hole masks for every ladder hole, open multi-plot underground root-cellar
 * cultivation (BOG_CELLAR, NO fixed firebog_planter_box_2x3), Bottletree starter storage,
 * QA preview query params (&homeapt=bog|bog1|bog2|bog3 &bogstyle=), visitor parity, and CC0 deco check.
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
} = await import('../public/js/apartment.js?v=9ad0c112');
const { FROUGHTFUL_FEN_TSID, FROUGHTFUL_VILLA_TSID } = await import('../public/js/bog-apartments.js?v=6b7f2f96');
const {
  BOG_APARTMENT,
  BOG_APARTMENT_STYLES,
  BOG_APARTMENT_TEXT,
  BOG_DECO_SPRITES,
  BOG_STYLE_META,
  bogApartmentClimbWalls,
  bogApartmentFloorLines,
  bogApartmentInsidePolys,
  bogApartmentOutside,
  bogApartmentShotFrame,
  bogApartmentWalls,
  bogCellarLadderX,
  bogFurnitureBounds,
  bogStyleSpec,
  defaultBogStyleForLot,
  resolveBogStyle,
  setActiveBogStyle,
} = await import('../public/js/bog-apartment.js?v=c2921c75');
const { fallenOffBalcony, towerOfFloor, towerStreetExit } = await import('../public/js/balcony-jump.js?v=b11b22e9');
const {
  BOG_CELLAR,
  BOG_CELLAR_BED,
  BOG_CELLAR_TEXT,
  bogCellarGarden,
  createBogCellarState,
  cultivate,
  cultivationChoices,
  isBogCellar,
  normalizeCultivationState,
  placementCheck,
  quoteYardExpansion,
  removeCultivation,
} = await import('../public/js/home-cultivation.js?v=82c10582');
const {
  INTERIOR,
  fitBogApartmentFurniture,
  furnitureSize,
  normalizeHomeDecorState,
  placeFurniture,
  placementRoom,
  setBogApartmentLayout,
} = await import('../public/js/home-decor.js?v=02425ca5');
const { gridFurnitureSpot } = await import('../public/js/home-arrange.js?v=d524ae6b');
const { drawArrangeGuides } = await import('../public/js/home-arrange-ui.js?v=aa74f66c');
const { HOUSE_FURNISHINGS, furnishingsFor, grantFurnishings } = await import('../public/js/old-house-storage.js?v=1960a643');
const { findClimbWallNear, ladderTopDeck } = await import('../public/js/street-model.js?v=dd61bc83');
const { homesFeature, visitorHomeScene } = await import('../public/js/features/homes-feature.js?v=f0b338a0');
const { neighboursMpFeature } = await import('../public/js/features/neighbours-mp-feature.js?v=8b7a5069');

const root = join(import.meta.dirname, '..');
const GT2 = 'GDOBRNDMU2V2Q34';

after(() => {
  setBogApartment(false);
  setActiveBogStyle('twin');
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
  let saves = 0;
  let refreshes = 0;
  const base = {
    PIXI: testPixi,
    entityLayer: new Display(),
    fxLayer: new Display(),
    param: (k) => (k in params ? params[k] : null),
    save() { saves += 1; },
    refreshHomeScene() { refreshes += 1; },
    setData: (k, v) => { data[k] = v; },
    toast() {},
    playSound() {},
    pushActivity() {},
    inv: {},
    pc: { level: 60, imagination: 1_000_000 },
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
    get saves() { return saves; },
    get refreshes() { return refreshes; },
  };
  return new Proxy(base, { get: (t, k) => (k in t ? t[k] : typeof k === 'symbol' ? undefined : chain) });
}

describe('Froughtful Villa Bog Apartment CC0 assets, copy, and zero-planter/zero-balcony rules', () => {
  it('references only existing CC0 deco sprites in public/assets/decos/groddle/ with NO fixed firebog_planter_box_2x3', () => {
    assert.ok(BOG_DECO_SPRITES.length >= 25, 'rich submarine pod + root-cellar sprite set across all 3 styles');
    assert.equal(BOG_DECO_SPRITES.includes('firebog_planter_box_2x3'), false, 'no fixed firebog_planter_box_2x3');
    assert.equal(BOG_DECO_SPRITES.includes('ground_rail_1'), false, 'no outdoor balcony deck/rail sprite');
    assert.equal(BOG_DECO_SPRITES.includes('background_horizon_bottletrees_2'), false, 'no outdoor horizon sky');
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
      BOG_APARTMENT_TEXT.layoutNote,
      BOG_APARTMENT_TEXT.cult.strip,
      BOG_APARTMENT_TEXT.cult.choose,
      BOG_APARTMENT_TEXT.cult.carry,
      BOG_APARTMENT_TEXT.cult.note,
      BOG_APARTMENT_TEXT.cult.placed('Patch', 100),
      BOG_APARTMENT_TEXT.cult.removed('Patch'),
      BOG_CELLAR_TEXT.expand,
      BOG_CELLAR_TEXT.ladder,
      BOG_CELLAR_TEXT.edge,
      ...BOG_APARTMENT_STYLES.flatMap((id) => [
        BOG_STYLE_META[id].name,
        BOG_STYLE_META[id].shortName,
        BOG_STYLE_META[id].desc,
      ]),
    ];
    for (const line of texts) {
      assert.equal(/[—–]/.test(line), false, `dash found in copy: ${line}`);
    }
  });
});

describe('All 3 Bog Apartment styles: geometry, ladders, floor-hole masks, and lot defaults', () => {
  it('maps Floor 1 -> twin, Floor 2 -> stacked, Floor 3 -> grand and resolves override > saved > lot > twin', () => {
    assert.deepEqual(BOG_APARTMENT_STYLES, ['twin', 'stacked', 'grand']);
    assert.equal(defaultBogStyleForLot(101), 'twin');
    assert.equal(defaultBogStyleForLot(199), 'twin');
    assert.equal(defaultBogStyleForLot(201), 'stacked');
    assert.equal(defaultBogStyleForLot(250), 'stacked');
    assert.equal(defaultBogStyleForLot(301), 'grand');
    assert.equal(defaultBogStyleForLot(303), 'grand');
    assert.equal(defaultBogStyleForLot(null), 'twin');

    assert.equal(resolveBogStyle({}, { lot: 101 }), 'twin');
    assert.equal(resolveBogStyle({}, { lot: 205 }), 'stacked');
    assert.equal(resolveBogStyle({}, { lot: 303 }), 'grand');
    assert.equal(resolveBogStyle({ bogLayout: 'stacked' }, { lot: 101 }), 'stacked');
    assert.equal(resolveBogStyle({ bogLayout: 'stacked' }, { lot: 101 }, 'grand'), 'grand');
    assert.equal(resolveBogStyle({}, { lot: 101 }, 'bog2'), 'stacked');
    assert.equal(resolveBogStyle({}, { lot: 101 }, 'bog3'), 'grand');
  });

  it('persists bogLayout via setBogApartmentLayout and normalizeHomeDecorState', () => {
    const state = normalizeHomeDecorState({ place: 'apartment', starterKit: true });
    assert.equal(state.bogLayout, undefined);
    const res1 = setBogApartmentLayout(state, 'stacked');
    assert.equal(res1.ok, true);
    assert.equal(state.bogLayout, 'stacked');
    assert.equal(setBogApartmentLayout(state, 'stacked').reason, 'same');
    assert.equal(setBogApartmentLayout(state, 'bogus').ok, false);

    const roundTrip = normalizeHomeDecorState(state);
    assert.equal(roundTrip.bogLayout, 'stacked');
    assert.equal(setBogApartmentLayout(roundTrip, 'grand').ok, true);
    assert.equal(normalizeHomeDecorState(roundTrip).bogLayout, 'grand');
  });

  it('verifies platforms, solid outer walls, climbable ladders, and ladderTopDeck across ALL 3 styles', () => {
    assert.equal(BOG_APARTMENT.width, 1440);
    assert.equal(BOG_APARTMENT.height, 960);
    assert.deepEqual(bogApartmentShotFrame(), { x: 0, y: 0, w: 1440, h: 960 });

    const expectedLadderCounts = { twin: 1, stacked: 1, grand: 2 };
    for (const style of BOG_APARTMENT_STYLES) {
      const spec = bogStyleSpec(style);
      const floors = bogApartmentFloorLines(style);
      const walls = bogApartmentWalls(style);
      const ladders = bogApartmentClimbWalls(style);

      assert.equal(ladders.length, expectedLadderCounts[style], `${style}: expected ladder count`);
      const cellar = floors.find((f) => f.id === 'bog-apt-cellar');
      assert.ok(cellar, `${style}: cellar floor present`);
      assert.equal(cellar.y1, 855);
      assert.equal(cellar.x1, 70);
      assert.equal(cellar.x2, 1370);

      // Outer cavern left & right walls enclose 70..1370 cleanly.
      assert.ok(walls.some((w) => w.id === 'bog-cellar-left'), `${style}: outer left wall`);
      assert.ok(walls.some((w) => w.id === 'bog-cellar-right'), `${style}: outer right wall`);

      // Every ladder is grabbable at both top & bottom and steps cleanly onto its top deck!
      for (const lad of ladders) {
        const hitTop = findClimbWallNear(ladders, lad.x, lad.yTop);
        const hitBot = findClimbWallNear(ladders, lad.x, lad.yBot);
        assert.ok(hitTop && hitTop.wall.id === lad.id, `${style}/${lad.id}: grabbable from top floor`);
        assert.ok(hitBot && hitBot.wall.id === lad.id, `${style}/${lad.id}: grabbable from bottom floor`);
        const deckY = ladderTopDeck(floors, lad.x, lad.yTop, lad.yBot);
        assert.equal(deckY, lad.yTop, `${style}/${lad.id}: climbing hands off onto top deck`);
      }

      // Night interior polygons cover every pod plus the root cavern.
      assert.equal(bogApartmentInsidePolys(style).length, spec.pods.length + 1);
    }

    // Style-specific architectural features
    assert.ok(bogApartmentFloorLines('twin').some((f) => f.id === 'bog-twin-steps' && f.y1 === 394 && f.y2 === 496));
    assert.ok(bogApartmentFloorLines('twin').some((f) => f.id === 'bog-twin-mid-plat' && f.y1 === 716));
    const stackedPlats = bogApartmentFloorLines('stacked').filter((f) => f.id.startsWith('bog-stacked-plat-')).map((f) => f.y1);
    assert.deepEqual(stackedPlats, [532, 652, 728], 'stacked cavern has 3 jumpable terraced cave platforms');
    assert.ok(bogApartmentFloorLines('grand').some((f) => f.id === 'bog-grand-threshold' && f.y1 === 294 && f.y2 === 304));
    assert.ok(bogStyleSpec('grand').porthole, 'grand layout has signature submarine porthole window on ladder shaft');
  });

  it('has NO outdoor balcony and never triggers balcony-jump from inside Froughtful Villa', () => {
    setBogApartment(true, BOG_APARTMENT.height);
    assert.equal(isBogApartmentHere(), true);
    assert.equal(bogApartmentOutside({ x: 70, y: 855 }), false);
    assert.equal(bogApartmentOutside({ x: -20, y: 900 }), false);
    assert.equal(fallenOffBalcony({ x: 50, y: 855 }), false);
    assert.equal(fallenOffBalcony({ x: -20, y: 1200 }), false);
    assert.equal(apartmentBelowRoom({ x: 720, y: 855 }), false);
    assert.equal(apartmentBelowRoom({ x: 720, y: BOG_APARTMENT.height + 20 }), true);

    // Keep towerOfFloor('GQF0100000001') untouched for tests/apartment-balcony-jump.test.js.
    const tower = towerOfFloor(FROUGHTFUL_VILLA_TSID);
    assert.ok(tower);
    const villa = JSON.parse(readFileSync(join(root, `public/assets/streets/${FROUGHTFUL_VILLA_TSID}.json`), 'utf8'));
    assert.equal(towerStreetExit(villa, tower)?.tsid, FROUGHTFUL_FEN_TSID);

    setBogApartment(false);
    assert.equal(apartmentBelowRoom({ x: 500, y: APARTMENT.height + 10 }), true);
  });
});

describe('Open multi-plot underground root-cellar cultivation (BOG_CELLAR)', () => {
  it('starts with 1 bare-soil Crop Garden and 2 Patches clear of every style ladder, and supports 5+ cultivations freely', () => {
    const cellar = createBogCellarState();
    assert.equal(isBogCellar(cellar), true);
    assert.equal(cellar.yard, BOG_CELLAR);
    assert.equal(cellar.items.length, 3, 'starter layout: 1 bare-soil garden + 2 patches');
    assert.equal(bogCellarGarden(cellar, cellar.items[0])?.style, 'none', 'starter garden sits bare in underground earth');

    // Choices include Patches, Gardens, Dirt Piles, Peat Bogs, Rocks, etc., and NEVER Tower.
    const choices = cultivationChoices(cellar, { level: 60, imagination: 1_000_000 });
    assert.ok(choices.some((c) => c.protoClass === 'proto_patch'));
    assert.ok(choices.some((c) => c.protoClass === 'proto_crop_garden_medium'));
    assert.ok(choices.some((c) => c.protoClass === 'proto_herb_garden_small'));
    assert.ok(choices.some((c) => c.protoClass === 'proto_dirt_pile'));
    assert.ok(choices.some((c) => c.protoClass === 'proto_peat'));
    assert.ok(choices.some((c) => c.protoClass === 'proto_dullite_rock'));
    assert.equal(choices.some((c) => c.kind === 'tower'), false, 'no Tower underground');

    // Cannot expand root cellar.
    assert.equal(quoteYardExpansion(cellar, { imagination: 1_000_000 }).ok, false);

    // Ladder foot clearance is enforced for every style (340, 700, 1240).
    for (const style of BOG_APARTMENT_STYLES) {
      setActiveBogStyle(style);
      const lx = bogCellarLadderX(style);
      const onLadder = placementCheck(cellar, 'proto_dullite_rock', lx);
      assert.equal(onLadder.ok, false, `${style}: rejects cultivation on ladder foot x=${lx}`);
      assert.equal(onLadder.msg, BOG_CELLAR_TEXT.ladder);
    }

    // Place 5+ cultivations freely across the wide cellar floor!
    setActiveBogStyle('stacked'); // ladderX = 700
    const pc = { level: 60, imagination: 1_000_000 };
    const r1 = cultivate(cellar, pc, 'proto_dirt_pile', 160, { rng: () => 0 });
    assert.equal(r1.ok, true, `place #4 dirt pile: ${r1.msg}`);
    const r2 = cultivate(cellar, pc, 'proto_dullite_rock', 340, { rng: () => 0 });
    assert.equal(r2.ok, true, `place #5 rock: ${r2.msg}`);
    const r3 = cultivate(cellar, pc, 'proto_dullite_rock', 1284, { rng: () => 0 });
    assert.equal(r3.ok, true, `place #6 rock: ${r3.msg}`);
    assert.equal(cellar.items.length, 6, 'holds 6 cultivations simultaneously');

    // Round-trip through normalizeCultivationState preserves all items and yard kind.
    const restored = normalizeCultivationState(JSON.parse(JSON.stringify(cellar)));
    assert.equal(isBogCellar(restored), true);
    assert.equal(restored.items.length, 6);
    assert.deepEqual(restored.items.map((r) => r.rx), cellar.items.map((r) => r.rx));

    // Removal works cleanly.
    assert.equal(removeCultivation(restored, r3.item.id).ok, true);
    assert.equal(restored.items.length, 5);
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

describe('Owner dispatch across all 3 styles, Decorate Layout tab, save/restore, and visitor parity', () => {
  it('dispatches all 3 floors to twin / stacked / grand with foreground hole masks on EVERY floor hole', () => {
    const cases = [
      { lot: 101, style: 'twin', walls: 1, holes: 1, hasPorthole: false },
      { lot: 201, style: 'stacked', walls: 1, holes: 2, hasPorthole: false },
      { lot: 303, style: 'grand', walls: 2, holes: 2, hasPorthole: true },
    ];
    for (const c of cases) {
      const eng = homeEngine();
      homesFeature.restore(
        { apartmentAt: { street: FROUGHTFUL_VILLA_TSID, lot: c.lot, label: `${c.lot} Froughtful Villa Apartments`, hall: 'Froughtful Villa Apartments' } },
        eng,
      );
      const built = homesFeature.homeScene('interior', eng);
      assert.equal(built.tsid, APARTMENT_TSID);
      assert.equal(built.apartment, true);
      assert.equal(built.bogApartment, true);
      assert.equal(built.bogStyle, c.style, `lot ${c.lot} defaults to ${c.style}`);
      assert.equal(built.width, 1440);
      assert.equal(built.background.worldH, 960);
      assert.equal(built.background.worldLeft, 0);
      assert.equal(built.background.bogStyle, c.style);
      assert.equal(built.background.walls.length, c.walls);

      const bgLabels = collectLabels(built.background);
      assert.ok(bgLabels.includes('bog-earth-surround'), 'pitch-black Bottletree earth surround');
      assert.ok(bgLabels.includes('bog-root-cellar'), 'subterranean root cellar drawn');
      assert.equal(bgLabels.includes('bog-cellar-planter'), false, 'no fixed firebog_planter_box_2x3');
      assert.equal(bgLabels.includes('bog-apartment-sky'), false, 'no outdoor sky');
      assert.equal(bgLabels.includes('bog-balcony'), false, 'no outdoor balcony');
      assert.ok(bgLabels.includes('bog-ladder-hole-back'), 'hole back in bgLayer');
      assert.equal(bgLabels.includes('bog-ladder-hole-cover'), false, 'hole cover NOT in bgLayer');

      built.spawnTargets();
      built.enter();
      assert.equal(eng.data.homeApartmentKind, 'bog');
      assert.equal(eng.data.homeBogStyle, c.style);

      // Foreground floor-hole overlay in entityLayer above climbing avatar (zIndex > 50) covers EVERY hole!
      const holeFg = eng.entityLayer.children.find((ch) => ch.label === 'bog-ladder-hole-foreground');
      assert.ok(holeFg, `${c.style}: foreground hole overlay mounted`);
      assert.ok(holeFg.zIndex > 50, `${c.style}: zIndex above climbing avatar`);
      const fgLabels = collectLabels(holeFg);
      const covers = fgLabels.filter((l) => l.startsWith('bog-ladder-hole-cover'));
      const aprons = fgLabels.filter((l) => l.startsWith('bog-ladder-hole-apron'));
      assert.equal(covers.length, c.holes, `${c.style}: every floor hole has a foreground cover`);
      assert.equal(aprons.length, c.holes, `${c.style}: every floor hole has a foreground apron`);
      assert.equal(fgLabels.includes('bog-porthole-frame'), c.hasPorthole, `${c.style}: porthole presence`);

      // Door & switch work in every style.
      const door = eng.registered.find((t) => t.classId === 'apartment_door');
      const sw = eng.registered.find((t) => t.classId === 'apartment_switch');
      assert.ok(door && sw);
      assert.equal(built.background.bulbOn, true);
      homesFeature.runVerb(sw, 'apartment_light_toggle', eng);
      assert.equal(built.background.bulbOn, false);
      homesFeature.runVerb(sw, 'apartment_light_toggle', eng);
      assert.equal(built.background.bulbOn, true);

      // Starter root-cellar bare-soil garden spawns at BOG_CELLAR_BED.groundY (855).
      assert.equal(eng.gardens.length, 1);
      assert.equal(eng.gardens[0].x, BOG_CELLAR_BED.garden.rx);
      assert.equal(eng.gardens[0].y, BOG_CELLAR_BED.groundY + 2);
      assert.equal(eng.gardens[0].style, 'none');

      // Change Style live redraw succeeds cleanly.
      assert.equal(built.background.redraw(), true);
    }
  });

  it('persists bogLayout and bogCellar separately from tower balcony in save/restore', () => {
    const eng = homeEngine();
    homesFeature.restore(
      {
        apartmentAt: { street: FROUGHTFUL_VILLA_TSID, lot: 101, label: '101 Froughtful Villa Apartments', hall: 'Froughtful Villa Apartments' },
        apartment: {
          bogLayout: 'grand',
          balcony: { yard: 'balcony', items: [{ id: 1, protoClass: 'proto_patch', rx: 300 }] },
          bogCellar: {
            yard: BOG_CELLAR,
            items: [
              { id: 1, protoClass: 'proto_crop_garden_small', rx: 520 },
              { id: 2, protoClass: 'proto_patch', rx: 855 },
              { id: 3, protoClass: 'proto_dullite_rock', rx: 220 },
            ],
          },
        },
      },
      eng,
    );
    const built = homesFeature.homeScene('interior', eng);
    assert.equal(built.bogStyle, 'grand', 'saved bogLayout overrides floor 1 default');
    built.spawnTargets();
    built.enter();

    const saved = homesFeature.save();
    assert.equal(saved.apartment.bogLayout, 'grand');
    assert.equal(saved.apartment.balcony.items.length, 1, 'tower balcony preserved untouched');
    assert.equal(saved.apartment.bogCellar.items.length, 3, 'bog root cellar saved independently');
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

  it('supports &homeapt=bog2 and &bogstyle= preview query params', () => {
    const eng = homeEngine({ params: { homeapt: 'bog2' } });
    homesFeature.restore({}, eng);
    const built = homesFeature.homeScene('interior', eng);
    assert.equal(built.tsid, APARTMENT_TSID);
    assert.equal(built.bogApartment, true);
    assert.equal(built.bogStyle, 'stacked');
    assert.equal(built.label, '201 Froughtful Villa Apartments');

    const engOverride = homeEngine({ params: { bogstyle: 'grand' } });
    homesFeature.restore(
      { apartmentAt: { street: FROUGHTFUL_VILLA_TSID, lot: 101, label: '101 Froughtful Villa Apartments', hall: 'Froughtful Villa Apartments' } },
      engOverride,
    );
    const overridden = homesFeature.homeScene('interior', engOverride);
    assert.equal(overridden.bogStyle, 'grand');
  });

  it('renders identical chosen Bog Apartment layout, ladders, hole masks, and root cellar for visitors', () => {
    const view = {
      owner: { id: 42, name: 'Boggy' },
      home: { owned: true, style: 'firebog' },
      homes: {
        decor: { placed: [] },
        cult: { items: [] },
        apartment: {
          bogLayout: 'stacked',
          placed: [{ id: 1, classTsid: 'bag_cabinet_bottletree_3_3', slot: 'floor', x: 350, y: 620, facingRight: true, z: 1, on: null }],
          bogCellar: {
            yard: BOG_CELLAR,
            items: [
              { id: 1, protoClass: 'proto_crop_garden_small', rx: 520 },
              { id: 2, protoClass: 'proto_herb_garden_small', rx: 220 },
              { id: 3, protoClass: 'proto_patch', rx: 855 },
              { id: 4, protoClass: 'proto_dullite_rock', rx: 1085 },
            ],
          },
        },
      },
      key: true,
      insideApartment: true,
    };
    const eng = homeEngine();
    const built = visitorHomeScene(eng, view, 'apartment', { apartmentStreet: FROUGHTFUL_VILLA_TSID, lot: 101 });
    assert.equal(built.bogApartment, true);
    assert.equal(built.bogStyle, 'stacked', 'visitor sees owner chosen bogLayout');
    assert.equal(built.width, 1440);
    assert.equal(built.spawnX, bogStyleSpec('stacked').arriveX);
    assert.equal(built.walls.length, 1, 'visitor gets continuous stacked climbable ladder');
    assert.equal(isBogApartmentHere(), true);

    const spots = built.populate(eng);
    assert.equal(spots.exit.label, 'bog-apartment-door');
    assert.equal(spots.roomX, bogStyleSpec('stacked').x0);
    assert.deepEqual(spots.pieces.map((p) => p.item.classTsid), ['bag_cabinet_bottletree_3_3']);
    assert.equal(eng.gardens.length, 2, 'visitor sees both underground gardens');
    assert.equal(eng.gardens[0].x, 520);
    assert.equal(eng.gardens[0].y, 857);
    assert.equal(eng.gardens[1].x, 220);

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
      assert.equal(scenes[0].background.bogStyle, 'grand', 'lot 303 door resolves floor 3 Grand 3-Pod default');
      assert.equal(scenes[0].walls.length, 2, 'visitor scene receives both climbable ladders');
    } finally {
      globalThis.fetch = saved.fetch;
      if (saved.boot === undefined) delete globalThis.GRODDLE_MP_BOOT;
      else globalThis.GRODDLE_MP_BOOT = saved.boot;
      setBogApartment(false);
    }
  });
});

describe('#1375 (R57): fitBogApartmentFurniture clamps migrated/layout-switched furniture inside pod & clears doorway', () => {
  function assertFitsPod(state, style) {
    const b = bogFurnitureBounds(style);
    const byId = new Map(state.placed.map((r) => [r.id, r]));
    for (const row of state.placed) {
      if (row.on && byId.has(row.on)) continue;
      const { w, h } = furnitureSize(row.classTsid, row.upgradeId);
      const half = Math.ceil(w / 2);
      assert.ok(row.x - half >= b.left - 1 && row.x + half <= b.right + 1, `${style} ${row.classTsid}: x=${row.x} ± ${half} inside [${b.left}, ${b.right}]`);
      if (row.slot === 'ceiling') {
        assert.equal(row.y, b.ceilingY, `${style} ${row.classTsid}: ceiling hangs at pod ceiling ${b.ceilingY}`);
      }
      if (row.slot === 'wall') {
        assert.ok(row.y - h >= b.ceilingY, `${style} ${row.classTsid}: wall piece top ${row.y - h} below pod ceiling ${b.ceilingY}`);
      }
      const top = row.slot === 'ceiling' ? row.y : row.y - h;
      const bottom = row.slot === 'ceiling' ? row.y + h : row.y;
      const hitsY = bottom > b.door.top && top < b.door.bottom;
      const hitsX = row.x + half > b.door.left && row.x - half < b.door.right;
      assert.equal(hitsY && hitsX, false, `${style} ${row.classTsid} at (${row.x}, ${row.y}) must not overlap doorway ${JSON.stringify(b.door)}`);
    }
  }

  for (const style of BOG_APARTMENT_STYLES) {
    it(`${style}: migrated standard-apartment furniture (ceiling, wall, doorway table + rider, edge pieces) settles inside pod and clears spec.door`, () => {
      const b = bogFurnitureBounds(style);
      const doorMidX = Math.round((b.door.left + b.door.right) / 2);
      const state = normalizeHomeDecorState({
        place: 'apartment',
        starterKit: true,
        storage: {
          furniture_ceilinglamp: 1,
          furniture_painting: 1,
          furniture_table: 1,
          furniture_tablelamp: 1,
          furniture_chair: 2,
        },
      });
      const ceil = placeFurniture(state, {}, 'furniture_ceilinglamp', { x: doorMidX }).item;
      const wall = placeFurniture(state, {}, 'furniture_painting', { x: doorMidX, y: 290 }).item;
      const table = placeFurniture(state, {}, 'furniture_table', { x: doorMidX }).item;
      const lamp = placeFurniture(state, {}, 'furniture_tablelamp', { x: doorMidX }).item;
      assert.equal(lamp.on, table.id, 'table lamp rides on the table');
      const leftEdge = placeFurniture(state, {}, 'furniture_chair', { x: 160 }).item;
      const rightEdge = placeFurniture(state, {}, 'furniture_chair', { x: 890 }).item;
      const dxLampBefore = lamp.x - table.x;
      const dyLampBefore = lamp.y - table.y;

      assert.equal(ceil.y, INTERIOR.ceilingY, 'starts at standard house ceiling before migration');
      const moved = fitBogApartmentFurniture(state, style);
      assert.ok(moved >= 4, `${style}: moved out-of-bounds / doorway pieces (${moved})`);
      assertFitsPod(state, style);
      assert.equal(lamp.x - table.x, dxLampBefore, `${style}: rider keeps x offset on moved host`);
      assert.equal(lamp.y - table.y, dyLampBefore, `${style}: rider keeps y offset on moved host`);
      assert.ok(leftEdge.x > 160, `${style}: left edge chair pulled inside pod`);
      assert.ok(rightEdge.x < 890, `${style}: right edge chair pulled inside pod`);
      assert.ok(wall.y > 290, `${style}: wall painting lowered under pod ceiling`);
    });
  }

  it('preserves user placements that already fit cleanly inside the active pod and clear the door', () => {
    for (const style of BOG_APARTMENT_STYLES) {
      const b = bogFurnitureBounds(style);
      const state = normalizeHomeDecorState({
        place: 'apartment',
        starterKit: true,
        bogLayout: style,
        storage: { furniture_chair: 2, furniture_painting: 1, furniture_ceilinglamp: 1 },
      });
      const leftChair = placeFurniture(state, {}, 'furniture_chair', { x: b.left + 80 }).item;
      const rightChair = placeFurniture(state, {}, 'furniture_chair', { x: b.right - 80 }).item;
      const wall = placeFurniture(state, {}, 'furniture_painting', { x: b.left + 90, y: b.floorY - 40 }).item;
      const ceil = placeFurniture(state, {}, 'furniture_ceilinglamp', { x: b.left + 90 }).item;
      // Set ceiling lamp to pod's own ceiling height as a valid placement.
      ceil.y = b.ceilingY;
      const before = state.placed.map((r) => ({ id: r.id, x: r.x, y: r.y }));
      const moved = fitBogApartmentFurniture(state, style);
      assert.equal(moved, 0, `${style}: valid placements must stay untouched`);
      assert.deepEqual(state.placed.map((r) => ({ id: r.id, x: r.x, y: r.y })), before);
      assert.ok(leftChair && rightChair && wall);
    }
  });

  it('setBogApartmentLayout invokes fitBogApartmentFurniture across twin -> stacked -> grand -> twin and round-trips through normalizeHomeDecorState', () => {
    const state = normalizeHomeDecorState({
      place: 'apartment',
      starterKit: true,
      storage: { furniture_ceilinglamp: 1, furniture_table: 1, furniture_chair: 1 },
    });
    placeFurniture(state, {}, 'furniture_ceilinglamp', { x: 525 });
    placeFurniture(state, {}, 'furniture_table', { x: 525 });
    placeFurniture(state, {}, 'furniture_chair', { x: 870 });

    for (const next of ['twin', 'stacked', 'grand', 'twin']) {
      const res = setBogApartmentLayout(state, next);
      assert.equal(res.ok, true, `switch to ${next}`);
      assertFitsPod(state, next);
      const reloaded = normalizeHomeDecorState(state);
      assert.equal(reloaded.bogLayout, next);
      assertFitsPod(reloaded, next);
    }
  });

  it('owner bogApartmentScene and visitorHomeScene both fit migrated furniture on load', () => {
    const engine = homeEngine();
    homesFeature.restore(
      {
        apartmentAt: { street: FROUGHTFUL_VILLA_TSID, lot: 201, label: '201 Froughtful Villa', hall: 'Froughtful Villa, floor 2' },
        apartment: {
          place: 'apartment',
          starterKit: true,
          placed: [
            { id: 1, classTsid: 'furniture_ceilinglamp', slot: 'ceiling', x: 525, y: 207, facingRight: true, z: 1, on: null },
            { id: 2, classTsid: 'furniture_table', slot: 'floor', x: 525, y: 590, facingRight: true, z: 2, on: null, plat: 'chair' },
          ],
        },
      },
      engine,
    );
    const built = homesFeature.homeScene('interior', engine);
    assert.equal(built.bogStyle, 'stacked');
    const saved = homesFeature.save();
    assertFitsPod(saved.apartment, 'stacked');

    const vBuilt = visitorHomeScene(
      engine,
      {
        owner: { id: 9, name: 'Ada' },
        apartment: { street: FROUGHTFUL_VILLA_TSID, lot: 303 },
        homes: {
          apartment: {
            place: 'apartment',
            starterKit: true,
            placed: [
              { id: 1, classTsid: 'furniture_ceilinglamp', slot: 'ceiling', x: 535, y: 207, facingRight: true, z: 1, on: null },
              { id: 2, classTsid: 'furniture_table', slot: 'floor', x: 535, y: 590, facingRight: true, z: 2, on: null, plat: 'chair' },
            ],
          },
        },
      },
      'apartment',
    );
    assert.equal(vBuilt.bogStyle, 'grand');
    const pop = vBuilt.populate(engine);
    const bGrand = bogFurnitureBounds('grand');
    for (const { item } of pop.pieces) {
      const { w, h } = furnitureSize(item.classTsid, item.upgradeId);
      const half = Math.ceil(w / 2);
      const top = item.slot === 'ceiling' ? item.y : item.y - h;
      const bottom = item.slot === 'ceiling' ? item.y + h : item.y;
      assert.equal(bottom > bGrand.door.top && top < bGrand.door.bottom && item.x + half > bGrand.door.left && item.x - half < bGrand.door.right, false, 'visitor bog piece clears doorway');
      if (item.slot === 'ceiling') assert.equal(item.y, bGrand.ceilingY, 'visitor bog ceiling piece sits at pod ceiling');
    }
  });
});

describe('#1403: Bog Apartment grand & stacked door floor seating and flanking post_wood_1 framing', () => {
  it('seats door_asset_interior1 flush on the floor seam in grand (306) and stacked (614) with symmetric clipped flanking posts', () => {
    const expected = {
      stacked: { podId: 'lower', doorY: 614, floorY: 612 },
      grand: { podId: 'upperRight', doorY: 306, floorY: 304 },
    };
    for (const [style, exp] of Object.entries(expected)) {
      const spec = bogStyleSpec(style);
      assert.equal(spec.door.y, exp.doorY, `${style}: door seated flush on floor seam`);
      assert.equal(spec.door.y - exp.floorY, 2, `${style}: door bottom sits 2px into floor seam`);

      const pod = spec.pods.find((p) => p.id === exp.podId);
      assert.ok(pod, `${style}: entrance pod ${exp.podId} exists`);
      const leftPost = pod.decor.find((d) => d.label === 'bog-post-left');
      const rightPost = pod.decor.find((d) => d.label === 'bog-post-right');
      assert.ok(leftPost && rightPost, `${style}: both flanking post_wood_1 beams present`);
      assert.equal(leftPost.sprite, 'post_wood_1');
      assert.equal(rightPost.sprite, 'post_wood_1');
      assert.equal(rightPost.flip, true, `${style}: right post mirrored`);
      assert.equal(leftPost.clipToPod, true, `${style}: left post clipped neatly inside pod`);
      assert.equal(rightPost.clipToPod, true, `${style}: right post clipped neatly inside pod`);

      // Symmetric framing on left and right sides of the door.
      assert.equal(spec.door.x - leftPost.x, rightPost.x - spec.door.x, `${style}: posts symmetric around door`);
      assert.ok(leftPost.x < spec.door.x - spec.door.w / 2, `${style}: left post flanks left side of door`);
      assert.ok(rightPost.x > spec.door.x + spec.door.w / 2, `${style}: right post flanks right side of door`);

      // Posts stay neatly inside the pod height and clear of the wall switch.
      assert.ok(leftPost.y - leftPost.h >= pod.inner.y, `${style}: post top sits inside pod ceiling`);
      assert.ok(spec.wallSwitch.x - spec.wallSwitch.w / 2 >= rightPost.x + rightPost.w / 2, `${style}: wall switch clears right post`);

      // Rendered background includes both posts.
      const eng = homeEngine();
      homesFeature.restore(
        {
          apartmentAt: {
            street: FROUGHTFUL_VILLA_TSID,
            lot: style === 'grand' ? 303 : 201,
            label: `${style === 'grand' ? 303 : 201} Froughtful Villa Apartments`,
            hall: 'Froughtful Villa Apartments',
          },
        },
        eng,
      );
      const built = homesFeature.homeScene('interior', eng);
      const labels = collectLabels(built.background);
      assert.ok(labels.includes('bog-post-left') && labels.includes('bog-post-right'), `${style}: framing posts mounted in scene`);
    }
  });
});

describe('#1395: Bog Apartment Decorate grid bounds and swapBox/guide vertical alignment', () => {
  it('draws Decorate grid strictly inside the active Bog pod inner bounds across all 3 floor defaults (without explicit bogLayout)', () => {
    class RecordingGraphics extends Display {
      constructor() {
        super();
        this.moves = [];
        this.lines = [];
        this.rects = [];
      }
      moveTo(x, y) { this.moves.push([x, y]); return this; }
      lineTo(x, y) { this.lines.push([x, y]); return this; }
      roundRect(x, y, w, h) { this.rects.push({ x, y, w, h }); return this; }
      stroke() { return this; }
      fill() { return this; }
    }
    const recPixi = new Proxy(
      { Graphics: RecordingGraphics },
      { get: (t, k) => (k in t ? t[k] : testPixi[k]) },
    );
    const prevStorage = globalThis.localStorage;
    const store = new Map([['groddle-home-arrange-v1', JSON.stringify({ grid: 'medium', guides: true })]]);
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
    };

    try {
      for (const [lot, style] of [[101, 'twin'], [201, 'stacked'], [303, 'grand']]) {
        const eng = homeEngine();
        eng.PIXI = recPixi;
        eng.learnedSkills = ['nudgery_2'];
        eng.inv = { furniture_chair: 1 };
        homesFeature.restore(
          { apartmentAt: { street: FROUGHTFUL_VILLA_TSID, lot, label: `${lot} Froughtful Villa Apartments`, hall: 'Froughtful Villa Apartments' } },
          eng,
        );
        const built = homesFeature.homeScene('interior', eng);
        built.spawnTargets();
        built.enter();

        // Enter Decorate mode via pack place_furniture and ensure the Nudgery II grid is on.
        assert.equal(homesFeature.runPackVerb('furniture_chair', 'place_furniture', eng), true, `${style}: enters Decorate mode`);
        let grid = eng.entityLayer.children.find((ch) => ch.label === 'arrange-grid');
        if (!grid) {
          homesFeature.homeArrange('grid', eng);
          grid = eng.entityLayer.children.find((ch) => ch.label === 'arrange-grid');
        }
        assert.ok(grid, `${style}: arrange-grid drawn in Decorate mode`);

        const b = bogFurnitureBounds(style);
        const expectedLeft = b.left + b.x0;
        const expectedRight = b.right + b.x0;
        const expectedTop = b.ceilingY + b.y0;
        const expectedBottom = b.floorY + b.y0;

        // Every drawn line stays within the active pod's inner bounds (plus 1px drop-shade offset).
        assert.ok(grid.moves.length > 0 && grid.lines.length > 0, `${style}: grid drew segments`);
        const allPts = [...grid.moves, ...grid.lines];
        const minX = Math.min(...allPts.map(([x]) => x));
        const maxX = Math.max(...allPts.map(([x]) => x));
        const minY = Math.min(...allPts.map(([, y]) => y));
        const maxY = Math.max(...allPts.map(([, y]) => y));

        assert.equal(minX, expectedLeft, `${style}: grid left matches pod inner left`);
        assert.ok(maxX <= expectedRight + 1, `${style}: grid right ${maxX} inside pod right ${expectedRight + 1}`);
        assert.equal(minY, expectedTop, `${style}: grid top matches pod inner ceiling`);
        assert.ok(maxY <= expectedBottom + 1, `${style}: grid bottom ${maxY} inside pod floor ${expectedBottom + 1}`);
        assert.ok(maxY < 660, `${style}: grid never leaks to standard INTERIOR.floorFront (663)`);
      }
    } finally {
      if (prevStorage === undefined) delete globalThis.localStorage;
      else globalThis.localStorage = prevStorage;
    }
  });

  it('gridFurnitureSpot resolves bogStyle without explicit decor.bogLayout, and drawArrangeGuides shifts lines & swapBox by y0', () => {
    const state = normalizeHomeDecorState({ place: 'apartment', starterKit: true });
    assert.equal(state.bogLayout, undefined);
    const grandRoom = placementRoom(state, 'grand');
    const snapped = gridFurnitureSpot(state, 'furniture_chair', { x: grandRoom.start + 13, y: 620, bogStyle: 'grand' }, 20);
    assert.equal(snapped.x, grandRoom.start + 20, 'snaps against grand pod start instead of default 150');

    class RecordingGraphics extends Display {
      constructor() {
        super();
        this.moves = [];
        this.lines = [];
        this.rects = [];
      }
      moveTo(x, y) { this.moves.push([x, y]); return this; }
      lineTo(x, y) { this.lines.push([x, y]); return this; }
      roundRect(x, y, w, h) { this.rects.push({ x, y, w, h }); return this; }
      stroke() { return this; }
      fill() { return this; }
    }
    const recPixi = { Graphics: RecordingGraphics };
    const layer = new Display();
    const spec = bogStyleSpec('grand'); // x0 = 470, y0 = -316
    const g = drawArrangeGuides(recPixi, layer, null, {
      lines: [
        { axis: 'x', at: 300, from: 400, to: 620, kind: 'center' },
        { axis: 'y', at: 500, from: 250, to: 400, kind: 'bottom' },
      ],
      x0: spec.x0,
      y0: spec.y0,
      swapBox: { x: 300 + spec.x0, y: 520 + spec.y0, w: 60, h: 100 },
    });
    assert.ok(g);
    assert.deepEqual(g.moves[0], [300 + spec.x0, 400 + spec.y0 - 12], 'vertical guide shifted by x0 and y0');
    assert.deepEqual(g.lines[0], [300 + spec.x0, 620 + spec.y0 + 12]);
    assert.deepEqual(g.moves[1], [250 + spec.x0 - 12, 500 + spec.y0], 'horizontal guide shifted by x0 and y0');
    assert.deepEqual(g.lines[1], [400 + spec.x0 + 12, 500 + spec.y0]);
    assert.equal(g.rects[0].x, 300 + spec.x0 - 6);
    assert.equal(g.rects[0].y, 520 + spec.y0 - 6, 'swapBox y aligned with roomY0()');

    // Source check: homes-feature.js passes bogStyle to placementRoom and adds roomY0() to swapBox.y.
    const homesSrc = readFileSync(join(root, 'public/js/features/homes-feature.js'), 'utf8');
    assert.match(homesSrc, /placementRoom\(decor,\s*bogStyle\)/, 'drawArrangeGridNow passes bogStyle to placementRoom');
    assert.match(homesSrc, /y:\s*sb\.y \+ \(swapRow \? roomY0\(\) : 0\)/, 'drawArrangeLive adds roomY0() to swapBox.y');
  });
});
