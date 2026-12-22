/**
 * The built-in things of a Firebog Bottletree apartment as its owner set them (#1715, ideas I726, I517, I580;
 * ours: Glitch's apartments had no Decorate): the way out (the exit door, or the ladder up to a ceiling hatch),
 * where the exit door stands, where the stock light switch is and where the stock lanterns hang.
 *
 * Kept with the apartment's room as `bogFixtures[layout] = { exit, door: { pod, x }, switch: { pod, x, y },
 * lights: { <lantern id>: { pod, x } } }`, each only when it is not the layout's own (world px). A save without
 * it, or with a value that makes no sense, shows the layout exactly as drawn (js/bog-apartment.js). They are
 * places, never items: nothing here is owned, picked up, sold or packed.
 *
 * - The door stands on a pod's level floor, whole, clear of the ladder, the stock shelf and the pod frames drawn over it.
 * - The switch is on a pod's wall, clear of the door, the ladder and the stock shelf.
 * - A lantern hangs from a pod's ceiling, clear of the ladder's hole.
 * - The ladder out is the layout's own ladder carried on up to a hatch in the ceiling of its top pod.
 * - You arrive in front of the door, or at the ladder's foot, on that pod's floor.
 *
 * PURE (no Pixi, no DOM): `spec` is a layout as bog-apartment.js serves it, `frameRow(pod, y)` its bogPodFrameRow.
 * The site keeps the same limits (groddle-afternoon-site src/ApartmentFixtures.php, fixtureLimits).
 */

export const FIXTURE_EXITS = Object.freeze(['door', 'ladder']);

/** Player words for them (no em or en dashes). */
export const FIXTURE_TEXT = Object.freeze({
  exitLabel: 'Way out',
  door: 'Door',
  ladder: 'Ladder',
  doorTip: 'Leave by a door you can drag to another spot (free).',
  ladderTip: 'Leave by the ladder, up through a hatch in the ceiling (free).',
  putBack: 'Put all back',
  putBackTip: 'Put the door, light switch and lanterns back where they started.',
  putOneBack: 'Put it back',
  putOneBackTip: 'Put this back where it started.',
  putOneBackOff: 'It is already where it started.',
  hint: 'Built in. Drag it to another spot.',
  names: Object.freeze({ door: 'Exit Door', switch: 'Light Switch', light: 'Lantern' }),
  choseDoor: 'Your apartment now has a door out.',
  choseLadder: 'Your apartment now has a ladder out.',
  allBack: 'The built-in things are back where they started.',
  allHome: 'The built-in things are already where they started.',
  inTheWay: (label) => `The ${label} is in the way. Move it first.`,
  noRoom: 'It does not fit there.',
  noDoorRoom: 'There is no clear spot for a door. Move some furniture off the floor line first.',
});

/** The ladder's half width, and how far under the hatch its top rung is (Open Loft's). */
const LADDER_HALF = 29;
const HATCH = Object.freeze({ sprite: 'ladder_int_hole_cover', w: 120, h: 54, under: 6, rung: 106 });
/** The plate of the light switch (half width and half height). */
const PLATE = Object.freeze({ x: 14, y: 22 });
/** A lantern may hang this far down a pod's rounded corner. */
const CORNER_DROP = 26;

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const isRow = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const podOf = (spec, id) => spec.pods.find((p) => p.id === id) || null;

/* ------------------------------------------------------------------ where each may go */

/** Take `cut` ([from, to]) out of `spans`. */
function without(spans, cut) {
  return spans.flatMap(([a, b]) => (cut[1] <= a || cut[0] >= b ? [[a, b]] : [[a, cut[0]], [cut[1], b]].filter(([x, y]) => y >= x)));
}

