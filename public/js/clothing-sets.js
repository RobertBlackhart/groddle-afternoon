/**
 * Saved clothing sets ("Saved outfits"): clothing-only snapshots that swap
 * your clothes without changing your face, hair, skin, or facial proportions.
 *
 * Original Glitch split clothing slots (config_base.js clothing_slots:
 * hat, coat, shirt, pants, dress, skirt, shoes) from face slots (eyes, ears,
 * nose, mouth, hair, skin/hair colors, scaling), and its Your Looks
 * (ImaginationYourLooksUI.as, js/your-looks.js) auto-saved full avatars after
 * 5 minutes worn. Saved outfits extends that with intentional, named,
 * clothing-only sets you can switch in one click or with /clothing <N|name>
 * (or /outfit <N|name>).
 *
 * Pure rules only (no DOM). The feature slice lives in the character save at
 * systems.features['clothing-sets'] (features/clothing-sets-feature.js).
 */
import { normalizeVectorFields } from './avatar-looks.js?v=2ae72362';

/** Exact 7 clothing slots (glitch-GameServerJS config_base.js clothing_slots). */
export const CLOTHING_TYPES = Object.freeze(['hat', 'coat', 'shirt', 'pants', 'dress', 'skirt', 'shoes']);
const CLOTHING_SET = new Set(CLOTHING_TYPES);

/** Exact 5 face, hair & makeup article slots (complement of CLOTHING_TYPES in LOOK_TYPES). */
export const FACE_LOOK_TYPES = Object.freeze(['hair', 'eyes', 'mouth', 'nose', 'ears']);
const FACE_LOOK_SET = new Set(FACE_LOOK_TYPES);

/** Maximum saved outfits per character (20 sets fit in ~3 KB of save JSON). */
export const CLOTHING_SETS_MAX = 20;
/** Maximum saved facial/hair/makeup looks per character (#1383). */
export const FACE_LOOKS_MAX = 20;
/** Maximum length of an outfit's or look's custom name. */
export const CLOTHING_SET_NAME_MAX = 24;
export const CLOTHING_SETS_VERSION = 1;

export const CLOTHING_SETS_TEXT = Object.freeze({
  title: 'Saved outfits',
  subtitle: 'Changes only your clothes (hat, coat, shirt, dress, skirt, pants, shoes), keeping your current face, hair, and skin. Type /clothing 1 in chat to switch anytime.',
  count: (n, max = CLOTHING_SETS_MAX) => `${n} / ${max}`,
  empty: 'No saved outfits yet. Put together an outfit above and click Save outfit, or type /clothing save in chat.',
  namePlaceholder: 'Outfit name (optional)',
  saveButton: 'Save outfit',
  wearingBadge: 'Wearing',
  wearTip: (label, num) => `Wear ${label} (/clothing ${num})`,
  updateButton: 'Update',
  updateTip: (label) => `Update ${label} with your current clothes`,
  renameButton: 'Rename',
  renameTip: (label) => `Rename ${label}`,
  removeButton: 'Remove',
  removeTip: (label) => `Remove ${label}`,
  moveLeftTip: 'Move earlier in list',
  moveRightTip: 'Move later in list',
  confirmTitle: (label) => `Remove "${label}"?`,
  confirmText: 'This deletes the saved outfit slot. Your other outfits will stay saved.',
  confirmNo: 'Cancel',
  confirmYes: 'Remove outfit',
  full: `You already have ${CLOTHING_SETS_MAX} saved outfits. Remove or update one first.`,
  saved: (label, num) => `Saved outfit #${num}: ${label}. Type /clothing ${num} to wear it.`,
  updated: (label, num) => `Updated outfit #${num}: ${label}.`,
  renamed: (label, num) => `Renamed outfit #${num} to ${label}.`,
  removed: (label) => `Removed outfit: ${label}.`,
  worn: (label) => `Changed into ${label}.`,
  notFound: (query) => `No saved outfit matching "${query}". Type /clothing to see your list.`,
  listEmpty: 'You have no saved outfits yet. Save one in the Character builder (L) or type /clothing save [name].',
  listHead: 'Your saved outfits (type /clothing <number or name> to wear):',
  listFooter: 'Type /clothing save [name] to save what you are wearing.',
});

