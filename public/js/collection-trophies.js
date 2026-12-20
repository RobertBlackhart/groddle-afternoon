/**
 * Collections counted from what the pack holds, and their trophies. The original checks a collection
 * badge whenever an item arrives: players/inc_items.js items_added 593-597 asks
 * achievements_check_in_inventory (inc_achievements.js 520-544), which wants countItemClass(label)
 * >= value for every condition, so a collection is whatever you hold at once, however it arrived.
 * Each badge's onComplete then makes its one trophy (achievements/collection_*.js,
 * pc.createItemFromFamiliar). These are collection_type 1: you keep the items
 * (inc_achievements.js 392-401 only destroys them for type 2, the Egg Hunter's eggs and the Street
 * Creator pieces, which js/seasons.js and js/street-jobs.js handle).
 */

/**
 * Badges counted by holding: each condition's counter follows the pack up and down, so the Badges
 * panel shows what you hold now and the badge comes with the last one in hand.
 */
export const HELD_AT_ONCE = Object.freeze(['collection_gems', 'collection_fruits', 'collection_gasses', 'collection_bubbles', 'collection_spices', 'collection_all_emblems']);
/** The badge list's hint for HELD_AT_ONCE: a count of the pack, so shelves and storage do not count. */
export const HELD_AT_ONCE_TEXT = 'Carry one of each in your pack at the same time. Ones on shelves or in storage do not count.';

/**
 * Cubimal figures reach the pack by trade, gift and mail too, not only from a box (game.js), so
 * each is counted when it first shows up. These counters, and the Musicblocks' (game.js,
 * features/musicblocks-feature.js), were never taken back when a figure or block left the pack:
 * kept so, which is kinder than the original's held at once (inc_achievements.js 520-544). The
 * remake's own rule, kept by Austin 2026-11-18 (G1001, #487; invention collection-count-on-arrival).
 */
export const COUNTED_ON_ARRIVAL = Object.freeze(['collection_cubimals', 'collection_cubimals_2']);

/** Badge -> the trophy it gives, with the item's name_single and description (items/trophy_*.js). */
export const COLLECTION_TROPHIES = Object.freeze({
  collection_all_emblems: { trophy: 'trophy_emblems', label: 'Emblem Trophy', desc: 'This trophy is awarded for collecting all 11 Giant Emblems. Giantdamn, you are good at Glitch!' },
  collection_bubbles: { trophy: 'trophy_bubble', label: 'Bubble Trophy', desc: 'This trophy is awarded for the plucky collection of all 4 bubbles.' },
  collection_cubimals: { trophy: 'trophy_cubimal', label: 'Cubimal Series 1 Trophy', desc: 'This trophy is awarded for the cubular collection of all 23 cubimals of Cubimal Series 1.' },
  collection_cubimals_2: { trophy: 'trophy_cubimal_2', label: 'Cubimal Series 2 Trophy', desc: 'This trophy is awarded for the cubuliscious collection of all 20 Cubimals of Cubimal Series 2.' },
  collection_fruits: { trophy: 'trophy_fruit', label: 'Fruit Trophy', desc: 'This cup is awarded for superior efforts in the fruit collecting sciences.' },
  collection_gasses: { trophy: 'trophy_gas', label: 'Gas Trophy', desc: 'This trophy is awarded to those who demonstrate noble dedication to gas collecting.' },
  collection_gems: { trophy: 'trophy_gem', label: 'Gem Trophy', desc: "This trophy is awarded for a nigh-unnatural love of shiny things that doesn't involve putting them in one's mouth." },
  collection_musicblocks_bb: { trophy: 'trophy_music_b_brown', label: 'BB Music Trophy', desc: 'Brilliantly Bodacious are two words often used to describe the bearer of the BB Music Trophy. Also, "Brutally Beardy", or "Big and Bouncy". Anything celebrating the finding of all five BB Music Blocks, basically.' },
  collection_musicblocks_db: { trophy: 'trophy_music_d_blue', label: 'DB Music Trophy', desc: 'This plaque entitles the winner to bragging rights for collecting all five DB Music Blocks.' },
  collection_musicblocks_dg: { trophy: 'trophy_music_d_green', label: 'DG Music Trophy', desc: 'This plaque shouts out "Look at me world! I collected all five DG Music Blocks!" Metaphorically, that is.' },
  collection_musicblocks_dr: { trophy: 'trophy_music_d_red', label: 'DR Music Trophy', desc: 'Let it be known that this here plaque award thingummy honors the finding and collecting of all 5 DR Music Blocks.' },
  collection_musicblocks_xs: { trophy: 'trophy_music_x_shiny', label: 'XS Music Trophy', desc: 'As shiny as the soul of its bearer, this plaque recognizes the meritorious Music Block collection skills of said bearer.' },
  collection_spices: { trophy: 'trophy_spice', label: 'Spice Trophy', desc: 'The paws of the individual holding this award are deserving of your praise, if you consider the collection of all 16 spices praiseworthy. Which you should.' },
});