/** The nearest x in `spans` to `x` (whole px), or null when there is none. */
function nearest(spans, x) {
  let best = null;
  for (const [a, b] of spans) {
    const lo = Math.ceil(a);
    const hi = Math.floor(b);
    if (lo > hi) continue;
    const at = Math.max(lo, Math.min(hi, Math.round(x)));
    if (best == null || Math.abs(at - x) < Math.abs(best - x)) best = at;
  }
  return best;
}

/** Where something `half` px wide each way shows whole in `pod` from row y1 to y2: inside its frame's opening, clear of the other pods' frames. */
function openSpans(spec, pod, y1, y2, half, frameRow) {
  let spans = [[pod.inner.x + half, pod.inner.x + pod.inner.w - half]];
  for (let y = Math.round(y1); y <= y2; y += 3) {
    const mine = frameRow(pod, y);
    if (mine) {
      if (!mine.opening) return [];
      spans = without(without(spans, [-Infinity, mine.opening[0] + half]), [mine.opening[1] - half, Infinity]);
    }
    for (const other of spec.pods) {
      const row = other === pod ? null : frameRow(other, y);
      if (!row) continue;
      const solid = row.opening ? [[row.outer[0], row.opening[0]], [row.opening[1], row.outer[1]]] : [row.outer];
      for (const [a, b] of solid) spans = without(spans, [a - half, b + half]);
    }
  }
  return spans;
}

/** The ladders passing pod `pod` between rows y1 and y2, as spans to keep `half` px clear of. */
function ladderCuts(spec, pod, y1, y2, half) {
  return spec.ladders
    .filter((l) => l.x > pod.inner.x && l.x < pod.inner.x + pod.inner.w && l.yTop <= y2 && l.yBot >= y1)
    .map((l) => [l.x - LADDER_HALF - 4 - half, l.x + LADDER_HALF + 4 + half]);
}

/** The pod's stock wall shelves between rows y1 and y2, as spans to keep `half` px clear of (things stand on them). */
function shelfCuts(pod, y1, y2, half) {
  return (pod.decor || [])
    .filter((d) => d.sprite === 'wall_shelf1' && d.y > y1 && d.y - d.h < y2)
    .map((d) => [d.x - d.w / 2 - half, d.x + d.w / 2 + half]);
}

/** The level walk line of a pod's floor. */
function floorOf(spec, pod) {
  const mid = pod.inner.x + pod.inner.w / 2;
  const lines = spec.floors.filter((f) => f.y1 === f.y2 && f.y1 === pod.floorY && f.x2 > pod.inner.x && f.x1 < pod.inner.x + pod.inner.w);
  return lines.find((f) => f.x1 <= mid && f.x2 >= mid) || lines[0] || null;
}

/** The layout's exit door art and how high over the walk line its foot is drawn. */
function doorArt(spec) {
  const d = spec.door.ceilingExit ? spec.otherDoor : spec.door;
  const pod = podOf(spec, d.podId) || spec.pods.find((p) => p.floorY === spec.floorY && d.x >= p.inner.x && d.x <= p.inner.x + p.inner.w);
  return { sprite: d.sprite, w: d.w, h: d.h, sink: spec.floorY - d.y, home: { pod: pod.id, x: d.x } };
}

function doorSpans(spec, pod, frameRow) {
  const art = doorArt(spec);
  const floor = floorOf(spec, pod);
  if (!floor) return [];
  const foot = pod.floorY - art.sink;
  if (foot - art.h < pod.inner.y) return [];
  const half = art.w / 2;
  let spans = openSpans(spec, pod, foot - art.h, foot, half, frameRow);
  spans = without(without(spans, [-Infinity, floor.x1 + half]), [floor.x2 - half, Infinity]);
  // Clear of the ladder and of its hole in the floor, whichever way out is chosen.
  for (const cut of [...ladderCuts(spec, pod, pod.floorY - 4, pod.floorY + 4, half), ...shelfCuts(pod, foot - art.h, foot, half)]) spans = without(spans, cut);
  return spans;
}

