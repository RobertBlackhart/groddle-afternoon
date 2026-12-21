/**
 * The Refrigerator and its made styles (ours, idea I489, report #1329; Austin 2026-12-15: "make the
 * Refrigerator an entirely new home storage furniture item that only accepts food items inside, with a
 * few different styles", art job 32 drawn by Grok Bot). Rules only: no Pixi, no DOM.
 *
 * What Glitch had: no refrigerator furniture (only general-purpose Cabinets: 32, 16 and 9 slots).
 *
 * Ours (inventions refrigerator):
 * - A standalone floor storage piece (`bag_furniture_refrigerator`) with 64 slots (4 x 16, 4 rows
 *   shown at once, scrolling as Big Cabinet does) that only accepts food, drinks and cooking
 *   ingredients (`FRIDGE_FOOD_CLASSES` in js/pack-slots-data.js, mirrored to the site ledger in
 *   data/pack-slots.json via the 'f' flag).
 * - Crafted with a Construction Tool (`REFRIGERATOR_RECIPE`, Engineering I + Furnituremaking II,
 *   using Metal Bars, Metal Rods, Boards, Ice and Snails). Tradeable and auctionable like Cabinets.
 * - Five Glitch-style looks cut by tools/refrigerator-styles/build.py: Classic Retro Mint as the
 *   base piece (free revert) and four styles in js/furniture-upgrades.js (`9401`-`9404`, past the
 *   catalog's 1-721, trophy cases' 9001-9008, bookcases' 9101-9105, snap frames' 9201-9202 and
 *   Testers' Lab's 9301-9325). Cottage Cream & Sky is free; Wooden Oak Icebox (15) and Firebog
 *   Bottletree Coldbox (25) are Bonus Furniture Upgrade eligible; Brass & Pipe Workshop Coldbox (40)
 *   matches the metal-trimmed workshop styles.
 * - Flat usable top surface (`surface: 185`, `top: 0`), so jars, lamps and tabletop items rest
 *   cleanly on top of all five styles.
 */

export const REFRIGERATOR_CLASS = 'bag_furniture_refrigerator';

/** Where the four style upgrades live: <id>.webp at 1x and <id>@3x.webp beside it. */
export const REFRIGERATOR_STYLE_DIR = 'assets/sprites/furniture/upgrades/bag_furniture_refrigerator';

/** Base art (Classic Retro Mint), from tools/refrigerator-styles/built.json. */
export const REFRIGERATOR_ART = Object.freeze({
  path: 'assets/sprites/furniture/bag_furniture_refrigerator@3x.webp',
  w: 110,
  h: 187,
  top: 0,
  foot: -18,
});

/** Storage grid: 4 x 16 = 64 food-and-drink slots, 4 rows visible at once (scrolls cleanly). */
export const REFRIGERATOR_SLOTS = Object.freeze({
  cols: 4,
  rows: 16,
  rowsDisplay: 4,
  foodOnly: true,
});

/** The Refrigerator as an inventory / economy / trade item. */
export const REFRIGERATOR_ITEM = Object.freeze({
  label: 'Refrigerator',
  namePlural: 'Refrigerators',
  desc: 'A roomy coldbox with 64 slots for food, drinks, and cooking ingredients. Keeps your kitchen staples neat and ready, and Change Style switches between five chilled looks.',
  baseCost: 2400,
  stackMax: 1,
  tags: Object.freeze(['no_rube', 'furniture']),
});

/** Furniture catalog row (same shape as homes-catalog.js bag_furniture_cabinet). */
export const REFRIGERATOR_DECOR = Object.freeze({
  classTsid: REFRIGERATOR_CLASS,
  label: REFRIGERATOR_ITEM.label,
  desc: REFRIGERATOR_ITEM.desc,
  baseCost: REFRIGERATOR_ITEM.baseCost,
  placementSet: Object.freeze(['bookshelf']),
  slot: 'floor',
  tabletop: false,
  canFlip: true,
  art: REFRIGERATOR_ART,
  surface: 185,
  upgrades: 4,
  recipe: Object.freeze({
    id: 'refrigerator',
    tool: 'construction_tool',
    name: 'Refrigerator',
  }),
  storeCost: null,
  source: 'ours (#1329, I489): js/refrigerator.js; art job 32 (tools/refrigerator-styles/build.py)',
});

