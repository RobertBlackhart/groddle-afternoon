/**
 * COPIES OF THE GAME'S OWN STREETS IN A COMMUNITY MAP (Austin 2026-12-23, of The AFLC Depot: "just a community map,
 * but it is reusing real parts of the world, so that when people play the community map, they're seeing the kind of
 * the fusion of what it will look like if this map was ever adopted in the real game", and "that will make the map
 * builder feature a much powerful tool ... for anyone who wants to make a modification suggestion").
 *
 * A map never touches the real street. It holds a copy, whose `source` names the street it is a copy of, "(fork of
 * GM413RQ6LRG9N)", as every fork always has. From that alone this file works out what the maker did to it:
 *
 *   originalOf(street)                   the tsid of the street it is a copy of, or ''
 *   streetChanges(original, copy, opts)  what was added, moved and taken away, thing by thing
 *   applyChanges(original, changes)      the real street with those changes on it (adopting a suggestion)
 *   changesWords(changes)                the same in a few plain words (the map maker, a map's own page)
 *
 * Things are matched by what they are and where they stand, never by id: a fork numbers its scenery afresh.
 * A copy leaves out the signs and doors that lead out of the map, so a missing one is `left` out, not taken away.
 *
 * Pure: no DOM, no Pixi, no fetch.
 */
const list = (v) => (Array.isArray(v) ? v : []);
const clone = (v) => JSON.parse(JSON.stringify(v));
const R = (v) => Math.round(Number(v) || 0);

/** PURE: a tsid the way the street files are named: signs write LM413..., the files GM413.... */
export const plainTsid = (tsid) => String(tsid || '').replace(/^L/, 'G');

/** PURE: the street this one is a copy of, or ''. */
export const originalOf = (street) => plainTsid(/\(fork of ([GL][0-9A-Z]{5,24})\)/.exec(String(street?.source || ''))?.[1]);

/** What makes a thing the same thing, kind by kind. */
const SAME = {
  scenery: (d) => [d.sprite, R(d.x), R(d.y), R(d.w), R(d.h), R(d.r), Boolean(d.flip), Boolean(d.hidden), d.signText || ''].join('|'),
  lines: (p) => [R(p.x1), R(p.y1), R(p.x2), R(p.y2), String(p.pc_perm ?? -1)].join('|'),
  walls: (b) => [R(b.x), R(b.y), R(b.h), String(b.pc_perm)].join('|'),
  ladders: (l) => [R(l.x), R(l.y), R(l.h)].join('|'),
  signposts: (p) => [R(p.x), R(p.y)].join('|'),
  doors: (d) => [R(d.x), R(d.y)].join('|'),
};
const LISTS = { lines: 'platforms', walls: 'barriers', ladders: 'ladders', signposts: 'signposts', doors: 'doors' };
/** What only a community map has: all of it is the maker's. */
const OURS = { creatures: 'creatures', gadgets: 'gadgets', effects: 'emitters' };
/** A street's own words and settings that a change may be about. Its music is the map's to pick, but it counts. */
const SETTINGS = ['musicFile', 'gradient', 'rumble', 'shrine', 'bounds'];

/** Two lists, matched thing for thing: what is only in the first (gone), and only in the second (come). */
function match(before, after, key) {
  const left = new Map();
  for (const x of before) { const k = key(x); left.set(k, [...(left.get(k) || []), x]); }
  const come = [];
  for (const x of after) { const l = left.get(key(x)); if (l?.length) l.shift(); else come.push(x); }
  return { gone: [...left.values()].flat(), come };
}

/**
 * PURE: what a copy has that its street does not, and the other way about.
 * opts.gaps: art names nothing draws (missing-decos.json `missing`), which a copy leaves out and nobody can see.
 * { street, label, add: {kind: [..]}, move: {scenery: [{layer, from, to}]}, remove: {kind: [..]}, set: {field: value}, left: {signposts, doors} }
 */
export function streetChanges(original, copy, { gaps = [] } = {}) {
  const add = {};
  const remove = {};
  const move = {};
  const put = (o, k, v) => { if (v.length) o[k] = v; };
  const unseen = new Set(gaps);
  const flat = (s) => list(s?.layers).flatMap((l) => list(l.decos).filter((d) => !unseen.has(d.sprite)).map((d) => ({ layer: l.id, ...clone(d) })));
  const s = match(flat(original), flat(copy), (d) => `${d.layer}|${SAME.scenery(d)}`);
  // The same piece on the same layer, somewhere else or another size: it moved. The nearest pair first.
  const moved = [];
  const pairs = s.gone.flatMap((from) => s.come.filter((to) => to.layer === from.layer && to.sprite === from.sprite).map((to) => ({ from, to, d: Math.hypot(to.x - from.x, to.y - from.y) }))).sort((a, b) => a.d - b.d);
  const used = new Set();
  for (const { from, to } of pairs) {
    if (used.has(from) || used.has(to)) continue;
    used.add(from).add(to);
    moved.push({ layer: from.layer, from, to });
  }
  put(add, 'scenery', s.come.filter((d) => !used.has(d)));
  put(remove, 'scenery', s.gone.filter((d) => !used.has(d)));
  put(move, 'scenery', moved);
  const left = { signposts: 0, doors: 0 };
  // A few of the original lines are a point, or lie outside the street: nobody can stand on those, so they are nothing to miss.
  const { l = -Infinity, r = Infinity } = original?.bounds || {};
  const real = { lines: (p) => Math.abs(p.x2 - p.x1) >= 1 && Math.max(p.x1, p.x2) > l && Math.min(p.x1, p.x2) < r };
  for (const [kind, name] of Object.entries(LISTS)) {
    const m = match(list(original?.[name]).filter(real[kind] || Boolean).map(clone), list(copy?.[name]).filter(real[kind] || Boolean).map(clone), SAME[kind]);
    put(add, kind, m.come);
    if (kind in left) left[kind] = m.gone.length;
    else put(remove, kind, m.gone);
  }
  for (const [kind, name] of Object.entries(OURS)) put(add, kind, list(copy?.[name]).map(clone));
  const set = {};
  for (const k of SETTINGS) if (copy?.[k] !== undefined && original?.[k] !== undefined && JSON.stringify(copy[k]) !== JSON.stringify(original[k])) set[k] = clone(copy[k]);
  for (const k of ['rumble', 'shrine']) if (copy?.[k] !== undefined && original?.[k] === undefined) set[k] = clone(copy[k]);
  return { street: plainTsid(original?.tsid), label: String(original?.label || ''), add, move, remove, set, left };
}