/** The rows the switch's middle may have: in reach, and whole over the floor's back edge. */
function switchRows(pod) {
  return [Math.max(pod.inner.y + 44, pod.floorY - 200), pod.floorY - 80];
}

function switchSpans(spec, pod, y, frameRow, door = null) {
  let spans = openSpans(spec, pod, y - PLATE.y, y + PLATE.y, PLATE.x, frameRow);
  for (const cut of [...ladderCuts(spec, pod, y - PLATE.y, y + PLATE.y, PLATE.x), ...shelfCuts(pod, y - PLATE.y, y + PLATE.y, PLATE.x)]) spans = without(spans, cut);
  if (door && !door.ceilingExit && y + PLATE.y > door.y - door.h && y - PLATE.y < door.y) spans = without(spans, [door.x - door.w / 2 - PLATE.x - 4, door.x + door.w / 2 + PLATE.x + 4]);
  return spans;
}

/** How far a pod's rounded corner brings its ceiling down at x. */
function cornerDrop(pod, x) {
  const { x: left, w, r } = pod.inner;
  const into = Math.min(x - left, left + w - x);
  if (into >= r) return 0;
  const off = r - Math.max(0, into);
  return r - Math.sqrt(Math.max(0, r * r - off * off));
}

function lampSpans(spec, pod, lamp, frameRow) {
  const half = lamp.w / 2 + 2;
  let inset = 0;
  while (inset < pod.inner.r && cornerDrop(pod, pod.inner.x + inset) > CORNER_DROP) inset += 1;
  const spans = openSpans(spec, pod, pod.inner.y + 12, pod.inner.y + lamp.h, half, frameRow);
  let out = without(without(spans, [-Infinity, pod.inner.x + inset]), [pod.inner.x + pod.inner.w - inset, Infinity]);
  for (const cut of ladderCuts(spec, pod, pod.inner.y, pod.inner.y + lamp.h, half + 8)) out = without(out, cut);
  return out;
}

/* ------------------------------------------------------------------ the layout as set */

/** 'door' or 'ladder': the way out saved, else the layout's own. */
export function exitOf(spec, saved) {
  if (FIXTURE_EXITS.includes(saved?.exit)) return saved.exit;
  return spec.door.ceilingExit ? 'ladder' : 'door';
}

function doorAt(spec, spot, frameRow) {
  const art = doorArt(spec);
  const want = isRow(spot) && podOf(spec, spot.pod) && num(spot.x) != null ? spot : null;
  let pod = podOf(spec, want?.pod || art.home.pod);
  let x = want ? nearest(doorSpans(spec, pod, frameRow), want.x) : art.home.x;
  if (x == null) {
    pod = podOf(spec, art.home.pod);
    x = art.home.x;
  }
  return { sprite: art.sprite, x, y: pod.floorY - art.sink, w: art.w, h: art.h, podId: pod.id, floorY: pod.floorY };
}

/** The ladder that goes on up to the ceiling: the one down to the root cellar, and the top pod it stands in. */
function exitLadder(spec) {
  const ladder = spec.ladders.find((l) => l.x === spec.cellarLadderX) || spec.ladders[0];
  const pod = spec.pods
    .filter((p) => ladder.x > p.inner.x && ladder.x < p.inner.x + p.inner.w)
    .sort((a, b) => a.floorY - b.floorY)[0];
  return { ladder, pod };
}

const rung = (sprite, x, y, h) => ({ sprite, x, y, w: 58, h });

