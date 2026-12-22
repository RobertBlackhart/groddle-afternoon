/**
 * COMMUNITY MAPS: creatures, a map maker's own animals and moving things (Austin 2026-12-22, The Groddle
 * Zoo). Zone content like the effects (js/street-effects.js), carried by the street JSON of builder
 * streets (`creatures[]`); no shipped street has them.
 *
 *   creature { id: 'creature_<n>', sprite, layer?, x, y, w, h, z?, flip?, alpha?, sheet?, clips?,
 *              move?, rest?, habits?, name?, about?, says?, verbs?, guide?, glow?, hidden?,
 *              friend?, near?, shy?, moods? }
 *     sprite  its picture: one drawing, or a sheet of frames (the maker's own upload, or a library deco)
 *     x, y    its feet, as a deco's anchor (the middleground in world px, other layers layer-local)
 *     w, h    the size one whole frame is drawn at
 *     z       its place among its layer's decos (a fence at z 30 stands in front of a creature at 25)
 *     sheet   { cols, rows } an even grid, read left to right and down; or { w, h, rects: [[x, y, w, h,
 *             ox, oy], ...] } frames packed tight: each one's box in the sheet and where it sits in the
 *             whole w x h frame (all in the sheet's own px). Without one the picture is a single frame
 *     clips   { <name>: { from, count, fps } } runs of frames. `idle` loops while it stands, `walk`
 *             while it moves, `hello` plays when a player says hello; others are its tricks
 *     move    { kind: 'walk' | 'float' | 'pass', from, to, speed, rise?, ground? }. walk: strolls between two
 *             x's and rests; with ground: true it goes up and down with the floor under it and turns back at a drop; float: swims or flies to and fro, bobbing `rise` px; pass: crosses from `from` to
 *             `to`, waits, and comes round again (a train, a cloud). Without it, it stays put
 *     rest    [min, max] seconds between its walks and habits
 *     habits  clips it plays by itself now and then
 *     name    makes it someone: a click opens its menu, and the map's field guide counts it
 *     about   the line under the name ("Giraffe"); says: lines it answers a hello with, in turn
 *     verbs   [{ label, clip?, says?, wear? }] things to do with it. `wear` puts on one of the map's own outfits (its
 *             wardrobe, js/map-wardrobe.js) for the visit. They play and talk; nothing they do is the player's
 *             to keep. A verb may also want something first, hand something over and be remembered: that, and
 *             friend, near, shy and moods, are its routine (js/map-routines.js)
 *     guide   false: a thing with a name that the field guide leaves out (a fountain)
 *     glow    a light: hidden by day, it comes up over the world's night wash as the sky darkens
 *
 * Nothing here touches the player's things: a creature moves, plays and talks. Words are drawn as text.
 *
 * The pure half (no Pixi, no DOM) is shared by the validator, the CLI and the guide; the view half
 * (createMapCreatures) by the game (js/features/map-creatures-feature.js), the editor and the render
 * page. Off screen a creature keeps walking but is not drawn. Under prefers-reduced-motion it stands
 * still on its first frame until a player asks something of it.
 */
import { normaliseRoutine, normaliseVerbRoutine } from './map-routines.js?v=6ad6182d';
import { OUTFIT_ID } from './outfit-rules.js?v=d0f70f5b';
import { anchorBottomCentre } from './sprite-feet.js?v=457393b9';
import { worldToScreen } from './street-model.js?v=ddb8ecaf';
import { holdTexture, releaseTexture, frameTexture, isLoaded, isFailed, onLoaded } from './textures.js?v=70e1b100';
import { seededRandom, prefersReducedMotion } from './street-effects.js?v=0f183d76';