const count = (o) => Object.values(o || {}).reduce((n, l) => n + l.length, 0);
/** PURE: how many things a set of changes is about. */
export const changeCount = (c) => count(c?.add) + count(c?.move) + count(c?.remove) + Object.keys(c?.set || {}).length;

/** PURE: the real street with the changes on it. Its own things keep their ids; what is added takes new ones. */
export function applyChanges(original, changes) {
  const out = clone(original);
  const { add = {}, move = {}, remove = {}, set = {} } = changes || {};
  const take = (from, key, k) => { const i = from.findIndex((x) => key(x) === k); return i < 0 ? null : from.splice(i, 1)[0]; };
  const layer = (id) => { let l = out.layers.find((x) => x.id === id); if (!l) { l = { id, name: id, decos: [] }; out.layers.push(l); } l.decos ||= []; return l; };
  const bare = ({ layer: _, id: __, ...d }) => d;
  for (const d of list(remove.scenery)) take(layer(d.layer).decos, SAME.scenery, SAME.scenery(d));
  for (const m of list(move.scenery)) { const d = layer(m.layer).decos.find((x) => SAME.scenery(x) === SAME.scenery(m.from)); if (d) Object.assign(d, bare(m.to)); }
  let n = 0;
  for (const d of list(add.scenery)) { n += 1; layer(d.layer).decos.push({ id: `added_${n}`, ...bare(d) }); }
  for (const [kind, name] of Object.entries(LISTS)) {
    if (!list(remove[kind]).length && !list(add[kind]).length) continue;
    out[name] = list(out[name]);
    for (const x of list(remove[kind])) take(out[name], SAME[kind], SAME[kind](x));
    const ids = new Set(out[name].map((x) => x.id));
    for (const x of list(add[kind])) {
      const stem = String(x.id || kind).replace(/\d+$/, '');
      let k = 1;
      while (ids.has(`${stem}${k}`)) k += 1;
      ids.add(`${stem}${k}`);
      out[name].push({ ...clone(x), id: ids.has(x.id) ? `${stem}${k}` : x.id });
    }
  }
  for (const [kind, name] of Object.entries(OURS)) if (list(add[kind]).length) out[name] = [...list(out[name]), ...clone(add[kind])];
  Object.assign(out, clone(set));
  return out;
}

const KIND_WORDS = { scenery: ['piece of scenery', 'pieces of scenery'], lines: ['line to stand on', 'lines to stand on'], walls: ['wall', 'walls'], ladders: ['ladder', 'ladders'], signposts: ['signpost', 'signposts'], doors: ['door', 'doors'], creatures: ['moving thing', 'moving things'], gadgets: ['gadget', 'gadgets'], effects: ['effect', 'effects'] };
const SET_WORDS = { musicFile: 'its music', gradient: 'its sky', rumble: 'a rumble', shrine: 'a shrine', bounds: 'its size' };
const some = (o) => Object.entries(o || {}).filter(([, l]) => l.length).map(([k, l]) => `${l.length} ${KIND_WORDS[k][l.length === 1 ? 0 : 1]}`);

/**
 * PURE: { names, added, moved, removed, set, same }: the names of what a player can click there, then counts in words.
 * Unnamed creatures are counted; named ones are named, once each.
 */
export function changesWords(c) {
  const made = list(c?.add?.creatures);
  const names = [...new Set(made.map((x) => String(x.name || '').trim()).filter(Boolean))];
  const plain = made.filter((x) => !String(x.name || '').trim());
  return { names, added: some({ ...c?.add, creatures: plain }), moved: some(c?.move), removed: some(c?.remove), set: Object.keys(c?.set || {}).map((k) => SET_WORDS[k]), same: changeCount(c) === 0 };
}

/** PURE: one line: "New here: Truck stop, Helga and 2 moving things. 1 wall taken away. The rest is as it was." */
export function changesLine(c) {
  const w = changesWords(c);
  if (w.same) return 'Nothing changed yet.';
  const and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
  const up = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  return [
    w.names.length || w.added.length ? `New here: ${and([...w.names, ...w.added])}.` : '',
    w.moved.length ? `${up(and(w.moved))} moved.` : '',
    w.removed.length ? `${up(and(w.removed))} taken away.` : '',
    w.set.length ? `Changed: ${and(w.set)}.` : '',
    'The rest is as it was.',
  ].filter(Boolean).join(' ');
}
