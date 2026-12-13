/**
 * #1209 (Austin 2026-12-11): key diagnostics for a report and a stuck press. emdot's arrow keys stopped on
 * an iPad and only a browser restart brought them back, while click-walking kept working; nothing the game
 * holds explained it. Next time the report says what the game last saw of the keys, so it is known whether
 * the page got the presses at all:
 * - the last keydown and keyup the page heard: key, how long ago, the element it went to (tag#id), and
 *   whether the browser marked it trusted (a scripted press, the phone's Act, is not);
 * - the element with the keyboard now (tag#id);
 * - the keys the game holds as down (game.js `keys`), and the last time js/held-keys.js let them all go and why
 *   (canvas data keysReleased);
 * - what holds the avatar's keys now: game.js inputBlockReason (gameplayInputBlocked's first reason), or
 *   'signpost' while a signpost held by Enter takes the arrows (signpostFocusKey).
 * - #1209 again (v0.107.0): the last movement key press (an arrow or W A S D, outside a text field) and how many
 *   the page heard since it loaded, so typing the report no longer hides whether arrows ever reached the page.
 * - #1278/#1279 (arrows and A/D did nothing in two card rooms while Space worked; not reproduced): the last
 *   arrow or A/D keydown (key, how long ago, the element it went to), whether it reached the game's movement
 *   handler (game.js: 'held' once it took the key as down, 'handler' when it got there and let it be) or not,
 *   and the topmost open card then with its choice count (js/ui/enter-primary.js enterCardSummary: under a card
 *   of two or more choices the arrows move its highlight and never reach the game, while Space passes).
 *   game.js hears the keys first (its capture listener goes on before any other), so a key a card takes is seen.
 * Only the last keydown and keyup are kept, never a history of what was typed, and a key inside a text field
 * is named only as "typing" (a chat line's letters are not sent). One line, at most KEY_LINE_MAX characters,
 * rides in the context's errors list (js/features/bug-report-feature.js reportContext), which the site keeps
 * and shows on a report and a stuck press as it comes (BugReports::context errors), so the site needs no change.
 * Ours: Glitch's reports sent no key state.
 */

export const KEY_LINE_MAX = 600;
/** The most keys named as held (the rest counted). */
const HELD_MAX = 6;

const EDITABLE = 'input, textarea, select, [contenteditable="true"], [contenteditable=""]';
/** The keys that move the avatar (game.js: the arrows, and W A S D). */
export const MOVE_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'A', 'd', 'D', 'w', 'W', 's', 'S']);

/** PURE: an element as tag#id ("CANVAS#", "TEXTAREA#local-chat-input", "BODY#"), or '-' for none. */
export function elementName(el) {
  if (!el || typeof el.tagName !== 'string') return '-';
  const id = typeof el.id === 'string' ? el.id.slice(0, 40) : '';
  return `${el.tagName.toUpperCase()}#${id}`;
}

function editable(el) {
  return Boolean(el?.matches?.(EDITABLE) || el?.isContentEditable);
}

/** #1278: the keys that walk (the arrows, A and D). */
const WALK_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'A', 'd', 'D']);
export const isMoveKey = (key) => WALK_KEYS.has(key);

/**
 * The last key events and the last let-go, kept for the report's line. `cardNow`: the topmost open card
 * ({ name, choices }) or null, asked at a walking key's keydown (#1278).
 */
