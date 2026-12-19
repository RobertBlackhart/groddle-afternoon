/**
 * R96 (#1570): the world answers the pointer only where the pointer is really on the game canvas.
 *
 * Pixi 8 listens for pointermove on the whole document (EventSystem addEvents), so a mouse moving
 * over any window that sits above the canvas (a cabinet, the Make window, a storage window, a
 * .glitch-modal) still hit-tested the world under it: things there lit up, showed "Pick this up"
 * and their name tips. A hand-kept list of window ids (game.js isScreenFxBlocking) caught 8 of them.
 *
 * One rule for every window, present and future: a move counts for the world only when the canvas
 * is the element under the pointer (its target, or for Pixi's own synthetic re-sends, which target
 * the document, document.elementFromPoint). Elements with pointer-events: none (labels, drag ghosts)
 * pass through, as the canvas's own pointermove already saw them. Off the canvas the gate turns
 * Pixi's move feature off, so no Pixi listener (hover, name tips, bubbles) hears those moves; Pixi's
 * own pointerleave on the canvas already sent pointerout. Clicks never leaked: Pixi's pointerdown
 * and the game's world press listen on the canvas itself.
 *
 * Glitch did the same with a blocker: CabinetDialog.as 48, 88-95, 183-194 laid a sprite over the
 * street view while the dialog was open, so the street heard no mouse under it.
 */

/**
 * Whether a pointer event is over the canvas (the top element there is the canvas).
 * @param {{ target?: any, clientX?: number, clientY?: number }} e
 * @param {any} canvas
 * @param {{ elementFromPoint?: (x: number, y: number) => any }} [doc]
 */
export function pointerOnCanvas(e, canvas, doc = globalThis.document) {
  if (!e || !canvas) return false;
  if (e.target === canvas) return true;
  const x = Number(e.clientX);
  const y = Number(e.clientY);
  if (!Number.isFinite(x) || !Number.isFinite(y) || typeof doc?.elementFromPoint !== 'function') return false;
  return doc.elementFromPoint(x, y) === canvas;
}

/**
 * Gate Pixi's world moves to the canvas. Listens on the window in the capture phase, which runs
 * before Pixi's capture listener on the document, and sets `events.features.move` for each move.
 * `onChange(on)` hears each change (QA data). Returns { onCanvas(), uninstall() }.
 * @param {{ canvas: any, events: any, win?: any, doc?: any, onChange?: (on: boolean) => void }} opts
 */
export function installCanvasPointerGate({ canvas, events, win = globalThis.window, doc = globalThis.document, onChange } = {}) {
  let on = true;
  const set = (next) => {
    if (events?.features) events.features.move = next;
    if (next === on) return;
    on = next;
    onChange?.(on);
  };
  const onMove = (e) => set(pointerOnCanvas(e, canvas, doc));
  win?.addEventListener?.('pointermove', onMove, true);
  win?.addEventListener?.('mousemove', onMove, true);
  return {
    onCanvas: () => on,
    uninstall() {
      win?.removeEventListener?.('pointermove', onMove, true);
      win?.removeEventListener?.('mousemove', onMove, true);
      if (events?.features) events.features.move = true;
    },
  };
}
