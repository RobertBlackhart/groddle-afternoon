/**
 * Lossless compaction of `persistentWorldState` before saving (`playerState.world`).
 *
 * Why this exists: every visited street eagerly writes default trees, rocks,
 * resource-nodes, animal-husbandry stubs, and world.animals entries into
 * `persistentWorldState`. Over 1,200+ explored streets, veteran multiplayer saves
 * grew to 3.5-3.8 MB (85% `playerState.world`), slowing boots/saves and risking
 * mobile Safari mid-stream fetch truncation (#1792).
 *
 * What is ALWAYS preserved (zero player data lost):
 * - Every owned home space (`RH_HOME_*`: home street, house, yard, tower,
 *   apartments, treehouses) — 100% verbatim.
 * - The street the player is currently standing on (`keepStreet`) — 100% verbatim.
 * - Every visited street key in `world.streets` and its `street-visits` history
 *   (`visits`, `lastAt`), so `visitedStreets()`, `visitedHubs()`, loading cards,
 *   prefetching, and Completist backfill stay identical.
 * - Every personal/local feature slice on any street: `crabs`, `enchanted-forest`,
 *   `heli-kitties`, `street-furniture`, `tree-death`, `symphonious-maximus`,
 *   `hi-signs`, `small-items`, `fire-dragon`, non-empty `resource-nodes.jarFlies`,
 *   and non-empty `animal-husbandry` (player-hatched animals, sticks, machines,
 *   guano, plops, tower).
 * - Today's active per-player interaction limits (`todayKey` resource-node
 *   `dailyCounts` and today's interacted `world.animals`).
 *
 * What is stripped (purely redundant):
 * - Both modes: empty boilerplate feature stubs (empty `animal-husbandry`,
 *   empty `resource-nodes`, empty `patches`, empty `tree-death`) and untouched
 *   default public-street `world.animals` entries.
 * - Multiplayer only (non-home, non-current streets): local cached copies of
 *   server-owned public street ecology (`rocks`, `trees`, `gardens`,
 *   `collectedQuoins`, `quoinRespawn`, `patches`, `rook-attack`, `machine-rooms`,
 *   past-day/untouched `resource-nodes.nodes`, `animal-husbandry.batterflies`,
 *   and past-day/untouched public `world.animals`) which the realtime server
 *   (`obj_sync` / `shared-*`) overwrites authoritatively on arrival anyway.
 */

const HOME_TSID_RE = /^RH_HOME_/;

const MP_SERVER_FEATURES = new Set(['patches', 'rook-attack', 'machine-rooms']);

const ACTIVE_ANIMAL_TODAY_KEYS = [
  'petUsesToday',
  'nibbleUsesToday',
  'feedUsesToday',
  'squeezedToday',
  'squeezeUsesToday',
  'milkUsesToday',
  'massageUsesToday',
  'petted',
  'nibbled',
  'fed',
  'milked',
  'massaged',
];

const SOLO_ANIMAL_TOUCHED_KEYS = [
  ...ACTIVE_ANIMAL_TODAY_KEYS,
  'petCount',
  'nibbleCount',
  'feedCount',
  'squeezed',
  'milkCount',
  'massageCount',
  'hasBeenPetted',
  'butteredUp',
  'croaking',
  'capturedAt',
  'userName',
];