export const MOVE_KINDS = Object.freeze(['walk', 'float', 'pass']);
export const MOVE_WORDS = Object.freeze({ walk: 'Strolls and rests', float: 'Swims or flies', pass: 'Passes by, again and again' });
export const MOVE_DEFAULTS = Object.freeze({ walk: Object.freeze({ speed: 36 }), float: Object.freeze({ speed: 50, rise: 14 }), pass: Object.freeze({ speed: 90 }) });
/** Each number's range (the schema's, $defs/creature). */
export const CREATURE_RANGES = Object.freeze({ size: [4, 2400], speed: [2, 600], rise: [0, 200], rest: [0.5, 120], fps: [1, 30], alpha: [0.05, 1] });
/** What one creature may carry (the schema's). */
export const CREATURE_LIMITS = Object.freeze({ frames: 240, clips: 16, habits: 8, says: 8, line: 160, verbs: 6, label: 24, name: 40, about: 60 });
export const CLIP_NAME = /^[a-z][a-z0-9_]{0,23}$/;
/** The verb every named creature has. */
export const HELLO_VERB = Object.freeze({ id: 'creature_hello', label: 'Say hello' });

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);
const words = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** PURE: how many frames a sheet holds (1 without one). */
export function sheetFrames(sheet) {
  if (Array.isArray(sheet?.rects)) return Math.max(1, sheet.rects.length);
  if (sheet && num(sheet.cols, 0) > 0 && num(sheet.rows, 0) > 0) return Math.max(1, Math.floor(sheet.cols) * Math.floor(sheet.rows));
  return 1;
}

/** PURE: a creature with every field filled in and kept in range. */
export function normaliseCreature(c) {
  const R = CREATURE_RANGES;
  const L = CREATURE_LIMITS;
  const frames = Math.min(L.frames, sheetFrames(c?.sheet));
  const clips = {};
  for (const [name, k] of Object.entries(c?.clips && typeof c.clips === 'object' ? c.clips : {}).slice(0, L.clips)) {
    if (!CLIP_NAME.test(name) || !k) continue;
    const from = clamp(Math.floor(num(k.from, 0)), 0, frames - 1);
    clips[name] = { from, count: clamp(Math.floor(num(k.count, 1)), 1, frames - from), fps: clamp(num(k.fps, 10), ...R.fps) };
  }
  if (!clips.idle) clips.idle = { from: 0, count: 1, fps: 10 };
  const kind = MOVE_KINDS.includes(c?.move?.kind) ? c.move.kind : null;
  const x = num(c?.x, 0);
  const move = kind ? {
    kind,
    from: num(c.move.from, x),
    to: num(c.move.to, x),
    speed: clamp(num(c.move.speed, MOVE_DEFAULTS[kind].speed), ...R.speed),
    rise: clamp(num(c.move.rise, MOVE_DEFAULTS[kind].rise || 0), ...R.rise),
    ...(kind === 'walk' && c.move.ground === true ? { ground: true } : {}),
  } : null;
  const rest = Array.isArray(c?.rest) && c.rest.length === 2 ? [clamp(num(c.rest[0], 3), ...R.rest), clamp(num(c.rest[1], 8), ...R.rest)].sort((a, b) => a - b) : [3, 8];
  const name = words(c?.name, L.name);
  const sheet = Array.isArray(c?.sheet?.rects) && c.sheet.rects.length
    ? { w: Math.max(1, num(c.sheet.w, 1)), h: Math.max(1, num(c.sheet.h, 1)), rects: c.sheet.rects.slice(0, L.frames) }
    : frames > 1 ? { cols: Math.floor(c.sheet.cols), rows: Math.floor(c.sheet.rows) } : null;
  return {
    id: String(c?.id || ''),
    sprite: String(c?.sprite || ''),
    layer: typeof c?.layer === 'string' && c.layer ? c.layer : 'middleground',
    x,
    y: num(c?.y, 0),
    w: clamp(num(c?.w, 100), ...R.size),
    h: clamp(num(c?.h, 100), ...R.size),
    z: num(c?.z, 0),
    flip: c?.flip === true,
    alpha: clamp(num(c?.alpha, 1), ...R.alpha),
    sheet,
    frames,
    clips,
    move,
    rest,
    habits: (Array.isArray(c?.habits) ? c.habits : []).filter((h) => clips[h]).slice(0, L.habits),
    name,
    about: words(c?.about, L.about),
    says: (Array.isArray(c?.says) ? c.says : []).map((s) => words(s, L.line)).filter(Boolean).slice(0, L.says),
    verbs: (Array.isArray(c?.verbs) ? c.verbs : []).map((v) => ({ label: words(v?.label, L.label), clip: clips[v?.clip] ? v.clip : null, says: words(v?.says, L.line), ...(OUTFIT_ID.test(String(v?.wear || '')) ? { wear: v.wear } : {}), ...normaliseVerbRoutine(v, clips, L.line) })).filter((v) => v.label).slice(0, L.verbs),
    guide: Boolean(name) && c?.guide !== false,
    glow: c?.glow === true,
    hidden: c?.hidden === true,
    ...normaliseRoutine(c, clips, L),
  };
}

