/**
 * A MAP'S BANNER ON A PHONE (Austin 2026-12-22, a screenshot of Kindling on his iPhone: "The community maps are
 * difficult to play on the phone"): the banner (js/builder/draft-play.js showDraftBanner) and the Time and weather
 * pill (js/map-view-panel.js) stood over the pack row, on the stick, Act and Jump, or over the avatar when they
 * cleared those. On a phone (html.touch-phone, js/touch-controls.js) it is a short row of pills under the street's
 * name instead: the map's journal or field guide, what you hold, and "Map", which unfolds the rest (whose map it is,
 * that nothing is saved, versions, the way back, the vote, time and weather). It opens for a moment when you arrive
 * and folds at the first touch elsewhere. Computers keep the banner where it was.
 *
 *   foldForPhone(doc, note)   makes the banner that row whenever the page is a phone's; answers a stop function
 *   placePanel(doc, panel)    where a window that hangs off the banner goes: over it, or on a phone under it
 */
const SHOW_MS = 5000;
const EDGE = 8;
const MORE_ID = 'draft-banner-more';
/** What stays in the row while it is folded: the journal's or the guide's button, and what you hold. */
const KEEP = '#map-journal-button, #map-guide-button, #map-hands, #draft-banner-more, style';
const RULES = `
#draft-banner[data-phone]{left:max(${EDGE}px,env(safe-area-inset-left,0px))!important;bottom:auto!important;gap:6px!important;box-sizing:border-box;max-width:calc(100vw - ${EDGE * 2}px)!important;flex-wrap:wrap!important;white-space:normal!important}
#draft-banner[data-phone="shut"]{padding:0!important;background:none!important;pointer-events:none}
#draft-banner[data-phone="shut"]>:not(${KEEP}){display:none!important}
#draft-banner[data-phone="shut"]>:is(button,#map-hands){pointer-events:auto;background:color-mix(in srgb, var(--c-green-37) 88%, transparent)!important;border-color:transparent!important}
#draft-banner[data-phone="shut"]>#map-hands{padding:4px 10px;border-radius:999px}
#draft-banner[data-phone="open"]{padding:8px 12px!important;border-radius:14px!important;row-gap:8px!important;background:color-mix(in srgb, var(--c-green-37) 94%, transparent)!important}
#draft-banner[data-phone]>button,#draft-banner[data-phone]>a,#draft-banner[data-phone] button{min-height:34px!important}
#draft-banner[data-phone]>a{display:inline-flex;align-items:center}
#draft-banner:not([data-phone])>#${MORE_ID}{display:none}`;

const isPhone = (doc) => Boolean(doc?.documentElement?.classList?.contains('touch-phone'));

/** The lowest edge of the HUD's top left (the stats and, upright, the street's name under them), px from the top. */
function underHud(doc, wide) {
  let low = 0;
  for (const el of [doc.querySelector('.top-bar'), doc.getElementById('street-nameplate')]) {
    const r = el?.getBoundingClientRect?.();
    if (r && r.height > 0 && r.top < 120 && r.left < wide) low = Math.max(low, r.bottom);
  }
  return low || 48;
}

export function foldForPhone(doc, note) {
  const win = doc?.defaultView;
  if (!note || !win) return () => {};
  const css = doc.createElement('style');
  css.textContent = RULES;
  const more = doc.createElement('button');
  more.type = 'button';
  more.id = MORE_ID;
  more.textContent = 'Map';
  more.setAttribute('aria-label', 'About this map');
  more.style.cssText = 'order:-1;font:inherit;cursor:pointer;padding:2px 12px;border-radius:999px;border:1px solid #ffe7a0;background:transparent;color:#ffe7a0;white-space:nowrap';
  note.prepend(css, more);
  let folding = 0;
  const place = () => {
    if (!note.dataset.phone) return;
    const top = `${Math.round(underHud(doc, 200) + 6)}px`;
    if (note.style.top !== top) note.style.top = top;
  };
  const set = (open) => {
    win.clearTimeout?.(folding);
    note.dataset.phone = open ? 'open' : 'shut';
    note.classList.toggle('is-open', open); // its followers (Time and weather) watch the class
    more.setAttribute('aria-expanded', open ? 'true' : 'false');
    place();
  };
  const check = () => {
    if (isPhone(doc) === Boolean(note.dataset.phone)) { place(); return; }
    if (isPhone(doc)) {
      set(true);
      folding = win.setTimeout?.(() => set(false), SHOW_MS);
    } else {
      delete note.dataset.phone;
      note.classList.remove('is-open');
      note.style.top = '';
    }
  };
  more.addEventListener('click', () => { more.blur(); set(note.dataset.phone !== 'open'); });
  const away = (e) => {
    if (note.dataset.phone !== 'open' || note.contains(e.target) || doc.getElementById('map-view')?.contains(e.target)) return;
    set(false);
  };
  doc.addEventListener?.('pointerdown', away, true);
  const watch = typeof win.MutationObserver === 'function' ? new win.MutationObserver(check) : null;
  watch?.observe(doc.documentElement, { attributes: true, attributeFilter: ['class'] });
  win.addEventListener?.('resize', check);
  const later = win.setTimeout?.(place, 1500);
  check();
  return () => {
    watch?.disconnect();
    win.clearTimeout?.(folding);
    win.clearTimeout?.(later);
    win.removeEventListener?.('resize', check);
    doc.removeEventListener?.('pointerdown', away, true);
  };
}

/** Whether the banner is a phone's row just now. */
export const bannerFolded = (doc) => Boolean(doc?.getElementById?.('draft-banner')?.dataset?.phone);

/** A window's place: just over the banner; on a phone just under it, down to the pack row at most. */
export function placePanel(doc, panel) {
  const win = doc?.defaultView;
  const r = doc?.getElementById?.('draft-banner')?.getBoundingClientRect?.();
  if (!panel || !r || !Number.isFinite(r.top) || r.top <= 0) return;
  const tall = win?.innerHeight || 0;
  if (!bannerFolded(doc)) {
    Object.assign(panel.style, { top: '', maxHeight: '', bottom: `${Math.round(tall - r.top + 8)}px` });
    return;
  }
  const top = Math.round(r.top);
  const pack = (doc.getElementById('pack-row') || doc.getElementById('pack-bar'))?.getBoundingClientRect?.();
  const end = pack && pack.height > 0 && pack.top > top + 220 ? pack.top : tall;
  // It covers the row itself, so a sideways phone keeps as much of the window as there is.
  Object.assign(panel.style, { left: `${EDGE}px`, bottom: 'auto', top: `${top}px`, maxHeight: `${Math.max(160, Math.round(end - top - EDGE))}px` });
}
