/**
 * COMMUNITY MAPS: a creature with a long body (Austin 2026-12-24, The Decorative Dragon): a dragon, a great snake, an eel.
 * Its head goes along a way and its body follows wherever the head has been, bending as it goes, in front of things and
 * behind them. The creature's own picture is its head (drawn facing right); the rest is one strip, wrapped round the body.
 *
 *   long  { skins    [{ name, sprite, whisker }] one or two strips of the same shape: how it looks (a mood's `skin` picks; the
 *                    first otherwise). A change of skin runs down the body from the head
 *           length, width   the body, px: from the head to the end of the tail, and how thick it is where `girth` is 1
 *           strip    { w, neck, tail, fin }: how long the strip's picture is, px; the parts of it at the head end and the tail end
 *                    that come once (what is between them repeats), and the share of its height that is the fin on its back.
 *                    Under the fin the picture goes once round the body: belly, side, back, side, belly
 *           girth    [[px from the head, share], ...] how thick it is along its length
 *           neck     [x, y] where in the head's picture (shares of it) the body joins
 *           limbs    { sprite, sheet: { cols, rows }, w, h, hip: [x, y], on: [{ at, frame, tail? }] }: legs, a pair at each `at`
 *                    px from the head, and the end of the tail (`tail`). A row of the sheet for each skin
 *           whiskers [{ x, y, len, w }] trailing from the head's picture at x, y (shares of it)
 *           behind   its z where it passes behind things
 *           seat     { at, w }: where somebody can ride, px from the head (a verb with `ride`)
 *           back     true: while it lies still its back is a floor, wherever it is in front of things and not too steep: a
 *                    stair, a bridge
 *           ways     { <name>: { points: [[x, y, 1?], ...], lead?, speed?, loop?, trip?, wait?, sway?, sets? } }: the head goes from point
 *                    to point in one smooth line, tail end first: a third value of 1 is behind things from there on. A mood's
 *                    `way` picks one (the first otherwise). It lies along the way it was on when the street opens; asked to
 *                    another it goes there from where it is, through `lead`, after `wait` seconds (or stays, if that way ends where it lies; `trip`: it goes all the same, once round and home). `loop`: round and round.
 *                    sway: how much the body waves, px. sets: flags that go up as it arrives }
 *
 * The body is a tube: heading right its back is up, heading left too, and between the two it rolls, so it is never upside down.
 *
 * The pure half (normaliseLong, createLongMind, longRows) has no Pixi and no DOM; createLongView draws it. Under
 * prefers-reduced-motion the body does not wave, but it still goes where it is asked: the way up may depend on it.
 */
export const LONG_RANGES = Object.freeze({ length: [200, 6000], width: [16, 400], strip: [100, 4096], share: [0, 1], girth: [0.02, 2], speed: [20, 900], wait: [0, 60], sway: [0, 60], whisker: [20, 900], thin: [1, 40], limb: [8, 600], seat: [40, 400] });
export const LONG_LIMITS = Object.freeze({ skins: 2, girth: 16, limbs: 8, whiskers: 4, ways: 8, points: 60, lead: 12 });
/** The sampled way's step, and the body's, px. */
const STEP = 12;
const SEG = 24;
/** Points round the visible half of the body. */
const ROUND = 7;
/** How it gathers way, and brakes, px a second each second. */
const GATHER = 260;
const BRAKE = 190;
/** Seconds a new skin takes to run from head to tail. */
export const SKIN_SECS = 2.6;
/** Seconds the head takes to turn over. */
const TURN = 0.3;

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);
const within = (v, d, [lo, hi]) => clamp(num(v, d), lo, hi);
const isObj = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const arr = (v) => (Array.isArray(v) ? v : []);
const NAME = /^[a-z][a-z0-9_]{0,23}$/;
const pair = (v, d) => (Array.isArray(v) && v.length === 2 ? v.map((n, i) => within(n, d[i], [-1, 2])) : d);
const spots = (v, most) => arr(v).filter((p) => Array.isArray(p) && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1]))).slice(0, most).map((p) => [Number(p[0]), Number(p[1]), Number(p[2]) ? 1 : 0]);

