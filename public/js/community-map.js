/**
 * COMMUNITY MAPS phase A (research/coverage/community-maps-plan-2026-11-29.md 2.6): the player's
 * map this page is playing, if any. js/builder/draft-play.js sets it when /play/?mapdraft=<id>
 * loads (a solo practice copy, js/practice-mode.js); features/community-map-feature.js reads it to
 * seal travel to the map's own streets. One module, loaded under one URL by both (the key builder
 * gives it one key), so both see the same record.
 *
 * The map is { kind: 'mapdraft', id, rev, version? (the kept version played, js/map-versions.js), title, tsids: [<the map's street tsids>], back,
 * wayOuts: { tsid: { x, y, w, h } }, gate?: { tsid, label, hubId, href } the entrance in Ur they came in by }.
 */
let current = null;

/** The words a refused trip shows (Home, the world map's teleports, the subway, a Party Space...). */
export const LEAVE_FROM_BANNER = 'Leave the map from the banner.';

/** Record the map being played (null clears it). */
export function setCommunityMap(map) {
  current = map && Array.isArray(map.tsids) && map.tsids.length
    ? Object.freeze({ ...map, tsids: Object.freeze([...new Set(map.tsids.map(String))]) })
    : null;
  return current;
}

/** The map being played, or null. */
export function communityMap() {
  return current;
}

/** PURE: may a trip go to `tsid` from inside `map`? Only to the map's own streets. */
export function travelAllowed(map, tsid) {
  if (!map) return true;
  return Boolean(tsid) && map.tsids.includes(String(tsid));
}

let guide = null;

/**
 * The field guide of the map or draft being played (js/map-creatures.js fieldGuide): { title, groups }, or
 * null when nobody on it has a name. js/builder/draft-play.js sets it; features/map-creatures-feature.js reads it.
 */
export function setMapGuide(book) {
  guide = book && Array.isArray(book.groups) && book.groups.length ? Object.freeze({ title: String(book.title || ''), groups: book.groups }) : null;
  return guide;
}

export function mapGuide() {
  return guide;
}

let region = null;

/** The region the Map window shows for the map or draft being played (js/map-region.js playRegion), or null. */
export function setPlayRegion(next) {
  region = next || null;
  return region;
}

export function playRegionNow() {
  return region;
}

let story = null;

/**
 * What the map or draft being played is made of beside its streets (js/map-real.js mapPlan): { id, version, plan }.
 * js/builder/draft-play.js sets it; js/map-memory.js and features/map-real-feature.js read it.
 */
export function setMapStory(next) {
  story = next?.plan ? Object.freeze({ id: String(next.id || ''), version: next.version || null, plan: next.plan }) : null;
  return story;
}

export function mapStory() {
  return story;
}
