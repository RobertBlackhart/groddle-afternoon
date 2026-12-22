/**
 * What an outfit drawing may be before anyone reads it (js/outfit-svg.js reads one): the same three checks the
 * site makes (groddle-afternoon-site src/BuilderOps.php outfitRefusal), for the ops
 * a map maker or an agent sends (js/builder/ops.js wardrobe.set). A map's wardrobe is a list of
 * { id, name, svg }; a creature's verb puts one on with `wear: <id>` (js/map-creatures.js).
 */
export const WARDROBE_LIMITS = Object.freeze({ outfits: 12, bytes: 60_000, name: 48 });
export const OUTFIT_ID = /^[a-z][a-z0-9-]{0,31}$/;

const HEAD = /^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg\b[^>]*\bdata-groddle-outfit\b/;
const REFUSED = /<\s*(?:script|image|foreignObject|iframe)\b|\bon[a-z]+\s*=|(?:data|javascript|https?):(?!\/\/www\.w3\.org\/)/i;

/** PURE: why text is not an outfit drawing, or ''. */
export function outfitRefusal(text, max = WARDROBE_LIMITS.bytes) {
  const s = typeof text === 'string' ? text : '';
  if (new TextEncoder().encode(s).length > max) return `The drawing is too big: at most ${Math.floor(max / 1000)} KB. Use fewer, larger shapes.`;
  if (!HEAD.test(s) || !s.includes('</svg>')) return 'Send the outfit drawing itself: one <svg data-groddle-outfit="1" ...> ... </svg>, as clothing-sandbox/claude.md describes.';
  if (REFUSED.test(s)) return 'Only shapes and colours: no scripts, pictures or links.';
  return '';
}

/** PURE: an id for an outfit, from its name and not one of `taken`. */
export function outfitId(name, taken = []) {
  const base = String(name || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+|-+$/g, '').slice(0, 28).replace(/-+$/, '') || 'outfit';
  let id = base;
  for (let i = 2; taken.includes(id); i++) id = `${base}-${i}`;
  return id;
}