/** #1383 (I508): copy for Saved Looks (Face, Hair & Makeup) beside Saved Outfits. */
export const FACE_LOOKS_TEXT = Object.freeze({
  tabOutfits: 'Saved outfits',
  tabLooks: 'Saved looks',
  title: 'Saved looks',
  subtitle: 'Changes only your face, hair, skin, and makeup (eyes, mouth, nose, ears, hair, colors, and proportions), keeping your current clothes.',
  count: (n, max = FACE_LOOKS_MAX) => `${n} / ${max}`,
  empty: 'No saved looks yet. Save your base face first so you can try makeup or alternate styles and switch back in one click.',
  namePlaceholder: 'Look name (e.g. Base face)',
  saveButton: 'Save look',
  wearingBadge: 'Active',
  wearTip: (label) => `Apply ${label} (face, hair & makeup only)`,
  updateButton: 'Update',
  updateTip: (label) => `Update ${label} with your current face, hair & makeup`,
  renameButton: 'Rename',
  renameTip: (label) => `Rename ${label}`,
  removeButton: 'Remove',
  removeTip: (label) => `Remove ${label}`,
  moveLeftTip: 'Move earlier in list',
  moveRightTip: 'Move later in list',
  confirmTitle: (label) => `Remove "${label}"?`,
  confirmText: 'This deletes the saved look slot. Your other saved looks and outfits will stay saved.',
  confirmNo: 'Cancel',
  confirmYes: 'Remove look',
  full: `You already have ${FACE_LOOKS_MAX} saved looks. Remove or update one first.`,
  saved: (label, num) => `Saved look #${num}: ${label}.`,
  updated: (label, num) => `Updated look #${num}: ${label}.`,
  renamed: (label, num) => `Renamed look #${num} to ${label}.`,
  removed: (label) => `Removed look: ${label}.`,
  worn: (label) => `Switched look to ${label}.`,
});

function finite(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function sorted(value) {
  if (Array.isArray(value)) return value.map(sorted);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map((k) => [k, sorted(value[k])]));
}

