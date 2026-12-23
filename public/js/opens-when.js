/**
 * When something opens, in words a player can plan by (report #1776, ours 2026-12-23: "opens in 348 min" at the
 * end of a small line sent a player across the world to a closed project). The clock time is the player's own
 * and says so, since the clock on the screen is the game's.
 */

const whole = (v) => Math.max(0, Math.floor(Number(v) || 0));

/** PURE: a wait in minutes, short: "12 min", "2 hours", "5 hours 48 min". */
export function waitShort(mins) {
  const m = Math.max(1, whole(mins));
  if (m < 90) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return `${h} hour${h === 1 ? '' : 's'}${rest ? ` ${rest} min` : ''}`;
}

/** PURE: the clock time it is, by the player's own clock: "at 4:28 PM", "tomorrow at 9:15 AM", "on Dec 26 at 9:15 AM". */
export function clockWhen(until, now = Date.now()) {
  const at = new Date(until);
  const time = at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s+/g, ' ');
  const today = new Date(now);
  if (at.toDateString() === today.toDateString()) return `at ${time}`;
  if (at.toDateString() === new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).toDateString()) return `tomorrow at ${time}`;
  return `on ${at.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} at ${time}`;
}

/** PURE: "in 5 hours 48 min, at 4:28 PM your time", or '' once the time has come. */
export function opensWhen(until, now = Date.now()) {
  const t = Number(until) || 0;
  return t > now ? `in ${waitShort(Math.ceil((t - now) / 60000))}, ${clockWhen(t, now)} your time` : '';
}