export function createKeyTrail({ cardNow = () => null } = {}) {
  let down = null;
  let up = null;
  let released = null;
  let moved = null;
  let moves = 0;
  let move = null;
  let moveEvent = null;
  return {
    /** A keydown or keyup the window heard (capture phase), at `now` (ms). */
    note(e, now = Date.now()) {
      if (!e || (e.type !== 'keydown' && e.type !== 'keyup')) return;
      const typing = editable(e.target);
      const row = { key: typing ? 'typing' : String(e.key || '?').slice(0, 20), at: now, on: elementName(e.target), trusted: e.isTrusted !== false, repeat: e.repeat === true };
      if (e.type === 'keydown') down = row;
      else up = row;
      // A movement press (not its auto-repeat), kept past the typing that follows it.
      if (e.type === 'keydown' && !typing && !row.repeat && MOVE_KEYS.has(e.key)) {
        moved = row;
        moves += 1;
      }
      if (e.type === 'keydown' && !typing && isMoveKey(e.key)) {
        let card = null;
        try {
          card = cardNow() || null;
        } catch {
          card = null;
        }
        move = { key: row.key, at: now, on: row.on, reached: '', card: card ? { name: String(card.name || '?').slice(0, 40), choices: Number(card.choices) || 0 } : null };
        moveEvent = e;
      }
    },
    /** #1278: game.js's movement handler got this keydown ('handler'), and took it as held ('held'). */
    reached(e, how = 'handler') {
      if (!move || !e || e !== moveEvent) return;
      if (move.reached !== 'held') move.reached = how;
    },
    /** js/held-keys.js let every held key go (`why`: blur, hidden, contextmenu, field, ...). */
    released(why, now = Date.now()) {
      released = { why: String(why || '?').slice(0, 30), at: now };
    },
    /** The line, from what game.js knows now (keyLine's `state`). */
    line(state = {}, now = Date.now()) {
      return keyLine({ down, up, released, moved, moves, move }, state, now);
    },
    /** Tests and QA: what is kept. */
    snapshot: () => ({ down, up, released, moved, moves, move }),
  };
}

const ago = (at, now) => `${Math.max(0, Math.round((now - at) / 100) / 10)}s ago`;

function eventWords(row, now) {
  if (!row) return 'none';
  return `${row.key} ${ago(row.at, now)} on ${row.on}${row.trusted ? '' : ' (scripted)'}${row.repeat ? ' (repeat)' : ''}`;
}

/** #1278: "ArrowLeft 2s ago on BODY# not reached, card DIV#quest-dialogue 2 choices". */
function moveWords(row, now) {
  const reached = row.reached === 'held' ? 'held' : row.reached ? 'reached' : 'not reached';
  return `${row.key} ${ago(row.at, now)} on ${row.on} ${reached}, card ${row.card ? `${row.card.name} ${row.card.choices} choices` : 'none'}`;
}

/**
 * PURE: "keys: down ArrowLeft 2.1s ago on CANVAS#; up ArrowLeft 1.4s ago on CANVAS#; moved ArrowLeft 2.1s ago
 * on CANVAS# (4 since load); held none; let go blur 30.2s ago; focus BODY#; blocked none", and when a walking key
 * went down, "; move ArrowLeft 2.1s ago on CANVAS# held, card none" (#1278). `state`: { held: the keys held,
 * focused: the active element, blocked: inputBlockReason's answer ('' none) }.
 */
export function keyLine({ down = null, up = null, released = null, moved = null, moves = 0, move = null } = {}, { held = [], focused = null, blocked = '' } = {}, now = Date.now()) {
  const keys = [...(held || [])].map((k) => String(k).slice(0, 20));
  const heldWords = keys.length ? `${keys.slice(0, HELD_MAX).join(' ')}${keys.length > HELD_MAX ? ` +${keys.length - HELD_MAX}` : ''}` : 'none';
  const parts = [
    `down ${eventWords(down, now)}`,
    `up ${eventWords(up, now)}`,
    `moved ${eventWords(moved, now)} (${Math.max(0, Math.floor(Number(moves) || 0))} since load)`,
    `held ${heldWords}`,
    `let go ${released ? `${released.why} ${ago(released.at, now)}` : 'never'}`,
    `focus ${elementName(focused)}`,
    `blocked ${String(blocked || '').slice(0, 40) || 'none'}`,
  ];
  if (move) parts.push(`move ${moveWords(move, now)}`);
  return `keys: ${parts.join('; ')}`.slice(0, KEY_LINE_MAX);
}

/**
 * #1209 (b): a press on the street gives the game the keyboard when nothing has it (the page's body, or an
 * element no longer on the page): iPad WebKit sends a hardware keyboard's keys only to a focused element,
 * and a canvas tapped there is not focused by the tap. Never takes it from a text field or an open sheet
 * (anything else focused keeps it). PURE: `active` document.activeElement, `doc` the document.
 */
export function streetPressTakesFocus(active, doc = globalThis.document) {
  if (!active) return true;
  if (active === doc?.body || active === doc?.documentElement) return true;
  return active.isConnected === false;
}