/** Clean a user-supplied outfit name (single line, trimmed, capped). */
export function sanitizeOutfitName(raw) {
  const cleaned = String(raw ?? '')
    .replace(/[\r\n\t\x00-\x1f\x7f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, CLOTHING_SET_NAME_MAX).trim();
}

/** PURE: extract only the 7 clothing slots (+ their colourways & tints) from a vector look. */
export function extractClothing(vector) {
  const norm = normalizeVectorFields(vector && typeof vector === 'object' ? vector : {});
  const outfit = {};
  const variant = {};
  const tint = {};
  for (const type of CLOTHING_TYPES) {
    if (norm.outfit[type] !== undefined) outfit[type] = norm.outfit[type];
    if (norm.variant[type] !== undefined) variant[type] = norm.variant[type];
    if (norm.tint[type] !== undefined) tint[type] = norm.tint[type];
  }
  const out = { outfit };
  if (Object.keys(variant).length) out.variant = variant;
  if (Object.keys(tint).length) out.tint = tint;
  return sorted(out);
}

/** PURE: stable canonical key for comparing two clothing sets. */
export function clothingKey(clothes) {
  return JSON.stringify(extractClothing(clothes));
}

/**
 * PURE: merge a saved clothing set onto `baseVector`, replacing ONLY the 7
 * clothing slots (+ their variants & tints) and preserving every face, hair,
 * skin, and facial-dimension field untouched.
 */
export function applyClothing(baseVector, clothes) {
  const base = normalizeVectorFields(baseVector && typeof baseVector === 'object' ? baseVector : {});
  const c = extractClothing(clothes);
  const outfit = {};
  const variant = {};
  const tint = {};
  for (const [k, v] of Object.entries(base.outfit)) if (!CLOTHING_SET.has(k)) outfit[k] = v;
  for (const [k, v] of Object.entries(base.variant)) if (!CLOTHING_SET.has(k)) variant[k] = v;
  for (const [k, v] of Object.entries(base.tint)) if (!CLOTHING_SET.has(k)) tint[k] = v;
  for (const type of CLOTHING_TYPES) {
    if (c.outfit?.[type] !== undefined) outfit[type] = c.outfit[type];
    if (c.variant?.[type] !== undefined) variant[type] = c.variant[type];
    if (c.tint?.[type] !== undefined) tint[type] = c.tint[type];
  }
  const next = { ...base, outfit, variant, tint };
  return normalizeVectorFields(next);
}

/** PURE: display name for slot `index` (0-based). */
export function outfitDisplayName(set, index) {
  const custom = sanitizeOutfitName(set?.name);
  return custom || `Outfit ${index + 1}`;
}

/**
 * PURE (#1383): extract only facial, hair, skin, and makeup properties from a
 * vector look (eyes, mouth, nose, ears, hair + their colourways/tints, skin &
 * hair colours/tints, and facial proportions), leaving all 7 clothing slots out.
 */
export function extractFaceLook(vector) {
  const norm = normalizeVectorFields(vector && typeof vector === 'object' ? vector : {});
  const outfit = {};
  const variant = {};
  const tint = {};
  for (const type of FACE_LOOK_TYPES) {
    if (norm.outfit[type] !== undefined) outfit[type] = norm.outfit[type];
    if (norm.variant[type] !== undefined) variant[type] = norm.variant[type];
    if (norm.tint[type] !== undefined) tint[type] = norm.tint[type];
  }
  const out = { outfit };
  if (Object.keys(variant).length) out.variant = variant;
  if (Object.keys(tint).length) out.tint = tint;
  if (norm.skinColor !== undefined) out.skinColor = norm.skinColor;
  if (norm.hairColor !== undefined) out.hairColor = norm.hairColor;
  if (norm.skinTint !== undefined) out.skinTint = norm.skinTint;
  if (norm.hairTint !== undefined) out.hairTint = norm.hairTint;
  if (norm.face && Object.keys(norm.face).length) out.face = { ...norm.face };
  return sorted(out);
}

/** PURE (#1383): stable canonical key for comparing two saved face/hair/makeup looks. */
export function faceLookKey(look) {
  return JSON.stringify(extractFaceLook(look));
}

/**
 * PURE (#1383): merge a saved face/hair/makeup look onto `baseVector`, replacing
 * ONLY facial/hair/makeup fields and preserving all 7 clothing slots (+ their
 * variants and tints) untouched.
 */
export function applyFaceLook(baseVector, look) {
  const base = normalizeVectorFields(baseVector && typeof baseVector === 'object' ? baseVector : {});
  const f = extractFaceLook(look);
  const outfit = {};
  const variant = {};
  const tint = {};
  for (const [k, v] of Object.entries(base.outfit)) if (!FACE_LOOK_SET.has(k)) outfit[k] = v;
  for (const [k, v] of Object.entries(base.variant)) if (!FACE_LOOK_SET.has(k)) variant[k] = v;
  for (const [k, v] of Object.entries(base.tint)) if (!FACE_LOOK_SET.has(k)) tint[k] = v;
  for (const type of FACE_LOOK_TYPES) {
    if (f.outfit?.[type] !== undefined) outfit[type] = f.outfit[type];
    if (f.variant?.[type] !== undefined) variant[type] = f.variant[type];
    if (f.tint?.[type] !== undefined) tint[type] = f.tint[type];
  }
  const next = { outfit, variant, tint, face: f.face ? { ...f.face } : {} };
  if (f.skinColor !== undefined) next.skinColor = f.skinColor;
  if (f.hairColor !== undefined) next.hairColor = f.hairColor;
  if (f.skinTint !== undefined) next.skinTint = f.skinTint;
  if (f.hairTint !== undefined) next.hairTint = f.hairTint;
  return normalizeVectorFields(next);
}

/** PURE (#1383): display name for a saved look at 0-based `index`. */
export function faceLookDisplayName(entry, index) {
  const custom = sanitizeOutfitName(entry?.name);
  return custom || `Look ${index + 1}`;
}

/** PURE: an empty record (saved outfits + saved looks). */
export function createClothingSets() {
  return { v: CLOTHING_SETS_VERSION, sets: [], looks: [] };
}

/** PURE: normalize a saved record safely (outfits + facial/hair/makeup looks). */
export function normalizeClothingSets(seed) {
  const out = createClothingSets();
  if (!seed || typeof seed !== 'object') return out;
  const raw = Array.isArray(seed.sets) ? seed.sets : [];
  let seq = 1;
  const seenIds = new Set();
  for (const entry of raw) {
    if (out.sets.length >= CLOTHING_SETS_MAX) break;
    if (!entry || typeof entry !== 'object') continue;
    const rawClothes = entry.clothes && typeof entry.clothes === 'object' ? entry.clothes : entry;
    const clothes = extractClothing(rawClothes);
    let id = typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim().slice(0, 32) : '';
    while (!id || seenIds.has(id)) id = `s${seq++}`;
    seenIds.add(id);
    out.sets.push({
      id,
      name: sanitizeOutfitName(entry.name),
      clothes,
      at: Math.max(0, Math.floor(finite(entry.at, 0))),
    });
  }
  const rawLooks = Array.isArray(seed.looks) ? seed.looks : [];
  let lseq = 1;
  const seenLookIds = new Set();
  for (const entry of rawLooks) {
    if (out.looks.length >= FACE_LOOKS_MAX) break;
    if (!entry || typeof entry !== 'object') continue;
    const rawLook = entry.look && typeof entry.look === 'object' ? entry.look : entry;
    const look = extractFaceLook(rawLook);
    let id = typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim().slice(0, 32) : '';
    while (!id || seenLookIds.has(id)) id = `l${lseq++}`;
    seenLookIds.add(id);
    out.looks.push({
      id,
      name: sanitizeOutfitName(entry.name),
      look,
      at: Math.max(0, Math.floor(finite(entry.at, 0))),
    });
  }
  return out;
}

function nextId(state, now) {
  const used = new Set(state.sets.map((s) => s.id));
  let n = state.sets.length + 1;
  let id = `s${now.toString(36)}_${n}`;
  while (used.has(id)) {
    n += 1;
    id = `s${now.toString(36)}_${n}`;
  }
  return id;
}

/** Append a new clothing set from `vector`. */
export function saveClothingSet(state, vector, name = '', now = Date.now()) {
  if (state.sets.length >= CLOTHING_SETS_MAX) return { ok: false, reason: 'full' };
  const set = {
    id: nextId(state, Math.max(0, Math.floor(finite(now, 0)))),
    name: sanitizeOutfitName(name),
    clothes: extractClothing(vector),
    at: Math.max(0, Math.floor(finite(now, 0))),
  };
  state.sets.push(set);
  return { ok: true, index: state.sets.length - 1, set };
}

/** Overwrite the clothes of an existing set at 0-based `index`, keeping its name and slot. */
export function overwriteClothingSet(state, index, vector, now = Date.now()) {
  if (!Number.isInteger(index) || index < 0 || index >= state.sets.length) return { ok: false, reason: 'missing' };
  const set = state.sets[index];
  set.clothes = extractClothing(vector);
  set.at = Math.max(0, Math.floor(finite(now, 0)));
  return { ok: true, index, set };
}

/** Rename an existing set at 0-based `index`. */
export function renameClothingSet(state, index, name) {
  if (!Number.isInteger(index) || index < 0 || index >= state.sets.length) return { ok: false, reason: 'missing' };
  const set = state.sets[index];
  set.name = sanitizeOutfitName(name);
  return { ok: true, index, set };
}

/** Reorder a set from `fromIndex` to `toIndex` (0-based). */
export function moveClothingSet(state, fromIndex, toIndex) {
  const len = state.sets.length;
  if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) return false;
  if (fromIndex < 0 || fromIndex >= len || toIndex < 0 || toIndex >= len || fromIndex === toIndex) return false;
  const [moved] = state.sets.splice(fromIndex, 1);
  state.sets.splice(toIndex, 0, moved);
  return true;
}

