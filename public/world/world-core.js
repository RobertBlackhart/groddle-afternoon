/**
 * The World routes viewer's pure rules (ours, Austin 2026-12-18): search, the shortest route and a
 * random walk over public/world/data.json (tools/world-map/build.mjs). No DOM; world.js draws.
 *
 * Roads are the streets' own signposts and doors, one way as the street sets them. A route is the
 * fewest streets walked, as the game's Map finds one (js/street-graph.js findRoute): a door that
 * needs a key only when nothing else gets there, and with the subway a ride costs two streets (down
 * the stairs and up the far ones) plus one a stop, and is taken only when it beats the walk
 * (js/street-graph.js SUBWAY_BOARD_STREETS, #785).
 */

/** What a ride costs a route besides its stops (js/street-graph.js SUBWAY_BOARD_STREETS). */
export const BOARD_STREETS = 2;
/** A door that needs a key: so dear a route takes one only when nothing else gets there. */
const KEY_COST = 10000;

/** Street flags (tools/world-map/build.mjs FLAG). */
export const FLAG = Object.freeze({ closed: 1, starter: 2, station: 4, offMap: 8, page: 16 });

/** Lower case, accents and punctuation folded, for search (as the Encyclopedia's map.js folds). */
export const fold = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * The streets whose names hold every word of `query`: exact names first, then names that start
 * with it, then a word that starts with its first word, then the rest, shorter names first.
 * Returns street indexes.
 */
export function findStreets(data, query, limit = 8) {
  const words = fold(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const q = words.join(' ');
  const out = [];
  for (const [i, row] of data.streets.entries()) {
    const f = fold(row[1]);
    if (!words.every((w) => f.includes(w))) continue;
    const rank = (f === q ? 0 : f.startsWith(q) ? 1 : f.split(' ').some((x) => x.startsWith(words[0])) ? 2 : 3) * 1000 + f.length;
    out.push([rank, i]);
  }
  out.sort((a, b) => a[0] - b[0] || data.streets[a[1]][1].localeCompare(data.streets[b[1]][1]) || a[1] - b[1]);
  return out.slice(0, limit).map((x) => x[1]);
}

/**
 * The graph the walks use: `out[i]` the streets street i leads to, `keyed` the doors that need a
 * key ("i>j"), and the subway: `platforms` its stations' platform streets in the order the train
 * runs, `stops(a, b)` the fewest stops between two of them either way round the loop.
 */
export function worldGraph(data) {
  const out = data.roads.map((list) => list.slice());
  const keyed = new Set((data.keyed || []).map(([a, b]) => `${a}>${b}`));
  const platforms = (data.subway?.stations || []).map((s) => s.street).filter((s) => Number.isInteger(s));
  const at = new Map(platforms.map((s, i) => [s, i]));
  const stops = (a, b) => {
    if (!at.has(a) || !at.has(b)) return Infinity;
    const d = (at.get(b) - at.get(a) + platforms.length) % platforms.length;
    return Math.min(d, platforms.length - d);
  };
  return { out, keyed, platforms, stops, size: out.length };
}

/**
 * The shortest route from street `from` to street `to` (indexes): { path, ride, walked, stops,
 * keys } or null. `ride[k]` is true when the hop into path[k] is a subway ride. `walked` counts the
 * streets walked into (rides not), `stops` the subway stops, `keys` the key doors it goes through.
 * Dijkstra over small integer costs; a tie keeps the walk and the lower street index.
 */
export function findRoute(graph, from, to, { subway = false } = {}) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= graph.size || to >= graph.size) return null;
  if (from === to) return { path: [from], ride: [false], walked: 0, stops: 0, keys: 0 };
  const n = graph.size;
  const cost = new Float64Array(n).fill(Infinity);
  const rides = new Int32Array(n);
  const back = new Int32Array(n).fill(-1);
  const byRide = new Uint8Array(n);
  const done = new Uint8Array(n);
  cost[from] = 0;
  // A binary heap of [cost, rides, street].
  const heap = [[0, 0, from]];
  const less = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  const push = (x) => {
    heap.push(x);
    for (let i = heap.length - 1; i > 0;) {
      const p = (i - 1) >> 1;
      if (less(heap[i], heap[p]) >= 0) break;
      [heap[i], heap[p]] = [heap[p], heap[i]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && less(heap[l], heap[m]) < 0) m = l;
        if (r < heap.length && less(heap[r], heap[m]) < 0) m = r;
        if (m === i) break;
        [heap[i], heap[m]] = [heap[m], heap[i]];
        i = m;
      }
    }
    return top;
  };
  const relax = (a, b, c, ride) => {
    const nc = cost[a] + c;
    const nr = rides[a] + (ride ? 1 : 0);
    if (nc < cost[b] || (nc === cost[b] && nr < rides[b])) {
      cost[b] = nc; rides[b] = nr; back[b] = a; byRide[b] = ride ? 1 : 0;
      push([nc, nr, b]);
    }
  };
  const onLine = subway ? new Set(graph.platforms) : null;
  while (heap.length) {
    const [c, , a] = pop();
    if (done[a] || c > cost[a]) continue;
    done[a] = 1;
    if (a === to) break;
    for (const b of graph.out[a]) relax(a, b, graph.keyed.has(`${a}>${b}`) ? KEY_COST + 1 : 1, false);
    if (onLine?.has(a)) for (const b of graph.platforms) if (b !== a) relax(a, b, BOARD_STREETS + graph.stops(a, b), true);
  }
  if (!Number.isFinite(cost[to])) return null;
  const path = [];
  const ride = [];
  for (let at = to; at !== -1; at = back[at]) { path.unshift(at); ride.unshift(Boolean(byRide[at])); }
  let walked = 0; let stops = 0; let keys = 0;
  for (let k = 1; k < path.length; k++) {
    if (ride[k]) stops += graph.stops(path[k - 1], path[k]);
    else {
      walked += 1;
      if (graph.keyed.has(`${path[k - 1]}>${path[k]}`)) keys += 1;
    }
  }
  return { path, ride, walked, stops, keys };
}

/** A small seeded random (mulberry32), so a test can replay a walk. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A wander of up to `steps` streets from `start`: each step a road out of the street, never one
 * just walked (unless it is the only way on), new streets first, and a road into another region
 * taken when there is one about a third of the time, so a walk sees a little of Ur. No key doors.
 * `regionOf(i)` names a street's region. Returns the street indexes walked, `start` first.
 */
export function randomWalk(graph, start, steps, { rnd = Math.random, regionOf = () => 0 } = {}) {
  const path = [start];
  const seen = new Set([start]);
  let at = start;
  for (let k = 0; k < steps; k++) {
    const ways = graph.out[at].filter((b) => !graph.keyed.has(`${at}>${b}`));
    if (!ways.length) break;
    const fresh = ways.filter((b) => !seen.has(b));
    const pool = fresh.length ? fresh : ways.filter((b) => b !== path[path.length - 2]);
    const list = pool.length ? pool : ways;
    const away = list.filter((b) => regionOf(b) !== regionOf(at));
    const pick = away.length && rnd() < 0.34 ? away : list;
    at = pick[Math.floor(rnd() * pick.length)];
    path.push(at);
    seen.add(at);
  }
  return path;
}

/** A count in words a player reads ("1 street", "12 streets"). */
export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
