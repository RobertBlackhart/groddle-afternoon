/**
 * Street seats (ours: Glitch had no sit pose; Austin 2026-12-13 in Snowed In: "Is it possible to make
 * this chair and stool sittable?"). PURE: the street decos you can sit on, and where. A deco named
 * here, wherever it stands on a street (the middleground, or a layer that moves with the ground), is
 * a seat piece as home furniture is: Sit (Face the other way, Get up) through js/sit-lie.js
 * (SEAT_CLASSES takes these classes) and features/seats-feature.js, one sitter at a time.
 *
 * The seat comes from the deco's own art: `seat` is the middle of the seat as drawn, in shares of the
 * deco's drawn size (x: from the deco's x, toward its unflipped right; y: up from its foot), and the
 * seat line is `w` of its width across there. A sitter's hips go on that line, so a chair behind the
 * walk line seats you on its seat as drawn, and a stool in front of it on its top.
 *
 * Only these classes for now (Austin's call, 2026-12-13); the lane's survey of the other seat-like
 * street decos is in its report.
 */
import { worldToScreen } from './street-model.js?v=b305b14d';

export const DECO_SEATS = Object.freeze({
  // Snowed In's camp chair (LA9RLGSQ05F3Q69, behind the walk line by the fire), Austin 2026-12-13. Drawn
  // front-on, so you keep the way you face (a stool's rule); its seat board's middle is 46% up the art.
  deco_chair_wooden_ghtest: Object.freeze({ label: 'Chair', kind: 'stool', seat: Object.freeze({ x: 0.024, y: 0.461, w: 0.5 }) }),
  // The three-legged stool: Snowed In's, in front of the walk line by the fire (Austin 2026-12-13), and
  // Growing Stuff's by its round table (LA9S2N3F15F3JD3). The top's middle is 86% up the art.
  deco_stool_wooden_ghtest: Object.freeze({ label: 'Stool', kind: 'stool', seat: Object.freeze({ x: -0.049, y: 0.858, w: 0.5 }) }),
});

/** The seat message's f for a street seat starts so (seats.go takes 1..48 of [A-Za-z0-9:_-]). */
export const DECO_SEAT_PREFIX = 'd:';
const ID_OK = /^[A-Za-z0-9_-]{1,40}$/;

/** True for a class named in DECO_SEATS. */
export function isDecoSeat(sprite) {
  return Object.prototype.hasOwnProperty.call(DECO_SEATS, String(sprite || ''));
}

/**
 * A street seat's key: d:<the deco's id> when it has a plain one, else d:<x>_<y> (where it stands, in
 * the street's screen px), the same on every player's screen of the street.
 */
export function decoSeatKey(deco, pos) {
  const id = String(deco?.id || '');
  if (ID_OK.test(id)) return `${DECO_SEAT_PREFIX}${id}`;
  return `${DECO_SEAT_PREFIX}${Math.round(pos.x)}_${Math.round(pos.y)}`;
}

/**
 * A seat deco as a seat row (js/sit-lie.js seatFor): { classTsid, id, x, y (its foot), w, h, flip,
 * lines: [[x1, y, x2, y]] } in the street's screen px. pos: the deco's foot on screen.
 */
export function decoSeatRow(deco, pos) {
  const def = DECO_SEATS[deco?.sprite];
  if (!def) return null;
  const w = Math.abs(Number(deco.w) || 0);
  const h = Math.abs(Number(deco.h) || 0);
  if (!w || !h) return null;
  const dir = deco.flip ? -1 : 1;
  const cx = pos.x + dir * def.seat.x * w;
  const y = Math.round(pos.y - def.seat.y * h);
  const half = (def.seat.w * w) / 2;
  return {
    classTsid: deco.sprite,
    id: decoSeatKey(deco, pos),
    x: Math.round(pos.x),
    y: Math.round(pos.y),
    w: Math.round(w),
    h: Math.round(h),
    flip: Boolean(deco.flip),
    lines: [[Math.round(cx - half), y, Math.round(cx + half), y]],
  };
}

/** True for a layer whose decos stand with the ground: the middleground, or one the street's own size. */
function movesWithGround(layer, street) {
  if (layer?.id === 'middleground') return true;
  const b = street?.bounds;
  if (!b) return false;
  return Number(layer?.w) === b.r - b.l && Number(layer?.h) === b.b - b.t;
}

/**
 * The street's seat decos: [{ key, row (decoSeatRow), deco, layerId, front }]. front: drawn in a
 * layer over the avatars (js/street-render.js layerDrawsInFront), whose sitter must be drawn over it.
 * Hidden decos and layers, and layers that slide against the ground (parallax), seat no one.
 */
export function streetDecoSeats(street) {
  const layers = Array.isArray(street?.layers) ? street.layers : [];
  const mid = layers.findIndex((l) => l?.id === 'middleground');
  const midZ = mid < 0 ? null : (layers[mid].z ?? mid);
  const out = [];
  const seen = new Set();
  layers.forEach((layer, li) => {
    if (!layer || (layer.id !== 'middleground' && layer.hidden === true)) return;
    if (!movesWithGround(layer, street)) return;
    const local = layer.id !== 'middleground';
    for (const deco of layer.decos || []) {
      if (!deco || deco.hidden || !isDecoSeat(deco.sprite)) continue;
      const pos = local ? { x: Number(deco.x) || 0, y: Number(deco.y) || 0 } : worldToScreen(street, Number(deco.x) || 0, Number(deco.y) || 0);
      const row = decoSeatRow(deco, pos);
      if (!row || seen.has(row.id)) continue;
      seen.add(row.id);
      out.push({ key: row.id, row, deco, layerId: String(layer.id || ''), front: midZ !== null && layer.id !== 'middleground' && (layer.z ?? li) > midZ });
    }
  });
  return out;
}