/** PURE: the verb menu's rows for a creature. `rows` (a visit's, js/map-routines.js): which show, and why not. */
export function creatureVerbs(n, wearing = '', rows = null) {
  if (!n.name) return [];
  const hello = n.guide || n.says.length || n.clips.hello || n.moods?.some((m) => m.says.length) ? [{ ...HELLO_VERB, enabled: true, reason: '' }] : [];
  return [...hello, ...(rows || n.verbs.map((v, i) => ({ i, enabled: true, reason: '', tip: v.tip }))).map(({ i, enabled, reason, tip }) => {
    const v = n.verbs[i];
    return { id: `creature_${i}`, label: v.wear && v.wear === wearing ? 'Take it off' : v.label, enabled, reason, ...(tip ? { tooltip: tip } : {}) };
  })];
}

/**
 * PURE: what a verb does: { clip, says } (`turn` counts the hellos so its lines come round in order),
 * or null for a verb it does not have. `mood` (js/map-routines.js) has lines and a clip of its own.
 */
export function creatureAnswer(n, verbId, turn = 0, mood = null) {
  if (verbId === HELLO_VERB.id) {
    const says = mood?.says.length ? mood.says : n.says;
    return { clip: mood?.hello || (n.clips.hello ? 'hello' : null), says: says.length ? says[turn % says.length] : '' };
  }
  const v = n.verbs[Number(/^creature_(\d+)$/.exec(String(verbId))?.[1] ?? -1)];
  return v ? { clip: v.clip, says: v.says, ...(v.wear ? { wear: v.wear } : {}) } : null;
}

/** PURE: the clip's frame (an index into the sheet) `t` seconds in; a one-shot holds its last. */
export function clipFrame(clip, t, loop = true) {
  const i = Math.floor(Math.max(0, t) * clip.fps + 1e-6);
  return clip.from + (loop ? i % clip.count : Math.min(i, clip.count - 1));
}

/** PURE: frame i's box in a sheet `size` { w, h } px: { x, y, w, h, ox, oy, cw, ch } (cw x ch the whole frame). */
export function frameBox(n, i, size) {
  if (n.sheet?.rects) {
    const [x, y, w, h, ox = 0, oy = 0] = n.sheet.rects[i] || n.sheet.rects[0];
    return { x, y, w: Math.max(1, w), h: Math.max(1, h), ox, oy, cw: n.sheet.w, ch: n.sheet.h };
  }
  const cols = n.sheet?.cols || 1;
  const rows = n.sheet?.rows || 1;
  const cw = size.w / cols;
  const ch = size.h / rows;
  return { x: (i % cols) * cw, y: Math.floor(i / cols) * ch, w: cw, h: ch, ox: 0, oy: 0, cw, ch };
}

/** How far a floor may break off or step, px, before a walker on the ground turns back. */
const GAP = 40;
const PACE = 8;