/** Remove the set at 0-based `index`. */
export function removeClothingSet(state, index) {
  if (!Number.isInteger(index) || index < 0 || index >= state.sets.length) return null;
  return state.sets.splice(index, 1)[0] || null;
}

function ensureLooksList(state) {
  if (!Array.isArray(state.looks)) state.looks = [];
  return state.looks;
}

function nextLookId(state, now) {
  const looks = ensureLooksList(state);
  const used = new Set(looks.map((l) => l.id));
  let n = looks.length + 1;
  let id = `l${now.toString(36)}_${n}`;
  while (used.has(id)) {
    n += 1;
    id = `l${now.toString(36)}_${n}`;
  }
  return id;
}

/** Append a new saved face/hair/makeup look from `vector` (#1383). */
export function saveFaceLook(state, vector, name = '', now = Date.now()) {
  const looks = ensureLooksList(state);
  if (looks.length >= FACE_LOOKS_MAX) return { ok: false, reason: 'full' };
  const ts = Math.max(0, Math.floor(finite(now, 0)));
  const entry = {
    id: nextLookId(state, ts),
    name: sanitizeOutfitName(name),
    look: extractFaceLook(vector),
    at: ts,
  };
  looks.push(entry);
  return { ok: true, index: looks.length - 1, entry };
}

/** Overwrite the face/hair/makeup look at 0-based `index`, keeping its name and slot (#1383). */
export function overwriteFaceLook(state, index, vector, now = Date.now()) {
  const looks = ensureLooksList(state);
  if (!Number.isInteger(index) || index < 0 || index >= looks.length) return { ok: false, reason: 'missing' };
  const entry = looks[index];
  entry.look = extractFaceLook(vector);
  entry.at = Math.max(0, Math.floor(finite(now, 0)));
  return { ok: true, index, entry };
}