/** `spec` with the other way out than its own: its ladder up to a hatch, or an exit door and the ladder ending at the floor. */
function swapExit(spec, exit, spot, frameRow) {
  const { ladder, pod } = exitLadder(spec);
  const ceilY = pod.inner.y;
  const up = exit === 'ladder';
  let segments;
  if (up) {
    // A long and a short length of ladder, fitted from the top of its own art up to the hatch.
    const top = Math.min(...ladder.segments.map((s) => s.y - s.h));
    const tall = top + 6 - (ceilY - 14);
    const short = Math.round(tall / 3);
    segments = [rung('ladder_interior_2steps', ladder.x, ceilY - 14 + short, short + 4), rung('ladder_interior_4steps', ladder.x, top + 6, tall - short + 4), ...ladder.segments];
  } else {
    segments = [rung('ladder_interior_2steps', ladder.x, pod.floorY + 26, 78), ...ladder.segments.filter((s) => s.y - s.h >= pod.floorY)];
  }
  const next = { ...ladder, yTop: up ? ceilY + HATCH.rung : pod.floorY, segments };
  const gap = [ladder.x - 50, ladder.x + 50];
  // The ceiling opens where the ladder goes through it, and is whole where it does not.
  const ceilings = up
    ? spec.ceilings.flatMap((c) => (c.y1 === ceilY && c.y2 === ceilY && c.x1 < gap[1] && c.x2 > gap[0]
      ? without([[c.x1, c.x2]], gap).map(([x1, x2], i) => ({ ...c, id: `${c.id}-${i ? 'r' : 'l'}`, x1, x2 }))
      : [c]))
    : [...spec.ceilings, { id: 'bog-exit-ceil', x1: gap[0], y1: ceilY, x2: gap[1], y2: ceilY, pc_perm: 1, item_perm: 0 }];
  // The hatch's Exit sign, whole beside the pod's rounded corner.
  const { x: left, w, r } = pod.inner;
  const corner = r - Math.sqrt(r * r - (r - 14) * (r - 14));
  const signX = Math.min(0, Math.round(left + w - corner - 4 - (ladder.x + 34)));
  const door = up
    ? { sprite: HATCH.sprite, x: ladder.x, y: ceilY + HATCH.under, w: HATCH.w, h: HATCH.h, ceilingExit: true, signX, podId: pod.id, floorY: pod.floorY }
    : doorAt(spec, spot, frameRow);
  const floor = floorOf(spec, pod);
  const beside = ladder.x - 75 >= floor.x1 ? ladder.x - 75 : ladder.x + 75;
  return {
    ...spec,
    ladders: spec.ladders.map((l) => (l === ladder ? next : l)),
    ceilings,
    door,
    arriveX: up ? beside : door.x,
    arriveY: up ? pod.floorY : door.floorY,
  };
}

/**
 * The layout as its owner set it: `spec` with the way out, door, switch and lanterns `saved` names, and where you
 * arrive (`arriveX`, `arriveY`). With nothing saved, `spec` itself. A place that no longer fits goes to the
 * nearest one that does, in the same pod.
 */
export function fixtureSpec(spec, saved, frameRow) {
  if (!isRow(saved)) return spec;
  const own = spec.door.ceilingExit ? 'ladder' : 'door';
  const exit = exitOf(spec, saved);
  let out = spec;
  if (exit !== own) out = swapExit(spec, exit, saved.door, frameRow);
  else if (exit === 'door' && isRow(saved.door)) {
    const door = doorAt(spec, saved.door, frameRow);
    out = { ...spec, door, arriveX: door.x, arriveY: door.floorY };
  }
  // The switch: where it was put, else its own place, moved beside the door when the door stands there now.
  const S = spec.wallSwitch;
  const put = isRow(saved.switch) && podOf(spec, saved.switch.pod) && num(saved.switch.x) != null && num(saved.switch.y) != null ? saved.switch : null;
  if (put || out !== spec) {
    const pod = podOf(spec, put?.pod) || podAt(spec, S.x, S.y);
    const rows = switchRows(pod);
    const y = put ? Math.round(Math.max(rows[0], Math.min(rows[1], put.y))) : S.y;
    const x = nearest(switchSpans(out, pod, y, frameRow, out.door), put ? put.x : S.x);
    if (x != null && (x !== S.x || y !== S.y)) out = { ...out, wallSwitch: { ...S, x, y } };
  }
  if (isRow(saved.lights)) {
    const lanterns = out.lanterns.map((l) => lampAt(out, l, saved.lights[l.id], frameRow));
    if (lanterns.some((l, i) => l !== out.lanterns[i])) out = { ...out, lanterns };
  }
  return out;
}

