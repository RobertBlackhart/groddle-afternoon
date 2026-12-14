/**
 * SKY ORB (ours; lane skyorb previewed it, Austin 2026-12-12: "Let's include the weather improvements and the
 * sun/moon in the next release"): a sun by day and a moon by night that cross an outdoor street's sky with Ur's
 * clock, rising and setting. Players asked for one. On for everyone, solo and online, unless the player turns
 * "Sun and moon in the sky" off in Settings (js/sky-orb-setting.js); in solo `?skyorb=0` turns it off for QA.
 *
 * Glitch had no sun or moon that moved: a street's sky was its one gradient at every hour (sky-clock.js), and
 * the few suns and moons in its art were decos painted in place (Drifa's, Nottis's and Firozi's night streets
 * carry the `moon` deco in their sky layer; the Skill Quest rooms carry `sun_01a_newxp`; Starlit Night and
 * Radial Heights the smiling moon). This draws Tiny Speck's own pictures of those (CC0, assets/decos/groddle)
 * where a look has one, and simple discs of ours where it does not (SKY_ORB_ART).
 *
 * Online it is the same for everyone on a street: purely what this page draws from the shared game clock
 * (game-day.js, the hour every client computes from Date.now()), nothing sent to or read from the server.
 *
 * Where: only where the sky follows the clock (sky-clock.js ownSkyReason null, NIGHT TINT on: so never a place
 * with its own light, a dark painted sky, a cave hub or a quest room), only with open sky in the view (indoors.js
 * indoorReason null for the scene, game.js skyOrbSky: the house's room shows its back yard's sky, so the yard's moon
 * too, behind the house's walls), and never on a street that
 * paints its own sun or moon (streetOwnOrb; a home street's landscape too, lookOwnOrb): Glitch drew one body there,
 * so the street keeps its own and neither of ours comes, by day or by night. Drawn in the street's sky view, over the gradient and its stars,
 * behind every layer, so hills and trees cover it.
 *
 * In the world, not on the screen (Austin 2026-12-12: "effects follow the players but that doesn't make logical
 * sense. I shouldn't be able to move the weather or the sun/moon"; at a fiftieth of the camera's travel it read
 * as pinned to the glass). It sits on the street's farthest painted layer, the one its sky gradient is painted
 * on (street-render.js skyLc, Glitch's first LayerRenderer), and scrolls exactly as that layer does: walking
 * along the street moves it across the view like the distant scenery, and the camera going up or down moves it
 * too (orbInSky). Its clock path is kept in that layer's coordinates: over its time in the sky it crosses the
 * layer from the east end (left, where it rises) to the west end (right, where it sets), so where it stands
 * depends on the hour and on where on the street you are; on a long street it is out of view from some parts
 * of it for part of the day, as a far hill is. Its height is measured up from the layer's bottom in layer px too
 * (ORB_SKY_H), so its place is the street's, not the window's: everyone on a street at the same hour sees it over
 * the same part of the street, at any window size or world zoom (Austin 2026-12-13: "Many folks are noticing the
 * moon seems to follow them around": v0.107.0 shipped the slow depth of its own, ORB_DEPTH, a tenth to a fifth of
 * the camera's travel, which read as following you; the layer is the default again, `skyorbdepth=auto` the old one).
 *
 * The home street and a house's back yard (homes-feature.js drawLandscape, its clockSkyView: Austin 2026-12-13, "back
 * yards get the sun and moon too") and a neighbour's street from the Visiting Stone have it too, each riding its
 * landscape's farthest layer (the yard's seen from the house's room too, as its sky is: no pop at the door); a house
 * with no yard, its upper floors, a Tower floor, a treehouse and an apartment never do (their backgrounds have no sky
 * orb layer, and a room-only scene is indoors).
 *
 * QA flags, solo only (/play/online/ strips its query, and skyOrbOptions ignores them with `qa` false):
 * `skyorb=0|1` (off, or on whatever the setting says), `skyorbstyle=soft|classic|minimal`, `skyorbsize=s|m|l`,
 * `skyorbtime=<0-24>` (pins the game hour the sky shows: game.js dametimeDisplayNow), `skyorbmoon=full|half|crescent`
 * (else the game day's phase, moonPhaseForDay), `skyorbdepth=layer|auto|<0-1>`, `skyorbpanel=1` (a small panel to
 * change them live).
 *
 * Pure: numbers and strings only. features/sky-orb-feature.js draws it.
 */

