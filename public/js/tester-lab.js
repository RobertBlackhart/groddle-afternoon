/**
 * The Testers' Lab (ours): a permanent gated dark-room hangout for testers with > 25 report points
 * or administrators. Pure rules, copy, layout coordinates, and street JSON builder (no Pixi, no DOM).
 *
 * - tools/build-rebuilt-rooms.mjs writes public/assets/streets/GIFTESTERSLAB01.json and its index row
 *   (not listed on any public hub map).
 * - features/tester-lab-feature.js draws the lighting pools, animated decos, interactive stations,
 *   modals, and online websocket hooks.
 * - Online multiplayer maps GIFTESTERSLAB01 to LAB_TESTERS (shared among eligible testers).
 *
 * QA (solo): /play/?autostart=1&fresh=1&questoffer=off&qa=testerlab
 */

import { INTERROGATION_FLOOR_Y } from './interrogation-room.js?v=f621c3b9';

export const TESTER_LAB_TSID = 'GIFTESTERSLAB01';
export const TESTER_LAB_SOURCE_TSID = 'LIFTESTERSLAB01';
export const TESTER_LAB_MP_STREET = 'LAB_TESTERS';
export const TESTER_LAB_LABEL = "The Testers' Lab";
export const TESTER_LAB_MIN_POINTS = 25;

export const TESTER_LAB_KEEPSAKES = Object.freeze([
  'artifact_roll_of_blueprints',
  'artifact_goggles',
]);

export const TESTER_LAB_KEEPSAKE_META = Object.freeze({
  artifact_roll_of_blueprints: Object.freeze({
    id: 'artifact_roll_of_blueprints',
    name: 'Roll of Blueprints for a Prototype Something',
    desc: 'An untradeable keepsake from The Testers\' Lab. Crisp schematic lines for a contraption nobody has quite finished building.',
    icon: 'assets/sprites/icons/artifact_roll_of_blueprints@3x.webp',
  }),
  artifact_goggles: Object.freeze({
    id: 'artifact_goggles',
    name: 'Oversized Brass-Rimmed Protective Goggles',
    desc: 'An untradeable keepsake from The Testers\' Lab. Essential eye protection when rebooting gs4 or poking experimental physics.',
    icon: 'assets/sprites/icons/artifact_goggles@3x.webp',
  }),
});

/** Extensible catalog of unreleased/experimental features testers can launch from the Prototype Teleporter. */
export const TESTER_LAB_PROTOTYPES = Object.freeze([
  Object.freeze({
    id: 'climb-lab',
    name: 'Mountain Climbing Playground',
    desc: 'Try out the experimental rock wall climbing physics (Novice, Intermediate, and Expert tiers).',
    href: '/play/?climblab=novice',
    extraLinks: Object.freeze([
      Object.freeze({ label: 'Novice', href: '/play/?climblab=novice' }),
      Object.freeze({ label: 'Intermediate', href: '/play/?climblab=intermediate' }),
      Object.freeze({ label: 'Expert', href: '/play/?climblab=expert' }),
    ]),
    tag: 'In development',
  }),
  Object.freeze({
    id: 'map-maker',
    name: 'Community Map Maker',
    desc: 'Build custom streets and play maps shared by fellow testers.',
    href: '/maps/make/',
    tag: 'Testers',
  }),
]);

/** Witty Glitch-flavoured dev gags when pressing the red DO NOT PRESS button (plain prose, no em/en dashes). */
export const TESTER_LAB_BUTTON_GAGS = Object.freeze([
  'You pressed it. Somewhere in Groddle, a piggy just forgot how gravity works for half a second.',
  'WARNING: Imaginary butter churn overflow on gs4. Please do not press again. (You are going to press it again.)',
  'A Bureaucratic Hall memo prints itself out: "Form 404-B: Unauthorized Button Pressing."',
  'The Flash Crasher Demon in the corner perks up, checks its watch, and goes back to brooding.',
  'Patch notes updated: "Fixed a bug where testers could resist pressing a big red button."',
  'For 0.3 seconds, every Rook in Ur turned into a slightly confused Batterfly.',
  'Telemetry logged: 100% of QA testers will press a button labeled DO NOT PRESS within 12 seconds.',
  'You hear a distant MaintenanceBot sighing and fetching another roll of duct tape.',
  'A stack of TEST Blocko bricks somewhere in the warehouse just gained sentience and went back to sleep.',
  'Congratulatory siren disabled due to noise complaints from the Bureaucrats upstairs.',
  'Alert: Giant favor recalculated to NaN, then hastily rounded back to normal.',
  'The server rack hums a tiny lullaby in C# minor. Nothing exploded. Probably.',
]);

