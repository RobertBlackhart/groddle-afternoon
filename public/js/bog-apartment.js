/**
 * Froughtful Villa Bog Apartment interior (Shimla Mirch / Firebog, #1324 / I496):
 * two connected rounded wooden Bottletree pods upstairs opening onto a Firebog canopy
 * balcony on the left (preserving the balcony jump back to Froughtful Fen), linked by
 * a real climbable ladder through a floor hole down into a subterranean root-cellar garden.
 *
 * Built entirely from Tiny Speck's CC0 Firebog/Shimla Mirch interior sprites in
 * `assets/decos/groddle/` (`room_background4` + `room_frame4`, `room_background1` +
 * `room_frame1`, `door_asset_interior1`, `window_blue`, `window_brown`, `window_charm`,
 * `window_stick`, `lantern`, `ladder_interior_4steps`, `ladder_int_hole_back/cover`,
 * `back_cave_texture`, `background_wallpaper_dirt_01`, `underground_bogwillow*`,
 * `hang_branch1..4`, `vine_rope`, `ground_generic_1..3`, `firebog_planter_box_2x3`).
 *
 * Pure geometry and layout helpers plus Pixi scene builders (`bogApartmentBackground`,
 * `bogApartmentScene`) used by both `features/homes-feature.js` (owner) and
 * `visitorHomeScene` / `features/neighbours-mp-feature.js` (visitors).
 */

import {
  APARTMENT,
  APARTMENT_ROOM_TEXT,
  APARTMENT_TSID,
  skyBands,
} from './apartment.js?v=b0d870a1';

/**
 * Full coordinate spec of the Froughtful Villa Bog Apartment (screen px = world px).
 *
 * Upstairs layout:
 * - Left Bottletree canopy balcony: x 0..520, walkable deck at y = 650 (APARTMENT.balcony.y),
 *   climbable railing ledge along APARTMENT.ledge (x 8..505, y 585..512) so jumping off
 *   past x < 8 drops into open Firebog air and hands over to Froughtful Fen via balcony-jump.
 * - Main living pod (Pod 1, room_background4 + room_frame4): interior x 504..1256,
 *   wall-to-floor seam at y = 574, floor front edge at y = 679, walkable floor at y = 642.
 * - Exit alcove pod (Pod 2, room_background1 + room_frame1): interior x 1154..1648,
 *   joined smoothly to Pod 1 at the exact same floor seam (574) and front edge (679).
 * - Room furniture origin x0 = 560, wallSegments = 7 (placement span room 150..900 = world 710..1460),
 *   spanning both upstairs pods cleanly while leaving room for the ladder hole (x 642) and exit door (x 1525).
 *
 * Downstairs layout:
 * - Subterranean root cellar: x 480..1580, ceiling under pods at y = 700, walkable dirt floor at y = 1080.
 * - Climbable wooden ladder through floor hole at x = 642 connecting y = 642 to y = 1080.
 * - Two spacious cultivation spots on the cellar floor (x 1020 framed by firebog_planter_box_2x3,
 *   and x 1360 open cellar soil), mapped to BALCONY_BED canonical rx values (300 and 236) for full
 *   save, server, Moving Box, and multiplayer-tending compatibility.
 */