export const SKY_ORB_STYLES = Object.freeze(['soft', 'classic', 'minimal']);
export const SKY_ORB_SIZES = Object.freeze({ s: 0.72, m: 1, l: 1.4 });
export const SKY_ORB_PHASES = Object.freeze(['full', 'half', 'crescent']);

/** The look everyone sees (and a bare `?skyorb=1`). */
export const SKY_ORB_DEFAULTS = Object.freeze({ style: 'classic', size: 'm' });

/**
 * The game hours each body is over the horizon. The sun is up from the start of dawn (sky-clock.js SKY_KEYS: dawn
 * whole from 6) until dusk has gone (night from 21.25); the moon rises in dusk and sets in dawn, so for a little
 * while at each end both are low in the sky, faded.
 */
export const SUN_HOURS = Object.freeze({ rise: 5.25, set: 20.75 });
export const MOON_HOURS = Object.freeze({ rise: 19.75, set: 6.25 });

/**
 * Where the arc runs: `left` and `right` are fractions of the sky layer's width (east, where it rises, to west),
 * `horizon` and `peak` fractions of the location viewport's height measured as if the layer's bottom were the
 * view's (orbInSky). `horizon` sits a little under the middle, where most streets' far hills already stand, so a
 * body low in the sky slips behind them.
 */
export const ORB_ARC = Object.freeze({ left: 0.1, right: 0.9, horizon: 0.6, peak: 0.22 });

/**
 * The highest a body's centre goes, as a share of the view's height from its top (orbInSky): on an upright phone
 * the far layer can carry the arc up under the top bar and the street name (WebKit iPhone check, lane skyship).
 */
export const ORB_TOP = 0.17;


/**
 * Each style's pictures and sizes (view px across at size m, alpha at the top of the arc; a moon's `lift` is the
 * strength of its added copy, against the night tint). `art` names a Tiny
 * Speck deco in assets/decos/groddle (CC0); null is a disc drawn in code (ours).
 * - soft: Tiny Speck's soft glowing sun (sun_01a_newxp, the Skill Quest rooms' sky) and their soft crescent
 *   (`moon`, Drifa's and Nottis's night sky); full and half moons are a pale disc of ours with the crescent's colour.
 * - classic: Tiny Speck's illustrated sun with rays (sun_asset_plain) and their cheese moon with craters
 *   (moon_asset_plain), both from The Greedy Street Spirit's sky and Starlit Night.
 * - minimal: a small pale disc of ours for each, no rays, no glow.
 */
export const SKY_ORB_ART = Object.freeze({
  soft: {
    sun: { art: 'sun_01a_newxp', px: 170, alpha: 0.82 },
    moon: { art: null, px: 46, alpha: 0.9, colour: 0xdbe6f5, glow: 0.22, lift: 0.35 },
    crescent: { art: 'moon', px: 58, alpha: 1, lift: 0.5 },
  },
  classic: {
    sun: { art: 'sun_asset_plain', px: 88, alpha: 0.9 },
    moon: { art: 'moon_asset_plain', px: 56, alpha: 0.95, glow: 0.16, lift: 0.3 },
  },
  minimal: {
    sun: { art: null, px: 26, alpha: 0.7, colour: 0xfff4d6 },
    moon: { art: null, px: 20, alpha: 0.7, colour: 0xeef2fb, lift: 0.25 },
  },
});

