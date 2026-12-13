/**
 * SEEDED ROLL (ours): a string hash and a seeded PRNG, so every client rolls the same from the same seed (the
 * weather preview's auto weather; the Glitchmas snow's spells, js/snow-spells.js).
 *
 * Pure: numbers only.
 */

/** PURE: a 32-bit hash of a string (FNV-1a). */
export function hashString(s) {
  let h = 0x811c9dc5;
  for (const ch of String(s)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** PURE: a seeded PRNG (mulberry32), numbers in [0, 1). */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
