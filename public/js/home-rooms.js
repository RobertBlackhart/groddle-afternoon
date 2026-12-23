/**
 * R99 (#1746, #1747, Austin 2026-12-23: "Give every home its own room"): each apartment and treehouse you hold has
 * a room number, given by the site with the holding (solo by features/quarter-feature.js). 0 is the first bought,
 * kept in the save where the one room always was; the others beside it (features/homes-feature.js apartmentRooms,
 * treehouseRooms). The scene is RH_HOME_APT or RH_HOME_TREE whichever room is shown; what the save keeps by place
 * (stacks on the floor, animals, Patches, nodes) has the room in its key: RH_HOME_APT_1.
 */
export const HOME_ROOM_MAX = 99;
const roomShown = { apartment: 0, treehouse: 0 };
// js/homes.js HOME_APARTMENT_TSID and HOME_TREEHOUSE_TSID (that file reads js/quarter.js, which reads this one).
const ROOM_KIND_BY_TSID = Object.freeze({ RH_HOME_APT: 'apartment', RH_HOME_TREE: 'treehouse' });
const ROOM_KEY = /^(RH_HOME_APT|RH_HOME_TREE)_(\d{1,2})$/;

/** A room number: 0 to HOME_ROOM_MAX, 0 for anything else. PURE. */
export function cleanRoomNo(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n <= HOME_ROOM_MAX ? n : 0;
}

/** The room of `kind` (apartment | treehouse) shown now, or shown last. */
export function homeRoomNo(kind) {
  return roomShown[kind] || 0;
}

/** features/homes-feature.js useHomeRoom: the room of `kind` now shown. */
export function setHomeRoomNo(kind, n) {
  if (Object.hasOwn(roomShown, kind)) roomShown[kind] = cleanRoomNo(n);
}

/** The save's key for room `n` of `kind`: RH_HOME_APT for room 0, RH_HOME_APT_1 for the next. PURE. */
export function homeRoomKey(kind, n) {
  const base = kind === 'treehouse' ? 'RH_HOME_TREE' : 'RH_HOME_APT';
  return cleanRoomNo(n) ? `${base}_${cleanRoomNo(n)}` : base;
}

/** The room a key names ({ kind, room }): RH_HOME_APT_1 its own, RH_HOME_APT_0 room 0, RH_HOME_APT the room shown; else null. */
export function homeRoomOfKey(key) {
  const k = String(key || '');
  const kind = ROOM_KIND_BY_TSID[k];
  if (kind) return { kind, room: homeRoomNo(kind) };
  const m = ROOM_KEY.exec(k);
  return m ? { kind: ROOM_KIND_BY_TSID[m[1]], room: cleanRoomNo(m[2]) } : null;
}

/** Where the save keeps what is at `tsid`: a home room's own key, any other street as it is. */
export function placeKey(tsid) {
  const at = homeRoomOfKey(tsid);
  return at ? homeRoomKey(at.kind, at.room) : String(tsid || '');
}

/** The smallest room number not in `rooms` (a new home's). PURE. */
export function freeRoomNo(rooms) {
  const used = new Set((Array.isArray(rooms) ? rooms : []).map(cleanRoomNo));
  let n = 0;
  while (used.has(n)) n += 1;
  return n;
}

/** A home place's name for its door setting, let-in, knock and garden help: 'apartment', 'apartment:1' (room 0 has none). PURE. */
export function placeName(kind, n = 0) {
  return cleanRoomNo(n) ? `${kind}:${cleanRoomNo(n)}` : kind;
}

/** placeName read back: { kind, room }, or null for anything that is not an apartment or a treehouse. PURE. */
export function readPlaceName(name) {
  const m = /^(apartment|treehouse)(?::([1-9]\d?))?$/.exec(String(name || ''));
  return m ? { kind: m[1], room: cleanRoomNo(m[2]) } : null;
}
