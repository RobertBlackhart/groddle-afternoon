/**
 * KEEP SCREEN AWAKE (#1684, Yen; Austin 2026-12-21, Explainer dec-21-morning-calls call 5): a phone's screen
 * dimmed and locked during a meditation, which hid the page and stopped the session's ticks. Ours: Glitch ran
 * in Flash on computers and had no such need.
 *
 * The browser's Screen Wake Lock (navigator.wakeLock.request('screen'): iOS Safari 16.4+, Chrome 84+) keeps the
 * screen on while the page shows. The browser lets go of it whenever the page is hidden, so it is asked for
 * again each time the page shows. Two reasons hold it:
 * - a meditation, while it runs (features/meditation-feature.js holds 'meditation');
 * - the device setting "Keep screen awake", off by default, for any play (Settings, Display).
 * Where the browser has no wake lock nothing happens, and the setting row says so.
 *
 * The choice lives in localStorage['groddle.keepAwake'] ('on' or 'off', in try/catch: private windows). It is a
 * device preference, never copied into the save: a phone that wants it says nothing about a computer.
 */

export const KEEP_AWAKE_STORAGE_KEY = 'groddle.keepAwake';
export const KEEP_AWAKE_LABEL = 'Keep screen awake';
export const KEEP_AWAKE_UNSUPPORTED = 'This browser cannot keep the screen awake.';

/** PURE: the stored words as on (true) or off (false, the default). */
export function parseKeepAwake(v) {
  return v === 'on' || v === true || v === '1' || v === 'true';
}

/** PURE: should the lock be held? Some reason (or the setting) and a showing page. */
export function wantsWakeLock({ reasons = 0, setting = false, visible = true } = {}) {
  return Boolean(visible) && (Boolean(setting) || Number(reasons) > 0);
}

/**
 * One window's wake lock (the module's default binds globalThis; tests pass fakes). hold(reason) and
 * release(reason) count reasons; the setting is get/set/onChange like the other device settings.
 */
export function createScreenWake({ win = globalThis, nav = win?.navigator, doc = win?.document, storage } = {}) {
  const store = storage !== undefined ? storage : (() => { try { return win?.localStorage; } catch { return null; } })();
  let setting = false;
  try { setting = parseKeepAwake(store?.getItem(KEEP_AWAKE_STORAGE_KEY) ?? null); } catch { /* default off */ }
  const reasons = new Set();
  const listeners = new Set();
  let sentinel = null;
  let asking = null;

  const supported = () => typeof nav?.wakeLock?.request === 'function';
  const visible = () => !doc || doc.visibilityState === undefined || doc.visibilityState === 'visible';

  function drop() {
    const s = sentinel;
    sentinel = null;
    if (s && !s.released) s.release?.().catch?.(() => {});
  }

  async function ask() {
    if (asking || (sentinel && !sentinel.released)) return;
    asking = (async () => {
      try {
        const s = await nav.wakeLock.request('screen');
        // Nobody wants it any more by the time it came: give it straight back.
        if (!wantsWakeLock({ reasons: reasons.size, setting, visible: visible() })) {
          s.release?.().catch?.(() => {});
          return;
        }
        sentinel = s;
        s.addEventListener?.('release', () => { if (sentinel === s) sentinel = null; });
      } catch {
        /* refused (low battery, a permissions policy): the screen sleeps as usual */
      } finally {
        asking = null;
      }
    })();
    await asking;
  }

  function sync() {
    if (!supported()) return;
    if (wantsWakeLock({ reasons: reasons.size, setting, visible: visible() })) ask();
    else drop();
  }

  doc?.addEventListener?.('visibilitychange', sync);
  // Safari may refuse a lock asked for without a tap (the saved setting at load): the next tap asks again.
  doc?.addEventListener?.('pointerdown', () => { if (!sentinel) sync(); }, { passive: true });

  // A saved "on" takes the lock as the page comes up (Safari may wait for the first tap, above).
  if (setting) Promise.resolve().then(sync);

  return {
    supported,
    /** Is the lock held now? */
    held: () => Boolean(sentinel && !sentinel.released),
    reasons: () => [...reasons],
    hold(reason) {
      reasons.add(String(reason || 'play'));
      sync();
    },
    release(reason) {
      reasons.delete(String(reason || 'play'));
      sync();
    },
    get: () => setting,
    set(v) {
      const next = Boolean(v);
      if (next === setting) return setting;
      setting = next;
      try { store?.setItem(KEEP_AWAKE_STORAGE_KEY, setting ? 'on' : 'off'); } catch { /* not remembered */ }
      for (const fn of [...listeners]) {
        try { fn(setting); } catch (err) { console.error(err); }
      }
      sync();
      return setting;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** Called once the game is up, so the saved setting takes the lock without waiting for a change. */
    start: sync,
  };
}

export const screenWake = createScreenWake();