/** The classes a badge's in_inventory conditions name. */
export function collectionClasses(def) {
  return (def?.conditions || []).filter((c) => c.group === 'in_inventory').map((c) => c.name);
}

/**
 * What changed since the last look. `before` is the set held then, or null at a save's first look:
 * every class held counts as gained and every other one as lost, so a saved counter never outlives
 * the item it counted.
 */
export function heldChanges(before, classes, countOf) {
  const gained = [];
  const lost = [];
  const held = new Set();
  for (const cls of classes) {
    if ((Number(countOf(cls)) || 0) > 0) {
      held.add(cls);
      if (!before?.has(cls)) gained.push(cls);
    } else if (!before || before.has(cls)) lost.push(cls);
  }
  return { gained, lost, held };
}

/**
 * The trophies owed: an unlocked badge whose trophy was never settled, on any save, however long ago
 * the badge came (the remake paid the badge and no trophy until now). One a badge, ever: `given`
 * remembers it wherever the trophy goes afterwards; a trophy already in the pack is settled without
 * a second. Returns [{ badge, trophy, give }].
 */
export function planCollectionTrophies(given, unlocked, countOf) {
  const out = [];
  for (const [badge, row] of Object.entries(COLLECTION_TROPHIES)) {
    if (!(unlocked || []).includes(badge) || (given || []).includes(badge)) continue;
    out.push({ badge, trophy: row.trophy, give: !((Number(countOf(row.trophy)) || 0) > 0) });
  }
  return out;
}

/**
 * Gentle bad-luck protection for random collection piece drops (I591, Austin Option A):
 * multiplies each piece's base rarity weight by how many copies the player already owns/collected.
 * 0 owned: 1.00 (baseline), 1 owned: 0.65 (spares still drop for trading),
 * 2 owned: 0.30 (fewer 3rd copies), 3+ owned: 0.15 (rare 4th+ copies while others are missing).
 * When all pieces in a pool have equal counts (including all 0 or all 3+), relative weights are
 * unchanged (exact Glitch distribution).
 */
export const COLLECTION_DUPLICATE_WEIGHTS = Object.freeze([1.0, 0.65, 0.30, 0.15]);

/** Duplicate-damping multiplier for a collection piece with `ownedCount` copies already owned/collected. */
export function collectionDuplicateFactor(ownedCount) {
  const n = Math.max(0, Math.floor(Number(ownedCount) || 0));
  if (n >= COLLECTION_DUPLICATE_WEIGHTS.length) {
    return COLLECTION_DUPLICATE_WEIGHTS[COLLECTION_DUPLICATE_WEIGHTS.length - 1];
  }
  return COLLECTION_DUPLICATE_WEIGHTS[n];
}

const GEM_DROP_CLASSES = new Set(['gem_amber', 'gem_sapphire', 'gem_ruby', 'gem_moonstone', 'gem_diamond']);
const EGGHUNT_EGG_RE = /^egghunt_egg_[1-5]$/;
const SERIES_MUSICBLOCK_RE = /^musicblock_(?:d_(?:green|red|blue)|b_brown|x_shiny)_0[1-5]$/;
const CUBIMAL_RE = /^npc_cubimal_[a-z0-9_]+$/;
const ARTIFACT_PIECE_RE = /^artifact_(?!necklace_)[a-z0-9_]+_piece\d+$/;
const STREET_CREATOR_PIECE_RE = /^trophy_street_creator_(?:dirt|earth|rock|wood)_piece[1-5]$/;
const EMBLEM_RE = /^emblem_[a-z]+$/;

