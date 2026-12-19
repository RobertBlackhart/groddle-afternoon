#!/usr/bin/env node
/**
 * The World routes viewer's data (Austin 2026-12-18, ours): public/world/data.json, every region and
 * street of Ur the remake has, where each sits, and which street leads to which, for the
 * standalone viewer at /world/ (public/world/world.js draws it; not linked from the site).
 *
 *   node tools/world-map/build.mjs           write it
 *   node tools/world-map/build.mjs --check   exit 1 when the file is stale (tests/world-routes.test.js)
 *
 * Which streets: exactly the Encyclopedia's (tools/encyclopedia/data.mjs loadEncyclopedia, the
 * streets with a page): the remake's streets less those it excludes, the group halls' rooms, Start
 * streets and streets nothing leads to (map-graph.js unlistedStreetWhy). So every street links its
 * page, and the rules for what is public are the game's, not a second copy of them.
 *
 * Sources, all Tiny Speck's CC0 data as the game already carries it:
 *  - assets/maps/hubs/hub-<id>.json (GSJS inc_data_maps_prod.js): each street's line on its region's
 *    760 x 460 map, the region's colour; assets/maps/art/thumbs/sm_*.jpg (world_map.fla) the
 *    region's painting, assets/maps/art/place-crops/ for the regions Glitch drew none for;
 *  - js/hub-map-backgrounds.js (assets/maps/art/bg/backgrounds.json): the region map's full painting
 *    the game's Map draws behind the streets (x1 760 x 460, x2 1520 x 920), filling the same frame
 *    the street lines are in (js/map-graph.js draws it at 0, 0, mapW x mapH); the viewer loads it
 *    only up close. Most are the remake's own CC0 repaints of the thumbnails (G522, G569);
 *  - js/map-views-data.js WORLD_MAP (world_map.fla): each region's spot on the painted world chart;
 *  - assets/content/signpost-graph.json through the Encyclopedia's entries: each street's visible
 *    signposts and doors (a door's key, when it needs one);
 *  - js/subway-line.js SUBWAY_LINE (GSJS transit data): the stations in the order the train runs;
 *  - js/street-jobs.js through the Encyclopedia: the streets a new world keeps closed until players
 *    build them (their street projects);
 *  - the secret ways (SECRET below): the walk-in teleporters the game runs, the doors that pick a
 *    street at random, and the Stoot crawlspace, kept apart from the roads.
 * Where a region Glitch's chart never drew floats is ours (OFF_CHART below).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PUB = join(root, 'public');
export const OUT = join(PUB, 'world', 'data.json');

/** The chart's frame (WORLD_MAP is 760 x 460) and a region map's (hub-<id>.json mapW x mapH). */
const HUB_W = 760;
const HUB_H = 460;

/**
 * Ours: where the regions the painted chart never drew float, by hub id, on the chart's 760 x 460
 * and at a height z (minus is under the ground). `over` is the region a stack stands on (the
 * viewer draws posts between them): the Ilmenskie Caverns and Deeps under Uralia, where their stairs
 * go down; the Jethimadh Tower's floors over Jethimadh, a little east of it so both stay in sight.
 * The Seams and Moshi Moshi Oshilatis, which doors from all over Ur lead into, float high over the
 * open sea in the middle of the chart. The rest no road reaches (quests, parties and puzzles take
 * you there): a quiet row along the chart's south-west.
 */
export const OFF_CHART = Object.freeze({
  50: { over: '51', z: -46, where: 'under' },              // Ilmenskie Caverns
  78: { over: '50', z: -92, where: 'under' },              // Ilmenskie Deeps
  77: { x: 404, y: 374, z: 22, over: '71', where: 'above' }, // Jethimadh Tower: Base
  96: { x: 406, y: 378, z: 42, over: '77', where: 'above' }, // Jethimadh Tower: Mid
  66: { x: 318, y: 188, z: 62, where: 'sky' },             // The Seams
  142: { x: 316, y: 292, z: 44, where: 'sky' },            // Moshi Moshi Oshilatis
  40: { x: 62, y: 400, z: 0, where: 'far' },               // Naraka
  129: { x: 126, y: 400, z: 0, where: 'far' },             // Gentle Island
  108: { x: 190, y: 400, z: 0, where: 'far' },             // Party Locations
  125: { x: 254, y: 400, z: 0, where: 'far' },             // Underground Puzzles
});
/** The size of a region with no spot on the chart (about the chart's smaller spots). */
const OFF_W = 46;

