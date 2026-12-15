/**
 * Resource Finder (Testers' Lab Beta, Groddle__Resource_Finder_design 2026-12-13):
 * Pure rules: Lab-only feature flag, fuzzy search across things/items/made-not-found,
 * single-pass routeDistances ranking into Open / Being built / No way from here,
 * per-region counts, and Item Info card "Where to find it" summary. No DOM, no Pixi.
 */

import { closedNow, routeDistances, streetGraph } from './street-graph.js?v=ff2ae4b9';
import { testerLabAllowed } from './tester-lab.js?v=46a396d3';

export const FINDER_FEATURE_ID = 'resource-finder';
export const FINDER_FLAG_KEY = 'groddle_lab_finder_flag';
export const FINDER_DATA_URL = 'assets/content/finder.json';

export const FINDER_COMMON_IDS = Object.freeze([
  'rock_metal_1',
  'rock_beryl_1',
  'wood_tree',
  'peat_1',
  'npc_piggy',
  'npc_chicken',
]);

export const FINDER_TEXT = Object.freeze({
  placeholder: 'Search a place or a thing',
  thingsGroup: 'Things to find',
  placesGroup: 'Regions and streets',
  openSection: 'Open from here',
  buildingSection: 'Being built',
  unreachableSection: 'No way from here',
  openOnly: 'Open only',
  here: 'Here',
  nearestTag: 'NEAREST',
  setDest: 'Set as Destination',
  teleportHere: 'Teleport Here',
  getInfo: 'Get information',
  goToBoard: 'Go to the board',
  showMore: (n) => `Show ${n} more`,
  hops: (n) => (n === 0 ? 'Here' : `${n} ${n === 1 ? 'street' : 'streets'}`),
  onceBuilt: (n) => `${n} once built`,
  countWord: (thing, n) => `${n} ${n === 1 ? (thing.unit || 'spot') : (thing.units || 'spots')}`,
  summary: (streets, regions, open) => `On ${streets} ${streets === 1 ? 'street' : 'streets'} in ${regions} ${regions === 1 ? 'region' : 'regions'} · ${open} open from here`,
  routeNote: (thing, n) => `${thing.name} · ${n} here`,
  activitySet: (streetName, thingName) => `Destination set: ${streetName}, for ${thingName}.`,
  noMatch: (q, suggest) => suggest
    ? `Nothing on the streets is called "${q}". Did you mean ${suggest}?`
    : `Nothing on the streets is called "${q}".`,
  noneOpen: (thing, blocker) => blocker
    ? `No open road reaches ${thing.name} from here yet. The way runs through ${blocker}, which is still being built.`
    : `No open road reaches ${thing.name} from here yet.`,
  fromHomeNote: 'Return to the world to continue on your path.',
});

/* ------------------------------------------------------------------ */
/* Lab-only Feature Flag                                              */
/* ------------------------------------------------------------------ */