/** Lantern `l` hung at `spot` ({ pod, x }): as far under that ceiling as it hangs under its own. */
function lampAt(spec, l, spot, frameRow) {
  if (!l.sprite || !isRow(spot) || num(spot.x) == null) return l;
  const pod = podOf(spec, spot.pod);
  const home = podOf(spec, l.id);
  if (!pod || !home) return l;
  const x = nearest(lampSpans(spec, pod, l, frameRow), spot.x);
  if (x == null || (x === l.x && pod === home)) return l;
  const y = Math.round(pod.inner.y + cornerDrop(pod, x) + (l.y - home.inner.y));
  return { ...l, x, y, bulbY: y + (l.bulbY - l.y), podId: pod.id };
}

/** The pod holding world point (x, y), else the nearest one. */
export function podAt(spec, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of spec.pods) {
    const dx = Math.max(p.inner.x - x, 0, x - p.inner.x - p.inner.w);
    const dy = Math.max(p.inner.y - y, 0, y - p.inner.y - p.inner.h);
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

/** The pod a lantern hangs in now (its own until it is moved). */
export const lampPod = (l) => l.podId || l.id;

/* ------------------------------------------------------------------ moving them */

/**
 * The built-in things to take hold of: [{ key: 'door' | 'switch' | 'light:<id>', x, y, w, h }] (world boxes),
 * the front one first. The ladder and a lantern that is only a glow stay where they are.
 */
export function fixtureBoxes(spec, { hiddenLights = [], noSwitch = false } = {}) {
  const out = [];
  if (!noSwitch) out.push({ key: 'switch', x: spec.wallSwitch.x - PLATE.x, y: spec.wallSwitch.y - PLATE.y, w: PLATE.x * 2, h: PLATE.y * 2 });
  for (const l of spec.lanterns) if (l.sprite && !hiddenLights.includes(l.id)) out.push({ key: `light:${l.id}`, x: l.x - l.w / 2, y: l.y - l.h / 2, w: l.w, h: l.h });
  const D = spec.door;
  if (!D.ceilingExit) out.push({ key: 'door', x: D.x - D.w / 2, y: D.y - D.h, w: D.w, h: D.h });
  return out;
}

/**
 * `saved` with built-in `key` let go with its middle at world (x, y): it takes the nearest place there it may
 * have in the pod under it. Null when that pod has none. `spec` is the layout's own, not yet set.
 */
export function dropFixture(spec, saved, key, x, y, frameRow) {
  const now = fixtureSpec(spec, saved, frameRow);
  const pod = podAt(spec, x, y);
  const next = { ...(isRow(saved) ? saved : {}) };
  if (key === 'door') {
    const at = now.door.ceilingExit ? null : nearest(doorSpans(spec, pod, frameRow), x);
    if (at == null) return null;
    next.door = { pod: pod.id, x: at };
  } else if (key === 'switch') {
    const rows = switchRows(pod);
    const sy = Math.round(Math.max(rows[0], Math.min(rows[1], y)));
    const at = nearest(switchSpans(now, pod, sy, frameRow, now.door), x);
    if (at == null) return null;
    next.switch = { pod: pod.id, x: at, y: sy };
  } else {
    const id = String(key).replace(/^light:/, '');
    const lamp = spec.lanterns.find((l) => l.id === id && l.sprite);
    if (!lamp) return null;
    // Clear of the other lanterns too.
    let spans = lampSpans(now, pod, lamp, frameRow);
    for (const o of now.lanterns) if (o.id !== id && o.sprite && lampPod(o) === pod.id) spans = without(spans, [o.x - lamp.w - 4, o.x + lamp.w + 4]);
    const at = nearest(spans, x);
    if (at == null) return null;
    next.lights = { ...(isRow(next.lights) ? next.lights : {}), [id]: { pod: pod.id, x: at } };
  }
  return cleanLayoutFixtures(spec, next, frameRow) || {};
}

/** The door places to try for a door put in at `spec`'s saved place, nearest first (every 4 px, that pod's before the others'). */
export function doorSpots(spec, saved, frameRow) {
  const from = doorAt(spec, saved?.door, frameRow);
  const pods = [podOf(spec, from.podId), ...spec.pods.filter((p) => p.id !== from.podId)];
  return pods.flatMap((pod) => {
    const xs = [];
    for (const [a, b] of doorSpans(spec, pod, frameRow)) for (let x = Math.ceil(a); x <= b; x += 4) xs.push(x);
    if (pod.id === from.podId) xs.push(from.x);
    return xs.sort((a, b) => Math.abs(a - from.x) - Math.abs(b - from.x)).map((x) => ({ pod: pod.id, x }));
  });
}

/* ------------------------------------------------------------------ what is kept */

/** One layout's saved row cleaned: only what differs from the layout as drawn, each in a place it may have; null for none. */
export function cleanLayoutFixtures(spec, raw, frameRow) {
  if (!isRow(raw)) return null;
  const out = {};
  const own = spec.door.ceilingExit ? 'ladder' : 'door';
  if (FIXTURE_EXITS.includes(raw.exit) && raw.exit !== own) out.exit = raw.exit;
  const home = doorArt(spec).home;
  if (isRow(raw.door) && podOf(spec, raw.door.pod) && num(raw.door.x) != null) {
    const d = doorAt(spec, raw.door, frameRow);
    if (d.podId !== home.pod || d.x !== home.x) out.door = { pod: d.podId, x: d.x };
  }
  if (isRow(raw.switch) && podOf(spec, raw.switch.pod) && num(raw.switch.x) != null && num(raw.switch.y) != null) {
    const pod = podOf(spec, raw.switch.pod);
    const rows = switchRows(pod);
    const y = Math.round(Math.max(rows[0], Math.min(rows[1], raw.switch.y)));
    const x = nearest(switchSpans(spec, pod, y, frameRow), raw.switch.x);
    if (x != null && (x !== spec.wallSwitch.x || y !== spec.wallSwitch.y)) out.switch = { pod: pod.id, x, y };
  }
  if (isRow(raw.lights)) {
    const lights = {};
    for (const l of spec.lanterns) {
      const at = lampAt(spec, l, raw.lights[l.id], frameRow);
      if (at !== l) lights[l.id] = { pod: lampPod(at), x: at.x };
    }
    if (Object.keys(lights).length) out.lights = lights;
  }
  return Object.keys(out).length ? out : null;
}

/** The outer limits the site clamps to: per pod where a door, switch and lantern may be ([from, to], the switch's rows too), and the lanterns. */
export function fixtureLimits(spec, frameRow) {
  const ends = (spans) => (spans.length ? [Math.ceil(Math.min(...spans.map((s) => s[0]))), Math.floor(Math.max(...spans.map((s) => s[1])))] : null);
  const lamp = spec.lanterns.find((l) => l.sprite);
  return {
    lights: spec.lanterns.filter((l) => l.sprite).map((l) => l.id),
    pods: Object.fromEntries(spec.pods.map((pod) => {
      const [y1, y2] = switchRows(pod);
      const at = [];
      for (let y = y1; y <= y2; y += 1) at.push(...switchSpans(spec, pod, y, frameRow));
      return [pod.id, { door: ends(doorSpans(spec, pod, frameRow)), switch: [...ends(at), y1, y2], light: ends(lampSpans(spec, pod, lamp, frameRow)) }];
    })),
  };
}