export const TESTER_LAB_REBOOT_LINE = "You hear a ghostly 'gs4:443 is going down in 10 sec' and the server blinks back online!";

/** Grouping of the 21 hidden Glitch furniture styles for the Blueprint Workbench dialog. */
export const TESTER_LAB_HIDDEN_GROUPS = Object.freeze([
  Object.freeze({
    id: 'rare',
    title: 'Rare Hidden Styles',
    subtitle: '8 hidden catalog styles kept out of regular home shops.',
    items: Object.freeze([
      Object.freeze({ classTsid: 'furniture_ceilingdeco', id: '189' }),
      Object.freeze({ classTsid: 'furniture_chair', id: '5' }),
      Object.freeze({ classTsid: 'furniture_roomdeco', id: '205' }),
      Object.freeze({ classTsid: 'furniture_roomdeco', id: '312' }),
      Object.freeze({ classTsid: 'furniture_roomdeco', id: '402' }),
      Object.freeze({ classTsid: 'furniture_rug', id: '412' }),
      Object.freeze({ classTsid: 'furniture_tabledeco', id: '204' }),
      Object.freeze({ classTsid: 'furniture_walldeco', id: '636' }),
    ]),
  }),
  Object.freeze({
    id: 'rook',
    title: 'Ro0k Nest Styles',
    subtitle: '5 shadowy Ro0k Nest pieces recovered from the catalog.',
    items: Object.freeze([
      Object.freeze({ classTsid: 'furniture_bed', id: '106' }),
      Object.freeze({ classTsid: 'furniture_chair', id: '110' }),
      Object.freeze({ classTsid: 'furniture_coffeetable', id: '107' }),
      Object.freeze({ classTsid: 'furniture_sidetable', id: '115' }),
      Object.freeze({ classTsid: 'furniture_walllamp', id: '125' }),
    ]),
  }),
  Object.freeze({
    id: 'blocko',
    title: 'TEST Blocko Blocks',
    subtitle: '6 developer test blocks for tabletop building.',
    items: Object.freeze([
      Object.freeze({ classTsid: 'furniture_tabledeco', id: '373' }),
      Object.freeze({ classTsid: 'furniture_tabledeco', id: '374' }),
      Object.freeze({ classTsid: 'furniture_tabledeco', id: '375' }),
      Object.freeze({ classTsid: 'furniture_tabledeco', id: '376' }),
      Object.freeze({ classTsid: 'furniture_tabledeco', id: '377' }),
      Object.freeze({ classTsid: 'furniture_tabledeco', id: '378' }),
    ]),
  }),
  Object.freeze({
    id: 'sofas',
    title: 'Test Sofas',
    subtitle: '2 unreleased test sofas from the furniture workshop.',
    items: Object.freeze([
      Object.freeze({ classTsid: 'furniture_sofa', id: '406' }),
      Object.freeze({ classTsid: 'furniture_sofa', id: '577' }),
    ]),
  }),
]);

export const TESTER_LAB_CEILING_STYLE = Object.freeze({
  key: 'test_greenhouse_ceiling',
  name: 'Test Greenhouse Ceiling',
  swatch: 'assets/homes/wallpaper/test_greenhouse_ceiling_swatch@2x.webp',
});

