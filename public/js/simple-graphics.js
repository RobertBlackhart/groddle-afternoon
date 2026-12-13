/**
 * SIMPLE GRAPHICS (#1000 second step, Austin 2026-12-12: "Build it: after a crash with safe graphics on, offer
 * Canvas 2D; also a ?renderer=canvas link").
 *
 * Safe graphics mode (js/safe-graphics.js) still draws with the graphics card (WebGL, or WebGPU when the browser
 * gives no WebGL), only at a lower resolution with fewer effects. A player whose graphics card keeps resetting even
 * then gets nothing more from it. Simple graphics draws the game with Pixi's Canvas 2D renderer instead, which
 * needs no graphics card: slower, and some effects look simpler, but the game plays.
 *
 * - `?renderer=canvas` (solo and online pages) draws with Canvas 2D for that load; `?renderer=webgl` or
 *   `?renderer=webgpu` asks for those whatever the setting says.
 * - localStorage['groddle.simpleGraphics'] = 'on' (device only, never in a save or on the server) draws with
 *   Canvas 2D on every load until it is turned off.
 * - The lost-graphics card (js/renderer-fallback.js mountContextLostCard) offers it, with a reload, when the
 *   graphics are lost and do not come back while safe graphics mode is already on, or on the second loss in one
 *   visit (simpleGraphicsOffer).
 * - Settings (Modern, Display) and Preferences (Classic) show it beside safe graphics, so it can be turned off.
 *
 * Ours: Glitch ran in Flash and had nothing like it.
 */

export const SIMPLE_GRAPHICS_STORAGE_KEY = 'groddle.simpleGraphics';
export const SIMPLE_GRAPHICS_EVENT = 'groddle:simple-graphics';
export const SIMPLE_GRAPHICS_LABEL = 'Simple graphics (no graphics card)';
/** Classic's Preferences hint (no em-dashes). */
export const SIMPLE_GRAPHICS_HINT = 'Draws the game without the graphics card, for when it keeps resetting even in safe graphics mode. Slower, with simpler effects. Takes effect on reload.';
/** One short line for Modern's Settings (<= 60 chars, #822). */
export const SIMPLE_GRAPHICS_SHORT_HINT = 'No graphics card: slower, simpler. Applies on reload.';
/** The lost-graphics card's offer, under its own words. */
export const SIMPLE_GRAPHICS_OFFER_TEXT = 'Still losing graphics? Simple graphics draws the game without the graphics card. It is slower and some effects look simpler, but it keeps working.';
export const SIMPLE_GRAPHICS_OFFER_LABEL = 'Use simple graphics';
export const SIMPLE_GRAPHICS_RELOAD_NOTE = 'Reload the page to apply.';
export const SIMPLE_GRAPHICS_RELOAD_LABEL = 'Reload now';

/** The renderers a page may ask Pixi for. */
export const RENDERER_CHOICES = Object.freeze(['webgl', 'webgpu', 'canvas']);

/** PURE: stored string as 'on' or 'off'. */
export function parseSimpleGraphics(v) {
  return v === 'on' ? 'on' : 'off';
}

/**
 * PURE: the renderer this load asks Pixi for and why. `param` is ?renderer= ('canvas' | 'webgl' | 'webgpu'
 * win for one load), `simple` the stored setting (true: Canvas 2D). Returns { preference, reason }:
 * reason 'param' | 'setting' | 'default'.
 */
export function rendererChoice({ param = null, simple = false } = {}) {
  const asked = String(param || '').trim().toLowerCase();
  if (RENDERER_CHOICES.includes(asked)) return { preference: asked, reason: 'param' };
  if (simple === true || simple === 'on') return { preference: 'canvas', reason: 'setting' };
  return { preference: 'webgl', reason: 'default' };
}

/**
 * PURE: should the lost-graphics card offer simple graphics? Only while the graphics card is drawing (not
 * already Canvas 2D) and the setting is off, and when a loss that did not come back happened with safe graphics
 * mode already on, or this visit has lost the graphics twice or more (Chrome's GPU process crashing again).
 */
export function simpleGraphicsOffer({ backend = 'webgl', simpleOn = false, safeAtBoot = false, losses = 0, stuck = false } = {}) {
  if (backend === 'canvas' || simpleOn) return false;
  if (!stuck) return false;
  return Boolean(safeAtBoot) || Number(losses) >= 2;
}

export function loadSimpleGraphics(storage) {
  try {
    return parseSimpleGraphics(storage?.getItem(SIMPLE_GRAPHICS_STORAGE_KEY) ?? null);
  } catch {
    return 'off';
  }
}

export function saveSimpleGraphics(mode, storage) {
  try {
    if (parseSimpleGraphics(mode) === 'on') storage?.setItem?.(SIMPLE_GRAPHICS_STORAGE_KEY, 'on');
    else storage?.removeItem?.(SIMPLE_GRAPHICS_STORAGE_KEY);
  } catch {
    /* private window or storage refused */
  }
}

/**
 * Simple graphics for one window (tests pass a fake storage), shaped as the Settings switches want:
 * get() boolean, set(boolean), onChange(fn) -> remover.
 */
export function createSimpleGraphics({ win = globalThis, storage } = {}) {
  const store = storage !== undefined ? storage : (() => { try { return win?.localStorage; } catch { return null; } })();
  let on = loadSimpleGraphics(store) === 'on';
  const listeners = new Set();
  const notify = () => {
    for (const fn of [...listeners]) {
      try { fn(on); } catch (err) { console.error(err); }
    }
    try {
      if (typeof win?.CustomEvent === 'function') win.dispatchEvent(new win.CustomEvent(SIMPLE_GRAPHICS_EVENT, { detail: { on } }));
    } catch { /* no window events in unit tests */ }
  };
  return {
    get: () => on,
    set(v) {
      const next = v === true || v === 'on';
      if (next === on) return on;
      on = next;
      saveSimpleGraphics(on ? 'on' : 'off', store);
      notify();
      return on;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

const simple = createSimpleGraphics();
export const simpleGraphics = simple;
export const simpleGraphicsOn = () => simple.get();
export const setSimpleGraphics = (v) => simple.set(v);
export const onSimpleGraphicsChange = (fn) => simple.onChange(fn);

/**
 * Reloads the page so the saved choice takes effect: a `?renderer=` asked for one load is dropped first, as
 * safe graphics drops `?safegfx=` (js/safe-graphics.js reloadWithSafeGraphicsPreference).
 */
export function reloadWithRendererPreference(loc = globalThis.location) {
  if (!loc) return;
  try {
    const u = new URL(loc.href);
    if (u.searchParams.has('renderer')) {
      u.searchParams.delete('renderer');
      loc.href = u.toString();
      return;
    }
  } catch { /* non-URL location in tests */ }
  loc.reload?.();
}
