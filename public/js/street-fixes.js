/**
 * Small fixes to Tiny Speck's street art and geometry: places where a street was laid out with a
 * visible slip or broken climb zone and the remake mends it. Each one is a departure from the
 * source, kept out of the street files (assets/streets/*.json stay what the location XML says, so
 * a re-import changes nothing here) and listed with what the source has, what was changed and who
 * asked.
 *
 * A fix adds decos to a street's middleground and/or patches ladders on the street when it loads
 * (features/street-fixes-feature.js prepareStreet). Rows are in the street file's own space: x the
 * deco's middle, y its bottom edge, as every deco row.
 *
 * The missing steps of loose-piece ladders on every street (#381, G826) are found and written by
 * tools/ladder-gaps.mjs into js/ladder-gap-fixes.js; this table keeps the fixes made by hand.
 */
import { LADDER_GAP_FIXES } from './ladder-gap-fixes.js?v=6da8a701';

export const STREET_FIXES = Object.freeze({
  // Harbinger Heath (register G615, live report #161; Austin 2026-11-09: add the missing step).
  // The leftmost ladder (ladder_1300532628840: x -2132, y -153, h 322) is drawn by three decos:
  // ladder_interior_3steps (y -159, h 199: rungs from -358 down), ladder_int_step (y -410, h 52)
  // and ladder_tile_center_01_interior behind it. Between -410 and -358 nothing is drawn: 52 px of
  // ladder with no rungs, in the 2012 location XML exactly as here. One more ladder_int_step, the
  // street's own piece, is exactly that tall. The climb zone always covered the whole height.
  GTJ102GGGJK1VDO: Object.freeze({
    why: 'the leftmost ladder had 52 px with no rungs between its lower piece and its top step',
    decos: Object.freeze([
      Object.freeze({ id: 'fix_g615_ladder_step', sprite: 'ladder_int_step', x: -2132, y: -358, w: 72, h: 52, z: 176, r: 0 }),
    ]),
  }),

  // Cebarkul (live report #1401; Austin 2026-12-16, Option A: extend the hanging vine climb zone).
  // The hanging vine (liana_2: x -273, y -296, h 158) hangs beneath the floating island platform
  // pl1266767856551 (x -491..-71, y -545), but ladder_1332910180960 (x -264, y -289, w 50) only
  // has h 70 (yTop -359) in the source XML, leaving players 186 px short of the island deck.
  // Extending h to 256 sets yTop to -545 so ladderTopDeck steps smoothly onto pl1266767856551.
  GIF12PMQ5121D68: Object.freeze({
    why: 'the hanging vine ladder under the floating island stopped 186 px short of its deck (h 70 -> 256)',
    ladders: Object.freeze([
      Object.freeze({ id: 'ladder_1332910180960', h: 256 }),
    ]),
  }),
});

/** The fix for a street (by its G tsid), or null. */
export function streetFixFor(tsid) {
  return STREET_FIXES[String(tsid || '')] || null;
}

/** Every deco a street's fixes add: the hand fix's, then its ladders' missing steps. */
export function streetFixDecos(tsid) {
  const key = String(tsid || '');
  return [...(STREET_FIXES[key]?.decos || []), ...(LADDER_GAP_FIXES[key] || [])];
}

/** Every ladder override a street's hand fix applies. */
export function streetFixLadders(tsid) {
  const key = String(tsid || '');
  return [...(STREET_FIXES[key]?.ladders || [])];
}

/**
 * Add a street's fixes to its middleground and patch any listed ladders, once (idempotent).
 * Returns how many fixes (decos added + ladders patched) were applied.
 */
export function applyStreetFixes(street) {
  if (!street || typeof street !== 'object') return 0;
  let applied = 0;
  const decos = streetFixDecos(street.tsid);
  if (decos.length) {
    const mg = (street.layers || []).find((layer) => layer.id === 'middleground');
    if (mg && Array.isArray(mg.decos)) {
      for (const deco of decos) {
        if (mg.decos.some((d) => d.id === deco.id)) continue;
        mg.decos.push({ ...deco });
        applied += 1;
      }
    }
  }
  const ladders = streetFixLadders(street.tsid);
  if (ladders.length && Array.isArray(street.ladders)) {
    for (const patch of ladders) {
      const target = street.ladders.find((l) => l && l.id === patch.id);
      if (!target) continue;
      let changed = false;
      for (const key of ['x', 'y', 'w', 'h']) {
        if (Number.isFinite(patch[key]) && target[key] !== patch[key]) {
          target[key] = patch[key];
          changed = true;
        }
      }
      if (changed) applied += 1;
    }
  }
  return applied;
}