/**
 * PURE: the floor a walker keeps to (move.ground): from its own spot outwards along the street's platforms
 * (its px) as far as its range goes, stopping at a drop or a gap. Answers { from, to, rise(x) } (rise: how much
 * lower or higher than at its spot the floor is there), or null where there is no floor under it.
 */
export function walkGround(n, platforms) {
  if (n.move?.kind !== 'walk' || !n.move.ground) return null;
  const lines = (platforms || []).filter((p) => p && p.pc_perm !== 0 && p.pc_perm !== 1).map((p) => (p.x1 <= p.x2 ? p : { x1: p.x2, y1: p.y2, x2: p.x1, y2: p.y1 }));
  const at = (x, near) => {
    let best = null;
    for (const p of lines) {
      if (x < p.x1 || x > p.x2) continue;
      const y = p.x2 === p.x1 ? p.y1 : p.y1 + ((p.y2 - p.y1) * (x - p.x1)) / (p.x2 - p.x1);
      if (best === null || Math.abs(y - near) < Math.abs(best - near)) best = y;
    }
    return best;
  };
  // The floor it belongs to is the nearest one: it may stand a little behind the line, or on something.
  const home = at(n.x, n.y);
  if (home === null) return null;
  const rises = new Map([[0, 0]]);
  const go = (dir, end) => {
    let y = home;
    let last = 0;
    for (let i = 1; i <= Math.ceil(Math.abs(end - n.x) / PACE) && (end - n.x) * dir > 0; i += 1) {
      const next = at(n.x + dir * i * PACE, y);
      if (next === null || Math.abs(next - y) > GAP) { if ((i - last) * PACE > GAP) break; continue; }
      for (let j = last + 1; j <= i; j += 1) rises.set(dir * j, y + ((next - y) * (j - last)) / (i - last) - home);
      y = next;
      last = i;
    }
    return n.x + dir * last * PACE;
  };
  const from = Math.max(Math.min(n.move.from, n.move.to), go(-1, Math.min(n.move.from, n.move.to)));
  const to = Math.min(Math.max(n.move.from, n.move.to), go(1, Math.max(n.move.from, n.move.to)));
  return {
    from,
    to,
    rise(x) {
      const k = (x - n.x) / PACE;
      const a = Math.floor(k);
      const y0 = rises.get(a) ?? 0;
      return y0 + ((rises.get(a + 1) ?? y0) - y0) * (k - a);
    },
  };
}

/**
 * PURE: a creature's mind. `step(dt)` moves it on and returns this moment in `out`: { x (the same px as
 * its x), dy, face (1 right, -1 left), frame, shown }. `play(clip, { face })` plays a clip once now (a
 * verb), over whatever it was doing; `hold(seconds)` keeps it standing. `mood({ idle, walk, still })` names
 * the clips it stands and walks in and whether it stays put (null: its own); `hide(on, clip)` sends it into
 * hiding, held on that clip's last frame, or not shown at all without one. `calm`: reduced motion. `platforms`:
 * the street's, for one that keeps to the ground (walkGround).
 */