export const TESTER_LAB_TEXT = Object.freeze({
  arrived: "Welcome to The Testers' Lab. Thanks for helping keep Ur stitched together.",
  door: 'Exit Door',
  doorSub: 'Return to Ur',
  leave: 'Leave lab',
  leaveTip: 'Return to where you came from',
  teleporter: 'Prototype Teleporter',
  teleporterSub: 'Experimental features & test arenas',
  workbench: 'Blueprint Workbench',
  workbenchSub: 'Unlock hidden home decoration styles',
  laptop: 'Coding Laptop',
  laptopSub: 'Try /code anywhere in Ur',
  button: 'DO NOT PRESS',
  buttonSub: 'Seriously, do not press this button',
  serverRack: 'gs4 Game Server Rack',
  serverRackSub: 'Reboot gs4:443',
  keepsakesShelf: 'Tester Keepsakes Shelf',
  keepsakesSub: 'Claim your tester keepsakes',
  unlockedToast: 'Unlocked 21 hidden furniture styles and Test Greenhouse Ceiling for your home Decorate picker!',
  keepsakeClaimed: (name) => `You claimed ${name}!`,
  keepsakeAlready: 'You already claimed this keepsake.',
  offline: 'Not connected. Try again in a moment.',
  noMapRoutes: 'The Lab has no map routes. Take the Exit Door or use Leave lab.',
  accessDenied: "The Testers' Lab is open to testers with over 25 report points.",
});

/* ------------------------------------------------------------------ */
/* Gate helpers (pure)                                                */
/* ------------------------------------------------------------------ */

/** True solo when the URL carries ?qa=testerlab (or opts.search). Never true online. */
export function testerLabPreview(engine, opts = {}) {
  if (engine?.mode === 'multiplayer') return false;
  if (String(engine?.param?.('qa') || '') === 'testerlab') return true;
  const search = opts.search ?? globalThis.location?.search ?? '';
  if (!search) return false;
  try {
    return new URLSearchParams(search).get('qa') === 'testerlab';
  } catch {
    return false;
  }
}

/**
 * Pure gate for entering The Testers' Lab and seeing its card in Your places:
 * - Online: boot.testerLab === true || boot.admin === true || Number(boot.testerPoints) > 25.
 * - Solo: testerLabPreview(engine, opts) (?qa=testerlab).
 */
export function testerLabAllowed(engine, boot = globalThis.GRODDLE_MP_BOOT, opts = {}) {
  if (engine?.mode === 'multiplayer') {
    if (boot?.testerLab === true || boot?.admin === true) return true;
    return (Number(boot?.testerPoints) || 0) > TESTER_LAB_MIN_POINTS;
  }
  return testerLabPreview(engine, opts);
}

/** Whether this player has unlocked the 21 hidden furniture styles & Test Greenhouse Ceiling. */
export function testerLabStylesUnlocked(engine) {
  return engine?.testerLabState?.stylesUnlocked === true || engine?.pc?.testerLab?.stylesUnlocked === true;
}

/** Matches GIFTESTERSLAB01, LIFTESTERSLAB01, or the multiplayer room LAB_TESTERS. */
export function isTesterLabTsid(tsid) {
  const s = String(tsid || '');
  return s === TESTER_LAB_TSID || s === TESTER_LAB_SOURCE_TSID || s === TESTER_LAB_MP_STREET;
}

/** Clean persisted testerLabState slice: { stylesUnlocked: bool, keepsakes: string[] }. */
export function normalizeTesterLabState(raw) {
  const stylesUnlocked = raw?.stylesUnlocked === true;
  const allowed = new Set(TESTER_LAB_KEEPSAKES);
  const keepsakes = Array.isArray(raw?.keepsakes)
    ? [...new Set(raw.keepsakes.map(String).filter((k) => allowed.has(k)))]
    : [];
  return { stylesUnlocked, keepsakes };
}

/* ------------------------------------------------------------------ */
/* Dark-room starter shell & layout coordinates                       */
/* ------------------------------------------------------------------ */

export const TESTER_LAB_BOUNDS = Object.freeze({ l: -720, r: 720, t: -1296, b: 0 });
export const TESTER_LAB_FLOOR_Y = INTERROGATION_FLOOR_Y;
export const TESTER_LAB_WALLS = Object.freeze({ l: -620, r: 620 });

export const TESTER_LAB_DOOR = Object.freeze({
  x: -530,
  y: TESTER_LAB_FLOOR_Y,
  w: 100,
  h: 238,
  sprite: 'door_asset_bureaucratic_hall_int',
});

