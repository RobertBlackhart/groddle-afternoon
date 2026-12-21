/**
 * Froughtful Villa Apartments (Shimla Mirch, hub 63; Austin 2026-12-15, #1324 / #1328): the real Bog
 * Apartments inside a hollow Bottletree on Froughtful Fen (GTJ103U2KJK1BLG), built from Tiny Speck's
 * sole surviving Shimla Mirch apartment template, SM Apartment 01 (GCR18H2DTFS17FB, CC0).
 *
 * What Glitch had (GameServerJS groups/quarter.js, inc_data_pols_prod.js, CC0):
 * - Shimla Mirch's Bottletree apartments were single-street multi-pod quarters (`quarter_style = 'single'`),
 *   entered through a door on a giant Bottletree's wooden balcony out on Froughtful Fen.
 * - Each apartment door inside used Tiny Speck's `door_asset_bottletree_apartment` (148 x 175, CC0) with its
 *   tree-ring oval number plaque (`plate`, digit_0..digit_9, digit_y = 20) and stitched "For Sale" slip (`sign`).
 * - The archived template GCR18H2DTFS17FB ("SM Apartment 01") stays untouched in hub 70 (NO_WAY_IN); this module
 *   instantiates the live building GQF0100000001 in hub 63 (Shimla Mirch, noMap: true) from it and wires the
 *   entrance door onto Froughtful Fen's left Bottletree balcony.
 *
 * PURE (no Pixi, no DOM); tools/build-rebuilt-rooms.mjs writes GQF0100000001.json and updates GTJ103U2KJK1BLG.json.
 */

export const FROUGHTFUL_VILLA_TSID = 'GQF0100000001';
export const FROUGHTFUL_VILLA_TEMPLATE_TSID = 'GCR18H2DTFS17FB';
export const FROUGHTFUL_FEN_TSID = 'GTJ103U2KJK1BLG';
export const FROUGHTFUL_FEN_DOOR_ID = 'door_froughtful_villa';
export const FROUGHTFUL_FEN_SIGN_ID = 'sign_froughtful_villa';
export const FROUGHTFUL_VILLA_EXIT_DOOR_ID = 'door_1300743182545';

/** Tiny Speck's Bottletree apartment door (source/firebog/door_asset_bottletree_apartment.swf, CC0). */
export const BOTTLETREE_APARTMENT_DOOR = Object.freeze({
  sprite: 'door_asset_bottletree_apartment',
  w: 148,
  h: 175,
});

/** Entrance door on Froughtful Fen's left giant Bottletree balcony (plat_1300906158277: -1841..-1714 at y -441). */
export const FROUGHTFUL_FEN_ENTRY = Object.freeze({
  door: Object.freeze({
    id: FROUGHTFUL_FEN_DOOR_ID,
    sprite: 'door_asset_bottletree_centered',
    x: -1778,
    y: -441,
    w: 158,
    h: 187,
  }),
  sign: Object.freeze({
    id: FROUGHTFUL_FEN_SIGN_ID,
    sprite: 'sign_apartment_shimla',
    x: -1960,
    y: -492,
    w: 132,
    h: 72,
    z: 205,
  }),
});

/** Arrival point inside Froughtful Villa Apartments (in front of the middle-center exit door on the blue rug). */
export const FROUGHTFUL_VILLA_ARRIVE = Object.freeze({ x: 998, y: 886 });

/**
 * Ten Bottletree apartments across the three walkable pod tiers of GCR18H2DTFS17FB (bounds 0..2000 x 0..1400):
 * - Bottom-left pod (101) centered over its green rug, bottom-right pod (102-104) under its lanterns.
 * - Middle-left pod (201) centered over its blue rug (reachable by jumping from the left lobby baskets).
 * - Top great pod (301-305) spaced 250 px apart across the flat floor under the 9-lantern chandelier.
 * Each row's `y` is the door foot resting on the back-wall floor seam; `ground` is the walkable floor in front.
 */
export const FROUGHTFUL_VILLA_SPOTS = Object.freeze([
  Object.freeze({ lot: 101, x: 272, y: 1312, ground: 1317 }),
  Object.freeze({ lot: 102, x: 1245, y: 1326, ground: 1342 }),
  Object.freeze({ lot: 103, x: 1445, y: 1331, ground: 1348 }),
  Object.freeze({ lot: 104, x: 1645, y: 1336, ground: 1353 }),
  Object.freeze({ lot: 201, x: 268, y: 642, ground: 651 }),
  Object.freeze({ lot: 301, x: 565, y: 352, ground: 371 }),
  Object.freeze({ lot: 302, x: 815, y: 352, ground: 370 }),
  Object.freeze({ lot: 303, x: 1065, y: 352, ground: 369 }),
  Object.freeze({ lot: 304, x: 1315, y: 352, ground: 368 }),
  Object.freeze({ lot: 305, x: 1565, y: 352, ground: 366 }),
]);

