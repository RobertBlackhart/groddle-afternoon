/**
 * Glitchmas Crackers pulled between players (#1257, G947): the wire words and checks of the online pull.
 * The rules are items/glitchmas_cracker.js; the realtime server's cracker.go settles them and its header
 * lists the messages. features/cracker-mp-feature.js draws the others' crackers and passes the puller's
 * side to features/seasons-feature.js.
 */

/** glitchmas_cracker.js:208, the clickable copy's mouse.txt, 30 px over it (txt_delta_y -30, :209). */
export const CRACKER_HELP_TEXT = 'Click to help pull the Glitchmas Cracker.';
export const CRACKER_HELP_TEXT_DY = -30;
/** glitchmas_cracker.js 186-187: the overlay stands 140 px over the puller (delta_y -140). */
export const CRACKER_LIFT = 140;
/** glitchmas_cracker.js:350: crackerPull 3167 ms after the click (the grab clip). */
export const CRACKER_PULL_MS = 3167;

/** A player as the server names one ({ id, name }), or null. */
export function crackerWho(raw) {
  const id = Math.floor(Number(raw?.id));
  if (!Number.isFinite(id) || id <= 0) return null;
  return { id, name: String(raw?.name || '').slice(0, 40) };
}

/** The owner's id in a cracker_end ({ owner: 7 }) or any message naming { owner: { id } }. */
export function crackerOwnerId(msg) {
  const o = msg?.owner;
  const id = Math.floor(Number(typeof o === 'object' && o ? o.id : o));
  return Number.isFinite(id) && id > 0 ? id : 0;
}

/**
 * What a cracker message means to this page: 'mine' (my own cracker), 'helping' (I grabbed someone's),
 * 'other' (someone else's on my street). myId is the realtime client's me.id.
 */
export function crackerRole(msg, myId) {
  const owner = crackerOwnerId(msg);
  if (!owner) return null;
  if (owner === Number(myId)) return 'mine';
  if (crackerWho(msg?.helper)?.id === Number(myId)) return 'helping';
  return 'other';
}
