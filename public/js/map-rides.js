/**
 * RIDES ON A REGION MAP (Austin 2026-12-23, of the depot's truck: "Since this is turning into sort of a subway
 * alternative way of traveling, can we do a similar overview map with a graphic overlaying the routes and then a visual
 * way to see the current location and the drop-off?"). A ride goes round by the clock: it stands at a stop, drives to
 * the next and comes back, the same for everybody (the `round:` condition of js/map-routines.js). The Map draws its
 * route over the region, its stops, and the vehicle where it is this very second, with you on it while you ride.
 *
 * It is part of a region's map, so a community map carries it in its hub map, and a region of the game's own would
 * carry it in assets/maps/hubs/hub-<id>.json: `rides` beside `streets`, read here either way.
 *
 *   rides: [{ id, name, kind, color, round: 68, inside: '<tsid of the street you ride in>',
 *             stops: [{ tsid, name, x, y, from: 0, to: 16, via: [[x, y], ...] }, ...] }]
 *
 * x, y are on the 760 x 460 map. from and to: when it stands there, in seconds of the round. `via`: points on the way
 * to the next stop. A ride with two stops and no points of its own for the way home goes back the way it came.
 *
 * Everything but ridesElement and followRides is pure.
 */
import { hubColour } from './hub-colour.js?v=51e3ad0e';

export const RIDE_KINDS = Object.freeze({ truck: 'Truck', bus: 'Bus', train: 'Train', boat: 'Boat', balloon: 'Balloon' });
export const RIDE_LIMITS = Object.freeze({ rides: 4, stops: 8, via: 6, name: 40, round: [10, 3600] });
const REGION = [760, 460];
const ID = /^[a-z][a-z0-9_]{0,23}$/;
const TSID = /^[GL][0-9A-Z]{5,24}$/;
const list = (v) => (Array.isArray(v) ? v : []);
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
/** A cubic's point and direction at t (as js/subway.js cubicAt; written here so the map's own web page need not load the subway). */
function cubicAt([a, b, c, d], t) {
  const u = 1 - t;
  const at = (i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i];
  const to = (i) => u * u * (b[i] - a[i]) + 2 * u * t * (c[i] - b[i]) + t * t * (d[i] - c[i]);
  return { x: at(0), y: at(1), angle: Math.atan2(to(1), to(0)) };
}
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** PURE: what is wrong with a map's rides, in a maker's words: []. `tsids`: the streets there are (left out: not asked). */
export function rideProblems(rides, tsids = null) {
  if (rides === undefined) return [];
  if (!Array.isArray(rides)) return ['rides is a list.'];
  const bad = [];
  const own = tsids && new Set(tsids);
  if (rides.length > RIDE_LIMITS.rides) bad.push(`At most ${RIDE_LIMITS.rides} rides on a map.`);
  const ids = new Set();
  rides.forEach((r, i) => {
    const who = `Ride ${r?.name || i + 1}`;
    if (!ID.test(String(r?.id || '')) || ids.has(r.id)) bad.push(`${who} needs an id of its own (small letters, digits and _).`);
    ids.add(r?.id);
    if (typeof r?.name !== 'string' || !r.name.trim() || r.name.length > RIDE_LIMITS.name) bad.push(`${who} needs a name of up to ${RIDE_LIMITS.name} letters.`);
    if (r?.kind !== undefined && !Object.hasOwn(RIDE_KINDS, r.kind)) bad.push(`${who} is one of: ${Object.keys(RIDE_KINDS).join(', ')}.`);
    const round = Number.isInteger(r?.round) && num(r.round, ...RIDE_LIMITS.round) ? r.round : 0;
    if (!round) bad.push(`${who} goes round in ${RIDE_LIMITS.round.join(' to ')} whole seconds.`);
    if (r?.inside !== undefined && (!TSID.test(String(r.inside)) || (own && !own.has(r.inside)))) bad.push(`${who} is ridden in a street that is not on this map.`);
    const stops = list(r?.stops);
    if (stops.length < 2 || stops.length > RIDE_LIMITS.stops) { bad.push(`${who} has 2 to ${RIDE_LIMITS.stops} stops.`); return; }
    let last = -1;
    for (const s of stops) {
      const at = `${who}, stop ${s?.name || '?'}`;
      if (!TSID.test(String(s?.tsid || '')) || (own && !own.has(s.tsid))) bad.push(`${at}, is on a street that is not on this map.`);
      if (typeof s?.name !== 'string' || !s.name.trim() || s.name.length > RIDE_LIMITS.name) bad.push(`${at}, needs a name of up to ${RIDE_LIMITS.name} letters.`);
      if (!num(s?.x, 0, 760) || !num(s?.y, 0, 460)) bad.push(`${at}, needs an x and y on the 760 by 460 map.`);
      if (list(s?.via).length > RIDE_LIMITS.via || (s?.via !== undefined && !Array.isArray(s.via)) || list(s?.via).some((p) => !Array.isArray(p) || p.length !== 2 || !num(p[0], 0, 760) || !num(p[1], 0, 460))) bad.push(`${at}: via is up to ${RIDE_LIMITS.via} points, [x, y] each.`);
      if (!Number.isInteger(s?.from) || !Number.isInteger(s?.to) || s.from <= last || s.to <= s.from || (round && s.to > round)) bad.push(`${at}: it stands there from one second to a later one, after the stop before and within the round.`);
      last = Number(s?.to) || last;
    }
  });
  return bad;
}