/** #1674: the steps sit in front of the room backgrounds and the lobby baskets (z 8, 9), behind the door band. */
const BOG_STEPS_Z = 12;

/**
 * #1674 (The Catface; Austin 2026-12-21, Explainer dec-21-morning-calls call 3): steps up to pod 201. The
 * template is SM Apartment 01 as Tiny Speck left it, where pod 201 is reached only by a full-height jump onto
 * the lobby basket (its top 135 px over the lobby floor; a plain jump peaks at about 136) and a leap over the
 * chute down to 101. The villa players remember had Tiny Speck's Firebog log-slice steps there; that template
 * (sm_apartment_02..04) is lost. Ours: Tiny Speck's own `wood_steps_1` (CC0, used on Amerran Huddles and
 * Paijanne Feign) set over the top of the chute, its two tiers each a short hop: lobby floor, low tier, high
 * tier, then up through pod 201's floor (a floor you can jump up through, pc_perm -1). The high tier runs left
 * to the pod's edge, so the template's lip wall there (wall_1297896859095, 53 px, which made the last jump
 * a full-height one) goes: stepping off the pod's end now lands on the steps. A wall at the high tier's left
 * end, from just under the pod's floor down to the tier, keeps a walk along the steps from going on down the
 * chute to 101: the way on is a hop up through the pod's floor.
 * The platforms follow the art's tiers as Paijanne Feign lays them (scaled from its 262 x 118).
 */
export const VILLA_STEPS = Object.freeze((() => {
  const x = 662;
  const y = 935;
  const k = 340 / 262;
  const seg = (id, a, b) => Object.freeze({ id, x1: Math.round(x + a[0] * k), y1: Math.round(y + a[1] * k), x2: Math.round(x + b[0] * k), y2: Math.round(y + b[1] * k), pc_perm: -1, item_perm: -1 });
  return {
    removeWalls: Object.freeze(['wall_1297896859095']),
    // The pod's floor (673 at 430 to 720 at 504) is 714 at x 495; the wall starts 2 px under it, so walking off the pod onto the steps still passes.
    walls: Object.freeze([Object.freeze({ id: 'wall_villa_steps_201', x: 495, y: 716, h: 84, pc_perm: null })]),
    deco: Object.freeze({ sprite: 'wood_steps_1', x, y, w: 340, h: Math.round(118 * k), z: BOG_STEPS_Z, r: 0, id: 'villa_steps_201' }),
    platforms: Object.freeze([
      seg('plat_villa_steps_high', [-129, -104], [4, -98]),
      seg('plat_villa_steps_riser_1', [4, -98], [36, -68]),
      seg('plat_villa_steps_low', [36, -68], [95, -52]),
      seg('plat_villa_steps_riser_2', [95, -52], [124, -21]),
    ]),
  };
})());

/** True for a Shimla Mirch / Firebog Bog Apartment building street (either G/L prefix). */
export function isBogApartmentStreet(tsid) {
  const s = String(tsid || '');
  return s.length > 1 && s.slice(1) === FROUGHTFUL_VILLA_TSID.slice(1);
}

/** Z-index base for Bottletree apartment doors inside GQF0100000001 (above room_background* 0..13, below props 54..135). */
export const BOG_DOOR_Z_BASE = 14;
const BOG_PROP_Z_SHIFT = 40;

/**
 * Build Froughtful Villa Apartments (GQF0100000001) from Tiny Speck's archived SM Apartment 01 template
 * (GCR18H2DTFS17FB): unhides its middle-center exit door back to Froughtful Fen, shifts middleground props
 * (z >= 14) above the apartment door band, and mounts the 10 Bottletree apartment doors + plates + For Sale art.
 */