export function createCreatureMind(n, seed = '', { calm = false, platforms = null } = {}) {
  const floor = platforms ? walkGround(n, platforms) : null;
  const rnd = seededRandom(`${seed}|${n.id}`);
  const span = (r) => r[0] + rnd() * (r[1] - r[0]);
  const lo = floor ? floor.from : n.move ? Math.min(n.move.from, n.move.to) : n.x;
  const hi = floor ? floor.to : n.move ? Math.max(n.move.from, n.move.to) : n.x;
  const start = n.flip ? -1 : 1;
  const out = { x: n.x, dy: 0, face: start, frame: n.clips.idle.from, shown: true, fade: 1 };
  let idleClip = n.clips.idle;
  let walkClip = n.clips.walk || n.clips.idle;
  let still = false;
  let hidden = false;
  let hideClip = null;
  // Neighbours made from one sheet start on different frames, so a row of penguins never breathes as one.
  let clock = rnd() * (n.clips.idle.count / n.clips.idle.fps);
  let t = 0;
  let mode = 'rest';
  let until = span([0.5, n.rest[1]]);
  let dest = n.x;
  let once = null;
  let held = 0;
  let heading = start;
  if (n.move?.kind === 'float') heading = n.move.to >= n.move.from ? start : -start;
  if (n.move?.kind === 'pass' && !calm) {
    mode = 'pass';
    out.face = n.move.to >= n.move.from ? 1 : -1;
    // Somewhere along its way when the street opens, so a train is not always at the station.
    out.x = n.move.from + (n.move.to - n.move.from) * rnd();
  }
  const settle = (next, wait) => { mode = next; until = t + wait; };
  return {
    out,
    get mode() { return once ? 'once' : mode; },
    play(name, { face = 0 } = {}) {
      const clip = n.clips[name];
      if (face) out.face = face;
      if (!clip) { held = Math.max(held, 1.5); return 0; }
      once = { clip, at: clock };
      return clip.count / clip.fps;
    },
    hold(seconds, face = 0) {
      held = Math.max(held, seconds);
      if (face) out.face = face;
    },
    mood(m) {
      idleClip = n.clips[m?.idle] || n.clips.idle;
      walkClip = n.clips[m?.walk] || n.clips.walk || n.clips.idle;
      still = m?.still === true;
      if (still && mode === 'walk') settle('rest', span(n.rest));
    },
    hide(on, name = null) {
      if (on === hidden) return;
      hidden = on;
      hideClip = on && n.clips[name] ? { clip: n.clips[name], at: clock } : null;
      once = null;
      held = 0;
      if (!on) { clock = 0; if (mode !== 'pass') settle('rest', span(n.rest)); }
    },
    step(dt) {
      const d = clamp(num(dt, 0), 0, 0.25);
      clock += d;
      if (hidden || out.fade < 1) {
        const gone = hidden && !hideClip;
        out.fade = calm ? Number(!gone) : clamp(out.fade + (gone ? -d : d) / 0.25, 0, 1);
        out.shown = out.fade > 0;
        if (hidden) {
          if (hideClip) out.frame = calm ? hideClip.clip.from + hideClip.clip.count - 1 : clipFrame(hideClip.clip, clock - hideClip.at, false);
          return out;
        }
      }
      if (once) {
        const at = clock - once.at;
        out.frame = clipFrame(once.clip, at, false);
        if (at >= once.clip.count / once.clip.fps) {
          once = null;
          clock = 0;
          settle(n.move?.kind === 'pass' && !calm ? 'pass' : 'rest', span(n.rest));
        } else return out;
      }
      if (calm) { out.frame = idleClip.from; held = 0; return out; }
      if (held > 0) {
        held -= d;
        if (n.move?.kind !== 'pass') { out.frame = clipFrame(idleClip, clock); return out; }
      }
      t += d;
      const m = n.move;
      if (m?.kind === 'pass') {
        if (mode === 'rest') {
          out.shown = false;
          if (t < until) return out;
          out.x = m.from;
          mode = 'pass';
        }
        const dir = m.to >= m.from ? 1 : -1;
        out.x += dir * m.speed * d;
        out.face = dir;
        out.shown = true;
        out.frame = clipFrame(walkClip, clock);
        if ((m.to - out.x) * dir <= 0) settle('rest', span(n.rest));
        return out;
      }
      if (m?.kind === 'float') {
        if (out.x >= hi) heading = -1;
        else if (out.x <= lo) heading = 1;
        out.x = clamp(out.x + heading * m.speed * d, lo, hi);
        out.dy = -m.rise * Math.sin(t * 0.9 + rnd.length + n.x);
        out.face = heading;
        out.frame = clipFrame(walkClip, clock);
        if (n.habits.length && t >= until) {
          once = { clip: n.clips[n.habits[Math.floor(rnd() * n.habits.length)]], at: clock };
          until = t + span(n.rest) + 2;
        }
        return out;
      }
      if (mode === 'walk') {
        const dir = Math.sign(dest - out.x) || 1;
        out.x += dir * Math.min(Math.abs(dest - out.x), m.speed * d);
        if (floor) out.dy = floor.rise(out.x);
        out.face = dir;
        out.frame = clipFrame(walkClip, clock);
        if (Math.abs(dest - out.x) < 0.5) settle('rest', span(n.rest));
        return out;
      }
      out.frame = clipFrame(idleClip, clock);
      if (t < until) return out;
      const strolls = m?.kind === 'walk' && hi - lo > 4 && !still;
      if (n.habits.length && (!strolls || rnd() < 0.45)) {
        once = { clip: n.clips[n.habits[Math.floor(rnd() * n.habits.length)]], at: clock };
        return out;
      }
      if (strolls) {
        // A good walk each time: at least a third of its pen from where it stands.
        const far = (hi - lo) / 3;
        dest = lo + rnd() * (hi - lo);
        if (Math.abs(dest - out.x) < far) dest = out.x + far <= hi && (rnd() < 0.5 || out.x - far < lo) ? out.x + far : Math.max(lo, out.x - far);
        clock = 0;
        mode = 'walk';
      } else until = t + span(n.rest);
      return out;
    },
  };
}

