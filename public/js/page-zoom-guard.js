/**
 * PAGE ZOOM TRAP (#1610, iPhone 430x873: "When I accidentally zoomed in on the screen, the game
 * magnifies on my sprite and I can't zoom out, losing access to menus. I restarted to get out."):
 * iOS Safari's own page zoom (a double tap, a pinch on a panel, a focused field) left the page
 * zoomed, and no surface would take a pinch back out: the street canvas takes every touch itself
 * (touch-action: none, js/touch-pinch.js) and cancelled iOS's gesture events, the Map's canvas does
 * the same (js/map-zoom.js), and everything else is pan-x pan-y (style.css TOUCH PANELS).
 *
 * While the page is zoomed (visualViewport.scale above 1) a guarded surface lets the browser pinch
 * and pan: its touch-action is `manipulation`, so is the body's and the root's (inline, over the
 * style sheet), the page gets html[data-page-zoom="on"], and the surface's owner stops its own pinch
 * and stops cancelling iOS's gesture events (zoomed()). Back at scale 1 every inline value is put
 * back and the game's pinch is the game's again. The game's own world zoom is never involved.
 * Touch only: a device with no touch points (a computer, a Mac's trackpad pinch) never installs it.
 */

/** A scale this close to 1 is not zoomed (rounding in the browser's reading). */
export const PAGE_ZOOM_EPS = 0.01;
/** What a guarded surface, the body and the root allow while the page is zoomed: pan and pinch zoom. */
export const ZOOMED_TOUCH_ACTION = 'manipulation';

function safely(fn, fallback) {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** PURE: true when a visualViewport-like `{ scale }` says the page is zoomed in. */
export function pageScaleZoomed(scale) {
  const s = Number(scale);
  return Number.isFinite(s) && s > 1 + PAGE_ZOOM_EPS;
}

/** True when the window can take touches (a phone or tablet, a touch screen); a mouse-only computer is not. */
export function touchCapable(win) {
  if (!win) return false;
  const points = Number(safely(() => win.navigator?.maxTouchPoints, 0)) || 0;
  return points > 0 || safely(() => 'ontouchstart' in win, false);
}

/** True when the page is zoomed in on a touch device right now. */
export function pageZoomed(win = globalThis.window) {
  if (!touchCapable(win)) return false;
  return pageScaleZoomed(safely(() => win.visualViewport?.scale, 1));
}

/** Live guards per document: the root and body keep the zoomed values while any guard is zoomed. */
const live = new WeakMap();

function setRoot(doc, on) {
  const root = doc?.documentElement;
  if (!root) return;
  const body = doc.body;
  if (on) {
    if (root.dataset?.pageZoom === 'on') return;
    root.dataset.pageZoom = 'on';
    root.dataset.pageZoomRoot = root.style.touchAction || '';
    root.style.touchAction = ZOOMED_TOUCH_ACTION;
    if (body) {
      root.dataset.pageZoomBody = body.style.touchAction || '';
      body.style.touchAction = ZOOMED_TOUCH_ACTION;
    }
    return;
  }
  if (root.dataset?.pageZoom !== 'on') return;
  root.style.touchAction = root.dataset.pageZoomRoot || '';
  if (body) body.style.touchAction = root.dataset.pageZoomBody || '';
  delete root.dataset.pageZoom;
  delete root.dataset.pageZoomRoot;
  delete root.dataset.pageZoomBody;
}

/**
 * Guards one touch surface (a canvas that takes every touch itself). onChange(zoomed) runs when the
 * page zooms in or comes back to 1. Returns { zoomed(), destroy() }; zoomed() reads the viewport
 * now, so an owner can ask at a touch without waiting for the resize event.
 * On a device with no touch, or no visualViewport, it does nothing and zoomed() is always false.
 */
export function guardPageZoom(el, { win = globalThis.window, onChange = () => {} } = {}) {
  const vv = safely(() => win?.visualViewport, null);
  if (!el || !touchCapable(win) || !vv?.addEventListener) return { zoomed: () => false, destroy() {} };
  const doc = el.ownerDocument || safely(() => win.document, null);
  let on = false;
  let was = '';
  const guards = (doc && live.get(doc)) || new Set();
  const self = { get on() { return on; } };
  if (doc) live.set(doc, guards);
  guards.add(self);

  const syncRoot = () => {
    if (!doc) return;
    setRoot(doc, [...guards].some((g) => g.on));
  };
  const check = () => {
    const z = pageZoomed(win);
    if (z === on) return;
    on = z;
    if (z) {
      was = el.style.touchAction || '';
      el.style.touchAction = ZOOMED_TOUCH_ACTION;
    } else el.style.touchAction = was;
    syncRoot();
    safely(() => onChange(z), undefined);
  };
  vv.addEventListener('resize', check);
  check();
  return {
    zoomed() {
      check();
      return on;
    },
    destroy() {
      vv.removeEventListener('resize', check);
      if (on) el.style.touchAction = was;
      on = false;
      guards.delete(self);
      syncRoot();
    },
  };
}