/**
 * The secret ways (#1567 Dr Flavius; Austin 2026-12-19, Explainer dec-19-afternoon-check call 3,
 * option A: a "Secret ways" switch, off by default, drawn in their own colour only when on). Glitch's
 * own Map drew none of them, so they are spoilers and stay out of `roads` (routes and walks never take
 * them). Each is [from, to, kind] (street indexes), with the door's key as a fourth number when it needs one:
 *  - 'teleporter': a walk-in teleporter from one street to another, every one the game runs
 *    (js/features/hidden-floors-feature.js walkInTeleportersOn: js/hidden-floors.js, hell.js,
 *    wintry-portal.js, cave-pit.js, seam-teleporters.js, collision-teleporters.js; items/teleporter.js
 *    onPlayerCollision). Those that land on the street they start on are left out;
 *  - 'random': a door with `destinations` (main.js doStartDoorMove 1133-1185 picks one at random,
 *    js/doors.js doorDestination): the five tower basements' locked doors down to the Underground
 *    Puzzles, and the puzzles' exits back up. A hidden door (Amberlyza's) is drawn by no one, so it is left out;
 *  - 'crawlspace': the Mezzanine's crawlspace teleporter to the Stoot Shrine (unnnn) and its way back
 *    (js/tower-mid-rooms.js STOOT_TELEPORTER_ID, STOOT_RETURN).
 * A way that a signpost or door already gives is not secret, and is left out.
 */
export const SECRET_KINDS = Object.freeze(['teleporter', 'random', 'crawlspace']);

/** Street flags (bits of the street row's last number). */
export const FLAG = Object.freeze({ closed: 1, starter: 2, station: 4, offMap: 8, page: 16 });

const round = (n) => Math.round(n * 10) / 10;
const G = (t) => `G${String(t).slice(1)}`;
/** A hub's colour as #rrggbb, or null for none and for the plain red the source fills in when a hub has none of its own. */
export function hubColour(c) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '').trim());
  if (!m) return null;
  const hex = `#${m[1].toLowerCase()}`;
  return hex === '#ff0000' ? null : hex;
}

