/**
 * Your colors in Brillah (ours, #1714, idea I725; Austin 2026-12-22). Brillah's streets draw their middleground, and
 * everyone on it, in grey (Glitch: the middleground layer's own colour filter, game.js entityLayer.filters). Ours: a
 * Rainbo Sno Cone eaten anywhere is also the True Colors buff for ten minutes, and while it runs that player's Glitch
 * is drawn there in full color, on their own screen and everyone else's. Nothing says so before the cone is eaten.
 *
 * - The buff is a row of the buffs' save like any other (js/buffs.js), so it stops while you are away.
 * - Online the page tells the server the time left (groddle-afternoon-server colors.go), which tells the street.
 * - createColorLift draws those avatars after the grey layer, through a Pixi RenderLayer: they stay children of the
 *   entity layer (every sort, cull and walk of it is as before) and nothing else about the layer's one filter
 *   changes. A thing in front of such an avatar and over it is drawn after it too, with the grey on itself.
 *
 * Bound by js/features/sno-cones-feature.js.
 */

export const BRILLAH_HUB = '112';
export const COLORS_BUFF = 'true_colors';
export const COLORS_CONE = 'sno_cone_rainbow';
export const COLORS_MS = 10 * 60 * 1000;

/** Buffs of the remake's own, beside the catalog's (content/buffs.json, generated from GameServerJS); same shape. */
export const REMAKE_BUFFS = Object.freeze({
  [COLORS_BUFF]: Object.freeze({
    classTsid: COLORS_BUFF,
    name: 'True Colors',
    desc: 'Your colors show, even where everyone is grey',
    duration: COLORS_MS / 1000,
    tickDuration: 0,
    isOffline: false,
    isTimer: true,
    isDebuff: false,
    itemClass: COLORS_CONE,
  }),
});

/** Said when a Rainbo Sno Cone is eaten in Brillah. */
export const COLORS_LINE = 'Whoa! Your colors are back, for ten minutes.';

/** Whether this street draws its people in Brillah's grey (`filters`: the entity layer's). */
export function greyedHere(street, filters) {
  return String(street?.hubId ?? '') === BRILLAH_HUB && Boolean(filters?.length);
}

/** Time left as another player's page (or the server) says it: whole ms, never past the ten minutes; 0 for none. */
export function colorsMs(ms) {
  const n = Math.round(Number(ms));
  return Number.isFinite(n) && n > 0 ? Math.min(COLORS_MS, n) : 0;
}

const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * PURE: what is drawn after the grey layer, back to front: each avatar in `colored`, and each thing in front of
 * one that is over it (or over something so drawn), which keeps the grey. `children` in draw order; `boxOf(child)`
 * is its box { x, y, w, h }, or null when it is not drawn.
 * @returns {{ node: any, grey: boolean }[]}
 */
export function liftOrder(children, colored, boxOf) {
  const out = [];
  const boxes = [];
  for (const node of children) {
    const own = colored.has(node);
    if (!own && !out.length) continue;
    const box = boxOf(node);
    if (!box || (!own && !boxes.some((b) => over(b, box)))) continue;
    out.push({ node, grey: !own });
    boxes.push(box);
  }
  return out;
}

/** A child's box on screen, or null when nothing of it is drawn. */
function screenBox(node) {
  if (!node || node.destroyed || !node.visible || node.culled || node.renderable === false) return null;
  const b = node.getBounds();
  const r = b?.rectangle || b;
  return r && r.width > 0 && r.height > 0 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
}

/**
 * The lift itself: sync(entityLayer, avatars) each frame, clear() when nobody is in color or the street goes.
 * With nobody in color it holds nothing and is not in the world at all.
 */
export function createColorLift(PIXI) {
  let layer = null;
  let grey = null;
  let shown = []; // liftOrder's rows as drawn now

  const setGrey = (node, on) => {
    if (!node || node.destroyed || !grey) return;
    const rest = (node.filters || []).filter((f) => f !== grey);
    node.filters = on ? [...rest, grey] : rest.length ? rest : null;
  };

  /**
   * The world's draw list is made again on each frame something is lifted. An avatar's new picture (its look
   * arriving, a hat) is told to the entity layer's own render group, not to the world's, where it is now drawn:
   * without this it was drawn nowhere until something else changed the world's (Pixi 8.23; detachAll tells none
   * either). The street's layers have render groups of their own, so the world's list is short.
   */
  function redraw() {
    const group = layer?.renderGroup || layer?.parentRenderGroup;
    if (group) group.structureDidChange = true;
  }

  function clear() {
    for (const row of shown) if (row.grey) setGrey(row.node, false);
    if (layer) {
      layer.detachAll();
      layer.parent?.removeChild(layer);
    }
    shown = [];
    grey = null;
  }

  function sync(entityLayer, avatars) {
    const world = entityLayer?.parent;
    const filter = entityLayer?.filters?.[0] || null;
    const colored = new Set([...avatars].filter((a) => a && !a.destroyed && a.parent === entityLayer));
    if (!world || !filter || !colored.size || typeof PIXI?.RenderLayer !== 'function') {
      if (shown.length || layer?.parent) clear();
      return 0;
    }
    if (grey !== filter) {
      clear();
      grey = filter;
    }
    const next = liftOrder(entityLayer.children, colored, screenBox);
    if (next.length === shown.length && next.every((row, i) => row.node === shown[i].node && row.grey === shown[i].grey)
      && (!next.length || layer?.parent === world)) {
      // A glow or a tint of its own set since: the grey goes back on with it.
      for (const row of next) if (row.grey && !(row.node.filters || []).includes(grey)) setGrey(row.node, true);
      redraw();
      return next.length;
    }
    for (const row of shown) if (row.grey && !next.some((n) => n.grey && n.node === row.node)) setGrey(row.node, false);
    layer ||= new PIXI.RenderLayer();
    layer.detachAll();
    if (layer.parent !== world) world.addChildAt(layer, world.getChildIndex(entityLayer) + 1);
    for (const row of next) {
      if (row.grey && !(row.node.filters || []).includes(grey)) setGrey(row.node, true);
      layer.attach(row.node);
    }
    redraw();
    shown = next;
    return next.length;
  }

  return { sync, clear, get size() { return shown.length; } };
}