/**
 * Collection drop group for a classTsid, or null for non-collection / excluded items
 * (such as musicblock_sb_secret_01, musicblock_goodnight_groddle, or necklace beads that need 17-23 copies).
 * Re-weighting only happens among pieces in the same group so total drop rates and economy never shift.
 */
export function collectionDropGroup(classTsid) {
  const s = String(classTsid || '');
  if (!s) return null;
  if (GEM_DROP_CLASSES.has(s)) return 'gem';
  if (EGGHUNT_EGG_RE.test(s)) return 'egghunt_egg';
  if (SERIES_MUSICBLOCK_RE.test(s)) return 'musicblock';
  if (CUBIMAL_RE.test(s)) return 'cubimal';
  if (ARTIFACT_PIECE_RE.test(s)) return 'artifact_piece';
  if (STREET_CREATOR_PIECE_RE.test(s)) return 'trophy_street_creator';
  if (EMBLEM_RE.test(s)) return 'emblem';
  return null;
}

const MUSICBLOCK_SERIES_BADGE = Object.freeze({
  b_brown: 'collection_musicblocks_bb',
  d_blue: 'collection_musicblocks_db',
  d_green: 'collection_musicblocks_dg',
  d_red: 'collection_musicblocks_dr',
  x_shiny: 'collection_musicblocks_xs',
});

/** The collection_musicblocks_* badge for one of the 25 series Musicblocks, or null. */
export function musicblockCollectionBadge(classTsid) {
  const m = String(classTsid || '').match(/^musicblock_(b_brown|d_blue|d_green|d_red|x_shiny)_0[1-5]$/);
  return m ? MUSICBLOCK_SERIES_BADGE[m[1]] : null;
}

function candidateKey(cand) {
  if (typeof cand === 'string') return cand;
  return cand?.cls ?? cand?.classTsid ?? cand?.item ?? cand?.id ?? '';
}

function candidateBaseWeight(cand) {
  if (typeof cand === 'string') return 1;
  const w = cand?.weight == null ? 1 : Number(cand.weight);
  return Number.isFinite(w) && w > 0 ? w : 0;
}

/**
 * Effective weights (`baseWeight * collectionDuplicateFactor(owned)`) for each candidate.
 * Accepts classTsid strings (implicit base weight 1) or objects `{ cls|classTsid|item|id, weight }`.
 */
export function collectionPieceWeights(candidates, ownedCountFn = null) {
  if (!Array.isArray(candidates) || !candidates.length) return [];
  const countFn = typeof ownedCountFn === 'function' ? ownedCountFn : null;
  return candidates.map((cand) => {
    const base = candidateBaseWeight(cand);
    if (base <= 0) return 0;
    const key = candidateKey(cand);
    const owned = countFn && key ? countFn(key, cand) : 0;
    return base * collectionDuplicateFactor(owned);
  });
}

/**
 * Pick one collection piece from `candidates` using gentle duplicate bad-luck protection (I591).
 * Multiplies each candidate's base rarity weight by `collectionDuplicateFactor(ownedCountFn(cls))`.
 * Returns the chosen candidate (string if string input, object if object input), or null if empty.
 */
export function pickWeightedCollectionPiece(candidates, ownedCountFn = null, rng = Math.random) {
  if (!Array.isArray(candidates) || !candidates.length) return null;
  const weights = collectionPieceWeights(candidates, ownedCountFn);
  let total = 0;
  let lastPositive = -1;
  for (let i = 0; i < weights.length; i += 1) {
    if (weights[i] > 0) {
      total += weights[i];
      lastPositive = i;
    }
  }
  const raw = Number(typeof rng === 'function' ? rng() : rng);
  const roll = Math.max(0, Math.min(1, Number.isFinite(raw) ? raw : 0));
  if (total <= 0) {
    const idx = Math.min(candidates.length - 1, Math.floor(Math.min(0.999999999, roll) * candidates.length));
    return candidates[idx];
  }
  const target = roll * total;
  let acc = 0;
  for (let i = 0; i < candidates.length; i += 1) {
    const w = weights[i];
    if (w <= 0) continue;
    acc += w;
    if (target < acc) return candidates[i];
  }
  return candidates[lastPositive >= 0 ? lastPositive : candidates.length - 1];
}

