/**
 * Upgrade cards of the remake's own, beside the 275 of js/imagination-data.js (generated from
 * GameServerJS; never edited by hand). Same shape as a generated card, plus `remakeOnly`: the
 * Encyclopedia says it is new in Groddle and the inventory lists it apart from Tiny Speck's.
 * js/imagination.js merges the two; what a card does here is said in js/imagination-remake.js.
 * Card art is made of the client's own layers (assets/imagination/cards), so nothing new to draw.
 */
export const REMAKE_CARDS = Object.freeze({
  // #1710, idea I722 (js/quoin-focus.js). Level and iMG sit between Quoiner the Market I (level 10,
  // 1,500 iMG) and II (level 15, 2,000 iMG): handy with a nearly full tank, and it adds no income.
  quoin_focus: {
    name: 'Quoin Focus',
    desc: 'Choose which kinds of quoin you collect. Click a quoin, or open Quoin Focus in the Menu.',
    cost: 2000,
    chance: 6,
    max_uses: 1,
    config: { bg: 'blue', pattern: 'upgrade', suit: 'upgrade', art: 'quoinmultiple', icon: 'upgrade' },
    conditions: [{ type: 2, level: 10 }],
    rewards: [],
    remakeOnly: true,
  },
});
