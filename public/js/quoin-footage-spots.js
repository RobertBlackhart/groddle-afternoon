/**
 * Quoins measured on a player's 2012 footage where no snap or picture shows them (register G42):
 * the dark floors under Corridor Five's and Corridor Six's walkways (Jethimadh Tower: Base).
 * Reference only: no frame is kept; what is here are positions and kinds read off it.
 *
 * Footage OT-ogX7zIEo (research/video/audit-OT-ogX7zIEo, frames research/video/frames/OT-ogX7zIEo):
 * - Corridor Five, 12:16-12:30 (t0736-t0746): down the shaft past the walkway's left end and right
 *   along the floor under it, two energy quoins ("+100 energy" twice; energy 4374 to 4574). The
 *   walkway, walked end to end at 10:40-12:08, shows none.
 * - Corridor Six, 13:24-13:34 (t0804-t0815): down the ladder by the Ventilation Room door and right
 *   along the floor under the walkway: an energy quoin, an iMG quoin ("+120 iMG"), another energy
 *   quoin, then up the ladder by Room 16.
 * How: x from the frames' street art of known place (Corridor Five's FG pillar at world x 417,
 * Corridor Six's plant baskets at -650 and -545 and its plants at 577 and 696), at about 1.4
 * street px a footage px (C5: the pillar at 1180 and the C6W sign at 1372 are 140 footage px
 * apart), and the floating "+100 energy" / "+120 iMG" where each was taken, so about +-40 px. The
 * coins hang about 60 px over the floor, at the avatar's head, as in the frames.
 *
 * { [G tsid]: { spots: [[x, y, kind]] (screen px, the coin cell's centre, as quoin-spots-data.js),
 *   coins: the 2012 file's quoin count (street-ecology.json archivedQuoins), floor: the box the
 *   rest of that count is planned in (screen px; planned floor spots outside it are left out, so
 *   no quoin lands on the walkways the footage shows bare), source } }.
 * js/quoins.js measuredStreetQuoins / streetQuoinPoints read it after the snaps and pictures.
 */
export const FOOTAGE_QUOIN_SPOTS = Object.freeze({
  // Corridor Five: screen = world + (2250, 1500). The floor under the walkway runs from the shaft
  // (world x -1819, y -164) to the wall at x 757 (y -92): plat_1304666165708/12/13/16.
  GTJ10M515812V0C: Object.freeze({
    spots: Object.freeze([
      // t0737-t0741: seen right of the avatar, taken at world x about -1380 (floor y -164).
      Object.freeze([870, 1276, 'energy']),
      // t0742-t0746: taken at about -550 (floor y -142).
      Object.freeze([1700, 1298, 'energy']),
    ]),
    coins: 5,
    floor: Object.freeze({ x1: 431, x2: 3007, y1: 1330, y2: 1412 }),
    source: 'footage OT-ogX7zIEo 12:16-12:30',
  }),
  // Corridor Six: screen = world + (2250, 1500). The floor under the walkway runs from world
  // (-659, -133) to (724, -88): plat_1304669489154, between ladders at x -590 and 658.
  GTJ110817812KO4: Object.freeze({
    spots: Object.freeze([
      // t0805-t0809: the first, seen still at world x about -300 (floor y -121), taken at 13:28.
      Object.freeze([1950, 1319, 'energy']),
      // t0809-t0811: the iMG one, "+120 iMG" at about -50 (floor y -113).
      Object.freeze([2200, 1327, 'xp']),
      // t0811-t0814: the last, at about 392 (floor y -99).
      Object.freeze([2642, 1341, 'energy']),
    ]),
    coins: 5,
    floor: Object.freeze({ x1: 1591, x2: 2974, y1: 1360, y2: 1416 }),
    source: 'footage OT-ogX7zIEo 13:24-13:34',
  }),
});

/** A street's footage row (either TSID prefix), or null. */
export function footageQuoinRow(tsid) {
  const id = String(tsid || '');
  return FOOTAGE_QUOIN_SPOTS[id] || FOOTAGE_QUOIN_SPOTS[`G${id.slice(1)}`] || null;
}
