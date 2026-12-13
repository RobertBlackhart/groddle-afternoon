/**
 * WEATHER REGIONS (#796, ours): the weather preview's regions (`?weather=auto`), from #796's table, and
 * which region a hub is in. Kept apart from the weather preview's own module so the Glitchmas snow's spells (js/snow-spells.js) can
 * seed by region without loading the weather preview, which stays solo only.
 *
 * Pure: data and one lookup.
 */

/**
 * The regions' weather for `?weather=auto`, from #796's table (hub ids, inc_data_maps_prod.js).
 * Each state is [preset or 'clear', weight]. Regions with no row stay clear.
 */
export const WEATHER_REGIONS = Object.freeze({
  groddle: Object.freeze({
    label: 'Groddle',
    hubs: ['56', '58', '64', '28', '52'], // Groddle Forest, Meadow, Heights, Old Groddle Forest, The New Start
    states: [['clear', 2], ['light-rain', 3], ['fog', 3]],
  }),
  highlands: Object.freeze({
    label: 'the green highlands',
    hubs: ['76', '105'], // Alakol, Lida
    states: [['clear', 2], ['light-rain', 3], ['fog', 3]],
  }),
  conifer: Object.freeze({
    label: 'the conifer forests',
    hubs: ['98', '75', '120', '123', '88', '97', '93', '121', '92', '100'], // Besara, Bortola, Cauda, Fenneq, Karnata, Muufo, Salatu, Sura, Tamila, Vantalu
    states: [['clear', 2], ['rain', 3], ['thunderstorm', 2], ['fog', 1]],
  }),
  plateau: Object.freeze({
    label: 'the dry plateau',
    hubs: ['114', '112', '109'], // Firozi, Brillah, Rasana
    states: [['clear', 4], ['flurries', 2]],
  }),
  alpine: Object.freeze({
    label: 'the alpine peaks',
    hubs: ['101', '116'], // Aranna, Haraiva
    states: [['clear', 2], ['flurries', 3], ['blizzard', 1]],
  }),
  savanna: Object.freeze({
    label: 'the savanna',
    hubs: ['86', '90', '95', '91', '119', '85'], // Baqala, Choru, Xalanga, Zhambu, Folivoria, Kajuu
    states: [['clear', 4], ['rain', 2]],
  }),
  snow: Object.freeze({
    label: 'the snowfields',
    hubs: ['137', '141'], // Nottis, Drifa
    states: [['flurries', 3], ['blizzard', 2], ['clear', 1]],
  }),
  firebog: Object.freeze({
    label: 'the Firebog',
    hubs: ['72', '71', '99', '63'], // Chakra Phool, Jethimadh, Kalavana, Shimla Mirch
    states: [['firebog', 3], ['smoky-haze', 2], ['embers', 1], ['light-rain', 1]],
  }),
  naraka: Object.freeze({
    label: 'Naraka',
    hubs: ['40'],
    states: [['naraka', 1]],
  }),
});

/** PURE: the region key for a hub id, or null. */
export function weatherRegionOf(hubId) {
  const hub = String(hubId ?? '');
  for (const [key, r] of Object.entries(WEATHER_REGIONS)) if (r.hubs.includes(hub)) return key;
  return null;
}