export const BOG_APARTMENT = Object.freeze({
  width: 1680,
  height: 1260,
  x0: 560,
  wallLeft: 504,
  wallSegments: 7,
  floorY: APARTMENT.floorY, // 642
  walkLeft: 148, // outer left edge of the wooden balcony deck (jump over the railing to drop to Froughtful Fen)
  walkRight: 1580,
  arriveX: 1455,
  roomTop: 218,
  roomBottom: 696,
  floorSeamY: 574,
  floorFrontY: 679,
  edgeW: 320,

  /** Balcony porch matching APARTMENT.balcony & APARTMENT.ledge for seamless Froughtful Fen jump. */
  balcony: Object.freeze({
    y: APARTMENT.balcony.y, // 650
    stepFrom: 515,
    stepTo: 565,
    floorFrom: 120,
    deckSprite: 'ground_rail_1',
    railSprite: 'ground_rail_1',
  }),

  /** Balcony railing ledge matching the drawn timber railing (x 126..505); stepping left past x < 126 drops immediately into open Firebog air. */
  ledge: Object.freeze([
    Object.freeze([126, 569]),
    Object.freeze([150, 566]),
    Object.freeze([300, 541]),
    Object.freeze([420, 522]),
    Object.freeze([505, 512]),
  ]),

  air: Object.freeze({
    left: APARTMENT.air.left, // -640
    depth: 340,
    handoffY: APARTMENT.air.handoffY, // 960
    wall: APARTMENT.bog.wall,
    wallDark: APARTMENT.bog.wallDark,
    forestDeep: APARTMENT.bog.forestDeep,
    pineRows: Object.freeze(
      [620, 740, 880, 1040, 1220, 1420].map((y, i) =>
        Object.freeze({ y, tint: [0xe6e6e6, 0xd2d2d2, 0xbebebe, 0xaaaaaa, 0x949494, 0x808080][i] }),
      ),
    ),
  }),

  sky: Object.freeze({
    top: APARTMENT.bog.skyTop,
    bottom: APARTMENT.bog.skyBottom,
    x0: -700,
    x1: 2100,
    y0: -500,
    y1: 1650,
  }),

  horizon: Object.freeze({
    hills: APARTMENT.bog.hills,
    trees: APARTMENT.bog.trees,
    rowSprite: APARTMENT.bog.rowSprite,
  }),

  /** Two rounded wooden Bottletree pods upstairs, aligned to the same floor seam (574) and front edge (679). */
  pods: Object.freeze([
    Object.freeze({
      id: 'main',
      bg: 'room_background4',
      frame: 'room_frame4',
      x: 450,
      y: 218,
      w: 860,
      h: 500,
      frameW: 854,
      frameH: 493,
      inner: Object.freeze({ x: 504, y: 257, w: 752, h: 422, r: 108 }),
    }),
    Object.freeze({
      id: 'alcove',
      bg: 'room_background1',
      frame: 'room_frame1',
      x: 1085,
      y: 242,
      w: 633,
      h: 497,
      frameW: 624,
      frameH: 495,
      inner: Object.freeze({ x: 1154, y: 302, w: 494, h: 377, r: 96 }),
    }),
  ]),

  /** Warm rounded windows and hanging charms inside the Bottletree pods. */
  windows: Object.freeze([
    Object.freeze({ sprite: 'window_blue', x: 785, y: 404, w: 94, h: 94 }),
    Object.freeze({ sprite: 'window_charm', x: 785, y: 376, w: 84, h: 56 }),
    Object.freeze({ sprite: 'window_blue', x: 1035, y: 404, w: 94, h: 94 }),
    Object.freeze({ sprite: 'window_stick', x: 1035, y: 355, w: 96, h: 16 }),
    Object.freeze({ sprite: 'window_brown', x: 1320, y: 432, w: 88, h: 88 }),
    Object.freeze({ sprite: 'window_charm', x: 1320, y: 404, w: 78, h: 52 }),
  ]),

  /** Hanging Shimla Mirch lanterns (toggled by the wall switch) and warm cellar glow. */
  lanterns: Object.freeze([
    Object.freeze({ id: 'pod1', sprite: 'lantern', x: 910, y: 318, w: 46, h: 94, bulbY: 342 }),
    Object.freeze({ id: 'pod2', sprite: 'lantern', x: 1442, y: 332, w: 42, h: 86, bulbY: 354 }),
  ]),

  /** Wall switch mounted beside the exit door in Pod 2. */
  wallSwitch: Object.freeze({ x: 1432, y: 492, w: 36, h: 56 }),

  /** Arched wooden Bottletree exit door back to Froughtful Villa Apartments hall. */
  door: Object.freeze({
    sprite: 'door_asset_interior1',
    x: 1524,
    y: 636,
    w: 122,
    h: 178,
  }),

  /** Climbable ladder and floor hole descending from Pod 1 into the subterranean root cellar. */
  ladder: Object.freeze({
    id: 'bog-cellar-ladder',
    x: 642,
    yTop: APARTMENT.floorY, // 642
    yBot: 1080,
    w: 62,
    holeBack: Object.freeze({ sprite: 'ladder_int_hole_back', x: 642, y: 646, w: 128, h: 32 }),
    holeCover: Object.freeze({ sprite: 'ladder_int_hole_cover', x: 642, y: 682, w: 136, h: 60 }),
    /** Dark pod-floor thickness mask (drawn in front of the climbing avatar below holeCover down to the cellar ceiling). */
    holeApron: Object.freeze({ x: 604, y: 668, w: 76, h: 42 }),
    segments: Object.freeze([
      Object.freeze({ sprite: 'ladder_interior_2steps', x: 642, y: 668, w: 62, h: 84 }),
      Object.freeze({ sprite: 'ladder_interior_4steps', x: 642, y: 834, w: 62, h: 170 }),
      Object.freeze({ sprite: 'ladder_interior_4steps', x: 642, y: 998, w: 62, h: 170 }),
      Object.freeze({ sprite: 'ladder_interior_2steps', x: 642, y: 1082, w: 62, h: 84 }),
    ]),
  }),

  /** Underground Root-Cellar Garden directly beneath the two Bottletree pods. */
  cellar: Object.freeze({
    topY: 700,
    floorY: 1080,
    left: 480,
    right: 1580,
    bottom: 1260,
    caveBg: Object.freeze({ sprite: 'back_cave_texture', x: 1040, y: 1260, w: 1240, h: 560 }),
    dirtWall: Object.freeze({ sprite: 'background_wallpaper_dirt_01', x: 1040, y: 1136, w: 1180, h: 446 }),
    /** Hanging roots, vines, and glowing bioluminescent bogwillow clusters across the cellar ceiling. */
    roots: Object.freeze([
      Object.freeze({ sprite: 'hang_branch1', x: 530, y: 920, w: 72, h: 238, flip: false }),
      Object.freeze({ sprite: 'underground_bogwillow_1', x: 580, y: 862, w: 84, h: 146, flip: false }),
      Object.freeze({ sprite: 'vine_rope', x: 735, y: 930, w: 22, h: 245, flip: false }),
      Object.freeze({ sprite: 'hang_branch2', x: 790, y: 882, w: 58, h: 182, flip: true }),
      Object.freeze({ sprite: 'underground_bogwillow', x: 880, y: 896, w: 172, h: 174, flip: false }),
      Object.freeze({ sprite: 'hang_branch3', x: 1010, y: 904, w: 66, h: 214, flip: false }),
      Object.freeze({ sprite: 'underground_bogwillow_2', x: 1110, y: 866, w: 68, h: 142, flip: false }),
      Object.freeze({ sprite: 'hang_branch4', x: 1210, y: 888, w: 58, h: 180, flip: false }),
      Object.freeze({ sprite: 'underground_bogwillow_3', x: 1300, y: 874, w: 82, h: 142, flip: true }),
      Object.freeze({ sprite: 'underground_bogwillow', x: 1420, y: 890, w: 164, h: 166, flip: true }),
      Object.freeze({ sprite: 'hang_branch1', x: 1525, y: 924, w: 70, h: 230, flip: true }),
      Object.freeze({ sprite: 'vine_rope', x: 1485, y: 942, w: 20, h: 248, flip: false }),
    ]),
    /** Earthen ground slabs aligned so their flat walkable top sits right at floorY (1080). */
    ground: Object.freeze([
      Object.freeze({ sprite: 'ground_generic_3', x: 1030, y: 1228, w: 1160, h: 188 }),
      Object.freeze({ sprite: 'ground_generic_2', x: 740, y: 1212, w: 560, h: 146 }),
      Object.freeze({ sprite: 'ground_generic_1', x: 1420, y: 1244, w: 380, h: 168 }),
    ]),
    /** Raised Firebog wooden planter box framing Cultivation Spot 0 (matches 2011 Shimla Mirch renders). */
    planter: Object.freeze({
      sprite: 'firebog_planter_box_2x3',
      x: 1020,
      y: 1110,
      w: 320,
      h: 73,
    }),
    /** Soft ambient light pool under the cellar hanging roots. */
    lightPool: Object.freeze({ sprite: 'firebog_light_pool', x: 1120, y: 1122, w: 560, h: 126 }),
    /** Two root-cellar cultivation plots mapped to BALCONY_BED canonical rx (300 and 236). */
    spots: Object.freeze([
      Object.freeze({ rx: 300, x: 1020, y: 1080, half: 130, planter: true }),
      Object.freeze({ rx: 236, x: 1360, y: 1080, half: 130, planter: false }),
    ]),
  }),
});

/** Warm amber ceiling lantern light emitted inside the Bottletree pods when switched on. */
export const BOG_BULB_LIGHT = Object.freeze({
  kind: 'lamp',
  frame: 'art',
  fx: 0.5,
  fy: 0.5,
  color: 0xffd782,
  radius: 360,
  strength: 0.92,
  halo: 0.55,
  flicker: false,
  turns: false,
  drop: 0.3,
});

/** Soft subterranean bioluminescent glow in the root cellar so plants remain legible at night. */
export const BOG_CELLAR_LIGHT = Object.freeze({
  kind: 'lamp',
  frame: 'art',
  fx: 0.5,
  fy: 0.5,
  color: 0xc8e882,
  radius: 420,
  strength: 0.62,
  halo: 0.3,
  flicker: false,
  turns: false,
  drop: 0.25,
});

