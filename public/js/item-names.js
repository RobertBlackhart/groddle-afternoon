/**
 * The one way a player-facing line names an item: floats, growls, toasts, reward rows and Activity
 * lines all call itemName / itemCount, so a gain reads "+9 Chunks of Metal Rock" (the item's
 * name_single / name_plural, as GSJS pluralize says it) and never "+9 metal_rock".
 *
 * Lives in js/inventory.js beside the catalog (no import cycle); import it from here.
 *
 * Order: the catalog's label (the pack's own words, which designed items and making-items.json
 * set), then the source's names (js/item-names-data.js, every GSJS item class). A class with
 * neither is a data bug: tests/item-names.test.js fails on one a verb can grant, and the words
 * shown meanwhile are the id made readable ("Metal Rock"), never the id itself.
 */

export {
  hasItemName,
  itemCount,
  itemGain,
  itemName,
  itemNameMisses,
  readableId,
  setItemNameMissHook,
  sourceItemNames,
} from './inventory.js?v=222eac99';