/**
 * The four style upgrades in the brief's order (B to E). `w`, `h`, `top` and `foot` come from
 * tools/refrigerator-styles/built.json (kept in step by tests/refrigerator-i489.test.js).
 */
export const REFRIGERATOR_STYLES = Object.freeze([
  Object.freeze({ id: '9401', name: 'Cottage Cream & Sky Refrigerator', credits: 0, w: 116, h: 187, top: 0, foot: -18 }),
  Object.freeze({ id: '9402', name: 'Wooden Oak Icebox', credits: 15, w: 111, h: 189, top: 0, foot: -20 }),
  Object.freeze({ id: '9403', name: 'Firebog Bottletree Coldbox', credits: 25, w: 117, h: 187, top: 0, foot: -18 }),
  Object.freeze({ id: '9404', name: 'Brass & Pipe Workshop Coldbox', credits: 40, w: 130, h: 187, top: 0, foot: -18 }),
]);

function styleRow(s) {
  return Object.freeze({
    name: s.name,
    credits: s.credits,
    visible: true,
    art: Object.freeze({
      path: `${REFRIGERATOR_STYLE_DIR}/${s.id}@3x.webp`,
      w: s.w,
      h: s.h,
      foot: s.foot,
      top: s.top,
    }),
  });
}

/** Upgrade rows in js/furniture-upgrades-data.js's shape. */
export const REFRIGERATOR_UPGRADES = Object.freeze({
  [REFRIGERATOR_CLASS]: Object.freeze({
    canRevert: true,
    upgrades: Object.freeze(Object.fromEntries(REFRIGERATOR_STYLES.map((s) => [s.id, styleRow(s)]))),
  }),
});

/**
 * Construction Tool recipe (ours): shaped beside Tiny Speck's Cabinet (262: 2 metal_post, 2 wood_post,
 * 12 board, 20 snail; 200 energy, 80 iMG, 5 s, wear 2, limit 5), swapping wood posts for Metal Rods
 * and Ice to cool the box.
 */
export const REFRIGERATOR_RECIPE = Object.freeze({
  id: 'refrigerator',
  name: 'Refrigerator',
  tool: 'construction_tool',
  energyCost: 200,
  xpReward: 80,
  waitMs: 5000,
  inputs: Object.freeze([
    Object.freeze({ classTsid: 'metal_post', qty: 2 }),
    Object.freeze({ classTsid: 'metal_rod', qty: 4 }),
    Object.freeze({ classTsid: 'board', qty: 10 }),
    Object.freeze({ classTsid: 'ice', qty: 10 }),
    Object.freeze({ classTsid: 'snail', qty: 20 }),
  ]),
  outputs: Object.freeze([Object.freeze({ classTsid: REFRIGERATOR_CLASS, qty: 1 })]),
  skill: 'engineering_1',
  skills: Object.freeze(['engineering_1', 'furnituremaking_2']),
  achievements: Object.freeze([]),
  toolWear: 2,
  taskLimit: 5,
  learnt: 1,
  source: 'ours (#1329, I489, inventions refrigerator): shaped beside Tiny Speck\'s Cabinet (262) recipe with Ice and Metal Rods',
});

/**
 * EZ Cooking II Familiar quest introducing the Refrigerator (ours, #1329 / I489; Austin 2026-12-15).
 * Triggers when learning EZ Cooking II (and catches up for veterans who already have it), asking
 * for 5 Ice plus two EZ Cooking II Knife & Board dishes (Simple Slaw and Fruit Salad), and rewards
 * the player's first Refrigerator ready to place in Decorate. Additional Refrigerators stay
 * craftable via REFRIGERATOR_RECIPE (Engineering I + Furnituremaking II).
 */
