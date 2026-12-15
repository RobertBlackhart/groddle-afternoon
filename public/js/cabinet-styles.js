/**
 * 2011 old-house cabinet styles (report #1333, idea I490; ours, following js/trophy-case-styles.js).
 * Rules only: no Pixi, no DOM.
 *
 * What Glitch had (tinyspeck/glitch-GameServerJS, CC0): fourteen 2011 house cabinets
 * (items/bag_cabinet_{crap,ok,nice,fancy,alakol,bottletree,heights,treehouse,barrel}*.js), each
 * with its own capacity (6, 12, 18, 24, or 32 slots) and never restyled.
 *
 * Ours: Change Style for any 2011 old cabinet (including the Treehouse 3x6 Cabinet, OK 3x6 Cabinet,
 * Crap/Nice/Fancy/Alakol/Bottletree/Heights cabinets, and Barrel) through the same picker and rules
 * as every furniture style (js/furniture-upgrades.js). Upgrade IDs 9501-9514 sit in a dedicated
 * non-colliding block past catalog (1-721), trophy cases (9001-9008), bookcases (9101-9105),
 * snap frames (9201-9203), Tester Lab (9301-9325), and Refrigerator (9401-9404).
 *
 * Changing style changes ONLY the visual look, label, and top surface (art.top): storage capacity
 * (cols, rows, rowsDisplay) and contents stay 100% keyed to the cabinet's own classTsid, so no
 * items or slots are ever lost. Pricing matches trophy-case-styles.js: crap/ok/barrel free, nice
 * 10k, regional (bottletree/heights/treehouse) 15k, fancy/alakol 25k; own base look is always free.
 */

import { OLD_CABINETS } from './old-house-storage-data.js?v=fa3e6097';

/**
 * The fourteen 2011 cabinet styles, cheapest first. `id` is the saved upgradeId (9501-9514);
 * `credits` converts to currants at CURRANTS_PER_CREDIT (1,000 currants/credit).
 */
export const CABINET_STYLES = Object.freeze([
  Object.freeze({ id: '9501', cls: 'bag_cabinet_crap_2_3', credits: 0 }),
  Object.freeze({ id: '9502', cls: 'bag_cabinet_crap_3_3', credits: 0 }),
  Object.freeze({ id: '9503', cls: 'bag_cabinet_ok_2_3', credits: 0 }),
  Object.freeze({ id: '9504', cls: 'bag_cabinet_ok_3_3', credits: 0 }),
  Object.freeze({ id: '9505', cls: 'bag_cabinet_ok_3_4', credits: 0 }),
  Object.freeze({ id: '9506', cls: 'bag_cabinet_ok_4_4', credits: 0 }),
  Object.freeze({ id: '9507', cls: 'bag_cabinet_barrel', credits: 0 }),
  Object.freeze({ id: '9508', cls: 'bag_cabinet_nice_3_4', credits: 10 }),
  Object.freeze({ id: '9509', cls: 'bag_cabinet_nice_4_4', credits: 10 }),
  Object.freeze({ id: '9510', cls: 'bag_cabinet_bottletree_3_3', credits: 15 }),
  Object.freeze({ id: '9511', cls: 'bag_cabinet_heights_3_3', credits: 15 }),
  Object.freeze({ id: '9512', cls: 'bag_cabinet_treehouse_3_3', credits: 15 }),
  Object.freeze({ id: '9513', cls: 'bag_cabinet_fancy_4_4', credits: 25 }),
  Object.freeze({ id: '9514', cls: 'bag_cabinet_alakol_4_4', credits: 25 }),
]);

/** Every 2011 old-house cabinet class. */
export const OLD_CABINET_CLASSES = Object.freeze(Object.keys(OLD_CABINETS));

/**
 * Upgrade rows in js/furniture-upgrades-data.js's shape, one per old cabinet class: every style
 * except the cabinet's own look (which is its free base, upgrade 0). Each row carries that look's
 * full art metadata (path, w, h, foot, swfFoot, top), so rendering and top surfaces (#1161) follow
 * the chosen style while storage capacity and contents stay untouched.
 */
export const CABINET_STYLES_UPGRADES = Object.freeze(Object.fromEntries(OLD_CABINET_CLASSES.map((cls) => {
  const upgrades = {};
  for (const s of CABINET_STYLES) {
    if (s.cls === cls) continue;
    const d = OLD_CABINETS[s.cls];
    if (!d?.art) continue;
    upgrades[s.id] = Object.freeze({
      name: d.label,
      credits: s.credits,
      visible: true,
      art: Object.freeze({ ...d.art }),
    });
  }
  return [cls, Object.freeze({ canRevert: true, changeOnly: true, upgrades: Object.freeze(upgrades) })];
})));

/** Whether `cls` is one of the 2011 old-house cabinets. */
export function isOldCabinetClass(cls) {
  return OLD_CABINET_CLASSES.includes(String(cls || ''));
}

/** The cabinet class whose look a placed old cabinet shows: its style's, else its own class. */
export function cabinetLookOf(cls, upgradeId = '') {
  const style = CABINET_STYLES.find((s) => s.id === String(upgradeId || ''));
  return style && CABINET_STYLES_UPGRADES[cls]?.upgrades?.[style.id] ? style.cls : String(cls || '');
}