/**
 * Pick one row from a drop table while keeping every non-collection row's probability and every
 * collection group's total probability identical to the source table.
 * Each row is `{ weight, cls?, group?, ... }`. Any group with 2+ distinct pieces is re-weighted
 * internally via `collectionPieceWeights` and rescaled back to its exact base total weight.
 * Consumes a single `rng()` draw.
 */
export function pickWeightedDropRow(rows, ownedCountFn = null, rng = Math.random) {
  if (!Array.isArray(rows) || !rows.length) return null;
  const countFn = typeof ownedCountFn === 'function' ? ownedCountFn : null;
  const groups = new Map();
  if (countFn) {
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      const base = candidateBaseWeight(row);
      const grp = row.group ?? (row.cls ? collectionDropGroup(row.cls) : null);
      if (base <= 0 || !grp || !row.cls) continue;
      let list = groups.get(grp);
      if (!list) {
        list = [];
        groups.set(grp, list);
      }
      list.push(i);
    }
  }

  const effective = rows.map(candidateBaseWeight);
  for (const indices of groups.values()) {
    const distinct = new Set(indices.map((i) => rows[i].cls));
    if (distinct.size < 2) continue;
    const baseTotal = indices.reduce((sum, i) => sum + effective[i], 0);
    const damped = collectionPieceWeights(indices.map((i) => rows[i]), countFn);
    const dampedTotal = damped.reduce((sum, w) => sum + w, 0);
    if (baseTotal > 0 && dampedTotal > 0) {
      const scale = baseTotal / dampedTotal;
      for (let k = 0; k < indices.length; k += 1) effective[indices[k]] = damped[k] * scale;
    }
  }

  let total = 0;
  let lastPositive = -1;
  for (let i = 0; i < effective.length; i += 1) {
    if (effective[i] > 0) {
      total += effective[i];
      lastPositive = i;
    }
  }
  if (total <= 0) return rows[rows.length - 1];
  const raw = Number(typeof rng === 'function' ? rng() : rng);
  const roll = Math.max(0, Math.min(1, Number.isFinite(raw) ? raw : 0));
  const target = roll * total;
  let acc = 0;
  for (let i = 0; i < rows.length; i += 1) {
    const w = effective[i];
    if (w <= 0) continue;
    acc += w;
    if (target < acc) return rows[i];
  }
  return rows[lastPositive >= 0 ? lastPositive : rows.length - 1];
}

/** Build an ownedCount(cls) callback combining pack, home storage, counted history, and optional bonus. */
export function makeCollectionOwnedCounter({ inv = null, held = null, collected = null, bonus = null } = {}) {
  return (cls) => {
    const inPack = Math.max(0, Math.floor(Number(inv?.[cls]) || 0));
    const inHome = Math.max(0, Math.floor(Number(held?.[cls]) || 0));
    const seen = typeof collected === 'function' ? Math.max(0, Math.floor(Number(collected(cls)) || 0)) : 0;
    const extra = typeof bonus === 'function' ? Math.max(0, Math.floor(Number(bonus(cls)) || 0)) : 0;
    return Math.max(inPack + inHome, seen) + extra;
  };
}

/** Build an ownedCount(cls) callback from a live engine (pack + homeItemsHeld + counted badges). */
export function engineCollectionOwnedCounter(engine, { collected = null, bonus = null } = {}) {
  if (!engine) return null;
  const held = engine.query?.('homeItemsHeld') || null;
  const seenFn = (cls) => {
    const fromEngine = typeof engine.collectionPieceCounted === 'function' && engine.collectionPieceCounted(cls) ? 1 : 0;
    const fromOpt = typeof collected === 'function' ? Math.max(0, Math.floor(Number(collected(cls)) || 0)) : 0;
    return Math.max(fromEngine, fromOpt);
  };
  return makeCollectionOwnedCounter({ inv: engine.inv || null, held, collected: seenFn, bonus });
}