export const REFRIGERATOR_QUEST_ID = 'ezcooking_refrigerator';

export const REFRIGERATOR_QUEST = Object.freeze({
  classTsid: REFRIGERATOR_QUEST_ID,
  title: 'Keep It Fresh',
  desc: 'Collect 5 <a href="event:item|ice">Ice</a> and use your <a href="event:item|knife_and_board">Knife & Board</a> to make a <a href="event:item|simple_slaw">Simple Slaw</a> and a <a href="event:item|fruit_salad">Fruit Salad</a> to earn your very own Refrigerator.',
  offer: 'Cooking up a storm, kid? Your pack is going to burst with leftovers at this rate.<split butt_txt="Where else do I put them?" />I have just the thing for a kitchen like yours. Grab 5 <a href="event:item|ice">Ice</a> and whip up a <a href="event:item|simple_slaw">Simple Slaw</a> and a <a href="event:item|fruit_salad">Fruit Salad</a> on your <a href="event:item|knife_and_board">Knife & Board</a>.<split butt_txt="Sounds refreshing!" />Bring those together and I will set you up with a real coldbox for your home.',
  completion: 'Crisp, fresh, and chilled to perfection! Here is your very own Refrigerator. Open Decorate at home to place it in your kitchen, stash up to 64 stacks of food and drinks inside, and try Change Style to pick your favorite look.',
  requirements: Object.freeze([
    Object.freeze({
      id: 'rfr1',
      type: 'item',
      name: 'rfr1',
      num: 5,
      classId: 'ice',
      desc: 'Collect 5 Ice',
      remove: true,
    }),
    Object.freeze({
      id: 'rfr2',
      type: 'make',
      name: 'rfr2',
      num: 1,
      desc: 'Make a Simple Slaw',
      recipeId: '1',
      recipeName: 'Simple Slaw',
      tool: 'knife_and_board',
      outputClass: 'simple_slaw',
      recipeKey: 'simple_slaw',
    }),
    Object.freeze({
      id: 'rfr3',
      type: 'make',
      name: 'rfr3',
      num: 1,
      desc: 'Make a Fruit Salad',
      recipeId: '13',
      recipeName: 'Fruit Salad',
      tool: 'knife_and_board',
      outputClass: 'fruit_salad',
      recipeKey: 'fruit_salad',
    }),
  ]),
  rewards: Object.freeze({
    xp: 200,
    currants: 100,
    energy: 25,
    favor: Object.freeze({
      0: Object.freeze({ giant: 'pot', points: 20 }),
    }),
    items: Object.freeze({
      0: Object.freeze({ class_tsid: REFRIGERATOR_CLASS, label: 'Refrigerator', count: 1 }),
    }),
  }),
  prereqQuests: Object.freeze([]),
  isJob: false,
  autoComplete: false,
  isRepeatable: false,
  isEmergency: false,
  isMultiplayer: false,
  hideQuestlog: false,
  familiarTurnin: true,
  silentComplete: false,
  showAlert: false,
  offerFirst: true,
  prerequisites: Object.freeze([
    Object.freeze({ condition: 'has_skill', value: 'ezcooking_2', not: 0 }),
  ]),
  endNpcs: Object.freeze([]),
  locations: Object.freeze([]),
  instanced: false,
  needsStart: false,
  hasCanOffer: false,
  offerTriggers: Object.freeze([
    Object.freeze({ type: 'skill', skill: 'ezcooking_2' }),
  ]),
  offerNote: 'ours (#1329 / I489): offered on learning EZ Cooking II to introduce the Refrigerator',
  solo: true,
  ours: true,
});

/** Merge Keep It Fresh into the quest catalog without modifying Tiny Speck's quests.json. */
export function withRefrigeratorQuest(catalog) {
  if (!catalog || typeof catalog !== 'object' || catalog[REFRIGERATOR_QUEST_ID]) return catalog;
  return { ...catalog, [REFRIGERATOR_QUEST_ID]: JSON.parse(JSON.stringify(REFRIGERATOR_QUEST)) };
}