export function finderFlagOn() {
  try {
    return globalThis.localStorage?.getItem(FINDER_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export function setFinderFlag(on) {
  try {
    if (on) globalThis.localStorage?.setItem(FINDER_FLAG_KEY, '1');
    else globalThis.localStorage?.removeItem(FINDER_FLAG_KEY);
  } catch { /* ignore storage errors */ }
  return Boolean(on);
}

/**
 * Resource Finder is strictly gated behind its Lab feature flag AND Testers' Lab eligibility
 * (>25 report points or admin online; or ?qa=testerlab / ?finder=1 in solo QA).
 */
export function finderEnabled(engine) {
  if (!engine) return false;
  if (engine.mode !== 'multiplayer' && String(engine.param?.('finder') || '') === '1') {
    return true;
  }
  if (!testerLabAllowed(engine)) return false;
  return finderFlagOn();
}

/* ------------------------------------------------------------------ */
/* Search & Fuzzy Matching                                            */
/* ------------------------------------------------------------------ */

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** True when strings a and b are within Levenshtein distance 1 (handles single typos like "metl", "berly"). */
export function withinOneTypo(a, b) {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (la < 3 || lb < 3 || Math.abs(la - lb) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i += 1; j += 1; continue; }
    edits += 1;
    if (edits > 1) return false;
    if (la > lb) i += 1;
    else if (lb > la) j += 1;
    else { i += 1; j += 1; }
  }
  if (i < la || j < lb) edits += 1;
  return edits <= 1;
}

function tokenMatch(queryTokens, targetNorm) {
  const words = targetNorm.split(' ').filter(Boolean);
  for (const qt of queryTokens) {
    if (targetNorm.includes(qt)) continue;
    if (!words.some((w) => withinOneTypo(qt, w) || (qt.length >= 4 && withinOneTypo(qt, w.slice(0, qt.length))))) {
      return false;
    }
  }
  return true;
}

/**
 * Search finder catalog for things, yielded items, and made-not-found recipes.
 * Returns { hits: Array, didYouMean: Thing|null }.
 */
export function searchFinder(catalog, rawQuery, { limit = 6 } = {}) {
  if (!catalog || !Array.isArray(catalog.things)) return { hits: [], didYouMean: null };
  const q = norm(rawQuery);
  const byId = new Map(catalog.things.map((t) => [t.id, t]));

  if (!q) {
    const starter = FINDER_COMMON_IDS
      .map((id) => byId.get(id))
      .filter((t) => t && t.streets.length > 0)
      .map((t) => ({ type: 'thing', id: t.id, thing: t, score: 100 }));
    return { hits: starter.slice(0, limit), didYouMean: null };
  }

  const tokens = q.split(' ').filter(Boolean);
  const scored = [];
  const seenThing = new Set();

  // 1. Direct thing matches (exact name, prefix, substring, keyword)
  for (const t of catalog.things) {
    if (!t.streets?.length) continue;
    const nName = norm(t.name);
    const nPlural = norm(t.plural);
    const nWords = norm(`${t.name} ${t.plural} ${t.words || ''}`);
    let score = 0;
    if (nName === q || nPlural === q) score = 1000;
    else if (nName.startsWith(q) || nPlural.startsWith(q)) score = 850;
    else if (nName.includes(q) || nPlural.includes(q)) score = 700;
    else if (tokens.every((tk) => nWords.includes(tk))) score = 520;
    if (score > 0) {
      seenThing.add(t.id);
      scored.push({ type: 'thing', id: t.id, thing: t, score });
    }
  }

  // 2. Yielded item matches ("Chunk of Metal Rock", "Plank", "Meat", "Pick")
  for (const [cls, info] of Object.entries(catalog.items || {})) {
    const nItem = norm(`${info.name} ${cls.replace(/_/g, ' ')}`);
    let score = 0;
    if (norm(info.name) === q) score = 760;
    else if (norm(info.name).startsWith(q)) score = 640;
    else if (tokens.every((tk) => nItem.includes(tk))) score = 480;
    if (score <= 0) continue;
    const primaryId = (info.sources || []).find((sid) => byId.has(sid) && byId.get(sid).streets.length > 0);
    if (!primaryId) continue;
    const thing = byId.get(primaryId);
    if (seenThing.has(primaryId) && score < 750) continue;
    scored.push({
      type: 'item',
      id: cls,
      itemName: info.name,
      icon: info.icon || thing.icon,
      thing,
      score,
    });
  }

  // 3. Made-not-found matches ("Plain Metal Ingot", "Tin", "Board", etc.)
  for (const [cls, m] of Object.entries(catalog.made || {})) {
    const nMade = norm(`${m.name} ${cls.replace(/_/g, ' ')}`);
    let score = 0;
    if (norm(m.name) === q) score = 740;
    else if (norm(m.name).startsWith(q)) score = 600;
    else if (tokens.every((tk) => nMade.includes(tk))) score = 460;
    if (score <= 0) continue;
    const thing = byId.get(m.findId) || null;
    scored.push({
      type: 'made',
      id: cls,
      name: m.name,
      icon: m.icon,
      how: m.how,
      thing,
      score,
    });
  }

  scored.sort((a, b) => b.score - a.score || (a.thing?.name || '').localeCompare(b.thing?.name || ''));
  const hits = scored.slice(0, limit);

  // Fuzzy "Did you mean?" when exact/substring returned nothing
  let didYouMean = null;
  if (!hits.length) {
    for (const t of catalog.things) {
      if (!t.streets?.length) continue;
      if (tokenMatch(tokens, norm(`${t.name} ${t.plural} ${t.words || ''}`))) {
        didYouMean = t;
        break;
      }
    }
  }
  return { hits, didYouMean };
}

/* ------------------------------------------------------------------ */
/* Single-Pass Distance Ranking (Open / Being Built / Unreachable)    */
/* ------------------------------------------------------------------ */

const G = (t) => String(t || '').replace(/^L/, 'G');

/**
 * Rank every street that has `thingId` into three sections from `fromTsid`:
 * - open: reachable on currently open roads (nearest first, ties -> more count, Here pinned first)
 * - building: unreachable on open roads, but reachable once closed street projects are built
 * - unreachable: no graph path from here (locked door / teleport-only / off-graph)
 */
export function rankFinderStreets(catalog, thingId, {
  graph = null,
  fromTsid = '',
  closedStreets = null,
  streetIndex = null,
  hubNames = null,
  boardForStreet = null,
  visitedFn = null,
} = {}) {
  const thing = catalog?.things?.find((t) => t.id === thingId) || null;
  if (!thing) {
    return { thing: null, open: [], building: [], unreachable: [], byHub: {}, totalStreets: 0, totalRegions: 0, nearest: null };
  }

  const from = G(fromTsid);
  const effectiveGraph = graph && closedStreets != null ? streetGraph(graph, { closed: closedStreets }) : graph;
  const closed = effectiveGraph ? closedNow(effectiveGraph) : new Set(closedStreets || []);
  const streetsMeta = streetIndex?.streets || streetIndex || {};

  // Two single-pass BFS walks: open-only and full-world ignoring closures
  const openDist = effectiveGraph && from ? routeDistances(effectiveGraph, from) : new Map();
  const allDist = effectiveGraph && from ? routeDistances(streetGraph(effectiveGraph, { closed: [] }), from) : new Map();

  const open = [];
  const building = [];
  const unreachable = [];
  const byHub = {};
  const regionSet = new Set();

  for (const [rawTsid, count] of thing.streets || []) {
    const tsid = G(rawTsid);
    const meta = streetsMeta[tsid] || {};
    const hubId = String(meta.hubId || '');
    const hubName = (hubNames && hubNames[hubId]) || meta.hubName || 'Ur';
    const label = meta.label || tsid;
    if (hubId) regionSet.add(hubId);
    if (!byHub[hubId]) byHub[hubId] = { hubId, hubName, total: 0, open: 0, building: 0 };
    byHub[hubId].total += 1;

    const visited = typeof visitedFn === 'function' ? Boolean(visitedFn(tsid)) : false;
    const isHere = Boolean(from && tsid === from);
    const dOpen = isHere ? 0 : (openDist.has(tsid) ? openDist.get(tsid) : null);
    const dAll = isHere ? 0 : (allDist.has(tsid) ? allDist.get(tsid) : null);

    if (dOpen !== null && !closed.has(tsid)) {
      byHub[hubId].open += 1;
      open.push({ tsid, label, hubId, hubName, count, hops: dOpen, here: isHere, visited, status: 'open' });
    } else if (dAll !== null || closed.has(tsid)) {
      byHub[hubId].building += 1;
      const board = typeof boardForStreet === 'function' ? boardForStreet(tsid) : null;
      building.push({
        tsid,
        label,
        hubId,
        hubName,
        count,
        hops: dAll,
        here: false,
        visited,
        status: 'building',
        boardTsid: board?.boardTsid || null,
        boardLabel: board?.boardLabel || '',
        blockerLabel: board?.blockerLabel || (closed.has(tsid) ? label : ''),
      });
    } else {
      unreachable.push({ tsid, label, hubId, hubName, count, hops: null, here: false, visited, status: 'unreachable' });
    }
  }

  const sortOpen = (a, b) => (a.here ? -1 : b.here ? 1 : a.hops - b.hops || b.count - a.count || a.label.localeCompare(b.label));
  const sortBuild = (a, b) => ((a.hops ?? 9999) - (b.hops ?? 9999)) || b.count - a.count || a.label.localeCompare(b.label);
  const sortUnreach = (a, b) => b.count - a.count || a.label.localeCompare(b.label);

  open.sort(sortOpen);
  building.sort(sortBuild);
  unreachable.sort(sortUnreach);

  return {
    thing,
    open,
    building,
    unreachable,
    byHub,
    totalStreets: (thing.streets || []).length,
    totalRegions: regionSet.size,
    nearest: open[0] || null,
  };
}

/** Resolve a natural source + nearest street for an item class TSID (Item Info card "Where to find it"). */
export function finderForItem(catalog, classTsid, rankOpts = {}) {
  if (!catalog || !classTsid) return null;
  const cls = String(classTsid);
  const direct = catalog.things?.find((t) => t.id === cls && t.streets?.length > 0) || null;
  const itemRow = catalog.items?.[cls] || null;
  const sourceId = direct
    ? direct.id
    : (itemRow?.sources || []).find((sid) => catalog.things?.some((t) => t.id === sid && t.streets?.length > 0));
  if (!sourceId) return null;
  const ranked = rankFinderStreets(catalog, sourceId, rankOpts);
  if (!ranked.thing || !ranked.totalStreets) return null;
  return {
    thing: ranked.thing,
    nearest: ranked.nearest,
    openCount: ranked.open.length,
    totalStreets: ranked.totalStreets,
    buildingCount: ranked.building.length,
    ranked,
  };
}
