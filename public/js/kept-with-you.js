/**
 * #1201 #1207 (Austin 2026-12-11): the classes of the remake's own that stay with whoever holds them,
 * and the one line every way a stack could reach another player says for them, asked up front:
 * - mail's Attach (js/mailbox.js mailAttachSlots: not offered, the line under Attach);
 * - a drop online (game.js packDropBlockReason; js/drops-mp.js shareReason 'kept'), on every place;
 * - a give, and a pack stack dragged onto a player (js/gifts.js giveReason, features/gifts-feature.js);
 * - a trade (js/trade.js untradeableReason) and the Auction House (js/auctions.js auctionable).
 * The Groddle Gazette is one copy a player a day, and it gates a treehouse purchase (js/gazette.js):
 * everyone picks up their own. js/tradeable.js tradeRefusal answers 'no_trade' for it (OWN_WORDS_NOT_TRADED).
 * Solo a drop stays allowed: there is no other player to find it, and it waits where it lies to be
 * picked up again. Glitch had no Gazette; the rule and the words are ours.
 *
 * A Book is no longer one of them (Austin 2026-12-12: "I think we need to expand books to work
 * everywhere like normal items"): it goes by every one of those ways, its words carried as its site key
 * (js/copy-tags.js `book`, js/book-travel.js). The same paths still ask here for it, for one moment
 * only: online, while a Book in the pack waits for the site to keep its words (it has no key yet, so
 * it would travel without them), they say BOOK_WAIT and send nothing (bookWaitLine, set by
 * features/hall-books-feature.js).
 */

export const KEPT_TEXT = Object.freeze({
  groddle_gazette: 'The Gazette stays with you; everyone picks up their own copy.',
});

/** Ours (2026-12-12): what a path says for a Book that cannot travel yet. */
export const BOOK_WAIT = 'Wait a moment, your book is getting ready to travel.';

let bookWait = () => '';

/** features/hall-books-feature.js: the line for a Book while one in the pack waits for its key online, '' once none does. */
export function setBookWait(fn) {
  bookWait = typeof fn === 'function' ? fn : () => '';
}

/**
 * R63 (2026-12-13): other classes whose signed words wait at the site before they travel (a Glitchmas Card,
 * js/glitchmas-cards.js), each with its own line while one in the pack has no key yet (set by its feature).
 */
const copyWaits = new Map();

export function setCopyWait(cls, fn) {
  if (typeof fn === 'function') copyWaits.set(String(cls), fn);
  else copyWaits.delete(String(cls));
}

/** The line for a class that never goes to another player (or a Book or a card that cannot go yet), or '' for any other class. */
export function keptLine(cls) {
  const c = String(cls || '');
  if (c === 'book') return String(bookWait() || '');
  if (copyWaits.has(c)) return String(copyWaits.get(c)() || '');
  return Object.hasOwn(KEPT_TEXT, c) ? KEPT_TEXT[c] : '';
}