export async function buildWorldData() {
  const { loadEncyclopedia } = await import(pathToFileURL(join(root, 'tools/encyclopedia/data.mjs')).href);
  const { WORLD_MAP } = await import(pathToFileURL(join(PUB, 'js/map-views-data.js')).href);
  const { SUBWAY_LINE } = await import(pathToFileURL(join(PUB, 'js/subway-line.js')).href);
  const { HUB_MAP_BACKGROUNDS } = await import(pathToFileURL(join(PUB, 'js/hub-map-backgrounds.js')).href);
  const d = await loadEncyclopedia();
  const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.id.localeCompare(b.id);
  const places = [...d.entries.values()].filter((e) => e.section === 'places').sort(byName);
  const all = [...d.entries.values()].filter((e) => e.section === 'streets');
  const placeIndex = new Map(places.map((p, i) => [p.key, i]));
  const streets = all.filter((e) => placeIndex.has(e.street.place))
    .sort((a, b) => placeIndex.get(a.street.place) - placeIndex.get(b.street.place) || byName(a, b));
  const index = new Map(streets.map((e, i) => [e.street.tsid, i]));
  const hubOf = new Map(places.map((p) => [String(p.hubId), p]));

  // Each street's line on its region's map, as the Encyclopedia reads it (streets.mjs addStreets
  // `drawn`: the first region map that draws the street), with the map's own frame.
  const drawn = new Map();
  for (const p of places) {
    const hub = JSON.parse(readFileSync(join(PUB, 'assets/maps/hubs', `hub-${p.hubId}.json`), 'utf8'));
    const sx = HUB_W / (hub.mapW || HUB_W);
    const sy = HUB_H / (hub.mapH || HUB_H);
    for (const st of hub.streets || []) if (!drawn.has(G(st.tsid))) drawn.set(G(st.tsid), { place: p.key, line: [st.x1 * sx, st.y1 * sy, st.x2 * sx, st.y2 * sy] });
  }
  // Only on its own region's map (a street drawn on a neighbour's map only is placed by its roads).
  const lineOf = (e) => { const m = drawn.get(e.street.tsid); return m && m.place === e.street.place ? m.line : null; };
  const stations = SUBWAY_LINE.stations;
  const stationStreets = new Set(stations.map((s) => s.streetTsid));

  // Roads: per street, the streets its signposts and doors lead to, in the order of the list.
  const roads = streets.map(() => []);
  const keyed = [];
  for (const [i, e] of streets.entries()) {
    const to = new Set();
    for (const t of e.street.signposts) if (index.has(t) && index.get(t) !== i) to.add(index.get(t));
    for (const door of e.street.doors) {
      if (!index.has(door.to) || index.get(door.to) === i) continue;
      to.add(index.get(door.to));
      if (door.key) keyed.push([i, index.get(door.to)]);
    }
    roads[i] = [...to].sort((a, b) => a - b);
  }

  const secret = await secretWays(index, roads);

  // Regions joined by at least one road, and how many roads cross between each pair.
  const regionOf = (i) => placeIndex.get(streets[i].street.place);
  const pairs = new Map();
  for (const [i, list] of roads.entries()) for (const j of list) {
    const a = regionOf(i);
    const b = regionOf(j);
    if (a === b) continue;
    const k = a < b ? `${a},${b}` : `${b},${a}`;
    pairs.set(k, (pairs.get(k) || 0) + 1);
  }

  // Where each region floats: its spot on the chart, or OFF_CHART's place for it.
  const chartSpot = (hubId) => {
    const r = WORLD_MAP.regions[String(hubId)];
    if (!r) return null;
    const xs = r.quad.map((p) => p[0]);
    const ys = r.quad.map((p) => p[1]);
    return { x: round(r.centre[0]), y: round(r.centre[1]), w: round(Math.max(...xs) - Math.min(...xs)) };
  };
  const regions = places.map((p) => {
    const hubId = String(p.hubId);
    const spot = chartSpot(hubId);
    const hub = JSON.parse(readFileSync(join(PUB, 'assets/maps/hubs', `hub-${hubId}.json`), 'utf8'));
    const pic = p.icon?.src || null;
    const bg = HUB_MAP_BACKGROUNDS[hubId];
    if ((hub.mapW || HUB_W) !== HUB_W || (hub.mapH || HUB_H) !== HUB_H) throw new Error(`world-map: ${p.name}'s map is not ${HUB_W} x ${HUB_H}, so its painting would not line up`);
    return {
      id: p.id, hub: hubId, name: p.name, color: hubColour(hub.color), thumb: pic, bg: bg ? [bg.x1, bg.x2] : null,
      at: spot ? [spot.x, spot.y, 0] : null, w: spot ? spot.w : OFF_W, where: spot ? 'chart' : 'off',
    };
  });
  for (const r of regions) {
    if (r.at) continue;
    const rule = OFF_CHART[r.hub];
    if (!rule) throw new Error(`world-map: region ${r.name} (hub ${r.hub}) has no spot on the chart and none in OFF_CHART`);
    const base = rule.over ? regions.find((x) => x.hub === rule.over) : null;
    if (rule.over && !base) throw new Error(`world-map: ${r.name} stands on hub ${rule.over}, which is not a region`);
    const xy = rule.x !== undefined ? [rule.x, rule.y] : base.at.slice(0, 2);
    r.at = [...xy, rule.z];
    r.where = rule.where;
    if (base) r.over = base.id;
  }
  // Every region placed before a stack is read (a stack's base may be off the chart too).
  if (regions.some((r) => !r.at)) throw new Error('world-map: a region has no place');

  // Streets: [slug, name, region, x1, y1, x2, y2, flags]; a street with no line on its map has
  // its line as nulls (the viewer sets it by the streets it leads to).
  const rows = streets.map((e) => {
    const line = lineOf(e);
    const flags = (e.street.project?.closed ? FLAG.closed : 0) | (e.street.starter ? FLAG.starter : 0)
      | (stationStreets.has(e.street.tsid) ? FLAG.station : 0) | (line ? 0 : FLAG.offMap)
      | (existsSync(join(PUB, 'encyclopedia/streets', e.id, 'index.html')) ? FLAG.page : 0);
    const xy = line ? line.map((v) => Math.round(v)) : [null, null, null, null];
    return [e.id, e.name, placeIndex.get(e.street.place), ...xy, flags];
  });

  // The subway: its stations in the order the Red Line runs (next_stop), each with its platform
  // street and the street its stairs come up on.
  const byId = new Map(stations.map((s) => [s.id, s]));
  const order = [];
  for (let s = stations[0]; s && !order.includes(s); s = byId.get(s.next_stop)) order.push(s);
  const subway = {
    name: SUBWAY_LINE.forwards_name ? `${SUBWAY_LINE.forwards_name} and ${SUBWAY_LINE.backwards_name}` : 'Subway',
    stations: order.map((s) => ({ name: s.name, street: index.has(s.streetTsid) ? index.get(s.streetTsid) : null, surface: index.has(s.surfaceStreetTsid) ? index.get(s.surfaceStreetTsid) : null })),
  };

  const roadCount = roads.reduce((n, list) => n + list.length, 0);
  const crossing = [...pairs.values()].reduce((n, c) => n + c, 0);
  return {
    format: 'groddle-world-routes/1',
    source: 'tools/world-map/build.mjs from the Encyclopedia\'s streets (assets/streets, assets/maps/hubs, assets/content/signpost-graph.json), js/map-views-data.js WORLD_MAP and js/subway-line.js; Tiny Speck CC0',
    counts: {
      regions: regions.length,
      onChart: regions.filter((r) => r.where === 'chart').length,
      streets: rows.length,
      closedOnNewWorld: rows.filter((r) => r[7] & FLAG.closed).length,
      roads: roadCount,
      crossRegionRoads: crossing,
      regionPairs: pairs.size,
      lockedDoors: keyed.length,
      stations: subway.stations.length,
      secretTeleporters: secret.filter((w) => w[2] === 'teleporter').length,
      secretRandomDoors: secret.filter((w) => w[2] === 'random').length,
      secretCrawlspace: secret.filter((w) => w[2] === 'crawlspace').length,
    },
    world: { w: WORLD_MAP.w, h: WORLD_MAP.h, chart: WORLD_MAP.unlocked, chartHi: WORLD_MAP.unlockedHi, hubW: HUB_W, hubH: HUB_H },
    regions,
    streets: rows,
    roads,
    keyed,
    subway,
    secret,
  };
}