/** PURE: a map's rides, ready to draw; one that is not whole is left out. */
export function normaliseRides(rides) {
  return list(rides).slice(0, RIDE_LIMITS.rides).filter((r) => !rideProblems([r]).length).map((r) => {
    const stops = r.stops.map((s) => ({ tsid: s.tsid, name: s.name.trim(), x: s.x, y: s.y, from: s.from, to: s.to, via: list(s.via) }));
    const legs = stops.map((s, i) => {
      const next = stops[(i + 1) % stops.length];
      const back = stops.length === 2 && i === 1 && !s.via.length;
      return curve([[s.x, s.y], ...(back ? [...stops[0].via].reverse() : s.via), [next.x, next.y]]);
    });
    return { id: r.id, name: r.name.trim(), kind: r.kind || 'truck', color: hubColour(r.color, '#c9502e'), round: r.round, inside: r.inside || '', stops, legs, there: stops.length === 2 && !stops[1].via.length };
  });
}

/** An open Catmull-Rom curve through points, as cubics with their running length: { segs, long }. */
function curve(pts) {
  const segs = [];
  let long = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [p0, p1, p2, p3] = [pts[i - 1] || pts[i], pts[i], pts[i + 1], pts[i + 2] || pts[i + 1]];
    const seg = [p1, [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6], p2];
    const STEPS = 24;
    const lens = [0];
    let prev = p1;
    for (let k = 1; k <= STEPS; k += 1) { const p = cubicAt(seg, k / STEPS); lens.push(lens[k - 1] + Math.hypot(p.x - prev[0], p.y - prev[1])); prev = [p.x, p.y]; }
    segs.push({ seg, lens, from: long });
    long += lens[STEPS];
  }
  return { segs, long };
}
/** A point a share of the way along a curve: { x, y, angle }. */
function along({ segs, long }, k) {
  const want = Math.max(0, Math.min(1, k)) * long;
  const s = segs.findLast((q) => q.from <= want) || segs[0];
  const left = want - s.from;
  let i = 1;
  while (i < s.lens.length - 1 && s.lens[i] < left) i += 1;
  const span = s.lens[i] - s.lens[i - 1];
  return cubicAt(s.seg, (i - 1 + (span > 0 ? Math.min(1, (left - s.lens[i - 1]) / span) : 0)) / (s.lens.length - 1));
}

/**
 * PURE: where a ride is at a moment (seconds by the wall clock):
 * { moving, stop (the one it stands at, or left), next (the one it goes to), k (0..1 of the way), left (seconds till it leaves, or arrives), x, y, face (1 right, -1 left) }.
 */
export function rideAt(ride, secs) {
  const R = ride.round;
  const t = ((secs % R) + R) % R;
  const n = ride.stops.length;
  const here = ride.stops.findIndex((s) => t >= s.from && t < s.to);
  if (here >= 0) {
    const s = ride.stops[here];
    const on = along(ride.legs[here], 0.02);
    return { moving: false, stop: s, next: ride.stops[(here + 1) % n], k: 0, left: s.to - t, x: s.x, y: s.y, face: on.x < s.x ? -1 : 1 };
  }
  let i = ride.stops.findLastIndex((s) => s.to <= t);
  if (i < 0) i = n - 1;
  const from = ride.stops[i];
  const next = ride.stops[(i + 1) % n];
  const long = (next.from - from.to + R) % R || R;
  const gone = (t - from.to + R) % R;
  const k = gone / long;
  // It gathers way and brakes, as it does on the street.
  const p = along(ride.legs[i], k * k * (3 - 2 * k));
  return { moving: true, stop: from, next, k, left: long - gone, x: p.x, y: p.y, face: Math.cos(p.angle) < 0 ? -1 : 1 };
}