/** Arrival spot: standing cleanly on the floor between the Exit Door and Prototype Teleporter. */
export const TESTER_LAB_ARRIVE = Object.freeze({ x: -450, y: TESTER_LAB_FLOOR_Y });
export const TESTER_LAB_ARRIVE_SCREEN = Object.freeze({
  x: TESTER_LAB_ARRIVE.x - TESTER_LAB_BOUNDS.l,
  y: TESTER_LAB_ARRIVE.y - TESTER_LAB_BOUNDS.t,
});

/** World coordinates of each interactive station across the 1440px lab. */
export const TESTER_LAB_STATIONS = Object.freeze({
  door: Object.freeze({ x: -530, y: TESTER_LAB_FLOOR_Y }),
  teleporter: Object.freeze({ x: -350, y: TESTER_LAB_FLOOR_Y }),
  workbench: Object.freeze({ x: -125, y: TESTER_LAB_FLOOR_Y }),
  desk: Object.freeze({ x: 85, y: TESTER_LAB_FLOOR_Y }),
  button: Object.freeze({ x: 146, y: TESTER_LAB_FLOOR_Y - 68 }),
  serverRack: Object.freeze({ x: 315, y: TESTER_LAB_FLOOR_Y }),
  keepsakes: Object.freeze({ x: 500, y: TESTER_LAB_FLOOR_Y }),
});

/** Where the shared Lab House Radio sits (left side of the Coding & Dev Desk). */
export const TESTER_LAB_RADIO_SPOT = Object.freeze({
  x: 19,
  y: TESTER_LAB_FLOOR_Y - 68,
  scale: 0.45,
});

/** Overhead bulbs (3 hanging across the lab) and radial light pools cut out of the darkness. */
export const TESTER_LAB_BULB_XS = Object.freeze([-310, 85, 420]);

export const TESTER_LAB_LIGHTS = Object.freeze([
  // Left pool: Exit Door & Prototype Teleporter
  Object.freeze({ x: -390, y: TESTER_LAB_FLOOR_Y - 140, rx: 270, ry: 250, a: 0.04 }),
  // Center-left pool: Blueprint Workbench
  Object.freeze({ x: -125, y: TESTER_LAB_FLOOR_Y - 135, rx: 245, ry: 235, a: 0.02 }),
  // Center pool: Coding & Dev Desk
  Object.freeze({ x: 85, y: TESTER_LAB_FLOOR_Y - 145, rx: 255, ry: 245, a: 0 }),
  // Center-right pool: gs4 Server Rack
  Object.freeze({ x: 315, y: TESTER_LAB_FLOOR_Y - 140, rx: 240, ry: 235, a: 0.03 }),
  // Right pool: Keepsakes Shelf (dimmer toward the Flash Crasher Demon corner)
  Object.freeze({ x: 500, y: TESTER_LAB_FLOOR_Y - 130, rx: 195, ry: 205, a: 0.14 }),
  // Soft floor strip so avatars and prop feet stay grounded across the room
  Object.freeze({ x: -10, y: TESTER_LAB_FLOOR_Y + 8, rx: 640, ry: 85, a: 0.42 }),
]);

const B = TESTER_LAB_BOUNDS;
const deco = (sprite, x, y, w, h, z, extra = {}) => ({ sprite, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), z, r: 0, ...extra });
const local = (x, y) => ({ x: x - B.l, y: y - B.t });

function lightDecos() {
  return TESTER_LAB_BULB_XS.map((bx, i) => {
    const at = local(bx, TESTER_LAB_FLOOR_Y - 140 + 320);
    return deco('bureaucratic_hall_light_ray_1', at.x, at.y, 560, 520, i + 1);
  });
}

function backdropDecos() {
  const y = TESTER_LAB_FLOOR_Y;
  return [
    // Cubicle partition behind the Coding & Dev Desk
    deco('cubicle_wall_double', local(85, y).x, local(85, y).y, 178, 228, 1),
    // Blueprint posters on the back wall
    deco('newxpblack_choosestreetstyle_blueprint_meadow', local(-125, y - 115).x, local(-125, y - 115).y, 175, 156, 2),
    deco('newxpblack_choosestreetstyle_blueprint_firebog', local(315, y - 140).x, local(315, y - 140).y, 160, 142, 3),
    // Placeholder painting frame over the keepsakes shelf
    deco('rook_hall_placeholder_painting_frame', local(505, y - 185).x, local(505, y - 185).y, 142, 108, 6),
  ];
}