/** Player-facing copy for the Froughtful Villa Bog Apartment (no em-dashes or en-dashes). */
export const BOG_APARTMENT_TEXT = Object.freeze({
  switchLabel: 'Pod Lantern Switch',
  switchOffTip: 'Switch the pod lanterns off',
  switchOnTip: 'Switch the pod lanterns on',
  decorateNote: 'Set out your furniture across both Bottletree pods, place outdoor pieces in the root cellar below, or restyle the pod walls and floor.',
  styleTip: 'Change the walls and floor inside your Bottletree pods',
  cult: Object.freeze({
    strip: 'Things to grow in your root cellar',
    choose: 'Choose one to see where it fits in your root cellar.',
    carry: 'Climb down the ladder or point to a free spot in the root cellar, then Place it. Esc cancels.',
    note: 'Your root cellar has room for two plots. A tree grows in a Patch. Each one costs a little more than the last.',
    full: 'Your root cellar is full. Remove something to grow something else.',
    fullCost: 'Full',
    placed: (label, cost) => `You imagined a ${label} into your root cellar for ${cost.toLocaleString()} iMG.`,
    removed: (label) => `You removed the ${label} from your root cellar.`,
  }),
});

/** Every deco sprite filename referenced by the Bog Apartment scene (without extension). */
export const BOG_DECO_SPRITES = Object.freeze([
  ...new Set([
    BOG_APARTMENT.balcony.deckSprite,
    BOG_APARTMENT.balcony.railSprite,
    ...BOG_APARTMENT.horizon.hills.map((h) => h.sprite),
    ...BOG_APARTMENT.horizon.trees.map((t) => t.sprite),
    BOG_APARTMENT.horizon.rowSprite,
    ...BOG_APARTMENT.pods.flatMap((p) => [p.bg, p.frame]),
    ...BOG_APARTMENT.windows.map((w) => w.sprite),
    ...BOG_APARTMENT.lanterns.map((l) => l.sprite),
    BOG_APARTMENT.door.sprite,
    BOG_APARTMENT.ladder.holeBack.sprite,
    BOG_APARTMENT.ladder.holeCover.sprite,
    ...BOG_APARTMENT.ladder.segments.map((s) => s.sprite),
    BOG_APARTMENT.cellar.caveBg.sprite,
    BOG_APARTMENT.cellar.dirtWall.sprite,
    ...BOG_APARTMENT.cellar.roots.map((r) => r.sprite),
    ...BOG_APARTMENT.cellar.ground.map((g) => g.sprite),
    BOG_APARTMENT.cellar.planter.sprite,
    BOG_APARTMENT.cellar.lightPool.sprite,
  ]),
]);

/**
 * Walkable floor platforms (screen = world):
 * - Left canopy balcony at y = 650 (x 120..515)
 * - Gentle threshold step up into Pod 1 (x 515..565, y 650..642)
 * - Continuous upstairs Bottletree pod floor across Pod 1 and Pod 2 (x 565..1640, y = 642, pc_perm -1 so ladder passes through)
 * - Subterranean Root-Cellar floor (x 480..1580, y = 1080)
 * PURE.
 */
export function bogApartmentFloorLines(floorY = BOG_APARTMENT.floorY) {
  const B = BOG_APARTMENT.balcony;
  const C = BOG_APARTMENT.cellar;
  return [
    { id: 'bog-apt-balcony', x1: B.floorFrom, y1: B.y, x2: B.stepFrom, y2: B.y, pc_perm: -1, item_perm: -1 },
    { id: 'bog-apt-step', x1: B.stepFrom, y1: B.y, x2: B.stepTo, y2: floorY, pc_perm: -1, item_perm: -1 },
    { id: 'home-floor', x1: B.stepTo, y1: floorY, x2: BOG_APARTMENT.width, y2: floorY, pc_perm: -1, item_perm: -1 },
    { id: 'bog-apt-cellar', x1: C.left, y1: C.floorY, x2: C.right, y2: C.floorY, pc_perm: -1, item_perm: -1 },
  ];
}

/** Climbable ledge lines along the outer balcony railing (matches APARTMENT.ledge for balcony-jump). PURE. */
export function bogApartmentLedgeLines() {
  const L = BOG_APARTMENT.ledge;
  const out = [];
  for (let i = 1; i < L.length; i += 1) {
    out.push({
      id: `bog-apt-ledge-${i}`,
      x1: L[i - 1][0],
      y1: L[i - 1][1],
      x2: L[i][0],
      y2: L[i][1],
      pc_perm: -1,
      item_perm: -1,
    });
  }
  return out;
}

/** Height of the balcony railing ledge at world x, or null outside its span. PURE. */
export function bogApartmentLedgeY(x) {
  const L = BOG_APARTMENT.ledge;
  if (!(x >= L[0][0] && x <= L[L.length - 1][0])) return null;
  for (let i = 1; i < L.length; i += 1) {
    const [x1, y1] = L[i - 1];
    const [x2, y2] = L[i];
    if (x <= x2) return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
  }
  return null;
}

/**
 * Solid boundary walls (barriers) for owner and guest alike:
 * - Balcony outer end wall at walkLeft - 1 from ledge down into open air (lets you jump over onto ledge)
 * - Root cellar left earth wall at cellar.left from cellar.topY down (never blocks upstairs balcony)
 * - Right outer wall closing both Pod 2 and the Root Cellar
 * PURE.
 */
export function bogApartmentWalls() {
  const A = BOG_APARTMENT;
  const C = A.cellar;
  const lx = A.walkLeft - 1;
  const top = Math.ceil(bogApartmentLedgeY(lx));
  const bottom = A.height + A.air.depth;
  return [
    { id: 'bog-apt-balcony-end', x: lx, y: top, h: bottom - top, pc_perm: null, item_perm: null },
    { id: 'bog-apt-cellar-left', x: C.left - 1, y: C.topY, h: bottom - C.topY, pc_perm: null, item_perm: null },
    { id: 'bog-apt-right-wall', x: A.walkRight + 1, y: 0, h: bottom, pc_perm: null, item_perm: null },
  ];
}

/** Climbable ladder wall connecting upstairs Pod 1 floor to the subterranean Root Cellar floor. PURE. */
export function bogApartmentClimbWalls() {
  const L = BOG_APARTMENT.ladder;
  return [{ id: L.id, x: L.x, yTop: L.yTop, yBot: L.yBot }];
}

/** True when player feet have fallen below the entire Bog Apartment (below the root cellar floor). PURE. */
export function bogApartmentBelowRoom(p) {
  return Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y) && p.y > BOG_APARTMENT.height;
}

/** True when player is out on the left balcony railing/ledge or falling past the wooden balcony deck into Firebog air. PURE. */
export function bogApartmentOutside(p) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;
  if (p.x < BOG_APARTMENT.balcony.floorFrom) return true;
  return p.x < 520 && p.y < BOG_APARTMENT.balcony.y - 24;
}

/** Left camera bound: open Firebog air when out on/off the balcony ledge, else 0. PURE. */
export function bogApartmentCameraLeft(p) {
  return bogApartmentOutside(p) ? BOG_APARTMENT.air.left : 0;
}