/** PURE: seconds until it next stands at a stop of a street (0: it is there); null when it never stops there. */
export function rideDue(ride, tsid, secs) {
  const t = ((secs % ride.round) + ride.round) % ride.round;
  const waits = ride.stops.filter((s) => s.tsid === tsid).map((s) => (t >= s.from && t < s.to ? 0 : (s.from - t + ride.round) % ride.round));
  return waits.length ? Math.min(...waits) : null;
}

const secsWords = (s) => { const n = Math.max(1, Math.ceil(s)); return n < 90 ? `${n} second${n === 1 ? '' : 's'}` : `${Math.round(n / 60)} minutes`; };
/** PURE: a line under the map. `here`: the street you are on. */
export function rideWords(ride, secs, here = '') {
  const at = rideAt(ride, secs);
  if (ride.inside && here === ride.inside) return at.moving ? `Next stop: ${at.next.name}, in ${secsWords(at.left)}.` : `This is ${at.stop.name}. Leaving in ${secsWords(at.left)}.`;
  const due = rideDue(ride, here, secs);
  if (due === 0) return `Here now, at ${at.stop.name}. Leaving in ${secsWords(at.left)}.`;
  if (due !== null) return `Here in ${secsWords(due)}.`;
  return at.moving ? `On the way to ${at.next.name}, there in ${secsWords(at.left)}.` : `At ${at.stop.name} for ${secsWords(at.left)}.`;
}

/** The vehicles, about 34 x 22, facing right, wheels or keel at y 9. c: the ride's own colour. */
const DRAWN = {
  truck: '<path class="ride-body" d="M-18-9H5V7H-18Z"/><path class="ride-cab" d="M6-5H12L17 1V7H6Z"/><path class="ride-glass" d="M9-3H11.5L14.5 1H9Z"/><circle class="ride-wheel" cx="-11" cy="8" r="3.6"/><circle class="ride-wheel" cx="10" cy="8" r="3.6"/>',
  bus: '<rect class="ride-body" x="-18" y="-9" width="36" height="16" rx="3"/><path class="ride-glass" d="M-14-6H-8V-1H-14ZM-5-6H1V-1H-5ZM4-6H10V-1H4ZM13-6H18V1H13Z"/><circle class="ride-wheel" cx="-10" cy="8" r="3.4"/><circle class="ride-wheel" cx="10" cy="8" r="3.4"/>',
  train: '<path class="ride-body" d="M-19-9H11Q19-9 19 1V7H-19Z"/><path class="ride-glass" d="M-15-6H-8V-1H-15ZM-5-6H2V-1H-5ZM6-6H12Q15-5 16-1H6Z"/><circle class="ride-wheel" cx="-13" cy="8" r="3"/><circle class="ride-wheel" cx="-5" cy="8" r="3"/><circle class="ride-wheel" cx="12" cy="8" r="3"/>',
  boat: '<path class="ride-body" d="M-19 0H19L13 9H-13Z"/><path class="ride-cab" d="M-1-2V-14L12-2Z"/><path class="ride-glass" d="M-3-2V-11L-12-2Z"/>',
  balloon: '<path class="ride-body" d="M0-17C14-17 14-2 4 3H-4C-14-2-14-17 0-17Z"/><path class="ride-glass" d="M0-17C5-12 5-2 1.5 3H-1.5C-5-2-5-12 0-17Z"/><path class="ride-cab" d="M-4 5H4L3 11H-3Z"/>',
};
const f = (v) => Number(v.toFixed(1));
const pathOf = (legs) => legs.flatMap((l) => l.segs.map(({ seg }, i) => `${i ? '' : `M${f(seg[0][0])} ${f(seg[0][1])}`}C${seg.slice(1).map((p) => `${f(p[0])} ${f(p[1])}`).join(' ')}`)).join('');
const place = (at) => `translate(${f(at.x)} ${f(at.y - 9)})`;

