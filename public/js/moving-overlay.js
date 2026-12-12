/**
 * "Moving to Corridor Five...": the big line Glitch put over the street when a move was slow.
 *
 * Sources:
 * - glitch-client NetController.as showMovingOverlay 456-477: a vp_overlay whose text is
 *   '<p align="center"><span class="nuxp_big">Moving' + ' to ' + the destination's label + '...'
 *   ("Moving..." when the destination is not known), x and y '50%', delay_ms 1000, width
 *   max(min_vp_w - 100, loc_vp_w - 200), not dismissible, locking, uid moving_client_msg,
 *   bubble_god. It is asked for as a door or signpost move starts (startMove 400-440).
 * - NetController.as 1354 (locationMoveStartHandler): the overlay is cancelled when the move's
 *   loading starts, so it shows only when the move has not begun loading a second after it was
 *   asked for; NetDelegateSocket.as 138 and 223 cancel it on a lost connection too.
 * - InWindowAnnouncementOverlay.as 494-501: bubble_god draws a black round rect at alpha .7,
 *   corner 15, 15 px round the text, which sits 15 px lower.
 * - A player's 2012 footage (OT-ogX7zIEo 16:16, research/video/audit-OT-ogX7zIEo): a C5 door
 *   click, then "Moving to Corridor Five..." in big white letters on a dark band across the
 *   street for about a second, then the loading card. nuxp_big's size is not in the client
 *   source; there the line spans about 70 % of the view, so ours is 5vw (capped at --fs-hero).
 *
 * Ours: any trip with a loading card (doors, signposts, teleports; Austin 2026-12-12 asked for
 * slow door and teleport moves generally) starts the clock; the card going up or the trip ending
 * cancels it.
 */

export const MOVING_DELAY_MS = 1000;
export const MOVING_UID = 'moving_client_msg';
/** bubble_god: black at .7, corner 15, padding 15 (InWindowAnnouncementOverlay.as 494-501). */
export const MOVING_BUBBLE = Object.freeze({ alpha: 0.7, radius: 15, pad: 15 });
/** How often a shown line checks that the move is still waiting for its card. */
const WATCH_MS = 100;

/** The line, as NetController.as builds it. */
export function movingText(label) {
  const name = String(label ?? '').trim();
  return `Moving${name ? ` to ${name}` : ''}...`;
}

/** The text width: max(min_vp_w - 100, loc_vp_w - 200) (NetController.as 473). */
export function movingWidth(viewW, minViewW = viewW) {
  return Math.max(minViewW - 100, viewW - 200);
}

const CSS = `
.moving-overlay{position:absolute;z-index:calc(var(--z-screen) + 7);display:flex;align-items:center;justify-content:center;
  box-sizing:border-box;pointer-events:auto;cursor:progress}
.moving-overlay[hidden]{display:none!important}
.moving-overlay .moving-box{box-sizing:border-box;width:max(min(100% - 32px, 280px), 100% - 200px);margin-top:${MOVING_BUBBLE.pad * 2}px;
  padding:${MOVING_BUBBLE.pad}px;border-radius:${MOVING_BUBBLE.radius}px;
  background:color-mix(in srgb, var(--c-black) ${Math.round(MOVING_BUBBLE.alpha * 100)}%, transparent)}
.moving-overlay .moving-line{margin:0;text-align:center;color:var(--text-inverse);
  font:900 clamp(var(--fs-3xl),5vw,var(--fs-hero))/var(--lh-snug) var(--font-round);
  text-shadow:0 2px 0 var(--c-navy-30),0 0 3px var(--c-navy-30)}
html[data-street-cards] .moving-overlay{visibility:hidden}
`;

/**
 * The overlay: begin() as a move is asked for, cancel() as its loading starts.
 * @param {{
 *   document: Document,
 *   mount?: () => Element | null,
 *   rect?: () => { left: number, top: number, width: number, height: number } | null,
 *   setData?: (key: string, value: string) => void,
 *   delayMs?: number,
 *   timers?: { setTimeout: Function, clearTimeout: Function, setInterval: Function, clearInterval: Function },
 * }} opts
 */
export function createMovingOverlay(opts) {
  const doc = opts.document;
  const win = doc.defaultView || globalThis;
  const timers = opts.timers || win;
  const setData = opts.setData || (() => {});
  const delayMs = Number.isFinite(opts.delayMs) ? opts.delayMs : MOVING_DELAY_MS;
  let root = null;
  let line = null;
  let wait = null;
  let watch = null;
  let move = null; // { label, waiting }
  let shows = 0;

  function build() {
    if (root) return;
    if (!doc.getElementById('moving-overlay-css')) {
      const style = doc.createElement('style');
      style.id = 'moving-overlay-css';
      style.textContent = CSS;
      doc.head.appendChild(style);
    }
    root = doc.createElement('div');
    root.id = 'moving-overlay';
    root.className = 'moving-overlay';
    root.hidden = true;
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    const box = doc.createElement('div');
    box.className = 'moving-box';
    line = doc.createElement('p');
    line.className = 'moving-line';
    box.appendChild(line);
    root.appendChild(box);
    // Locking: a click on it goes nowhere.
    root.addEventListener('pointerdown', (e) => e.stopPropagation());
    root.addEventListener('click', (e) => e.stopPropagation());
    (opts.mount?.() || doc.body).appendChild(root);
  }

  function place() {
    const r = opts.rect?.();
    Object.assign(root.style, r
      ? { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` }
      : { left: '0px', top: '0px', width: '100%', height: '100%' });
  }

  function show() {
    wait = null;
    if (!move || !move.waiting()) return cancel();
    build();
    const text = movingText(typeof move.label === 'function' ? move.label() : move.label);
    line.textContent = text;
    place();
    root.hidden = false;
    shows += 1;
    setData('movingOverlay', text);
    watch = timers.setInterval(() => {
      if (!move || !move.waiting()) cancel();
    }, WATCH_MS);
  }

  /** Stops the clock and takes the line down (the card is up, or the trip is over). */
  function cancel() {
    if (wait) timers.clearTimeout(wait);
    if (watch) timers.clearInterval(watch);
    wait = null;
    watch = null;
    move = null;
    if (root && !root.hidden) {
      root.hidden = true;
      setData('movingOverlay', '');
    }
  }

  return {
    /**
     * A move was asked for: after delayMs, if `waiting()` still says it has not begun loading,
     * the line goes up until it does. A move asked for while one waits takes its place.
     * @param {string | (() => string)} label
     * @param {{ waiting?: () => boolean }} [o]
     */
    begin(label, o = {}) {
      cancel();
      move = { label, waiting: o.waiting || (() => true) };
      wait = timers.setTimeout(show, delayMs);
    },
    cancel,
    /** QA: what is up ('' when nothing), and how many lines were shown. */
    state: () => ({ text: root && !root.hidden ? line.textContent : '', pending: !!wait, shows }),
  };
}
