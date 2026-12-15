/**
 * Live chat message editing with revision history viewable by all viewers.
 *
 * - Who can edit: the message author, on any kept line (or thread reply) in Global Chat,
 *   Live Help, Trade Channel, Greeters, or a player group's chat. Never Local, party, or notes.
 * - Who can view edit history: every signed-in viewer who may read that channel or group.
 * - How: clicking the Edit button opens an inline edit form in the Social drawer; saving calls
 *   POST /groddle/v1/chat/channels/<key>/lines/<lid>/edit (groddle-afternoon-site ChatHistory::editLine),
 *   which records the prior text in groddle_chat_line_revisions and notifies the realtime server
 *   (groddle-afternoon-server chatedit.go chat_edit) to broadcast chat_edited live to everyone.
 *   Clicking "(edited)" on any edited line opens its edit history card (GET .../revisions).
 */
import { lineLidOf } from './chat-delete.js?v=6263fc0c';
import { CHAT_MAX_CHARS } from './ui/chat-input.js?v=5c0cf06e';

/** Plain copy (no em-dashes or en-dashes). */
export const EDIT_TEXT = Object.freeze({
  button: 'Edit line',
  buttonLabel: 'Edit your line',
  inputLabel: 'Edit your message',
  save: 'Save',
  cancel: 'Cancel',
  editedTag: '(edited)',
  revisionsLabel: 'View edit history',
  revisionsTitle: 'Edit history',
  closeRevisions: 'Close edit history',
  original: 'Original',
  current: 'Current',
  editStep: (n) => `Edit ${n}`,
  loading: 'Loading edit history...',
  empty: 'No earlier versions kept.',
  blank: 'Write something first.',
  unchanged: 'Nothing changed.',
  failed: 'That didn\'t work. Try again in a moment.',
});

/** PURE: the site's channel key ('global', 'help', 'trade', 'greeters', 'group-<id>') for an editable drawer chat, or ''. */
export function editableChannel(chatId) {
  const c = String(chatId || '');
  if (c === 'global' || c === 'help' || c === 'trade' || c === 'greeters') return c;
  const m = /^group:([1-9]\d{0,18})$/.exec(c);
  return m ? `group-${m[1]}` : '';
}

/** PURE: whether the drawer draws an Edit button on a line: editable channel, author's own kept line. */
export function mayEdit({ chatId = '', line = null } = {}) {
  return editableChannel(chatId) !== '' && Boolean(line) && line.mine === true && !line.note && !line.sep && lineLidOf(line.rk) > 0;
}

/** PURE: normalizes edited chat text the same way the server's cleanChat does. */
export function cleanEditText(raw) {
  return String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX_CHARS);
}

/**
 * PURE: returns a new lines array with the matching lid's text, edited timestamp, and revisions updated;
 * returns the same array reference if the lid is not present.
 */
export function applyLineEdit(lines, { lid = 0, text = '', edited = 0, revisions = null } = {}) {
  const n = Math.floor(Number(lid)) || 0;
  const nextText = String(text || '');
  if (!n || !nextText || !Array.isArray(lines)) return lines;
  const idx = lines.findIndex((l) => (Math.floor(Number(l?.lid)) || lineLidOf(l?.rk)) === n);
  if (idx < 0) return lines;
  const cur = lines[idx];
  const updated = {
    ...cur,
    text: nextText,
    edited: Math.max(1, Math.floor(Number(edited)) || Date.now()),
    ...(Array.isArray(revisions) ? { revisions } : {}),
  };
  const out = lines.slice();
  out[idx] = updated;
  return out;
}

/** PURE: formats a revision timestamp cleanly for the edit history card. */
export function formatRevisionTime(ms) {
  const n = Math.floor(Number(ms)) || 0;
  if (!(n > 0)) return '';
  const d = new Date(n);
  if (Number.isNaN(d.getTime())) return '';
  const h = d.getHours();
  const time = `${((h + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()}, ${time}`;
}