/** PURE: the rides as they are drawn over a region map: an svg group. `here`: the street you are on; a ride you are in wears the star. */
export function renderRides(rides, { secs = 0, here = '' } = {}) {
  if (!rides.length) return '';
  return `<g class="map-rides" pointer-events="none">${rides.map((r) => {
    const at = rideAt(r, secs);
    const d = pathOf(r.there ? [r.legs[0]] : r.legs);
    return `<g class="map-ride" data-ride="${esc(r.id)}" style="--ride-c: ${r.color}"><path class="ride-under" d="${d}"/><path class="ride-line" d="${d}"/>${r.stops.map((s) => `<g class="ride-stop${s.tsid === here ? ' is-here' : ''}" transform="translate(${f(s.x)} ${f(s.y)})"><circle class="ride-ring" r="7"/><circle class="ride-dot" r="3.2"/></g>`).join('')}<g class="ride-car" data-ride-car="${esc(r.id)}" transform="${place(at)}"><g data-ride-face="" transform="scale(${at.face} 1)">${DRAWN[r.kind] || DRAWN.truck}</g>${r.inside && r.inside === here ? '<path class="ride-you" d="M0-31L3-24.6L10-23.8L4.9-19L6.2-12.2L0-15.5L-6.2-12.2L-4.9-19L-10-23.8L-3-24.6Z"/>' : ''}</g></g>`;
  }).join('')}</g>`;
}

/** The same as an element, for a page that puts it into an svg of its own; null with no rides. */
export function ridesElement(rides, opts) {
  if (!rides.length) return null;
  const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${renderRides(rides, opts)}</svg>`, 'image/svg+xml');
  return document.importNode(doc.documentElement.firstElementChild, true);
}

/**
 * The rides put on the Map now drawn in `canvas` (its svg, and a line of words for each in its corner), and moved on while
 * it is up. Called again for each drawing; the last one stops by itself once its svg is gone.
 */
export function followRides(canvas, data, { here = '', now = () => Date.now() / 1000, calm = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches), every = calm ? 1000 : 100 } = {}) {
  canvas?.querySelectorAll?.('.map-rides, .map-ride-words').forEach((n) => n.remove());
  const rides = normaliseRides(data);
  const svg = canvas?.querySelector?.('svg');
  if (!rides.length || !svg) return null;
  const drawn = ridesElement(rides, { secs: now(), here });
  const you = svg.querySelector('.map-you');
  if (you?.parentNode) you.parentNode.insertBefore(drawn, you);
  else svg.append(drawn);
  const words = document.createElement('ul');
  words.className = 'map-ride-words';
  const rows = rides.map((r) => {
    const li = document.createElement('li');
    li.style.setProperty('--ride-c', r.color);
    const name = document.createElement('b');
    name.textContent = r.name;
    const line = document.createElement('span');
    li.append(name, ' ', line);
    words.append(li);
    return { r, line, car: drawn.querySelector(`[data-ride-car="${r.id}"]`) };
  });
  canvas.append(words);
  const tick = () => {
    if (!drawn.isConnected) { clearInterval(timer); return; }
    const secs = now();
    for (const { r, line, car } of rows) {
      const at = rideAt(r, secs);
      car.setAttribute('transform', place(at));
      car.firstElementChild.setAttribute('transform', `scale(${at.face} 1)`);
      const say = rideWords(r, secs, here);
      if (line.textContent !== say) line.textContent = say;
    }
  };
  const timer = setInterval(tick, every);
  tick();
  return { tick, stop: () => clearInterval(timer) };
}

/** PURE: the streets of a map's rides that are ridden in: they are on the move, so a region map draws no road for them. */
export const rideInsides = (map) => new Set(list(map?.rides).map((r) => r?.inside).filter(Boolean));

/** PURE: a new ride between two streets of a map, with times a maker can start from. `lines`: the map's streets as drawn. */
export function newRide(rides, lines, { kind = 'truck' } = {}) {
  const [a, b] = [lines[0], lines[1] || lines[0]];
  const ids = new Set(list(rides).map((r) => r?.id));
  let n = 1;
  while (ids.has(`ride${n}`)) n += 1;
  const stop = (l, from, to) => ({ tsid: l.tsid, name: String(l.name).slice(0, RIDE_LIMITS.name), x: Math.round((l.x1 + l.x2) / 2), y: Math.min(REGION[1], Math.round((l.y1 + l.y2) / 2) + 16), from, to });
  return { id: `ride${n}`, name: `The ${RIDE_KINDS[kind]}`, kind, color: '#c9502e', round: 60, stops: [stop(a, 0, 15), stop(b, 30, 45)] };
}