/** Whole-home photo frame for the Bog Apartment (both pods + balcony + root cellar). PURE. */
export function bogApartmentShotFrame() {
  return { x: 0, y: 0, w: BOG_APARTMENT.width, h: BOG_APARTMENT.height };
}

/** Decor seed compatible with standard apartment decor storage and swatch system. PURE. */
export function bogApartmentDecorSeed() {
  return { layout: 'house', wallSegments: BOG_APARTMENT.wallSegments, starterKit: true, place: 'apartment' };
}

/** Rounded rectangle polygon points [x0, y0, ...] for Pixi masks and night-lighting interior polygons. PURE. */
export function roundedRectPoly(x, y, w, h, r, steps = 6) {
  const rad = Math.min(r, w / 2, h / 2);
  const pts = [];
  const corners = [
    [x + w - rad, y + rad, -Math.PI / 2, 0],
    [x + w - rad, y + h - rad, 0, Math.PI / 2],
    [x + rad, y + h - rad, Math.PI / 2, Math.PI],
    [x + rad, y + rad, Math.PI, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0, a1] of corners) {
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + ((a1 - a0) * i) / steps;
      pts.push(Math.round(cx + Math.cos(a) * rad), Math.round(cy + Math.sin(a) * rad));
    }
  }
  return pts;
}

/** Interior polygons for night lighting (both upstairs pods + the subterranean root cellar). PURE. */
export function bogApartmentInsidePolys() {
  const A = BOG_APARTMENT;
  const C = A.cellar;
  return [
    ...A.pods.map((p) => roundedRectPoly(p.inner.x, p.inner.y, p.inner.w, p.inner.h, p.inner.r)),
    [C.left - 16, C.topY, C.right + 40, C.topY, C.right + 40, C.bottom, C.left - 16, C.bottom],
  ];
}

/**
 * Look up the root-cellar cultivation spot corresponding to a canonical BALCONY_BED rx (300 or 236).
 * Returns { rx, x, y, half, planter } or null. PURE.
 */
