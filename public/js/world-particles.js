/**
 * WORLD PARTICLES (lane worldfx, Austin 2026-12-12: "effects follow the players but that doesn't make logical
 * sense. I shouldn't be able to move the weather"; "the falling of the snow should look different when character
 * is moving. As perspective changes so should the weather accordingly"): the one particle model the Glitchmas
 * snow (features/seasons-feature.js) and the solo weather preview (the weather view module) share.
 *
 * Particles are kept in view px (0,0 the view's top-left), in a container that sits on the camera, so drawing
 * them costs nothing extra; what makes them part of the world is that every camera move shifts each one the
 * other way by its depth's parallax (cameraStep, shiftAgainstCamera). Parallax 1 is the street's own plane (the
 * middleground, where the avatar walks): a flake there stays put in the street as the player walks through it.
 * Less than 1 is further off (it moves on screen less than the street), more than 1 nearer the eye (it streams
 * past faster). So running right makes the near snow stream left faster than the far snow, and a jump or a fall
 * shifts every band up or down by its own share: the perspective changes as the camera does.
 *
 * Wrapping (wrapSpan, wrapParticle) is a modulo over the view and a margin, so a particle that leaves one edge
 * comes back at the other with the band's density kept however fast the camera goes, and one coming back gets a
 * fresh place along the other axis, so the same pattern never scrolls by again and nothing bunches at an edge.
 * A camera move longer than CAMERA_JUMP_PX in one frame (a new street, a teleport, a door) is not a walk: the
 * caller re-seeds instead of shifting.
 *
 * Pure: numbers only.
 */

/**
 * The weather preview's depths (its view module): each particle's parallax is drawn from this range, from
 * the snow's far band to its near band.
 */
export const WEATHER_DEPTH = Object.freeze([0.5, 1.45]);

/** A camera move longer than this in one frame (world px) is a jump, not a walk. */
export const CAMERA_JUMP_PX = 300;

/**
 * PURE: how far the camera moved since `prev` ({ x, y } or null), and whether it jumped. A first frame (no
 * prev) or a jump moves nothing.
 */
export function cameraStep(prev, cam, jump = CAMERA_JUMP_PX) {
  const x = Number(cam?.x) || 0;
  const y = Number(cam?.y) || 0;
  if (!prev || !Number.isFinite(prev.x) || !Number.isFinite(prev.y)) return { dx: 0, dy: 0, jumped: false, first: true };
  const dx = x - prev.x;
  const dy = y - prev.y;
  if (Math.abs(dx) > jump || Math.abs(dy) > jump) return { dx: 0, dy: 0, jumped: true, first: false };
  return { dx, dy, jumped: false, first: false };
}

/**
 * PURE: a particle's view position after the camera moved dx, dy (world px), for a depth's parallax: it moves
 * on screen the other way by parallax times the camera's move (1: it holds still in the street).
 */
export function shiftAgainstCamera(x, y, dx, dy, parallax) {
  const k = Number(parallax) || 0;
  return { x: x - dx * k, y: y - dy * k };
}

/** PURE: `v` wrapped into [lo, hi) (a modulo, so a move of any length lands inside). */
export function wrapSpan(v, lo, hi) {
  const span = hi - lo;
  if (!(span > 0)) return lo;
  return lo + ((((v - lo) % span) + span) % span);
}

/**
 * PURE: a particle at x, y wrapped into a view w x h with `margin` px each side: { x, y, wrappedX, wrappedY }.
 * One that wrapped on an axis takes a fresh place on the other (from `rand`), so a band keeps its density and
 * never repeats the same row or column as the camera runs on.
 */
export function wrapParticle(x, y, w, h, margin = 8, rand = Math.random) {
  const lo = -margin;
  const outX = x < lo || x >= w + margin;
  const outY = y < lo || y >= h + margin;
  let nx = outX ? wrapSpan(x, lo, w + margin) : x;
  let ny = outY ? wrapSpan(y, lo, h + margin) : y;
  if (outY && !outX) nx = lo + rand() * (w + 2 * margin);
  if (outX && !outY) ny = lo + rand() * (h + 2 * margin);
  return { x: nx, y: ny, wrappedX: outX, wrappedY: outY };
}

/**
 * The Glitchmas snow's depth bands, back to front. `parallax` as above; `share` of the flakes; radius,
 * fall speed (view px a second) and alpha ranges; `sway` the side-to-side drift (px a second at its widest).
 * Near flakes are bigger, brighter and quicker and stream past faster than the street; far ones small, faint
 * and slow, moving about half as far as the street. `slot` is where the band draws in the world
 * (features/seasons-feature.js): `back` behind the avatars (over the street's back and middle layers),
 * `middle` over the avatars and under the street's front layers, `front` over everything in the street.
 * The three bands at 960 x 408 are the 46 flakes the snow had (SNOW_BASE).
 */
export const SNOW_BANDS = Object.freeze([
  Object.freeze({ name: 'far', slot: 'back', parallax: 0.5, share: 0.45, r: [0.9, 1.6], vy: [12, 20], alpha: [0.4, 0.6], sway: [3, 6] }),
  Object.freeze({ name: 'mid', slot: 'middle', parallax: 1, share: 0.33, r: [1.6, 2.5], vy: [22, 34], alpha: [0.6, 0.8], sway: [6, 11] }),
  Object.freeze({ name: 'near', slot: 'front', parallax: 1.45, share: 0.22, r: [2.6, 3.8], vy: [40, 58], alpha: [0.75, 0.92], sway: [10, 16] }),
]);

/** The snow's flakes for a 960 x 408 view (the 46 it always had). */
export const SNOW_BASE = Object.freeze({ count: 46, w: 960, h: 408 });

/**
 * PURE: the flakes each band draws for a view of w x h world px: the base count by the view's area (half to
 * two and a half times), a phone 0.6 of that, prefers-reduced-motion half again; at least 3 a band.
 */
export function snowBandCounts({ w = SNOW_BASE.w, h = SNOW_BASE.h, phone = false, reduced = false } = {}) {
  const area = Math.max(1, Number(w) || 0) * Math.max(1, Number(h) || 0);
  let k = Math.min(2.5, Math.max(0.5, area / (SNOW_BASE.w * SNOW_BASE.h)));
  if (phone) k *= 0.6;
  if (reduced) k *= 0.5;
  return SNOW_BANDS.map((b) => Math.max(3, Math.round(SNOW_BASE.count * b.share * k)));
}

/** Under prefers-reduced-motion the snow falls and sways this much as fast. */
export const SNOW_REDUCED_SPEED = 0.6;