/**
 * SECRET's list for these streets (`index`: tsid -> street index; `roads`: the signposts and doors),
 * in the order of the sources, each from-to-kind once.
 */
export async function secretWays(index, roads) {
  const mod = (f) => import(pathToFileURL(join(PUB, 'js', f)).href);
  const [hidden, hell, wintry, cave, seam, wired, mid] = await Promise.all(['hidden-floors.js', 'hell.js', 'wintry-portal.js', 'cave-pit.js', 'seam-teleporters.js', 'collision-teleporters.js', 'tower-mid-rooms.js'].map(mod));
  const ways = [];
  const add = (from, to, kind, key = 0) => ways.push({ from: G(from), to: G(to), kind, key: Number(key) || 0 });
  for (const t of [...hidden.TELEPORTERS, ...hell.NARAKA_TELEPORTERS, ...wintry.WINTRY_PORTAL_TELEPORTERS, ...cave.CAVE_PIT_TELEPORTERS, ...seam.SEAM_TELEPORTERS, ...wired.WIRED_TELEPORTERS]) add(t.from, t.to, 'teleporter');
  for (const file of readdirSync(join(PUB, 'assets/streets')).filter((f) => f.endsWith('.json')).sort()) {
    const st = JSON.parse(readFileSync(join(PUB, 'assets/streets', file), 'utf8'));
    for (const door of st.doors || []) {
      if (!door || door.hidden || !door.destinations?.length) continue;
      for (const d of door.destinations) if (d?.street) add(st.tsid, d.street, 'random', door.key_id);
    }
  }
  const stoot = mid.MID_TOWER_ROOMS.find((r) => G(r.tsid || r.sourceTsid || '') === G(mid.MEZZANINE_TSID))?.teleports?.find((t) => t.id === mid.STOOT_TELEPORTER_ID);
  if (!stoot) throw new Error('world-map: the Mezzanine\'s crawlspace teleporter (STOOT_TELEPORTER_ID) is gone');
  add(mid.MEZZANINE_TSID, stoot.to.tsid, 'crawlspace');
  add(mid.STOOT_RETURN.tsid, mid.STOOT_RETURN.to.tsid, 'crawlspace');
  const seen = new Set();
  const out = [];
  for (const w of ways) {
    if (!index.has(w.from) || !index.has(w.to)) continue;
    const a = index.get(w.from);
    const b = index.get(w.to);
    if (a === b || roads[a].includes(b) || seen.has(`${a}>${b}`)) continue;
    seen.add(`${a}>${b}`);
    out.push(w.key ? [a, b, w.kind, w.key] : [a, b, w.kind]);
  }
  return out;
}

/** The file as written: one street, road list or region a line, so a diff reads. */
export function serialize(data) {
  const lines = (list) => list.map((x) => JSON.stringify(x)).join(',\n');
  const { regions, streets, roads, keyed, secret, ...head } = data;
  const top = JSON.stringify(head, null, 1).slice(0, -2);
  return `${top},\n"regions":[\n${lines(regions)}\n],\n"streets":[\n${lines(streets)}\n],\n"roads":[\n${lines(roads)}\n],\n"keyed":${JSON.stringify(keyed)},\n"secret":[\n${lines(secret)}\n]\n}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = serialize(await buildWorldData());
  JSON.parse(text);
  if (process.argv.includes('--check')) {
    const was = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
    if (was !== text) {
      console.error('public/world/data.json is stale: run node tools/world-map/build.mjs');
      process.exit(1);
    }
    console.log('public/world/data.json is current');
  } else {
    mkdirSync(dirname(OUT), { recursive: true });
    writeFileSync(OUT, text);
    const { counts } = JSON.parse(text);
    console.log(`wrote public/world/data.json (${(text.length / 1024).toFixed(0)} KB): ${JSON.stringify(counts)}`);
  }
}