export function froughtfulVillaStreet(template, { fenArrive, quarter, doorDecos = [] }) {
  const street = JSON.parse(JSON.stringify(template));
  street.tsid = FROUGHTFUL_VILLA_TSID;
  street.label = 'Froughtful Villa Apartments';
  street.internalLabel = 'Froughtful Villa Apartments';
  street.hubId = '63';
  street.hubName = 'Shimla Mirch';
  street.noMap = true;
  street.source = `rebuilt from ${FROUGHTFUL_VILLA_TEMPLATE_TSID} (SM Apartment 01, CC0)`;
  street.quarter = quarter;

  const mg = (street.layers || []).find((l) => l.name === 'middleground');
  if (!mg) throw new Error('SM Apartment 01 template has no middleground layer');
  const existing = (mg.decos || [])
    .filter((d) => !String(d.id || '').startsWith('apt_'))
    .map((d) => ({ ...d, z: (Number(d.z) || 0) >= BOG_DOOR_Z_BASE ? (Number(d.z) || 0) + BOG_PROP_Z_SHIFT : (Number(d.z) || 0) }));
  mg.decos = [...existing.filter((d) => d.id !== VILLA_STEPS.deco.id), { ...VILLA_STEPS.deco }, ...doorDecos];
  const stepIds = new Set(VILLA_STEPS.platforms.map((p) => p.id));
  street.platforms = [...(street.platforms || []).filter((p) => !stepIds.has(p.id)), ...VILLA_STEPS.platforms.map((p) => ({ ...p }))];
  const stepWalls = new Set(VILLA_STEPS.walls.map((w) => w.id));
  street.barriers = [...(street.barriers || []).filter((b) => !VILLA_STEPS.removeWalls.includes(b.id) && !stepWalls.has(b.id)), ...VILLA_STEPS.walls.map((w) => ({ ...w }))];

  const exitDoor = (street.doors || []).find((d) => d.id === FROUGHTFUL_VILLA_EXIT_DOOR_ID) || street.doors?.[0];
  if (!exitDoor) throw new Error('SM Apartment 01 template has no exit door');
  exitDoor.hidden = false;
  exitDoor.is_locked = false;
  exitDoor.connect = {
    tsid: `L${FROUGHTFUL_FEN_TSID.slice(1)}`,
    label: 'Froughtful Fen',
    street: FROUGHTFUL_FEN_TSID,
    x: FROUGHTFUL_FEN_ENTRY.door.x,
    y: FROUGHTFUL_FEN_ENTRY.door.y,
    hub_id: '63',
    arrive: { x: fenArrive.x, y: fenArrive.y },
  };
  street.stats = {
    ...(street.stats || {}),
    decoCount: (street.layers || []).reduce((n, l) => n + (l.decos?.length || 0), 0),
    doorCount: (street.doors || []).length,
  };
  return street;
}

/** Index row for Froughtful Villa Apartments in assets/streets/index.json. */
export function froughtfulVillaIndexEntry(street) {
  return {
    tsid: street.tsid,
    label: street.label,
    hubId: street.hubId,
    hubName: street.hubName,
    noMap: true,
    file: `assets/streets/${street.tsid}.json`,
  };
}

/**
 * Add (idempotently) the entrance door + Shimla Mirch signboard onto Froughtful Fen's left Bottletree balcony.
 */
export function froughtfulFenEntry(fenStreet, { villaArrive }) {
  const street = JSON.parse(JSON.stringify(fenStreet));
  const mg = (street.layers || []).find((l) => l.name === 'middleground');
  if (!mg) throw new Error('Froughtful Fen has no middleground layer');
  const s = FROUGHTFUL_FEN_ENTRY.sign;
  mg.decos = [
    ...(mg.decos || []).filter((d) => d.id !== FROUGHTFUL_FEN_SIGN_ID),
    { sprite: s.sprite, x: s.x, y: s.y, w: s.w, h: s.h, z: s.z, r: 0, id: FROUGHTFUL_FEN_SIGN_ID },
  ];
  const d = FROUGHTFUL_FEN_ENTRY.door;
  const { l, t } = street.bounds;
  const door = {
    id: d.id,
    x: Math.round(d.x - l),
    y: Math.round(d.y - 12 - t),
    w: d.w,
    h: d.h,
    sprite: d.sprite,
    key_id: 0,
    requires_level: 0,
    is_locked: false,
    hidden: false,
    connect: {
      tsid: `L${FROUGHTFUL_VILLA_TSID.slice(1)}`,
      label: 'Froughtful Villa Apartments',
      street: FROUGHTFUL_VILLA_TSID,
      x: FROUGHTFUL_VILLA_ARRIVE.x,
      y: FROUGHTFUL_VILLA_ARRIVE.y,
      hub_id: '63',
      arrive: { x: villaArrive.x, y: villaArrive.y },
    },
  };
  street.doors = [...(street.doors || []).filter((x) => x.id !== FROUGHTFUL_FEN_DOOR_ID), door];
  street.stats = {
    ...(street.stats || {}),
    decoCount: (street.layers || []).reduce((n, l) => n + (l.decos?.length || 0), 0),
    doorCount: street.doors.length,
  };
  return street;
}
