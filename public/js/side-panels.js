/**
 * DARK SIDE PANELS (#1772, I754; Austin 2026-12-23, Explainer dec-23-afternoon-calls, A). Ours: a player
 * found the panels beside a street narrower than the window distracting, because they take the street's own
 * edge colours and change as you walk (game.js syncStageMargins, #1614). On, they are one plain dark
 * colour that never changes. Glitch kept its page's plain colour there.
 *
 * Off by default, except where the device asks for less motion (prefers-reduced-motion): there it starts
 * on, until the player chooses. A device setting (localStorage, read in try/catch): Settings, Display.
 */
export const SIDE_PANELS_KEY = 'groddle.darkSidePanels';
export const SIDE_PANELS_LABEL = 'Dark side panels';
export const SIDE_PANELS_HINT = "On a wide window, plain dark beside a narrow street instead of the street's colours.";
/** The one colour, near black. */
export const SIDE_PANELS_DARK = '#141416';

/** PURE: dark or not, from the stored word and whether the device asks for less motion. */
export function darkSidePanels(stored, reducedMotion = false) {
  if (stored === 'on') return true;
  if (stored === 'off') return false;
  return Boolean(reducedMotion);
}

/** The setting for one window: { get, set, onChange }. */
export function createSidePanels({ win = globalThis } = {}) {
  const storage = () => { try { return win?.localStorage || null; } catch { return null; } };
  const calm = (() => { try { return win?.matchMedia?.('(prefers-reduced-motion: reduce)') || null; } catch { return null; } })();
  let stored = null;
  try { stored = storage()?.getItem(SIDE_PANELS_KEY) ?? null; } catch { stored = null; }
  const listeners = new Set();
  const get = () => darkSidePanels(stored, calm?.matches);
  const tell = () => { for (const fn of [...listeners]) fn(get()); };
  calm?.addEventListener?.('change', tell);
  return {
    get,
    set(v) {
      stored = v ? 'on' : 'off';
      try { storage()?.setItem(SIDE_PANELS_KEY, stored); } catch { /* not kept past this page */ }
      tell();
      return get();
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

/** This window's setting. */
export const sidePanels = createSidePanels();
