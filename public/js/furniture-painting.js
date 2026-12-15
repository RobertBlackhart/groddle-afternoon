/**
 * Painting (Report #1312, idea I321, register G683): Tiny Speck's retired wall painting
 * (items/furniture_painting.js, framed Glitch Mona Lisa portrait).
 *
 * Source (tinyspeck/glitch-GameServerJS, CC0):
 * - items/furniture_painting.js: label "Painting", name_plural "Paintings", stackmax 1,
 *   base_cost 0, placement_set "wall", can_flip "0", tags ["no_rube", "no_trade", "furniture"].
 * - items/catalog_tags.js:778 tagged it deleted; nothing in GSJS sold or crafted it.
 *
 * Sold in the Furniture Store (Decoration Mode) for 350 currants, matching Wall Decoration's
 * base_cost (items/furniture_walldeco.js:16) and the Snap Frame (js/snap-frame.js SNAP_FRAME_OFFER).
 */

export const PAINTING_CLASS = 'furniture_painting';

/** The Painting's placed furniture art (homes-catalog.js; @3x registered in js/sprite-hires.js). */
export const PAINTING_ART = 'assets/sprites/furniture/furniture_painting.webp';

/**
 * Furniture Store and Item Info hint pointing players to Wall Decoration's 7 paintable styles (#1363).
 */
export const PAINTING_DESC = "Framed classic portrait. For Glitch's other 7 paintings, craft a Wall Decoration and use Change Style.";

/**
 * Furniture Store offer (Decoration Mode). Priced at Wall Decoration's base_cost (350 currants),
 * matching SNAP_FRAME_OFFER (js/snap-frame.js). Store 23's FURNITURE_STORE.offers stays Tiny Speck's four.
 */
export const PAINTING_OFFER = Object.freeze({ classTsid: PAINTING_CLASS, cost: 350, desc: PAINTING_DESC });