function isPlainObject(v) {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function hasKeys(obj) {
  return isPlainObject(obj) && Object.keys(obj).length > 0;
}

function hasNonEmptyHusbandry(slot, { dropBatterflies = false } = {}) {
  if (!isPlainObject(slot)) return false;
  for (const key of ['animals', 'sticks', 'machines', 'guano', 'plops']) {
    if (Array.isArray(slot[key]) && slot[key].length > 0) return true;
  }
  if (hasKeys(slot.tower)) return true;
  if (!dropBatterflies && hasKeys(slot.batterflies)) return true;
  return false;
}

function cleanHusbandry(slot, { dropBatterflies = false } = {}) {
  if (!hasNonEmptyHusbandry(slot, { dropBatterflies })) return null;
  const out = {};
  for (const [k, v] of Object.entries(slot)) {
    if (dropBatterflies && k === 'batterflies') continue;
    if (Array.isArray(v) && v.length === 0) continue;
    if (isPlainObject(v) && Object.keys(v).length === 0) continue;
    if (v === undefined || v === null) continue;
    out[k] = v;
  }
  return hasKeys(out) ? out : null;
}

function cleanResourceNodes(slot, { multiplayer = false, todayKey = '' } = {}) {
  if (!isPlainObject(slot)) return null;
  const jarFlies = Array.isArray(slot.jarFlies) && slot.jarFlies.length > 0 ? slot.jarFlies : null;
  const rawNodes = isPlainObject(slot.nodes) ? slot.nodes : null;
  let nodes = null;
  if (rawNodes) {
    if (multiplayer) {
      if (todayKey) {
        const kept = {};
        for (const [nk, nv] of Object.entries(rawNodes)) {
          if (isPlainObject(nv) && nv.dayKey === todayKey && hasKeys(nv.dailyCounts)) {
            kept[nk] = nv;
          }
        }
        if (hasKeys(kept)) nodes = kept;
      }
    } else if (hasKeys(rawNodes)) {
      nodes = rawNodes;
    }
  }
  if (!nodes && !jarFlies) return null;
  const out = {};
  if (nodes) out.nodes = nodes;
  if (jarFlies) out.jarFlies = jarFlies;
  return out;
}

function cleanSoloFeature(key, value) {
  if (!hasKeys(value)) return null;
  if (key === 'animal-husbandry') return cleanHusbandry(value, { dropBatterflies: false });
  if (key === 'resource-nodes') return cleanResourceNodes(value, { multiplayer: false });
  if (key === 'patches') return hasKeys(value.plots) ? value : null;
  if (key === 'tree-death') return hasKeys(value.replaced) ? value : null;
  return value;
}

function cleanMpFeature(key, value, todayKey) {
  if (!hasKeys(value)) return null;
  if (MP_SERVER_FEATURES.has(key)) return null;
  if (key === 'resource-nodes') return cleanResourceNodes(value, { multiplayer: true, todayKey });
  if (key === 'animal-husbandry') return cleanHusbandry(value, { dropBatterflies: true });
  if (key === 'tree-death') return hasKeys(value.replaced) ? value : null;
  return value;
}

function isAnimalActiveToday(state) {
  if (!isPlainObject(state)) return false;
  for (const key of ACTIVE_ANIMAL_TODAY_KEYS) {
    if (state[key]) return true;
  }
  return false;
}

function isSoloAnimalTouched(state) {
  if (!isPlainObject(state)) return false;
  for (const key of SOLO_ANIMAL_TOUCHED_KEYS) {
    if (state[key]) return true;
  }
  if (Number(state.hunger) > 1) return true;
  return false;
}

/**
 * Return a non-mutating compacted view of `world` suitable for `createPlayerSave`.
 *
 * @param {{ animals?: Record<string, any>, streets?: Record<string, any> }} world
 * @param {{ mode?: 'multiplayer'|'solo', todayKey?: string, keepStreet?: string }} [opts]
 */
export function compactWorldForSave(world, { mode = 'solo', todayKey = '', keepStreet = '' } = {}) {
  const multiplayer = mode === 'multiplayer';
  const keep = String(keepStreet || '');
  const streets = {};
  const animals = {};

  for (const [tsid, row] of Object.entries(world?.streets || {})) {
    if (!isPlainObject(row)) continue;
    // Never touch owned homes (RH_HOME_*) or the street the player is standing on.
    if (HOME_TSID_RE.test(tsid) || (keep && tsid === keep)) {
      streets[tsid] = row;
      continue;
    }

    const rawFeatures = isPlainObject(row.features) ? row.features : {};
    const features = {};
    for (const [fk, fv] of Object.entries(rawFeatures)) {
      const kept = multiplayer ? cleanMpFeature(fk, fv, todayKey) : cleanSoloFeature(fk, fv);
      if (kept) features[fk] = kept;
    }

    if (multiplayer) {
      // Keep the street key for visitedStreets / visitedHubs / firstVisit / loading cards.
      streets[tsid] = hasKeys(features) ? { features } : {};
    } else {
      const next = {};
      if (hasKeys(row.gardens)) next.gardens = row.gardens;
      if (Array.isArray(row.trees) && row.trees.length > 0) next.trees = row.trees;
      if (Array.isArray(row.rocks) && row.rocks.length > 0) next.rocks = row.rocks;
      if (Array.isArray(row.collectedQuoins) && row.collectedQuoins.length > 0) next.collectedQuoins = row.collectedQuoins;
      if (hasKeys(row.quoinRespawn)) next.quoinRespawn = row.quoinRespawn;
      if (hasKeys(features)) next.features = features;
      streets[tsid] = next;
    }
  }

  for (const [key, row] of Object.entries(world?.animals || {})) {
    if (!isPlainObject(row) || !row.classId) continue;
    const streetPrefix = key.split(':')[0] || '';
    if (HOME_TSID_RE.test(streetPrefix) || (keep && streetPrefix === keep)) {
      animals[key] = row;
      continue;
    }
    const keepAnimal = multiplayer ? isAnimalActiveToday(row.state) : isSoloAnimalTouched(row.state);
    if (keepAnimal) animals[key] = row;
  }

  return { animals, streets };
}
