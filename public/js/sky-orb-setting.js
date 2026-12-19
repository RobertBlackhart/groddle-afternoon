/**
 * SUN AND MOON (ours, Austin 2026-12-12: "Let's include the weather improvements and the sun/moon in the next
 * release"): whether the sun and moon cross the sky (js/sky-orb.js, features/sky-orb-feature.js), a device
 * preference like the night tint (js/night-tint.js). On is the default; off hides them at once.
 *
 * The choice lives in localStorage['groddle.skyOrb'] ('on' or 'off', read and written in try/catch: private
 * windows), copied into the character save (js/synced-prefs.js); never sent to the realtime server.
 *
 * Controls: Settings' Display tab in Modern (js/ui/settings-window.js) and Preferences on `,` in Classic
 * (js/classic/classic-prefs.js). In solo `?skyorb=0` (or 1) wins over it for QA (sky-orb.js skyOrbOptions).
 */

export const SKY_ORB_STORAGE_KEY = 'groddle.skyOrb';
export const SKY_ORB_EVENT = 'groddle:sky-orb';
export const SKY_ORB_DEFAULT = true;
export const SKY_ORB_LABEL = 'Sun and moon in the sky';
export const SKY_ORB_HINT = 'A sun by day and a moon by night cross the sky with the game clock.';

/** PURE: the stored words as on (true) or off (false); anything else is the default. */
export function parseSkyOrb(v) {
  if (v === 'off' || v === false || v === '0' || v === 'false') return false;
  if (v === 'on' || v === true || v === '1' || v === 'true') return true;
  return SKY_ORB_DEFAULT;
}

export function loadSkyOrb(storage) {
  try {
    return parseSkyOrb(storage?.getItem(SKY_ORB_STORAGE_KEY) ?? null);
  } catch {
    return SKY_ORB_DEFAULT;
  }
}

export function saveSkyOrb(on, storage) {
  try {
    storage?.setItem(SKY_ORB_STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    /* the choice just won't be remembered */
  }
}

/**
 * The setting for one window (the module's default binds globalThis; tests pass a fake). set() stores it, tells
 * onChange listeners and sends `groddle:sky-orb`.
 */
export function createSkyOrbSetting({ win = globalThis, storage } = {}) {
  const store = storage !== undefined ? storage : (() => { try { return win?.localStorage; } catch { return null; } })();
  let on = loadSkyOrb(store);
  const listeners = new Set();
  return {
    get: () => on,
    set(v) {
      const next = Boolean(v);
      if (next === on) return on;
      on = next;
      saveSkyOrb(on, store);
      for (const fn of [...listeners]) {
        try { fn(on); } catch (err) { console.error(err); }
      }
      try {
        if (typeof win?.CustomEvent === 'function') win.dispatchEvent(new win.CustomEvent(SKY_ORB_EVENT, { detail: { on } }));
      } catch { /* no window events (tests) */ }
      return on;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

const setting = createSkyOrbSetting();
/** This window's choice: true shows the sun and moon. */
export const skyOrbOn = () => setting.get();
export const setSkyOrb = (on) => setting.set(on);
export const onSkyOrbChange = (fn) => setting.onChange(fn);
/** The shared setting object ({ get, set, onChange }). */
export const skyOrbSetting = setting;