function middlegroundDecos() {
  const y = TESTER_LAB_FLOOR_Y;
  const D = TESTER_LAB_DOOR;
  const bulbY = y - 295;
  return [
    // Three hanging bulbs across the dark room
    ...TESTER_LAB_BULB_XS.map((bx, i) => deco('hanging_lightbulb', bx, bulbY, 20, 152, 2 + i)),
    // Exit door (left)
    deco(D.sprite, D.x, D.y, D.w, D.h, 8, { id: 'deco_tester_lab_door' }),
    // Prototype Teleporter base (left-center; animated Teleporter_Beam drawn by feature)
    deco('Teleporter_Base', -350, y + 12, 187, 360, 9, { id: 'deco_tester_lab_teleporter' }),
    // Coding & Dev Desk (center)
    deco('cubicle_desk', 85, y, 182, 89, 12, { id: 'deco_tester_lab_desk' }),
    // Flash Crasher Demon lurking in the dim right corner
    deco('flash_crasher_demon', 610, y - 10, 118, 110, 15, { id: 'deco_tester_lab_demon' }),
  ];
}

/** The Testers' Lab street JSON (1440 x 1296 dark-room shell). */
export function testerLabStreet() {
  const W = B.r - B.l;
  const H = B.b - B.t;
  const y = TESTER_LAB_FLOOR_Y;
  const platforms = [
    { id: 'plat_tester_lab_floor', x1: B.l, y1: y, x2: B.r, y2: y, pc_perm: -1 },
  ];
  const barriers = [
    { id: 'wall_tester_lab_left', x: TESTER_LAB_WALLS.l, y: B.t, h: y - B.t, pc_perm: null },
    { id: 'wall_tester_lab_right', x: TESTER_LAB_WALLS.r, y: B.t, h: y - B.t, pc_perm: null },
  ];
  const layers = [
    { id: 'T_tester_lab_light', name: 'light', z: -3, w: W, h: H, decos: lightDecos() },
    { id: 'T_tester_lab_back', name: 'backdrop', z: -2, w: W, h: H, decos: backdropDecos(), filters: { brightness: -22, contrast: 8 } },
    { id: 'middleground', name: 'middleground', z: 0, w: W, h: H, decos: middlegroundDecos() },
  ];
  const decoCount = layers.reduce((n, l) => n + l.decos.length, 0);
  return {
    source: "ours: The Testers' Lab (1440 x 1296 dark-room shell built on js/interrogation-room.js with CC0 Tiny Speck decos)",
    reconstructed: true,
    tsid: TESTER_LAB_TSID,
    label: TESTER_LAB_LABEL,
    hubId: '67',
    hubName: '',
    swf_file: 'bldg_int_bhall.swf,groddle1.swf,newxp_misc.swf',
    bounds: { ...B },
    platforms,
    layers,
    signposts: [],
    doors: [],
    barriers,
    stats: {
      platformCount: platforms.length,
      layerCount: layers.length,
      decoCount,
      signpostCount: 0,
      doorCount: 0,
      ladderCount: 0,
      barrierCount: barriers.length,
    },
    gradient: { top: '121822', bottom: '1C2432' },
    musicFile: 'NO_MUSIC',
    ownLight: true,
    ladders: [],
    physics: { setting: { y_cam_offset: 220 }, delta: {} },
  };
}

export const testerLabIndexEntry = (street) => ({
  label: street.label,
  file: `assets/streets/${street.tsid}.json`,
  hubId: street.hubId,
  hubName: '',
  platforms: street.platforms.length,
  decos: street.stats.decoCount,
  reconstructed: true,
});

export function testerLabEcology(tsid) {
  if (!isTesterLabTsid(tsid)) return null;
  return {
    label: TESTER_LAB_LABEL,
    sourceTsid: TESTER_LAB_SOURCE_TSID,
    counts: {},
    interior: true,
    interiorWhy: "a closed room indoors (The Testers' Lab)",
    quoins: 0,
    spawners: 0,
    apples: 0,
    musicblocks: 0,
    companions: false,
    reconstructed: true,
  };
}