/** PURE: the map's field guide: everyone with a name on its streets, street by street. */
export function fieldGuide(streets) {
  const out = [];
  for (const s of streets || []) {
    const who = (s?.creatures || []).map(normaliseCreature).filter((n) => n.guide && !n.hidden).map((n) => ({ key: `${s.tsid}/${n.id}`, name: n.name, about: n.about, ...(n.friend ? { friend: true } : {}) }));
    if (who.length) out.push({ tsid: s.tsid, label: s.label || '', who });
  }
  return out;
}

// —— The view (Pixi) ——

/**
 * Builds a street's creatures into a street view (street-render.js buildStreetView's root), each among
 * its layer's decos at its own z. opts: { decoBase, available (Set of names with art), reduced, seed,
 * lights (a container over the night wash for `glow`; without one they are left out), still (hold idle's
 * first frame: a render) }. Returns { creatures: [{ n, sprite, mind }], update(dtMs, cam, night), ... }.
 */
export function createMapCreatures(street, PIXI, view, opts = {}) {
  const calm = opts.still === true || (opts.reduced ?? prefersReducedMotion());
  const seed = opts.seed ?? street?.tsid ?? 'street';
  const decoBase = opts.decoBase || 'assets/decos/groddle/';
  const available = opts.available || null;
  const containers = view?.layerContainers || [];
  const creatures = [];
  let shown = true;
  for (const raw of street?.creatures || []) {
    const n = normaliseCreature(raw);
    if (n.hidden || !n.sprite || (available && !available.has(n.sprite))) continue;
    const lc = containers.find((c) => c.label === n.layer);
    const into = n.glow ? opts.lights : lc;
    if (!into) continue;
    const anchor = n.layer === 'middleground' ? worldToScreen(street, n.x, n.y) : { x: n.x, y: n.y };
    const spr = new PIXI.Sprite(PIXI.Texture.EMPTY);
    anchorBottomCentre(spr, 'stage');
    spr.x = anchor.x;
    spr.y = anchor.y;
    spr.zIndex = n.z;
    spr.alpha = n.glow ? 0 : n.alpha;
    if (n.glow) spr.blendMode = 'add';
    if (!n.name) spr.eventMode = 'none';
    // Its place moves, so it is culled here and not with the still decos (street-render cullLayer).
    spr.ownCull = true;
    spr.mapCreature = n.id;
    into.addChild(spr);
    // Held, and given back when the street goes: a map's sheets are big, and a visitor walks through them all.
    const whole = holdTexture(`${decoBase}${n.sprite}.png`);
    const c = { n, sprite: spr, lc, whole, anchor, mind: createCreatureMind(n, seed, { calm, platforms: n.layer === 'middleground' ? street?.platforms : null }), frames: null, at: -1, k: 1, face: 1, ready: false };
    const cut = () => {
      if (spr.destroyed) return;
      const src = whole.source;
      const size = { w: src.width || whole.width, h: src.height || whole.height };
      // The boxes are the sheet's own px; the texture may count in logical ones.
      const box0 = frameBox(n, n.clips.idle.from, size);
      const cut1 = Array.from({ length: n.frames }, (_, i) => {
        const b = frameBox(n, i, size);
        const rect = (x, y, w, h) => new PIXI.Rectangle(x, y, w, h);
        return frameTexture(whole, rect(b.x, b.y, b.w, b.h), { orig: rect(0, 0, b.cw, b.ch), trim: rect(b.ox, b.oy, b.w, b.h) });
      });
      c.frames = cut1;
      c.kx = n.w / box0.cw;
      c.ky = n.h / box0.ch;
      // Clicked by its standing body, not by the whole frame's empty sides.
      spr._worldHitW = Math.max(24, Math.round(box0.w * c.kx));
      spr._worldHitH = Math.max(24, Math.round((box0.ch - box0.oy) * c.ky));
      c.ready = true;
      c.at = -1;
    };
    creatures.push(c);
    if (isLoaded(whole)) cut();
    else onLoaded(whole.source, cut);
  }

  const place = (c, cam, night) => {
    const { n, sprite: spr } = c;
    if (!c.ready || spr.destroyed) return;
    const o = c.mind.out;
    if (o.frame !== c.at && c.frames[o.frame]) { spr.texture = c.frames[o.frame]; c.at = o.frame; }
    const ox = n.glow && c.lc && n.layer !== 'middleground' ? c.lc.x || 0 : 0;
    spr.x = c.anchor.x + (o.x - n.x) + ox;
    spr.y = c.anchor.y + o.dy;
    spr.scale.set(c.kx * o.face, c.ky);
    if (n.glow) spr.alpha = n.alpha * night;
    else if (n.shy) spr.alpha = n.alpha * o.fade;
    let on = shown && o.shown && (!n.glow || night > 0.01);
    if (on && cam) {
      const x = spr.x + (n.glow ? 0 : c.lc.x || 0);
      const y = spr.y + (n.glow ? 0 : c.lc.y || 0);
      on = x + n.w > cam.x - 64 && x - n.w < cam.x + cam.w + 64 && y + 64 > cam.y && y - n.h < cam.y + (cam.viewH || cam.h) + 64;
    }
    if (spr.visible !== on) spr.visible = on;
  };

  return {
    creatures,
    /** Move everyone on by dtMs. `night` 0..1: how much of the lamps shows. */
    update(dtMs, cam = null, night = 0) {
      const dt = Math.max(0, Math.min(0.1, (Number(dtMs) || 0) / 1000));
      for (let i = 0; i < creatures.length; i += 1) {
        creatures[i].mind.step(dt);
        place(creatures[i], cam, night);
      }
    },
    /** Everyone standing on their first frame, at their own spot (the render page). */
    stand(night = 0) {
      for (const c of creatures) place(c, null, night);
    },
    pending() {
      return creatures.filter((c) => !isLoaded(c.whole) && !isFailed(c.whole)).length;
    },
    setVisible(on) {
      shown = Boolean(on);
      for (const c of creatures) if (!shown && !c.sprite.destroyed) c.sprite.visible = false;
    },
    stats() {
      return { creatures: creatures.length, ready: creatures.filter((c) => c.ready).length, shown: creatures.filter((c) => c.sprite.visible).length, calm };
    },
    destroy() {
      for (const c of creatures) {
        if (!c.sprite.destroyed) c.sprite.destroy();
        for (const t of c.frames || []) if (!t.destroyed) t.destroy(false);
        c.frames = null;
        c.ready = false;
        releaseTexture(c.whole);
      }
      creatures.length = 0;
    },
  };
}