/** The Tiny Speck decos a street may paint its own sun or moon with: it keeps its own, and no orb comes. */
export const OWN_ORB_DECOS = Object.freeze([
  'sun_01a_newxp', 'sun_asset_plain', 'sun_asset_smile', 'sun_horizon_lines_01a_newxp',
  'moon', 'k02_moon', 'moon_asset_plain', 'moon_asset_smile', 'k03_planet_01',
]);
const OWN_ORB_SET = new Set(OWN_ORB_DECOS);

const ON = /^(1|on|true|yes)$/i;
const OFF = /^(0|off|false|no)$/i;

/**
 * PURE: the sun and moon's options, or null when they are off. `get(name)` gives a query parameter or null;
 * `setting` the player's Settings choice (js/sky-orb-setting.js, on by default); `qa` false (multiplayer) ignores
 * every flag. In solo `skyorb=0` turns it off and `skyorb=1` on whatever the setting says; the other flags change
 * the look. Unknown values fall back to the defaults; `hour` is null unless pinned.
 */
export function skyOrbOptions(get, { setting = true, qa = true } = {}) {
  const read = (k) => {
    if (!qa) return '';
    try { return String(get?.(k) ?? '').trim().toLowerCase(); } catch { return ''; }
  };
  const flag = read('skyorb');
  if (OFF.test(flag)) return null;
  if (!ON.test(flag) && setting === false) return null;
  const style = SKY_ORB_STYLES.includes(read('skyorbstyle')) ? read('skyorbstyle') : SKY_ORB_DEFAULTS.style;
  const size = Object.prototype.hasOwnProperty.call(SKY_ORB_SIZES, read('skyorbsize')) ? read('skyorbsize') : SKY_ORB_DEFAULTS.size;
  const phase = SKY_ORB_PHASES.includes(read('skyorbmoon')) ? read('skyorbmoon') : null;
  return { style, size, phase, hour: skyOrbHour(read('skyorbtime')), panel: ON.test(read('skyorbpanel')), depth: skyOrbDepth(read('skyorbdepth')) };
}

/**
 * `skyorbdepth=auto` only (v0.107.0's default, retired 2026-12-13: players saw it follow them): how much of the
 * camera's travel the sun or moon moves against, sideways, at a slow depth of its own. The default rides the street's
 * farthest painted layer instead (`layer`, about 0.8 of the camera's travel on most streets), as a painted moon does.
 */
export const ORB_DEPTH = 0.2;

/**
 * The height of the band the arc spans on a street's farthest painted layer, in layer px up from its bottom (capped at
 * the layer's own height, so it never goes over the street's top): about a laptop's location view (a 1352 x 802
 * window shows 1000 x 461 world px), between the shortest view (location-view.js VIEW_FLOOR_H 408) and the tallest
 * (VIEW_CEIL_H 720), so with the camera on the ground the arc stands about where the view-height arc stood and its top
 * stays in view on a short one. A fixed band, not the view's height, keeps the body's place the street's own whatever
 * the window or zoom.
 */
export const ORB_SKY_H = 480;

/**
 * The most the depth carries it across a whole street, as a share of the view's width: on a long street seen through
 * a narrow view (Northwest Passage, 6000 px, a phone's 560 px view) a fixed 0.2 moved it 540 px from the middle to an
 * end, off the screen. So a long street's depth is the smaller one that spends only this share across its length.
 */
export const ORB_SPAN = 0.4;

/** PURE: the depth used on a street `streetW` wide seen through a view `vpW` wide, for a depth flag value. */
export function orbDepthFor(depth, streetW, vpW) {
  if (depth === 'layer') return 'layer';
  if (typeof depth === 'number') return depth;
  const run = Number(streetW) - Number(vpW);
  if (!(run > 0) || !(vpW > 0)) return ORB_DEPTH;
  return Math.min(ORB_DEPTH, (ORB_SPAN * vpW) / run);
}

/** PURE: the depth flag's text: 'layer' (ride the farthest painted layer, the default), a number 0 to 1, or 'auto' (orbDepthFor). */
export function skyOrbDepth(text) {
  const s = String(text ?? '').trim().toLowerCase();
  if (s === 'auto') return 'auto';
  if (/^(0(\.\d+)?|1(\.0+)?|\.\d+)$/.test(s)) return Number(s);
  return 'layer';
}