/** Rename an existing saved look at 0-based `index` (#1383). */
export function renameFaceLook(state, index, name) {
  const looks = ensureLooksList(state);
  if (!Number.isInteger(index) || index < 0 || index >= looks.length) return { ok: false, reason: 'missing' };
  const entry = looks[index];
  entry.name = sanitizeOutfitName(name);
  return { ok: true, index, entry };
}

/** Reorder a saved look from `fromIndex` to `toIndex` (0-based) (#1383). */
export function moveFaceLook(state, fromIndex, toIndex) {
  const looks = ensureLooksList(state);
  const len = looks.length;
  if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) return false;
  if (fromIndex < 0 || fromIndex >= len || toIndex < 0 || toIndex >= len || fromIndex === toIndex) return false;
  const [moved] = looks.splice(fromIndex, 1);
  looks.splice(toIndex, 0, moved);
  return true;
}

/** Remove the saved look at 0-based `index` (#1383). */
export function removeFaceLook(state, index) {
  const looks = ensureLooksList(state);
  if (!Number.isInteger(index) || index < 0 || index >= looks.length) return null;
  return looks.splice(index, 1)[0] || null;
}

/** Find a saved look by 1-based slot number or name (exact then prefix) (#1383). */
export function findFaceLook(state, query) {
  const looks = state?.looks || [];
  const q = sanitizeOutfitName(query);
  if (!q || !looks.length) return null;
  if (/^\d+$/.test(q)) {
    const num = Number(q);
    if (Number.isInteger(num) && num >= 1 && num <= looks.length) {
      return { index: num - 1, entry: looks[num - 1] };
    }
    return null;
  }
  const low = q.toLowerCase();
  for (let i = 0; i < looks.length; i += 1) {
    const entry = looks[i];
    if (entry.name && entry.name.toLowerCase() === low) return { index: i, entry };
    if (faceLookDisplayName(entry, i).toLowerCase() === low) return { index: i, entry };
  }
  for (let i = 0; i < looks.length; i += 1) {
    const entry = looks[i];
    if (entry.name && entry.name.toLowerCase().startsWith(low)) return { index: i, entry };
  }
  return null;
}

/**
 * Find a saved set by 1-based slot number ("1", "2") or by name
 * (case-insensitive exact match first, then case-insensitive prefix match).
 */
export function findClothingSet(state, query) {
  const q = sanitizeOutfitName(query);
  if (!q || !state?.sets?.length) return null;
  if (/^\d+$/.test(q)) {
    const num = Number(q);
    if (Number.isInteger(num) && num >= 1 && num <= state.sets.length) {
      return { index: num - 1, set: state.sets[num - 1] };
    }
    return null;
  }
  const low = q.toLowerCase();
  for (let i = 0; i < state.sets.length; i += 1) {
    const set = state.sets[i];
    if (set.name && set.name.toLowerCase() === low) return { index: i, set };
    if (outfitDisplayName(set, i).toLowerCase() === low) return { index: i, set };
  }
  for (let i = 0; i < state.sets.length; i += 1) {
    const set = state.sets[i];
    if (set.name && set.name.toLowerCase().startsWith(low)) return { index: i, set };
  }
  return null;
}

/**
 * Parse a `/clothing ...` or `/outfit ...` slash command line.
 * Returns null if the line is not a clothing command, otherwise:
 *   { action: 'list' }
 *   { action: 'save', name }
 *   { action: 'wear', query }
 */
export function parseClothingCommand(text) {
  const trimmed = String(text ?? '').trim();
  const m = /^\/(?:clothing|outfit)(?:\s+(.*))?$/i.exec(trimmed);
  if (!m) return null;
  const rest = (m[1] || '').trim();
  if (!rest || /^list$/i.test(rest)) return { action: 'list' };
  const saveMatch = /^save(?:\s+(.*))?$/i.exec(rest);
  if (saveMatch) return { action: 'save', name: sanitizeOutfitName(saveMatch[1] || '') };
  return { action: 'wear', query: rest };
}

/** Format the chat/activity list for `/clothing` (with no arguments). */
export function clothingListLines(state, currentVector = null) {
  const sets = state?.sets || [];
  if (!sets.length) return [CLOTHING_SETS_TEXT.listEmpty];
  const curKey = currentVector ? clothingKey(currentVector) : '';
  const lines = [CLOTHING_SETS_TEXT.listHead];
  sets.forEach((set, i) => {
    const label = outfitDisplayName(set, i);
    const active = curKey && clothingKey(set.clothes) === curKey ? ' (wearing)' : '';
    lines.push(`${i + 1}. ${label}${active}`);
  });
  lines.push(CLOTHING_SETS_TEXT.listFooter);
  return lines;
}
