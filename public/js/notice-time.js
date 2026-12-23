/**
 * Pop-ups stay (idea I19, players'; ours, Austin 2026-12-23; Glitch offered no choice, its growls held a flat
 * 4 s, GrowlQueue.as 29): how long a notice stays up before it goes.
 *  - Normal (the default, as before): its reading time (js/read-time.js).
 *  - Longer: one and a half times that. Longest: twice.
 *  - Until I close it: each has a close button and stays until it is pressed; only NOTICE_LIMIT stand at once,
 *    so the oldest still makes way for a new one. The Activity log keeps every line either way.
 * Only the notices (js/notify.js) and Classic's one line of them (js/classic/classic-growl.js): speech bubbles,
 * the amounts that rise from the avatar and the award screens keep their own times.
 *
 * A newer notice may push out the oldest only after `room` ms, longer for a player who reads slower.
 *
 * The choice lives in localStorage['groddle.noticeTime'] and follows the character (js/synced-prefs.js).
 * Controls: Settings' Display tab (js/ui/settings-window.js) and Classic's Preferences (js/classic/classic-prefs.js).
 */

export const NOTICE_TIME_KEY = 'groddle.noticeTime';
export const NOTICE_TIME_DEFAULT = 'normal';
export const NOTICE_TIME_LABEL = 'Pop-ups stay';
export const NOTICE_TIME_CHOICES = Object.freeze([
  Object.freeze({ value: 'normal', label: 'Normal', hint: 'Long enough to read once.', factor: 1, room: 1500, keep: false }),
  Object.freeze({ value: 'longer', label: 'Longer', hint: 'Half as long again.', factor: 1.5, room: 2500, keep: false }),
  Object.freeze({ value: 'longest', label: 'Longest', hint: 'Twice as long.', factor: 2, room: 4000, keep: false }),
  Object.freeze({ value: 'keep', label: 'Until I close it', hint: 'Each has a close button. When more come, the oldest goes.', factor: 2, room: 4000, keep: true }),
]);

/** PURE: a stored or chosen value as one of the choices; anything else is Normal. */
export function parseNoticeTime(v) {
  return NOTICE_TIME_CHOICES.some((c) => c.value === v) ? v : NOTICE_TIME_DEFAULT;
}

/** PURE: a choice's numbers: { factor, room, keep }. */
export function noticeTiming(value = NOTICE_TIME_DEFAULT) {
  const c = NOTICE_TIME_CHOICES.find((x) => x.value === parseNoticeTime(value));
  return { factor: c.factor, room: c.room, keep: c.keep };
}

/** The setting for one window (the module's default binds globalThis; tests pass a fake store). */
export function createNoticeTime({ win = globalThis, storage } = {}) {
  const store = storage !== undefined ? storage : (() => { try { return win?.localStorage; } catch { return null; } })();
  let value = NOTICE_TIME_DEFAULT;
  try { value = parseNoticeTime(store?.getItem(NOTICE_TIME_KEY)); } catch { /* Normal */ }
  const listeners = new Set();
  return {
    get: () => value,
    timing: () => noticeTiming(value),
    set(v) {
      const next = parseNoticeTime(v);
      if (next === value) return value;
      value = next;
      try { store?.setItem(NOTICE_TIME_KEY, value); } catch { /* the choice just won't be remembered */ }
      for (const fn of [...listeners]) {
        try { fn(value); } catch (err) { console.error(err); }
      }
      return value;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

/** This window's setting: { get, set, timing, onChange }. */
export const noticeTime = createNoticeTime();