/** PURE: a pinned game hour (0 to 24, fractions allowed: 6.5 is 6:30) from the flag's text, or null. */
export function skyOrbHour(text) {
  const s = String(text ?? '').trim();
  if (!/^\d{1,2}(\.\d+)?$/.test(s)) return null;
  const h = Number(s);
  return h >= 0 && h <= 24 ? h % 24 : null;
}

/** PURE: the hour and minute game.js pins the display clock to for a pinned hour. */
export function pinnedClock(hour) {
  const h = ((Number(hour) % 24) + 24) % 24;
  const whole = Math.floor(h);
  return { hour: whole, minute: Math.min(59, Math.round((h - whole) * 60)) };
}

/** PURE: the moon's phase on a game day (one turn every eight days, Ur's week), when the flag does not pick one. */
export function moonPhaseForDay(dayOfYear) {
  const turn = ['full', 'full', 'half', 'crescent', 'crescent', 'crescent', 'half', 'full'];
  const d = Math.floor(Number(dayOfYear) || 0);
  return turn[((d % 8) + 8) % 8];
}

/** PURE: how far a body is through its time over the horizon (0 rising, 1 setting), or null while it is down. */
export function orbProgress(hour, { rise, set }) {
  const h = ((Number(hour) % 24) + 24) % 24;
  const span = set > rise ? set - rise : set + 24 - rise;
  let since = h - rise;
  if (since < 0) since += 24;
  return since <= span ? since / span : null;
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * PURE: the bodies in the sky at game hour `hour`: [{ body: 'sun'|'moon', p, x, y, alpha, warm }]. x is a
 * fraction of the sky layer's width, y of the location viewport's height (ORB_ARC, orbInSky); `alpha` fades it out near the horizon (0 there, 1 from a third
 * of the way up); `warm` (the sun) is how much of the low sun's orange it takes. Empty never: at any hour one
 * of the two is up, and in the twilight overlap both.
 */
export function skyOrbsAt(hour) {
  const out = [];
  for (const [body, hours] of [['sun', SUN_HOURS], ['moon', MOON_HOURS]]) {
    const p = orbProgress(hour, hours);
    if (p === null) continue;
    const lift = Math.sin(Math.PI * p);
    out.push({
      body,
      p: Math.round(p * 10000) / 10000,
      x: ORB_ARC.left + (ORB_ARC.right - ORB_ARC.left) * p,
      y: ORB_ARC.horizon - (ORB_ARC.horizon - ORB_ARC.peak) * lift,
      alpha: Math.round(smooth(0.02, 0.42, lift) * 1000) / 1000,
      warm: body === 'sun' ? Math.round((1 - smooth(0.15, 0.55, lift)) * 1000) / 1000 : 0,
    });
  }
  return out;
}

/**
 * PURE: where a body at arc place `at` ({ x, y } from skyOrbsAt) stands in the view, in view px: on the street's
 * farthest painted layer, whose top-left is at layerX, layerY in the view this frame and which is layerW x layerH
 * (street-render.js puts these on the sky orb layer each frame; a home landscape's farthest layer, sky-clock-view.js,
 * gives only its x and width). Across the layer's width by `at.x`; up from the layer's bottom by (1 - at.y) of
 * ORB_SKY_H (no layer height: of the view's). So the body moves on screen exactly as that layer does: the layer's
 * own parallax, both ways, and its place in the layer is the same for every player at the same hour. No layer
 * (0 x 0): the view itself, as a fallback. `out`, when given, is filled and returned (the feature keeps one per
 * body, so a frame makes no garbage).
 */
export function orbInSky(at, { layerX = 0, layerY = 0, layerW = 0, layerH = 0, vpW = 0, vpH = 0, camX = 0, streetW = 0, depth = 'layer' } = {}, out = null) {
  depth = orbDepthFor(depth, streetW, vpW);
  const w = layerW > 0 ? layerW : vpW;
  const h = layerH > 0 ? layerH : vpH;
  const x0 = layerW > 0 ? layerX : 0;
  const y0 = layerH > 0 ? layerY : 0;
  const band = depth === 'layer' && layerH > 0 ? Math.min(layerH, ORB_SKY_H) : vpH;
  const y = y0 + h - (1 - (Number(at?.y) || 0)) * band;
  const o = out || {};
  // Never up under the top bar: on a tall upright phone view the arc's top would reach it.
  o.y = Math.max(y, ORB_TOP * vpH);
  if (depth === 'layer') {
    o.x = x0 + (Number(at?.x) || 0) * w;
    return o;
  }
  // Its own depth: across the view by the hour with the camera at the street's middle, and against the camera's
  // travel from there by `depth`, so walking moves it the other way, slowly, like something very far off.
  const mid = streetW > vpW ? (streetW - vpW) / 2 : 0;
  o.x = (Number(at?.x) || 0) * vpW - ((Number(camX) || 0) - mid) * (Number(depth) || 0);
  return o;
}

/**
 * PURE: the sun or moon deco a street paints in its own art (OWN_ORB_DECOS), or null. A street file's layers carry
 * their decos; a home scene (the home street, a neighbour's street) carries no layers, so game.js homeSkyFields
 * gives it `ownOrb` from its landscape (lookOwnOrb): Takia Taken and Whimsical Way paint Tiny Speck's crescent
 * `moon` in their sky (Austin 2026-12-13: "Just noticed a double moon").
 */
export function streetOwnOrb(street) {
  if (typeof street?.ownOrb === 'string' && street.ownOrb) return street.ownOrb;
  for (const layer of street?.layers || []) {
    for (const deco of layer?.decos || []) {
      if (OWN_ORB_SET.has(deco?.sprite)) return deco.sprite;
    }
  }
  return null;
}

/**
 * PURE: the sun or moon deco a home landscape look (js/home-styles-data.js EXTERIOR_STYLES `look`, a neighbour
 * scene's style) paints in its layers (an item or one of its alts; `moon_asset_plain.svg` counts as its deco), or null.
 */
export function lookOwnOrb(look) {
  for (const layer of look?.layers || []) {
    for (const item of layer?.items || []) {
      for (const piece of [item, ...(item?.alts || [])]) {
        const name = String(piece?.s ?? '').replace(/\.svg$/, '');
        if (OWN_ORB_SET.has(name)) return name;
      }
    }
  }
  return null;
}

/**
 * PURE: why no orb shows here, or null when it does. `options` from skyOrbOptions (null: turned off);
 * `followsClock` the street's sky follows the clock (game.js applySkyClock's `on`: sky-clock.js ownSkyReason null
 * and NIGHT TINT on); `indoor` js/indoors.js indoorReason; `ownOrb` streetOwnOrb; `layer` the view has a sky to
 * draw in.
 */
export function skyOrbReason({ options = null, followsClock = false, indoor = null, ownOrb = null, layer = false } = {}) {
  if (!options) return 'off';
  if (indoor) return `indoors: ${indoor}`;
  if (!followsClock) return 'the sky keeps its own light';
  if (ownOrb) return `the street paints its own (${ownOrb})`;
  if (!layer) return 'no sky view';
  return null;
}

/** PURE: the picture spec for a body in a style and moon phase (SKY_ORB_ART), its size scaled by `size`. */
export function orbArtFor(style, body, { phase = 'full', size = 'm' } = {}) {
  const set = SKY_ORB_ART[style] || SKY_ORB_ART[SKY_ORB_DEFAULTS.style];
  const spec = body === 'moon' && phase === 'crescent' && set.crescent ? set.crescent : set[body];
  const k = SKY_ORB_SIZES[size] || 1;
  return { ...spec, px: Math.round(spec.px * k), masked: body === 'moon' && phase !== 'full' && !(phase === 'crescent' && set.crescent) };
}
