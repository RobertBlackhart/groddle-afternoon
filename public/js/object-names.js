/**
 * Unified NFC Unicode naming rule for all in-world `Name Me!` / renameable objects (Report #1320,
 * I487, Option A): street/home animals, Quarter/Treehouse shared pets, wild Heli Kitties, Staff Pet
 * Cat, Cubimals, bags, Quarter lots, and Towers/floors.
 *
 * Player character names (js/account-forms.js, site src/PlayerAccount.php) and group names
 * (js/groups.js, site src/Groups.php) stay ASCII and are intentionally NOT wired through here.
 *
 * Rule (matched by server object_names.go / objects_pigs.go / home_pets.go / copytags.go and site
 * src/PetCat.php / src/CopyTags.php / src/Quarter.php):
 *  1. NFC normalize (so decomposed diacritics like n + U+0303 stay precomposed ñ).
 *  2. Normalize curly apostrophes (U+2018, U+2019) to straight `'`.
 *  3. Keep Unicode letters (\p{L}), Unicode numbers (\p{N}), whitespace (normalized to ASCII space),
 *     and punctuation: ' - . , ! ? ¡ ¿
 *  4. Collapse repeated whitespace to a single ASCII space and trim both ends.
 *  5. Cap at `max` Unicode code points (default 32) and re-trim any trailing space left by the cut.
 *  6. A valid name requires at least one Unicode letter or number ([\p{L}\p{N}]).
 */

export const OBJECT_NAME_MAX = 32;

/** Single-character check for an allowed object-name character (letters, numbers, space, ' - . , ! ? ¡ ¿). */
export const OBJECT_NAME_ALLOWED = /[\p{L}\p{N} '.,!?\u00A1\u00BF-]/u;

/** Whole-string check for allowed object-name characters (stateless, no /g flag). */
export const OBJECT_NAME_FULL = /^[\p{L}\p{N} '.,!?\u00A1\u00BF-]+$/u;

/** Global drop pattern for characters removed when sanitizing an object name. */
export const OBJECT_NAME_DROP = /[^\p{L}\p{N} '.,!?\u00A1\u00BF-]/gu;

/** A valid object name must contain at least one Unicode letter or number. */
export const OBJECT_NAME_NEEDS = /[\p{L}\p{N}]/u;

/** Typing filter for live-restricted prompts (keeps combining marks and curly apostrophes while typing). */
export const OBJECT_NAME_TYPING_RESTRICT = /[^\p{L}\p{N}\p{M} '.,!?\u00A1\u00BF\u2018\u2019-]/gu;

/** Plain-words description of allowed characters (no em-dash or en-dash). */
export const OBJECT_NAME_RULE_CHARS = "letters, numbers, spaces and ' - . , ! ? ¡ ¿";

/** Refusal line when no letter or number remains (matches objects_pigs.go pigNameEmpty). */
export const OBJECT_NAME_NEEDS_MSG = 'Names need at least one letter or number.';

/** Brief toast when unsupported characters were removed on submit (no em-dash or en-dash). */
export function strippedNameNotice(saved) {
  return `Some unsupported characters were removed. Saved as ${saved}.`;
}

/**
 * Normalize raw input with NFC, straight apostrophes, collapsed whitespace and trim
 * (without dropping unsupported characters).
 */
export function normalizeObjectNameInput(raw) {
  if (raw == null) return '';
  return String(raw)
    .normalize('NFC')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/gu, ' ')
    .trim();
}

/**
 * Sanitize user-submitted `Name Me!` text under the unified NFC Unicode rule.
 * Returns `{ name, stripped, ok }`:
 *  - `name`: cleaned text, collapsed/trimmed, capped at `max` Unicode code points.
 *  - `stripped`: true iff at least one unsupported character was removed (curly apostrophes,
 *    NFC composition, and whitespace collapsing/trimming do not count as stripped).
 *  - `ok`: true iff `name` contains at least one Unicode letter or number.
 */
export function sanitizeObjectName(raw, { max = OBJECT_NAME_MAX } = {}) {
  if (raw == null) return { name: '', stripped: false, ok: false };
  const nfc = String(raw).normalize('NFC').replace(/[\u2018\u2019]/g, "'");
  const normalizedWs = nfc.replace(/\s+/gu, ' ');
  const kept = normalizedWs.replace(OBJECT_NAME_DROP, '');
  const stripped = kept !== normalizedWs;
  const collapsed = kept.replace(/ +/g, ' ').trim();
  const limit = Math.max(0, Math.floor(Number(max) || 0));
  const chars = [...collapsed];
  const name = (chars.length > limit ? chars.slice(0, limit).join('') : collapsed).trim();
  const ok = OBJECT_NAME_NEEDS.test(name);
  return { name, stripped, ok };
}

/**
 * Clean user-submitted `Name Me!` text, returning the valid cleaned name or '' if no letter/number remains.
 */
export function cleanObjectName(raw, max = OBJECT_NAME_MAX) {
  const { name, ok } = sanitizeObjectName(raw, { max });
  return ok ? name : '';
}

/**
 * Strictly validate a wire/stored object name (no control chars, no unsupported symbols,
 * at most `max` code points, at least one Unicode letter or number).
 * Normalizes NFC, curly apostrophes, leading/trailing ASCII spaces, and repeated ASCII spaces.
 * Returns the normalized name or '' when invalid.
 */
export function validObjectName(raw, max = OBJECT_NAME_MAX) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.normalize('NFC').replace(/[\u2018\u2019]/g, "'").replace(/^ +| +$/g, '');
  if (!trimmed) return '';
  const collapsed = trimmed.replace(/ {2,}/g, ' ');
  if ([...collapsed].length > max) return '';
  if (!OBJECT_NAME_FULL.test(collapsed)) return '';
  return OBJECT_NAME_NEEDS.test(collapsed) ? collapsed : '';
}