export function bogCellarSpotForRx(rx) {
  const v = Math.round(Number(rx));
  if (!Number.isFinite(v)) return null;
  const exact = BOG_APARTMENT.cellar.spots.find((s) => s.rx === v);
  if (exact) return exact;
  // Support BALCONY_BED half-width tolerance (60 px) around canonical rx.
  let best = null;
  let bestD = Infinity;
  for (const s of BOG_APARTMENT.cellar.spots) {
    const d = Math.abs(v - s.rx);
    if (d <= 60 && d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

/**
 * Map a world X pointer/avatar coordinate in the Root Cellar back to the canonical BALCONY_BED rx
 * (300 or 236) if inside one of the two cellar spots, else returns a sentinel outside BALCONY_BED
 * so placementCheck cleanly rejects spots outside the cellar plots. PURE.
 */
export function bogCellarRxForWorldX(worldX) {
  const x = Math.round(Number(worldX));
  if (!Number.isFinite(x)) return -9999;
  let best = null;
  let bestD = Infinity;
  for (const s of BOG_APARTMENT.cellar.spots) {
    const d = Math.abs(x - s.x);
    if (d <= s.half && d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best ? best.rx : -9999;
}

/* ------------------------------------------------------------------ */
/* Pixi scene builders (owner & visitor parity)                       */
/* ------------------------------------------------------------------ */

function makeDecoSprite(PIXI, url, { x = 0, y = 0, w = 0, h = 0, anchorX = 0.5, anchorY = 1, flip = false, tint = 0xffffff, alpha = 1, zIndex = 0, label = '' }, { textureFromUrl, isLoaded, onLoaded }) {
  const spr = new PIXI.Sprite(textureFromUrl(url));
  spr.anchor?.set?.(anchorX, anchorY);
  const fit = () => {
    if (spr.destroyed) return;
    if (w > 0) spr.width = w;
    if (h > 0) spr.height = h;
    if (flip) spr.scale.x = -Math.abs(spr.scale.x || 1);
  };
  fit();
  if (spr.texture?.source && !isLoaded(spr.texture.source)) onLoaded(spr.texture.source, fit);
  spr.x = x;
  spr.y = y;
  spr.tint = tint;
  spr.alpha = alpha;
  spr.zIndex = zIndex;
  if (label) spr.label = label;
  return spr;
}

/**
 * Draw custom Change Style wallpapers/floors neatly clipped inside the two curved Bottletree pods
 * when the player selects non-default swatches; default Apt Suite swatches reveal the native
 * Bottletree wood planks (`room_background4` and `room_background1`) completely untouched.
 */
function drawBogPodStyles(engine, root, shell, state, deps) {
  const { PIXI } = engine;
  const A = BOG_APARTMENT;
  const {
    apartmentRoom,
    apartmentPieceView,
    wantsHiresPieces,
    roomPieces,
    INTERIOR,
    markHomeLight,
  } = deps;
  shell.removeChildren().forEach((child) => child.destroy({ children: true }));
  const aroom = apartmentRoom(state);
  const hires = wantsHiresPieces(engine);

  // Only overlay custom non-default swatch pieces (leaving the authentic Bottletree wood visible on default).
  const customPieces = (aroom.pieces || []).filter((row) => !row.apt);
  if (customPieces.length) {
    const styled = new PIXI.Container();
    styled.label = 'bog-pod-style-overlay';
    styled.zIndex = 0;
    const mask = new PIXI.Graphics();
    for (const pod of A.pods) {
      mask.poly(roundedRectPoly(pod.inner.x - A.x0, pod.inner.y, pod.inner.w, pod.inner.h, pod.inner.r)).fill(0xffffff);
    }
    styled.mask = mask;
    for (const row of customPieces) styled.addChild(apartmentPieceView(engine, row, hires));
    shell.addChild(styled, mask);
  }

  mountBogLights(engine, root, shell, state?.bulb !== false, { markHomeLight });
  root.aptRoom = aroom;
  engine.setData?.('homeAptStyle', aroom.summary);
  return {
    ...roomPieces(state, { floorY: INTERIOR.floorY }),
    pieces: [],
    walls: aroom.walls,
    floor: aroom.floor,
    ceiling: aroom.ceiling,
    walkLeft: A.walkLeft - A.x0,
    walkRight: A.walkRight - A.x0,
    apartment: true,
    bogApartment: true,
  };
}

/** Mount the switchable warm pod lanterns and soft root-cellar bioluminescence. */
function mountBogLights(engine, root, shell, initialOn, { markHomeLight }) {
  const { PIXI } = engine;
  const A = BOG_APARTMENT;
  const bulbBoxes = [];
  const halos = [];
  const offOverlays = [];

  for (const l of A.lanterns) {
    const box = new PIXI.Container();
    box.label = `bog-lantern-light-${l.id}`;
    box.eventMode = 'none';
    box.x = l.x - A.x0;
    box.y = l.bulbY;
    box.zIndex = 6;
    const halo = new PIXI.Graphics();
    halo.circle(0, 0, 44).fill({ color: 0xffd782, alpha: 0.08 });
    halo.circle(0, 0, 28).fill({ color: 0xffe49e, alpha: 0.14 });
    halo.circle(0, 0, 14).fill({ color: 0xfff2c2, alpha: 0.28 });
    const offDim = new PIXI.Graphics();
    offDim.roundRect(-10, -14, 20, 26, 4).fill({ color: 0x1b1610, alpha: 0.58 });
    box.addChild(halo, offDim);
    shell.addChild(box);
    bulbBoxes.push({ box, halo, id: l.id });
    halos.push(halo);
    offOverlays.push(offDim);
  }

  // Subtle ambient cellar glow from the glowing bogwillow roots (always softly lit so plants stay legible at night).
  const cellarGlow = new PIXI.Container();
  cellarGlow.label = 'bog-cellar-glow';
  cellarGlow.eventMode = 'none';
  cellarGlow.x = A.cellar.planter.x - A.x0;
  cellarGlow.y = A.cellar.topY + 180;
  cellarGlow.zIndex = 6;
  const cellarHalo = new PIXI.Graphics();
  cellarHalo.circle(0, 0, 18).fill({ color: 0xc8e882, alpha: 0.14 });
  cellarGlow.addChild(cellarHalo);
  markHomeLight(PIXI, cellarGlow, cellarHalo, 'bog_cellar_glow', '', { level: 1, light: BOG_CELLAR_LIGHT });
  shell.addChild(cellarGlow);

  // Wooden wall switch plate beside the exit door (visual indicator flips up/down).
  const S = A.wallSwitch;
  const swPlate = new PIXI.Container();
  swPlate.label = 'bog-switch-plate';
  swPlate.eventMode = 'none';
  swPlate.x = S.x - A.x0;
  swPlate.y = S.y;
  swPlate.zIndex = 6;
  const backing = new PIXI.Graphics();
  backing.roundRect(-12, -20, 24, 40, 6).fill(0x52341b).stroke({ width: 2, color: 0x2a180a });
  const leverOn = new PIXI.Graphics();
  leverOn.roundRect(-4, -14, 8, 16, 3).fill(0xd9a864).stroke({ width: 1.5, color: 0x3b220d });
  const leverOff = new PIXI.Graphics();
  leverOff.roundRect(-4, -2, 8, 16, 3).fill(0x7c5a38).stroke({ width: 1.5, color: 0x2a180a });
  swPlate.addChild(backing, leverOn, leverOff);
  shell.addChild(swPlate);

  const syncBulb = (on) => {
    const lit = on !== false;
    for (let i = 0; i < bulbBoxes.length; i += 1) {
      const { box, halo, id } = bulbBoxes[i];
      halo.visible = lit;
      offOverlays[i].visible = !lit;
      box.homeLight = null;
      if (lit) markHomeLight(PIXI, box, halo, `bog_lantern_${id}`, '', { level: 1, light: BOG_BULB_LIGHT });
    }
    leverOn.visible = lit;
    leverOff.visible = !lit;
    root.bulbOn = lit;
    engine.setData?.('homeAptBulb', lit ? 'on' : 'off');
  };

  root.bulbBox = bulbBoxes[0]?.box || null;
  root.syncBulb = syncBulb;
  syncBulb(initialOn);
}

/** The arched Bottletree exit door sprite back to Froughtful Villa Apartments hallway. */
export function bogApartmentDoorSprite(engine, { textureFromUrl, decoUrl, anchorBottomCentre, isLoaded, onLoaded }) {
  const { PIXI } = engine;
  const D = BOG_APARTMENT.door;
  const door = new PIXI.Sprite(textureFromUrl(decoUrl(D.sprite)));
  anchorBottomCentre(door, 'deco');
  const fit = () => {
    if (door.destroyed) return;
    door.width = D.w;
    door.height = D.h;
  };
  fit();
  if (door.texture?.source && !isLoaded(door.texture.source)) onLoaded(door.texture.source, fit);
  door.x = D.x;
  door.y = D.y;
  door.zIndex = 8;
  door.label = 'bog-apartment-door';
  return door;
}

/**
 * Foreground floor-hole overlay mounted in entityLayer above the climbing avatar (zIndex = 85):
 * draws the curved front rim (`ladder_int_hole_cover`) plus the dark Bottletree pod underside
 * slab right below it so the avatar disappears cleanly THROUGH the hole instead of over it,
 * while staying strictly below the upstairs walk line (`y = 642`) so walking past never clips shoes.
 */
export function bogApartmentHoleForeground(engine, { textureFromUrl, decoUrl, isLoaded, onLoaded }) {
  const { PIXI } = engine;
  const lad = BOG_APARTMENT.ladder;
  const ap = lad.holeApron;
  const fg = new PIXI.Container();
  fg.sortableChildren = true;
  fg.zIndex = 85;
  fg.label = 'bog-ladder-hole-foreground';

  const apron = new PIXI.Graphics();
  apron.label = 'bog-ladder-hole-apron';
  apron.zIndex = 0;
  // Dark wood pod-floor underside slab hiding the ladder and climber between the hole lip and the cellar ceiling.
  apron.roundRect(ap.x, ap.y, ap.w, ap.h, 6).fill(0x262015);
  apron.rect(ap.x, ap.y + ap.h - 9, ap.w, 9).fill(0x1b160e);
  fg.addChild(apron);

  const cover = makeDecoSprite(PIXI, decoUrl(lad.holeCover.sprite), {
    x: lad.holeCover.x,
    y: lad.holeCover.y,
    w: lad.holeCover.w,
    h: lad.holeCover.h,
    zIndex: 1,
    label: 'bog-ladder-hole-cover',
  }, { textureFromUrl, isLoaded, onLoaded });
  fg.addChild(cover);
  return fg;
}

/** Clickable hit target over the wooden Bottletree pod lantern switch. */
export function bogApartmentSwitchSprite(engine) {
  const { PIXI } = engine;
  const S = BOG_APARTMENT.wallSwitch;
  const sw = new PIXI.Graphics();
  sw.rect(-S.w / 2, -S.h / 2, S.w, S.h).fill({ color: 0xffffff, alpha: 0.001 });
  sw.x = S.x;
  sw.y = S.y;
  sw.zIndex = 8;
  sw.label = 'apartment-light-switch';
  return sw;
}

/**
 * Build the complete Pixi backdrop container for the Froughtful Villa Bog Apartment
 * (used identically for the owner and for visitors).
 */
export function bogApartmentBackground(engine, state, deps) {
  const { PIXI } = engine;
  const A = BOG_APARTMENT;
  const C = A.cellar;
  const {
    textureFromUrl,
    decoUrl,
    isLoaded,
    onLoaded,
    clockSkyView,
    farLayerTint,
    gradientColourAt,
    multiplyColour,
    hex6,
    shellLines,
    furniturePlatforms,
    furnitureBarriers,
    drawStampMarks,
    INTERIOR,
    HOME_OUTSIDE_FILL,
    HOME_OUTSIDE_SKY,
    PHONE_HOME_MIN_VIEW_W,
    APT_SKY_Z,
  } = deps;
  const texDeps = { textureFromUrl, isLoaded, onLoaded };

  const root = new PIXI.Container();
  root.sortableChildren = true;
  root.label = 'bog-apartment-root';

  // 1. Firebog / Shimla Mirch exterior sky, bottletree horizon, and open-air fall depth on the left.
  const back = new PIXI.Container();
  back.zIndex = -10;
  back.sortableChildren = true;
  const sky = new PIXI.Graphics();
  sky.label = 'bog-apartment-sky';
  sky.zIndex = APT_SKY_Z.sky;
  const skyX0 = Math.min(A.sky.x0, A.air.left - 120);
  const skyY1 = Math.max(A.sky.y1, A.height + A.air.depth + 200);
  const horizonY = 540;
  const paintSky = (look) => {
    sky.clear();
    const bands = look
      ? skyBands(0, 0, A.sky.y0, horizonY).map((band, i, all) => ({
        ...band,
        color: gradientColourAt(look.stops, look.at, all.length > 1 ? i / (all.length - 1) : 0),
      }))
      : skyBands(A.sky.top, A.sky.bottom, A.sky.y0, horizonY);
    for (const band of bands) sky.rect(skyX0, band.y, A.sky.x1 - skyX0, band.h).fill(band.color);
    sky.rect(skyX0, horizonY, A.sky.x1 - skyX0, skyY1 - horizonY).fill(look ? look.stops[2] : A.sky.bottom);
  };
  paintSky(null);
  back.addChild(sky);

  const far = [];
  const trackFar = (sprite, depth, base = 0xffffff) => {
    const row = { sprite, depth, base, apply: (t) => { if (!sprite.destroyed) sprite.tint = multiplyColour(base, t); } };
    far.push(row);
    return sprite;
  };
  for (const h of A.horizon.hills) {
    back.addChild(trackFar(makeDecoSprite(PIXI, decoUrl(h.sprite), { x: h.x, y: h.y, w: h.w, h: h.h, zIndex: APT_SKY_Z.mountains, label: 'bog-horizon-hill' }, texDeps), 1));
  }
  const deep = new PIXI.Graphics();
  deep.rect(skyX0, 538, A.sky.x1 - skyX0, skyY1 - 538).fill(A.air.forestDeep);
  deep.zIndex = APT_SKY_Z.forest;
  back.addChild(deep);
  far.push({ sprite: deep, depth: 0.6, base: 0xffffff, apply: (t) => { if (!deep.destroyed) deep.tint = t; } });
  for (const row of A.air.pineRows) {
    for (let x = skyX0 + 80; x < 540; x += 260) {
      back.addChild(trackFar(makeDecoSprite(PIXI, decoUrl(A.horizon.rowSprite), { x, y: row.y, w: 290, h: 235, tint: row.tint, zIndex: APT_SKY_Z.forest }, texDeps), 0.48, row.tint));
    }
  }
  for (const t of A.horizon.trees) {
    back.addChild(trackFar(makeDecoSprite(PIXI, decoUrl(t.sprite), { x: t.x, y: t.y, w: t.w, h: t.h, zIndex: APT_SKY_Z.forest }, texDeps), 0.35));
  }

  const clockSky = clockSkyView(PIXI, back, {
    starZ: APT_SKY_Z.stars,
    meteorZ: APT_SKY_Z.meteors,
    paint: paintSky,
    tint: (look) => {
      for (const piece of far) piece.apply(look ? farLayerTint(look.art, piece.depth) : 0xffffff);
    },
  });

  // Solid hollow Bottletree shell behind the pods & cellar (zIndex APT_SKY_Z.wall = -97, cleanly above sky/stars/forest).
  const treeShell = new PIXI.Graphics();
  treeShell.label = 'bog-bottletree-shell';
  treeShell.zIndex = APT_SKY_Z.wall;
  // Curved outer Bottletree trunk mass enveloping both pods and descending cleanly into the subterranean earth.
  treeShell.roundRect(452, 186, A.width + 900 - 452, skyY1 - 186, 130).fill(0x16110b);
  treeShell.rect(580, A.sky.y0, A.width + 900 - 580, 320 - A.sky.y0).fill(0x16110b);
  // Subtle Bottletree bark silhouette edge along the outer left trunk drop beneath the balcony (x 436..478).
  treeShell.rect(436, 650, 44, skyY1 - 650).fill(A.air.wall);
  for (let y = 700; y < skyY1 - 40; y += 84) {
    treeShell.rect(436, y, 44, 6).fill(A.air.wallDark);
  }
  back.addChild(treeShell);
  root.addChild(back);

  // 2. Left Bottletree Canopy Balcony (wood deck at y=650 + rising timber railing along APARTMENT.ledge).
  const balconyLayer = new PIXI.Container();
  balconyLayer.label = 'bog-balcony';
  balconyLayer.zIndex = -2;
  // Support knees beneath the branch porch deck.
  const supports = new PIXI.Graphics();
  supports.poly([442, 666, 210, 666, 442, 770]).fill(0x3a2512).stroke({ width: 3, color: 0x24160a });
  supports.rect(142, 646, 22, 44).fill(0x3a2512);
  supports.rect(310, 646, 22, 48).fill(0x3a2512);
  // Balcony timber railing posts & rail tracing APARTMENT.ledge (climbable / jumpable quick-exit edge).
  const L = A.ledge;
  for (let i = 0; i < L.length; i += 1) {
    const [lx, ly] = L[i];
    if (lx < 120) continue;
    supports.rect(lx - 7, ly, 14, Math.max(24, A.balcony.y - ly + 10)).fill(0x4e341c).stroke({ width: 2, color: 0x2a1a0d });
  }
  for (let i = 1; i < L.length; i += 1) {
    const [x1, y1] = L[i - 1];
    const [x2, y2] = L[i];
    if (x2 < 120) continue;
    const sx = Math.max(126, x1);
    const sy = sx === x1 ? y1 : y1 + ((y2 - y1) * (sx - x1)) / (x2 - x1);
    supports.poly([sx - 4, sy - 4, x2 + 4, y2 - 4, x2 + 4, y2 + 12, sx - 4, sy + 12]).fill(0x6d4a29).stroke({ width: 2, color: 0x2f1d0e });
  }
  balconyLayer.addChild(supports);
  // Horizontal wooden balcony floor planks aligned right under y = 650.
  balconyLayer.addChild(
    makeDecoSprite(PIXI, decoUrl(A.balcony.deckSprite), {
      x: 345,
      y: A.balcony.y + 42,
      w: 446,
      h: 52,
      zIndex: 1,
      label: 'bog-balcony-deck',
    }, texDeps),
  );
  root.addChild(balconyLayer);

  // 3. Subterranean Root-Cellar Garden (underneath the upstairs pods, y = 700..1260).
  const cellarLayer = new PIXI.Container();
  cellarLayer.label = 'bog-root-cellar';
  cellarLayer.sortableChildren = true;
  cellarLayer.zIndex = -1;

  cellarLayer.addChild(
    makeDecoSprite(PIXI, decoUrl(C.caveBg.sprite), {
      x: C.caveBg.x,
      y: C.caveBg.y,
      w: C.caveBg.w,
      h: C.caveBg.h,
      zIndex: 0,
      label: 'bog-cellar-cave',
    }, texDeps),
    makeDecoSprite(PIXI, decoUrl(C.dirtWall.sprite), {
      x: C.dirtWall.x,
      y: C.dirtWall.y,
      w: C.dirtWall.w,
      h: C.dirtWall.h,
      alpha: 0.88,
      zIndex: 1,
      label: 'bog-cellar-dirt-wall',
    }, texDeps),
  );

  // Hanging branches, vines, and bioluminescent bogwillow roots draping down from the pod undersides.
  for (const r of C.roots) {
    cellarLayer.addChild(
      makeDecoSprite(PIXI, decoUrl(r.sprite), {
        x: r.x,
        y: r.y,
        w: r.w,
        h: r.h,
        flip: r.flip,
        zIndex: 2,
        label: `bog-cellar-root-${r.sprite}`,
      }, texDeps),
    );
  }

  // Soft warm/green light pool on the subterranean cellar floor.
  cellarLayer.addChild(
    makeDecoSprite(PIXI, decoUrl(C.lightPool.sprite), {
      x: C.lightPool.x,
      y: C.lightPool.y,
      w: C.lightPool.w,
      h: C.lightPool.h,
      alpha: 0.45,
      zIndex: 3,
      label: 'bog-cellar-light-pool',
    }, texDeps),
  );

  // Walkable subterranean earthen floor slabs (flat top surface aligned with cellar.floorY = 1080).
  for (const g of C.ground) {
    cellarLayer.addChild(
      makeDecoSprite(PIXI, decoUrl(g.sprite), {
        x: g.x,
        y: g.y,
        w: g.w,
        h: g.h,
        zIndex: 4,
        label: `bog-cellar-ground-${g.sprite}`,
      }, texDeps),
    );
  }

  // Raised wooden Firebog planter box framing Cultivation Spot 0 (x = 1020).
  cellarLayer.addChild(
    makeDecoSprite(PIXI, decoUrl(C.planter.sprite), {
      x: C.planter.x,
      y: C.planter.y,
      w: C.planter.w,
      h: C.planter.h,
      zIndex: 5,
      label: 'bog-cellar-planter',
    }, texDeps),
  );

  // Deep subterranean earth skirt below the walkable slabs so no seam ever shows.
  const cellarBase = new PIXI.Graphics();
  cellarBase.rect(456, 1185, A.width + 600 - 456, A.air.depth + 260).fill(0x16110b);
  cellarBase.zIndex = 6;
  cellarLayer.addChild(cellarBase);
  root.addChild(cellarLayer);

  // 4. Upstairs Bottletree Pods (warm curved wood backgrounds).
  const podsBack = new PIXI.Container();
  podsBack.label = 'bog-pods-back';
  podsBack.zIndex = 0;
  for (const pod of A.pods) {
    podsBack.addChild(
      makeDecoSprite(PIXI, decoUrl(pod.bg), {
        x: pod.x + pod.w / 2,
        y: pod.y + pod.h,
        w: pod.w,
        h: pod.h,
        label: `bog-pod-bg-${pod.id}`,
      }, texDeps),
    );
  }
  root.addChild(podsBack);

  // 5. Room style overlay + Decorate marks container (in room x from A.x0).
  const house = new PIXI.Container();
  house.x = A.x0;
  house.zIndex = 1;
  const shell = new PIXI.Container();
  const marks = new PIXI.Graphics();
  house.addChild(shell, marks);
  root.addChild(house);

  // 6. Pod architectural details drawn cleanly over custom wall/floor overlays:
  //    rounded pod frames, open archway between Pod 1 & Pod 2, left balcony doorway arch,
  //    windows + charms, hanging lanterns, and the climbable wooden ladder + floor hole!
  const podsFront = new PIXI.Container();
  podsFront.label = 'bog-pods-details';
  podsFront.sortableChildren = true;
  podsFront.zIndex = 2;

  // Rounded dark wood frames around both pods.
  for (const pod of A.pods) {
    podsFront.addChild(
      makeDecoSprite(PIXI, decoUrl(pod.frame), {
        x: pod.x + pod.w / 2,
        y: pod.y + pod.h - (pod.h - pod.frameH) / 2,
        w: pod.frameW,
        h: pod.frameH,
        zIndex: 1,
        label: `bog-pod-frame-${pod.id}`,
      }, texDeps),
    );
  }

  // Open interior wood passage connecting Pod 1 and Pod 2 so the avatar walks seamlessly between pods.
  const passage = new PIXI.Graphics();
  passage.label = 'bog-pod-passage';
  passage.zIndex = 2;
  // Curved Bottletree doorway arch across the seam (x 1138..1254, matching pod wall wood & floor olive).
  passage.roundRect(1138, 424, 116, 158, 56).fill(0x553616);
  passage.rect(1138, A.floorSeamY, 116, A.floorFrontY - A.floorSeamY - 12).fill(0x282315);
  // Subtle wood-trim arch rim (fresh subpath via moveTo so no stray stroke connects from the rect).
  passage.moveTo(1138, 480).arc(1196, 480, 58, Math.PI, 0).stroke({ width: 7, color: 0x261d11 });
  // Left open doorway cut out onto the canopy balcony (flush with balcony deck y=650).
  passage.roundRect(472, 434, 58, 218, 28).fill({ color: 0x999238, alpha: 0.24 });
  passage.moveTo(472, 462).arc(501, 462, 29, Math.PI, 0).stroke({ width: 7, color: 0x2a2013 });
  podsFront.addChild(passage);

  // Windows and hanging Firebog charms on the pod back walls.
  for (const win of A.windows) {
    podsFront.addChild(
      makeDecoSprite(PIXI, decoUrl(win.sprite), {
        x: win.x,
        y: win.y + win.h / 2,
        w: win.w,
        h: win.h,
        zIndex: 3,
        label: `bog-window-${win.sprite}`,
      }, texDeps),
    );
  }

  // Hanging Shimla Mirch pod lanterns.
  for (const l of A.lanterns) {
    podsFront.addChild(
      makeDecoSprite(PIXI, decoUrl(l.sprite), {
        x: l.x,
        y: l.y + l.h / 2,
        w: l.w,
        h: l.h,
        zIndex: 4,
        label: `bog-lantern-${l.id}`,
      }, texDeps),
    );
  }

  // Floor hole back rim and wooden ladder rungs in bgLayer; front lip cover + pod underside mask
  // are mounted in entityLayer above the climbing avatar via bogApartmentHoleForeground().
  const lad = A.ladder;
  podsFront.addChild(
    makeDecoSprite(PIXI, decoUrl(lad.holeBack.sprite), {
      x: lad.holeBack.x,
      y: lad.holeBack.y,
      w: lad.holeBack.w,
      h: lad.holeBack.h,
      zIndex: 4,
      label: 'bog-ladder-hole-back',
    }, texDeps),
  );
  for (let i = 0; i < lad.segments.length; i += 1) {
    const seg = lad.segments[i];
    podsFront.addChild(
      makeDecoSprite(PIXI, decoUrl(seg.sprite), {
        x: seg.x,
        y: seg.y,
        w: seg.w,
        h: seg.h,
        zIndex: 5,
        label: `bog-ladder-seg-${i}`,
      }, texDeps),
    );
  }

  root.addChild(podsFront);

  // Render pod styles & lights into `shell`.
  const room = drawBogPodStyles(engine, root, shell, state, deps);

  root.room = room;
  root.shell = shell;
  root.marks = marks;
  root.house = house;
  root.houseX = A.x0;
  root.outsideX = A.wallLeft;
  root.homePlace = 'balcony';
  root.homeInterior = true;
  root.nightInside = {
    area: { l: A.wallLeft, t: A.roomTop, b: C.bottom },
    polys: bogApartmentInsidePolys(),
  };
  root.skyGradient = { top: hex6(A.sky.top), bottom: hex6(A.sky.bottom), ownStars: false };
  root.setSkyLook = clockSky.setSkyLook;
  root.skyLookNow = clockSky.skyLookNow;
  root.meteorLayer = clockSky.meteorLayer;
  root.updateParallax = (camX, camY, vpW, vpH, skyH = vpH) => clockSky.place(camX, camY, vpW, skyH);
  root.skyTop = HOME_OUTSIDE_SKY;

  root.worldH = A.height + A.air.depth;
  root.worldLeft = A.air.left;
  let out = false;
  root.cameraLeftFor = (p) => {
    out = bogApartmentOutside(p);
    return bogApartmentCameraLeft(p);
  };
  Object.defineProperty(root, 'sourceWorldH', { get: () => (out ? undefined : A.height), configurable: true });
  root.phoneMinViewW = PHONE_HOME_MIN_VIEW_W;

  root.platformsScreen = [
    ...bogApartmentFloorLines(A.floorY),
    ...bogApartmentLedgeLines(),
    ...shellLines({ ceilingY: INTERIOR.ceilingY }, A.x0, A.width),
    ...furniturePlatforms(state, A.x0),
  ];
  root.walls = bogApartmentClimbWalls();
  root.barriers = [...bogApartmentWalls(), ...furnitureBarriers(state, A.x0, A.floorY)];
  root.redraw = (preview = null) => {
    if (shell.destroyed) return false;
    root.room = drawBogPodStyles(engine, root, shell, preview || state, deps);
    drawStampMarks(engine);
    return true;
  };
  root.apartment = true;
  root.bogApartment = true;
  // Keep HOME_OUTSIDE_FILL referenced for external sky margins if needed.
  root.outsideFill = HOME_OUTSIDE_FILL;
  return root;
}

/**
 * Build the owner's Froughtful Villa Bog Apartment scene (dispatched from homes-feature.js
 * when entering a claimed Froughtful Villa apartment or previewing with `&homeapt=bog`).
 */
export function bogApartmentScene(engine, deps) {
  const {
    aptAt,
    decor,
    homeX,
    HOMES_FEATURE_ID,
    setScene,
    resetLastWallX,
    setAptLive,
    clearRockTarget,
    addFurnitureLayers,
    renderFurniture,
    spawnCultivations,
    balconyCult,
    afterEnter,
  } = deps;
  const A = BOG_APARTMENT;
  const background = bogApartmentBackground(engine, decor, deps);
  let liveScene = null;

  return {
    tsid: APARTMENT_TSID,
    label: aptAt?.label || APARTMENT_ROOM_TEXT.fallbackLabel,
    hubName: aptAt?.hall || '',
    width: A.width,
    groundY: A.floorY,
    background,
    apartment: true,
    bogApartment: true,
    spawnFor(opts = {}) {
      if (opts.arrive === 'exact' && Number.isFinite(opts.spawnX)) {
        return Math.max(A.walkLeft, Math.min(A.walkRight, opts.spawnX));
      }
      if (homeX(engine) != null) {
        return Math.max(A.walkLeft, Math.min(A.walkRight, A.x0 + homeX(engine)));
      }
      return A.arriveX;
    },
    spawnTargets() {
      liveScene = {
        room: 'interior',
        apartment: true,
        bogApartment: true,
        background,
        furnitureLayer: null,
        furnitureFrontLayer: null,
        ghost: null,
        markers: null,
      };
      setScene(liveScene);
      resetLastWallX();
      setAptLive(true);

      const door = bogApartmentDoorSprite(engine, deps);
      engine.entityLayer.addChild(door);
      // Foreground floor-hole lip & underside slab so the climbing avatar passes cleanly THROUGH the hole.
      engine.entityLayer.addChild(bogApartmentHoleForeground(engine, deps));
      const target = engine.register({
        classId: 'apartment_door',
        featureId: HOMES_FEATURE_ID,
        label: APARTMENT_ROOM_TEXT.doorLabel,
        subtitle: APARTMENT_ROOM_TEXT.leaveTip(aptAt?.hall || aptAt?.label || 'Froughtful Villa Apartments'),
        sprite: door,
        state: { room: 'apartment', bogApartment: true },
      });

      const sw = bogApartmentSwitchSprite(engine);
      engine.entityLayer.addChild(sw);
      const bulbOn = decor?.bulb !== false;
      const switchTarget = engine.register({
        classId: 'apartment_switch',
        featureId: HOMES_FEATURE_ID,
        label: BOG_APARTMENT_TEXT.switchLabel,
        subtitle: bulbOn ? BOG_APARTMENT_TEXT.switchOffTip : BOG_APARTMENT_TEXT.switchOnTip,
        sprite: sw,
        state: { room: 'apartment', bogApartment: true },
      });

      clearRockTarget();
      return { door: target, lightSwitch: switchTarget };
    },
    enter() {
      const layers = addFurnitureLayers(engine, A.x0);
      liveScene.furnitureLayer = layers.back;
      liveScene.furnitureFrontLayer = layers.front;
      renderFurniture(engine);
      spawnCultivations(engine, balconyCult());
      afterEnter(engine);
      engine.setData?.('homeApartment', aptAt ? `${aptAt.street}:${aptAt.lot}` : 'in');
      engine.setData?.('homeApartmentKind', 'bog');
      engine.setData?.('homeBalcony', balconyCult().items.map((r) => `${r.protoClass.replace('proto_', '')}@${r.rx}`).join(','));
    },
  };
}