/** PURE: a creature's long body with every field in range, or null without a strip or a way. `sets`: map-routines.js's own reader of flags. */
export function normaliseLong(o, { sets = (v) => arr(v).map(String) } = {}) {
  if (!isObj(o)) return null;
  const R = LONG_RANGES;
  const L = LONG_LIMITS;
  const skins = arr(o.skins).filter((s) => isObj(s) && s.sprite).slice(0, L.skins).map((s, i) => ({ name: NAME.test(s.name || '') ? s.name : `skin${i + 1}`, sprite: String(s.sprite), whisker: /^#[0-9a-f]{6}$/i.test(s.whisker || '') ? s.whisker : '#d9b36c' }));
  const ways = {};
  for (const [name, w] of Object.entries(isObj(o.ways) ? o.ways : {}).slice(0, L.ways)) {
    const points = spots(w?.points, L.points);
    if (!NAME.test(name) || points.length < 2) continue;
    ways[name] = { name, points, lead: spots(w.lead, L.lead), speed: within(w.speed, 240, R.speed), loop: w.loop === true, ...(w.trip === true ? { trip: true } : {}), wait: within(w.wait, 0, R.wait), sway: within(w.sway, 0, R.sway), sets: sets(w.sets) };
  }
  if (!skins.length || !Object.keys(ways).length) return null;
  const s = isObj(o.strip) ? o.strip : {};
  const w = within(s.w, 1000, R.strip);
  const neck = within(s.neck, 0, [0, w]);
  const tail = within(s.tail, 0, [0, w - neck]);
  const unit = w - neck - tail;
  // Whole units only, so the strip's pattern never breaks in the middle of the body.
  const asked = within(o.length, 1200, R.length);
  const units = unit > 20 ? Math.max(0, Math.round((asked - neck - tail) / unit)) : 0;
  const girth = arr(o.girth).filter((p) => Array.isArray(p) && p.length === 2).slice(0, L.girth).map(([d, k]) => [within(d, 0, [0, R.length[1]]), within(k, 1, R.girth)]).sort((a, b) => a[0] - b[0]);
  const limbs = isObj(o.limbs) && o.limbs.sprite ? {
    sprite: String(o.limbs.sprite), cols: Math.max(1, Math.floor(num(o.limbs.sheet?.cols, 1))), rows: Math.max(1, Math.floor(num(o.limbs.sheet?.rows, 1))),
    w: within(o.limbs.w, 100, R.limb), h: within(o.limbs.h, 100, R.limb), hip: pair(o.limbs.hip, [0.5, 0]),
    on: arr(o.limbs.on).filter(isObj).slice(0, L.limbs).map((l) => ({ at: within(l.at, 0, R.length), frame: Math.max(0, Math.floor(num(l.frame, 0))), tail: l.tail === true })),
  } : null;
  return {
    skins, length: neck + tail + units * unit, width: within(o.width, 80, R.width),
    strip: { w, neck, tail, unit, units, fin: within(s.fin, 0, [0, 0.8]) },
    girth: girth.length ? girth : [[0, 1]], neck: pair(o.neck, [0.2, 0.5]), limbs,
    whiskers: arr(o.whiskers).filter(isObj).slice(0, L.whiskers).map((k) => ({ x: within(k.x, 0.9, R.share), y: within(k.y, 0.5, R.share), len: within(k.len, 160, R.whisker), w: within(k.w, 6, R.thin) })),
    behind: num(o.behind, 0), seat: isObj(o.seat) ? { at: within(o.seat.at, 300, R.length), w: within(o.seat.w, 120, R.seat) } : null, back: o.back === true, ways,
  };
}

/** PURE: a creature's long body's pictures as written, [{ sprite }] each of them the holder itself (the pack tools rename them there). */
export const longPictures = (c) => [...arr(c?.long?.skins), c?.long?.limbs].filter((p) => isObj(p) && typeof p.sprite === 'string' && p.sprite);

/** PURE: how thick it is `d` px from the head, as a share of its width. */
export function girthAt(girth, d) {
  if (d <= girth[0][0]) return girth[0][1];
  for (let i = 1; i < girth.length; i += 1) {
    const [a, b] = [girth[i - 1], girth[i]];
    if (d <= b[0]) { const k = (d - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * k * k * (3 - 2 * k); }
  }
  return girth[girth.length - 1][1];
}

/**
 * PURE: a smooth line through points, sampled every STEP px from its first point: [{ x, y, b }] (b: behind). `before` and
 * `after`: neighbours it bends toward at its ends without going there.
 */
export function smoothWay(points, { before = null, after = null } = {}) {
  const P = points;
  if (P.length < 2) return P.map(([x, y, b]) => ({ x, y, b: b || 0 }));
  const ghost = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
  const at = (i) => (i < 0 ? before || ghost(P[0], P[1]) : i >= P.length ? after || ghost(P[P.length - 1], P[P.length - 2]) : P[i]);
  const out = [{ x: P[0][0], y: P[0][1], b: P[0][2] || 0 }];
  let last = out[0];
  for (let i = 0; i < P.length - 1; i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    // Centripetal: no loops and no overshoot where a short leg meets a long one.
    const gap = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
    const t1 = gap(p0, p1);
    const t2 = t1 + gap(p1, p2);
    const t3 = t2 + gap(p2, p3);
    const n = Math.max(4, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 3));
    for (let k = 1; k <= n; k += 1) {
      const t = t1 + ((t2 - t1) * k) / n;
      const mix = (j) => {
        const a1 = ((t1 - t) * p0[j] + t * p1[j]) / t1;
        const a2 = ((t2 - t) * p1[j] + (t - t1) * p2[j]) / (t2 - t1);
        const a3 = ((t3 - t) * p2[j] + (t - t2) * p3[j]) / (t3 - t2);
        const b1 = ((t2 - t) * a1 + t * a2) / t2;
        const b2 = ((t3 - t) * a2 + (t - t1) * a3) / (t3 - t1);
        return ((t2 - t) * b1 + (t - t1) * b2) / (t2 - t1);
      };
      const x = mix(0);
      const y = mix(1);
      let d = Math.hypot(x - last.x, y - last.y);
      while (d >= STEP) {
        last = { x: last.x + ((x - last.x) * STEP) / d, y: last.y + ((y - last.y) * STEP) / d, b: p1[2] || 0 };
        out.push(last);
        d = Math.hypot(x - last.x, y - last.y);
      }
    }
  }
  return out;
}

/**
 * PURE: where a long creature is. `go(name, atOnce)` sends it along one of its ways (at once: it lies along it already, as the
 * street opens); `step(dt)` moves it on; `at(d, out)` is its middle line `d` px behind the head: { x, y, tx, ty, b } (tx, ty:
 * the way it heads there). `arrived()` gives the flags of a way it has just come to the end of, once.
 */
export function createLongMind(long, { calm = false } = {}) {
  let track = [];
  let head = 0; // px along the track
  let way = null;
  let v = 0;
  let wait = 0;
  let sway = 0;
  let t = 0;
  let come = null;
  const length = long.length;
  const endOf = () => (track.length - 1) * STEP;
  const lap = (w) => smoothWay([...w.points, w.points[0]], { before: w.points[w.points.length - 1], after: w.points[1] });
  /** Lie it down so that all of the body has somewhere to be: straight on behind the first point. */
  const back = () => {
    const [a, b] = [track[0], track[1] || track[0]];
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const more = Math.ceil((length + 200 - head) / STEP);
    if (more <= 0) return;
    track = [...Array.from({ length: more }, (_, i) => ({ x: a.x - ((b.x - a.x) / d) * STEP * (more - i), y: a.y - ((b.y - a.y) / d) * STEP * (more - i), b: a.b })), ...track];
    head += more * STEP;
  };
  const point = (s) => {
    const k = clamp(s / STEP, 0, track.length - 1.001);
    const i = Math.floor(k);
    const a = track[i];
    const c = track[i + 1] || a;
    return { x: a.x + (c.x - a.x) * (k - i), y: a.y + (c.y - a.y) * (k - i), b: a.b };
  };
  const mind = {
    get way() { return way?.name || ''; },
    get speed() { return v; },
    get moving() { return v > 4 || (Boolean(way) && !way.loop && endOf() - head > 2 && wait <= 0); },
    get left() { return way?.loop ? Infinity : Math.max(0, endOf() - head); },
    get waiting() { return wait; },
    get sway() { return sway; },
    go(name, atOnce = false) {
      const w = long.ways[name] || Object.values(long.ways)[0];
      if (!w || w === way) return false;
      const goal = w.points[w.points.length - 1];
      const now = track.length ? track[track.length - 1] : null;
      if (!atOnce && now && !w.trip && !w.loop && !way?.loop && endOf() - head < 1 && Math.hypot(goal[0] - now.x, goal[1] - now.y) < 40) {
        // There already, by another way: it stays where it lies.
        way = w;
        come = w.sets;
        return true;
      }
      if (atOnce || !track.length) {
        track = w.loop ? lap(w) : smoothWay(w.points);
        head = w.loop ? 0 : endOf();
        if (w.loop) while (head < length + 200) { head += endOf(); track.push(...lap(w).slice(1)); }
        back();
        v = w.loop ? w.speed : 0;
        sway = w.sway;
        wait = 0;
      } else {
        // On from where the head is, bending the way it was going.
        const keep = Math.ceil(head / STEP) + 1;
        track.length = Math.min(track.length, Math.max(2, keep));
        const from = track[track.length - 1];
        const was = track[Math.max(0, track.length - 9)];
        const pts = [[from.x, from.y, from.b], ...w.lead, ...w.points, ...(w.loop ? [w.points[0]] : [])];
        track.push(...smoothWay(pts, { before: [was.x, was.y], after: w.loop ? w.points[1] : null }).slice(1));
        wait = w.wait;
      }
      way = w;
      come = atOnce && !w.loop ? w.sets : null;
      return true;
    },
    step(dt) {
      const d = clamp(num(dt, 0), 0, 0.25);
      t += d;
      if (!way) return;
      // One that can be walked on hardly stirs while it lies still, or its back would leave the feet on it.
      const still = long.back && !way.loop && endOf() - head < 0.5 ? 0.2 : 1;
      sway += (way.sway * still - sway) * Math.min(1, d * 0.9);
      if (wait > 0) { wait -= d; v = Math.max(0, v - BRAKE * d); head = Math.min(endOf(), head + v * d); return; }
      if (way.loop && endOf() - head < 800) track.push(...lap(way).slice(1));
      const left = endOf() - head;
      if (!way.loop && left < 0.5) { v = 0; return; }
      const most = way.loop ? way.speed : Math.min(way.speed, Math.sqrt(2 * BRAKE * Math.max(0, left)) + 6);
      v = v < most ? Math.min(most, v + GATHER * d) : Math.max(most, v - GATHER * 1.4 * d);
      const before = head;
      head = Math.min(endOf(), head + v * d);
      if (!way.loop && left > 0 && endOf() - head < 0.5) { head = endOf(); v = 0; if (before < head) come = way.sets; }
      const gone = Math.floor((head - length - 600) / STEP);
      if (gone > 400) { track.splice(0, gone); head -= gone * STEP; }
    },
    arrived() { const was = come; come = null; return was; },
    at(d, out = {}) {
      const s = head - d;
      const p = point(s);
      const a = point(s - 18);
      const c = point(s + 18);
      let dx = c.x - a.x;
      let dy = c.y - a.y;
      // The head looks where it is going, a little sooner than its neck does.
      if (d < 60) { const e = point(s - 50); dx = p.x - e.x || dx; dy = p.y - e.y || dy; }
      const l = Math.hypot(dx, dy) || 1;
      out.tx = dx / l;
      out.ty = dy / l;
      const wave = calm ? 0 : sway * Math.min(1, 0.25 + d / 420) * Math.sin((d / 780) * TAU - t * 2.1);
      out.x = p.x + out.ty * wave;
      out.y = p.y - out.tx * wave;
      out.b = p.b;
      return out;
    },
  };
  return mind;
}

/** How steep its back may be and still be walked on: about 43 degrees. */
const FOOTING = 0.68;
/**
 * PURE: the floors its back is where it lies now, in its street's px: [{ x1, y1, x2, y2 }], left end first, each about 100 px
 * long. Only in front of things, only where it heads across more than up, and none on its head. `ground`: the street's own
 * lines; where the back comes up through one of them the stair ends, so whoever walks up it is let off there.
 */
export function backFloors(long, mind, ground = []) {
  if (!long.back) return [];
  const out = [];
  let run = [];
  const at = (g, x) => (x < Math.min(g.x1, g.x2) || x > Math.max(g.x1, g.x2) || g.x1 === g.x2 ? null : g.y1 + ((g.y2 - g.y1) * (x - g.x1)) / (g.x2 - g.x1));
  const lines = ground.filter((g) => g && (g.pc_perm ?? g.pcPerm ?? -1) !== 0 && (g.pc_perm ?? g.pcPerm ?? -1) !== 1);
  const close = () => {
    const under = new Set();
    for (let i = run.length - 1; i >= 0; i -= 1) {
      let met = false;
      for (const g of lines) {
        const y = at(g, run[i].x);
        if (y === null) continue;
        if (run[i].y > y + 6) under.add(g);
        else if (under.has(g) && run[i].y < y) met = true;
      }
      if (met) { run = run.slice(i + 1); break; }
    }
    for (let i = 0; i + 1 < run.length; i += 4) {
      const [a, b] = [run[i], run[Math.min(run.length - 1, i + 4)]];
      if (Math.abs(b.x - a.x) > 12) out.push(a.x < b.x ? { x1: a.x, y1: a.y, x2: b.x, y2: b.y } : { x1: b.x, y1: b.y, x2: a.x, y2: a.y });
    }
    run = [];
  };
  let side = 0;
  for (let d = 60; d <= long.length - 10; d += SEG) {
    const p = mind.at(d, {});
    const on = !p.b && Math.abs(p.ty) < FOOTING;
    if (!on || (side && Math.sign(p.tx) !== side)) close();
    side = on ? Math.sign(p.tx) : 0;
    // The feet are a little below the ridge, on the near side of the back.
    if (on) run.push({ x: p.x, y: p.y - (long.width / 2) * girthAt(long.girth, d) * 0.9 / Math.max(0.78, Math.abs(p.tx)) });
  }
  close();
  return out;
}

/** PURE: what a street's long bodies mean to the reach map (js/builder/reach-graph.js): the floors their backs are as the street opens, before anything has woken. */
export function longReach(street, normalise) {
  const platforms = [];
  for (const c of street?.creatures || []) {
    const long = c?.long ? normalise(c).long : null;
    if (!long?.back) continue;
    const mind = createLongMind(long, { calm: true });
    const first = (Array.isArray(c.moods) ? c.moods : []).find((m) => (m?.when || []).every((w) => String(w)[0] === '!'))?.way;
    mind.go(first || '', true);
    backFloors(long, mind, street.platforms || []).forEach((f, i) => platforms.push({ id: `${c.id}:back${i}`, ...f, pc_perm: -1, item_perm: 0 }));
  }
  return platforms;
}

/** PURE: the body's rows, from the head back: [{ d, u }] (u: where in the strip). Where the strip begins again there are two at one place. */
export function longRows(long) {
  const { w, neck, tail, unit, units } = long.strip;
  const out = [];
  const part = (from, len, u0) => {
    if (len <= 0) return;
    const n = Math.max(1, Math.round(len / SEG));
    for (let i = 0; i <= n; i += 1) out.push({ d: from + (len * i) / n, u: (u0 + (len * i) / n) / w, first: i === 0 });
  };
  part(0, neck, 0);
  for (let i = 0; i < units; i += 1) part(neck + i * unit, unit, neck);
  part(neck + units * unit, tail, neck + unit);
  return out;
}

/** PURE: how far it has rolled, 0 heading right (its back up) to PI heading left (its back up again), by the way it heads. */
export const rollOf = (tx) => ((1 - tx) / 2) * Math.PI;

// —— The view (Pixi) ——

let shadeTex = null;
/** A soft shade for the under side: clear to two thirds of the way down, then one flat tone, as the art here is painted. */
function shade(PIXI) {
  if (shadeTex && !shadeTex.destroyed) return shadeTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const g = c.getContext('2d');
  const k = g.createLinearGradient(0, 0, 0, 64);
  k.addColorStop(0, 'rgba(255,236,190,0.16)');
  k.addColorStop(0.24, 'rgba(255,236,190,0)');
  k.addColorStop(0.62, 'rgba(38,18,40,0)');
  k.addColorStop(0.72, 'rgba(38,18,40,0.2)');
  k.addColorStop(1, 'rgba(38,18,40,0.34)');
  g.fillStyle = k;
  g.fillRect(0, 0, 4, 64);
  shadeTex = PIXI.Texture.from(c);
  return shadeTex;
}

/**
 * Draws one long creature. `into`: its layer; `shift`: { x, y } from its street px to the layer's; `texture(name)`: a held
 * texture for a sprite's name; `z`: where it is in front. Answers { head (the sprite its frames go on), mind, skin(name, atOnce),
 * step(dt), place({ on, alpha, cam }), seat(), box(), destroy() }.
 */
export function createLongView(PIXI, long, { into, shift, z = 0, calm = false, texture, w: hw, h: hh, ground = [] }) {
  const mind = createLongMind(long, { calm });
  const rows = longRows(long);
  const per = ROUND + 2;
  const pos = new Float32Array(rows.length * per * 2);
  const under = new Float32Array(rows.length * per * 2);
  const uv = new Float32Array(rows.length * per * 2);
  const cells = rows.length - 1;
  const quads = ROUND; // one for the fin, the rest round the body
  const place = Array.from({ length: rows.length }, () => ({ x: 0, y: 0, tx: 1, ty: 0, b: 0 }));
  const front = new PIXI.Container();
  const rear = new PIXI.Container();
  const crown = new PIXI.Container();
  front.zIndex = z;
  crown.zIndex = z + 0.02;
  rear.zIndex = long.behind;
  for (const c of [front, rear, crown]) { c.eventMode = 'none'; c.ownCull = true; into.addChild(c); }
  const lots = [front, rear].map((box) => {
    const far = new PIXI.Container();
    const body = new PIXI.Container();
    const near = new PIXI.Container();
    box.addChild(far, body, near);
    return { box, far, body, near };
  });
  const meshes = [];
  const geometry = (uvs) => new PIXI.MeshGeometry({ positions: pos, uvs, indices: new Uint32Array(cells * quads * 6) });
  long.skins.forEach((s, skin) => { const tex = texture(s.sprite); lots.forEach((lot, back) => { const g = geometry(uv); const m = new PIXI.Mesh({ geometry: g, texture: tex }); lot.body.addChild(m); meshes.push({ m, g, skin, back }); }); });
  const soft = shade(PIXI);
  if (soft) lots.forEach((lot, back) => { const g = geometry(under); const m = new PIXI.Mesh({ geometry: g, texture: soft }); lot.body.addChild(m); meshes.push({ m, g, skin: -1, back }); });
  const limbs = [];
  if (long.limbs) {
    const L = long.limbs;
    const tex = texture(L.sprite);
    for (const on of L.on) for (const side of on.tail ? [0] : [1, -1]) {
      const spr = new PIXI.Sprite(PIXI.Texture.EMPTY);
      spr.anchor.set(L.hip[0], L.hip[1]);
      if (side < 0) spr.tint = 0xc9b0b4;
      front.addChild(spr);
      limbs.push({ ...on, side, spr, tex, skin: -1, lot: null, up: 1 });
    }
  }
  const cut = new Map();
  const limbFrame = (l, skin) => {
    const src = l.tex.source;
    if (!src || !(src.width > 1)) return null;
    const { cols, rows: rn } = long.limbs;
    const key = `${l.frame}/${skin}`;
    if (!cut.has(key)) {
      const w = src.width / cols;
      const h = src.height / rn;
      cut.set(key, new PIXI.Texture({ source: src, frame: new PIXI.Rectangle((l.frame % cols) * w, Math.min(skin, rn - 1) * h, w, h) }));
    }
    return cut.get(key);
  };
  const head = new PIXI.Sprite(PIXI.Texture.EMPTY);
  head.anchor.set(long.neck[0], long.neck[1]);
  crown.addChild(head);
  const hair = new PIXI.Graphics();
  crown.addChild(hair);
  const strands = long.whiskers.map((k) => ({ ...k, n: Array.from({ length: 13 }, () => ({ x: 0, y: 0 })) }));
  let skin = 0;
  let old = 0;
  let run = Infinity; // px from the head the new skin has got to
  let up = 1;
  let time = 0;
  let split = '';
  const box = { x1: 0, y1: 0, x2: 0, y2: 0 };
  const at0 = { x: 0, y: 0, tx: 1, ty: 0, b: 0 };

  const wrap = () => {
    const fin = long.strip.fin;
    box.x1 = Infinity; box.y1 = Infinity; box.x2 = -Infinity; box.y2 = -Infinity;
    for (let i = 0; i < rows.length; i += 1) {
      const p = i && rows[i].d === rows[i - 1].d ? Object.assign(place[i], place[i - 1]) : mind.at(rows[i].d, place[i]);
      const r = (long.width / 2) * girthAt(long.girth, rows[i].d);
      const roll = rollOf(p.tx);
      const x = p.x + shift.x;
      const y = p.y + shift.y;
      // Across it, to its left: up when it heads right.
      const nx = p.ty;
      const ny = -p.tx;
      const j0 = i * per * 2;
      const spine = Math.cos(roll);
      const finH = fin > 0 ? (fin / (1 - fin)) * TAU * r : 0;
      const put = (k, off, v, dark) => { const j = j0 + k * 2; pos[j] = x + nx * off; pos[j + 1] = y + ny * off; uv[j] = rows[i].u; uv[j + 1] = v; under[j] = 0.5; under[j + 1] = dark; };
      put(0, spine * r * 0.9, fin * 0.985, 0.4);
      put(1, spine * (r * 0.9 + finH), 0.004, 0.4);
      for (let k = 0; k < ROUND; k += 1) {
        const a = (Math.PI * k) / (ROUND - 1);
        const c = Math.cos(a);
        // Round the tube from its left edge: which part of the hide is there depends on how far it has rolled.
        put(k + 2, c * r, fin + (1 - fin) * clamp((a - roll + Math.PI) / TAU, 0.006, 0.994), 0.5 - 0.5 * c * -ny);
      }
      if (x < box.x1) box.x1 = x;
      if (x > box.x2) box.x2 = x;
      if (y < box.y1) box.y1 = y;
      if (y > box.y2) box.y2 = y;
    }
  };
  /** Which cells each mesh draws: in front or behind, in the old skin or the new. From the tail up, so the head's end lies on top. */
  const share = () => {
    const now = rows.map((r, i) => `${place[i].b}${r.d <= run ? skin : old}`).join('');
    if (now === split) return;
    split = now;
    for (const q of meshes) {
      const ix = q.g.indexBuffer.data;
      let n = 0;
      let any = false;
      for (let i = cells - 1; i >= 0; i -= 1) {
        const mine = !rows[i + 1].first && place[i].b === q.back && (q.skin < 0 || (rows[i].d <= run ? skin : old) === q.skin);
        for (let k = 0; k < quads; k += 1) {
          const from = k === 0 ? 0 : k + 1;
          const a = i * per + from;
          const c = a + per;
          const on = mine && !(q.skin < 0 && k === 0);
          any ||= on;
          ix[n++] = on ? a : 0; ix[n++] = on ? a + 1 : 0; ix[n++] = on ? c : 0;
          ix[n++] = on ? c : 0; ix[n++] = on ? a + 1 : 0; ix[n++] = on ? c + 1 : 0;
        }
      }
      q.g.indexBuffer.update();
      q.m.visible = any;
    }
  };
  const legs = (dt) => {
    const L = long.limbs;
    const go = mind.moving ? 1 : 0;
    for (const l of limbs) {
      const p = mind.at(l.tail ? long.length - 6 : l.at, at0);
      const r = (long.width / 2) * girthAt(long.girth, l.tail ? long.length : l.at);
      const wears = (l.tail ? long.length : l.at) <= run ? skin : old;
      if (l.skin !== wears || l.spr.texture === PIXI.Texture.EMPTY) { const f = limbFrame(l, wears); if (f) { l.spr.texture = f; l.skin = wears; l.k = [L.w / f.width, L.h / f.height]; } }
      const roll = rollOf(p.tx);
      const a = l.side * Math.PI * 0.64 + roll;
      const across = l.tail ? 0 : Math.cos(a);
      const near = l.tail || Math.sin(a) >= 0;
      const lot = lots[p.b];
      const home = near ? lot.near : lot.far;
      if (l.lot !== home) { home.addChild(l.spr); l.lot = home; }
      const want = l.tail ? (p.tx < 0 ? -1 : 1) : clamp(-across / 0.36, -1, 1);
      l.up += (want - l.up) * Math.min(1, dt * 9 || 1);
      l.lean = (l.lean ?? go) + (go - (l.lean ?? go)) * Math.min(1, dt * 2);
      const swing = calm ? 0 : l.tail ? 0.16 * Math.sin(time * 2.3) : l.lean * 0.3 * Math.sin(time * 2.7 + l.at * 0.01 + (l.side < 0 ? 2.2 : 0));
      l.spr.x = p.x + shift.x + p.ty * r * across * 0.72;
      l.spr.y = p.y + shift.y - p.tx * r * across * 0.72;
      l.spr.rotation = Math.atan2(p.ty, p.tx) + (l.tail ? swing : (0.12 + 0.5 * l.lean + swing) * l.up);
      if (l.k) l.spr.scale.set(l.k[0], l.k[1] * l.up);
    }
  };
  const HEAD = { x: 0, y: 0, tx: 1, ty: 0, b: 0 };
  const nod = (dt) => {
    mind.at(0, HEAD);
    const want = HEAD.tx < -0.08 ? -1 : HEAD.tx > 0.08 ? 1 : Math.sign(up) || 1;
    up = calm ? want : clamp(up + Math.sign(want - up) * Math.min(Math.abs(want - up), (dt * 2) / TURN), -1, 1);
    head.x = HEAD.x + shift.x;
    head.y = HEAD.y + shift.y;
    head.rotation = Math.atan2(HEAD.ty, HEAD.tx);
    crown.zIndex = (HEAD.b ? long.behind : z) + 0.02;
  };
  /** A share of the head's picture as a place in the layer. */
  const onHead = (sx, sy) => { const a = (sx - long.neck[0]) * hw; const b = (sy - long.neck[1]) * hh * up; const c = Math.cos(head.rotation); const s = Math.sin(head.rotation); return { x: head.x + a * c - b * s, y: head.y + a * s + b * c }; };
  /** Whiskers: each sweeps forward from the lip and bends back along the head, waving; its far end turns with the head a little late. */
  let late = 0;
  const whisk = (dt) => {
    if (!strands.length) return;
    hair.clear();
    const col = long.skins[run > 0 ? skin : old].whisker;
    const turn = (v) => Math.atan2(Math.sin(v), Math.cos(v));
    late += turn(head.rotation - late) * Math.min(1, dt * 3.2 || 1);
    const lag = turn(late - head.rotation);
    const go = clamp(mind.speed / 260, 0, 1);
    const wave = calm ? 0 : clamp(mind.sway / 10, 0, 1);
    for (const [q, s] of strands.entries()) {
      const at = onHead(s.x, s.y);
      const last = s.n.length - 1;
      const seg = s.len / last;
      s.n.forEach((p, i) => {
        p.x = at.x;
        p.y = at.y;
        const k = i / last;
        // Straight on is 0, down (its chin's side) a quarter turn, back along the head a half.
        const bend = (0.5 + 0.9 * go + q * 0.25) + (2.5 - 0.35 * go) * Math.min(1, k * 1.5) ** 0.8 - 0.9 * Math.max(0, k - 0.55) * (1 - go) + wave * k * 0.55 * Math.sin(time * 2.6 - i * 0.62 + q * 1.3);
        const a = head.rotation + lag * k + bend * up;
        at.x += Math.cos(a) * seg;
        at.y += Math.sin(a) * seg;
      });
      // One tapering ribbon: out along one side of it and back along the other.
      const L1 = [];
      const L2 = [];
      s.n.forEach((p, i) => {
        const a = s.n[Math.max(0, i - 1)];
        const b = s.n[Math.min(s.n.length - 1, i + 1)];
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const t2 = (s.w / 2) * (1 - (i / (s.n.length - 1)) * 0.85);
        L1.push({ x: p.x - ((b.y - a.y) / l) * t2, y: p.y + ((b.x - a.x) / l) * t2 });
        L2.unshift({ x: p.x + ((b.y - a.y) / l) * t2, y: p.y - ((b.x - a.x) / l) * t2 });
      });
      const soften = (pts) => pts.forEach((p, i) => { const n = pts[i + 1]; if (n) hair.quadraticCurveTo(p.x, p.y, (p.x + n.x) / 2, (p.y + n.y) / 2); else hair.lineTo(p.x, p.y); });
      hair.moveTo(L1[0].x, L1[0].y);
      soften(L1);
      soften(L2);
      hair.closePath().fill({ color: col });
    }
  };

  return {
    mind,
    head,
    /** Every sprite of its picture a hover may light. */
    parts: [head],
    skin(name, atOnce = false) {
      const i = Math.max(0, long.skins.findIndex((s) => s.name === name));
      if (i === skin) return;
      old = skin;
      skin = i;
      run = atOnce || calm ? Infinity : 0;
      split = '';
    },
    step(dt) {
      time += dt;
      mind.step(dt);
      if (run < Infinity) { run += (long.length / SKIN_SECS) * dt; if (run > long.length) run = Infinity; }
    },
    /** The head's frame: a texture, and what the frame is drawn at. */
    face(tex, kx, ky) { if (head.texture !== tex) head.texture = tex; head.scale.set(kx, ky * up); },
    get up() { return up; },
    place(dt, { on = true, alpha = 1, cam = null, lay = { x: 0, y: 0 } } = {}) {
      nod(dt);
      if (on) wrap();
      const seen = on && (!cam || (box.x2 + lay.x + 500 > cam.x && box.x1 + lay.x - 500 < cam.x + cam.w && box.y2 + lay.y + 400 > cam.y && box.y1 + lay.y - 400 < cam.y + (cam.viewH || cam.h)));
      for (const c of [front, rear, crown]) { if (c.visible !== seen) c.visible = seen; c.alpha = alpha; }
      if (!seen) return false;
      share();
      for (const q of meshes) if (q.m.visible) { q.g.getBuffer('aPosition').update(); q.g.getBuffer('aUV').update(); }
      legs(dt);
      whisk(dt);
      return true;
    },
    /** Where somebody riding stands, in the layer's px: the top of its back there. */
    seat() {
      if (!long.seat) return null;
      const p = mind.at(long.seat.at, {});
      const r = (long.width / 2) * girthAt(long.girth, long.seat.at);
      // A little lower on a slope, where the near side of the back is what the feet are on.
      return { x: p.x + shift.x, y: p.y + shift.y - r * (0.62 + 0.3 * Math.abs(p.tx)), w: long.seat.w };
    },
    /** The floors its back is while it lies still, in the layer's px. */
    floors: () => (mind.moving || mind.waiting > 0 ? [] : backFloors(long, mind, ground).map((f) => ({ x1: f.x1 + shift.x, y1: f.y1 + shift.y, x2: f.x2 + shift.x, y2: f.y2 + shift.y }))),
    /** The head as an upright box in the layer: its middle's x, its foot, and its size. */
    box() {
      const m = onHead(0.58, 0.5);
      const c = Math.abs(Math.cos(head.rotation));
      const s = Math.abs(Math.sin(head.rotation));
      const w = hw * 0.72 * c + hh * 0.8 * s;
      const h = hh * 0.8 * c + hw * 0.72 * s;
      return { x: m.x, y: m.y + h / 2, w, h };
    },
    destroy() {
      for (const t of cut.values()) t.destroy(false);
      for (const q of meshes) { q.m.destroy(); q.g.destroy(); }
      for (const c of [front, rear, crown]) if (!c.destroyed) c.destroy({ children: true });
    },
  };
}
