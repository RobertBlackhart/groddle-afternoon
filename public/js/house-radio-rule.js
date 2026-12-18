/**
 * The House Radio's class and its hard rule (#782, Austin 2026-11-28): it is never sold, auctioned,
 * mailed, given, traded or dropped. Kept apart from js/house-radio.js so every trade path (vendor,
 * auctions, mail, gifts, the trade window, ground drops, furniture for sale) can ask it without
 * loading the radio's music rules. js/house-radio.js re-exports both.
 */
export const HOUSE_RADIO_CLASS = 'furniture_house_radio';
export const HOUSE_RADIO_NO_TRADE = 'Your House Radio stays with your house.';

/**
 * #1539: the Light Switch (js/home-light-switch.js) comes with every home and never leaves it either, so
 * the same rule answers for it (its class kept here, not imported, so this file loads nothing).
 */
export const LIGHT_SWITCH_RULE_CLASS = 'furniture_light_switch';
export const LIGHT_SWITCH_NO_TRADE = 'A Light Switch stays with your home.';

/** The words for a refusal when `classTsid` is the House Radio or a Light Switch, else ''. */
export function houseRadioRefusal(classTsid) {
  const c = String(classTsid || '');
  if (c === HOUSE_RADIO_CLASS) return HOUSE_RADIO_NO_TRADE;
  return c === LIGHT_SWITCH_RULE_CLASS ? LIGHT_SWITCH_NO_TRADE : '';
}
