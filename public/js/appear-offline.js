/**
 * The "Appear offline" switch wherever the game shows it (#1761, I751, Austin's pick A 2026-12-23: on a phone it was
 * five taps down, under the email and password forms): the Settings window's Account tab, the Social drawer's Buddies
 * tab and its badge. The setting is the account's (site PresenceSetting.php) and presence-mp-feature.js holds it, so
 * every copy follows a switch made anywhere: here, the Account window, the phone page, /chat/ or another device.
 * The Account window's and the phone page's own box is js/account-forms.js mountPresenceSetting.
 */
export const APPEAR_OFFLINE_TEXT = Object.freeze({
  label: 'Appear offline',
  hint: 'Nobody sees you online, buddies included. Players on your street still see you.',
  short: 'Hides you from every online list, buddies included.', // Settings: one line
  badge: 'Appearing offline',
  badgeTip: 'You appear offline. Press to change it.',
  failed: "That didn't change. Try again in a moment.",
});

/**
 * A switch for `presence` ({ off, change(off) => Promise, onChange(fn) => stop }). `say(text)` gets the reason when a
 * change did not go, and '' when one is made. Returns { input, draw, stop }.
 */
export function appearOfflineSwitch(doc, presence, { id = '', className = '', say = () => {} } = {}) {
  const input = doc.createElement('input');
  input.setAttribute('type', 'checkbox');
  input.setAttribute('role', 'switch');
  if (id) input.setAttribute('id', id);
  if (className) input.setAttribute('class', className);
  input.setAttribute('aria-label', APPEAR_OFFLINE_TEXT.label);
  input.setAttribute('data-appear-offline', '');
  let busy = false;
  const draw = () => {
    if (busy) return;
    input.checked = presence.off === true;
    input.setAttribute('aria-checked', String(input.checked));
  };
  input.addEventListener('change', async () => {
    if (busy) { input.checked = !input.checked; return; }
    busy = true;
    say('');
    input.setAttribute('aria-checked', String(input.checked));
    // Not `disabled`: that would drop the keyboard from it.
    input.setAttribute('aria-busy', 'true');
    try {
      await presence.change(input.checked);
    } catch (e) {
      say(e?.message || APPEAR_OFFLINE_TEXT.failed);
    } finally {
      busy = false;
      input.removeAttribute('aria-busy');
      draw();
    }
  });
  const stop = presence.onChange?.(draw) || (() => {});
  draw();
  return { input, draw, stop };
}
