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
export const RENDER_PROBE_SIMPLE_TITLE = 'Graphics issue detected';
export const RENDER_PROBE_SIMPLE_TEXT = 'Your graphics driver could not draw off-screen graphics. If the street looks blank, pink, or frozen, switch to Simple Graphics and reload.';
export const RENDER_PROBE_SIMPLE_LABEL = 'Switch to Simple Graphics';
export const RENDER_PROBE_SIMPLE_DISMISS = 'Dismiss';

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

/**
 * PURE (#1400): should the boot render-probe banner offer Simple Graphics?
 * True when the renderer is not already Canvas 2D (and simple graphics is off) and the render
 * probe failed both stencil and plain targets (`!probe.ok && !probe.plain`), or WebGL reported
 * `maxTexture === 0` (broken driver / dead context at boot).
 */
export function shouldOfferSimpleForRenderProbe({ probe = null, backend = 'webgl', simpleOn = false } = {}) {
  if (backend === 'canvas' || simpleOn) return false;
  if (!probe || typeof probe !== 'object') return false;
  if (probe.ok === false && probe.plain === false) return true;
  const isWebgl = probe.api === 'webgl' || probe.api === 'webgl2' || backend === 'webgl';
  if (isWebgl && probe.maxTexture === 0) return true;
  return false;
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

const RENDER_PROBE_BANNER_CSS = `
#render-probe-simple-banner {
  position: fixed; top: calc(var(--hud-h, 48px) + var(--space-3, 12px) + var(--safe-t, 0px)); left: 50%; transform: translateX(-50%); z-index: calc(var(--z-dialog, 1200) + 2);
  display: grid; grid-template-columns: 1fr auto; gap: var(--space-1, 4px) var(--space-3, 12px); align-items: center;
  width: min(34rem, calc(100vw - 2 * var(--space-3, 12px))); padding: var(--space-3, 12px) var(--space-4, 16px);
  border: 2px solid var(--status-warn, #d99b26); border-radius: var(--radius-l, 14px);
  background: var(--surface-raised, #1d2635); color: var(--text, #edf2fb);
  box-shadow: var(--shadow-3, 0 12px 32px rgba(0, 0, 0, 0.45));
  font: var(--fw-regular, 400) var(--fs-base, 14px)/var(--lh-normal, 1.4) var(--font-ui, system-ui, sans-serif);
}
#render-probe-simple-banner[hidden] { display: none; }
#render-probe-simple-banner h2 { grid-column: 1; margin: 0; font-size: var(--fs-lg, 16px); font-weight: var(--fw-heavy, 800); color: var(--text-heading, #fff); }
#render-probe-simple-banner p { grid-column: 1; margin: 0; color: var(--text-muted, #c4d2e8); }
#render-probe-simple-banner .render-probe-simple-actions { grid-column: 2; grid-row: 1 / span 2; display: flex; align-items: center; gap: var(--space-2, 8px); }
#render-probe-simple-banner .render-probe-simple-btn {
  min-height: var(--hit, 36px); padding: 0 var(--space-3, 12px); border: 0; border-radius: var(--radius-pill, 999px);
  background: var(--accent, #4aa3ff); color: var(--accent-text, #09131f); font: inherit; font-weight: var(--fw-heavy, 800); cursor: pointer;
}
#render-probe-simple-banner .render-probe-simple-btn:hover { background: var(--accent-hover, #6ab5ff); }
#render-probe-simple-banner .render-probe-simple-dismiss {
  min-height: var(--hit, 36px); padding: 0 var(--space-3, 12px); border: 1px solid var(--border-strong, rgba(255, 255, 255, 0.25)); border-radius: var(--radius-pill, 999px);
  background: var(--surface-card, rgba(255, 255, 255, 0.08)); color: var(--text, #edf2fb); font: inherit; font-weight: var(--fw-bold, 700); cursor: pointer;
}
#render-probe-simple-banner .render-probe-simple-dismiss:hover { background: var(--surface-hover, rgba(255, 255, 255, 0.14)); }
:root.touch-phone #render-probe-simple-banner { grid-template-columns: 1fr; top: calc(2 * var(--hud-h, 48px) + var(--space-2, 8px) + var(--safe-t, 0px)); }
:root.touch-phone #render-probe-simple-banner .render-probe-simple-actions { grid-column: 1; grid-row: auto; justify-self: start; }
`;

/**
 * #1400: dismissible non-modal banner shown when the boot render probe reports broken off-screen
 * rendering (`rt failed (plain failed)` or `maxTexture === 0`), offering a one-click switch to
 * Simple Graphics (Canvas 2D) so players on broken WebGL drivers are not stranded.
 * Returns { show(), hide(), isShown(), isDismissed() }.
 */
export function mountRenderProbeSimpleBanner(doc = globalThis.document, { onSimple = () => {}, onDismiss = () => {} } = {}) {
  let box = null;
  let dismissed = false;
  return {
    show() {
      if (dismissed || !doc?.body) return;
      if (!box) {
        if (doc.head && !doc.getElementById?.('render-probe-simple-style')) {
          const style = doc.createElement('style');
          style.id = 'render-probe-simple-style';
          style.textContent = RENDER_PROBE_BANNER_CSS;
          doc.head.append(style);
        }
        box = doc.createElement('section');
        box.id = 'render-probe-simple-banner';
        box.className = 'render-probe-simple-banner';
        box.setAttribute('role', 'status');
        box.setAttribute('aria-labelledby', 'render-probe-simple-title');
        const title = doc.createElement('h2');
        title.id = 'render-probe-simple-title';
        title.textContent = RENDER_PROBE_SIMPLE_TITLE;
        const body = doc.createElement('p');
        body.className = 'render-probe-simple-text';
        body.textContent = RENDER_PROBE_SIMPLE_TEXT;
        const actions = doc.createElement('div');
        actions.className = 'render-probe-simple-actions';
        const useBtn = doc.createElement('button');
        useBtn.type = 'button';
        useBtn.className = 'save-trouble-btn render-probe-simple-btn';
        useBtn.textContent = RENDER_PROBE_SIMPLE_LABEL;
        useBtn.addEventListener('click', () => onSimple());
        const dismissBtn = doc.createElement('button');
        dismissBtn.type = 'button';
        dismissBtn.className = 'render-probe-simple-dismiss';
        dismissBtn.textContent = RENDER_PROBE_SIMPLE_DISMISS;
        dismissBtn.addEventListener('click', () => {
          dismissed = true;
          box.hidden = true;
          onDismiss();
        });
        actions.append(useBtn, dismissBtn);
        box.replaceChildren(title, body, actions);
        (doc.getElementById?.('game-root') || doc.body).append(box);
      }
      box.hidden = false;
    },
    hide() {
      if (box) box.hidden = true;
    },
    isShown: () => Boolean(box && !box.hidden),
    isDismissed: () => dismissed,
  };
}
