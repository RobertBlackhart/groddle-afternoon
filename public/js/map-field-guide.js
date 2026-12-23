/**
 * COMMUNITY MAPS: a map's field guide (js/map-creatures.js fieldGuide), who lives there and who you have
 * met. A button on the map's banner ("Field guide 3 of 47") opens a list, street by street: someone you
 * have said hello to shows their picture and name; the rest are a paw print and what kind they are.
 * It is this visit's only: a map play saves nothing (js/practice-mode.js), so neither does the guide. On a map
 * with quests it is a page of the journal instead (js/map-journal.js), and remembered with the visit.
 */
import { placePanel } from './map-banner-phone.js?v=4ca4efb6';
export const GUIDE_COPY = Object.freeze({
  button: (met, all, friends = null) => (friends === null ? `Field guide ${met} of ${all}` : `Met ${met} of ${all}, friends with ${friends}`),
  title: 'Field guide',
  intro: (met, all) => (met >= all ? 'You have met everyone here. They are all talking about you.' : met ? `You have met ${met} of the ${all} who live here.` : `${all} of them live here. Say hello to one to fill in its page.`),
  friends: (friends, can) => (friends >= can ? 'You have made every friend there is to make.' : friends ? `You are friends with ${friends} of them.` : 'Some of them could become your friends, if you are kind to them.'),
  friend: 'Your friend',
  hearts: (n, max) => `${n} of ${max} hearts`,
  unknown: 'Not met yet',
  close: 'Close',
  met: (name) => `New in your field guide: ${name}`,
  street: (label) => `${label}: you've met everyone!`,
  all: (title) => `Field guide complete! You've met everyone in ${title}.`,
});

const PAW = 'M12 13.4c-2.5 0-5.2 2.2-5.2 4.6 0 1.500 1.100 2.300 2.500 2.300 1 0 1.800-.5 2.700-.5s1.700.5 2.700.5c1.400 0 2.500-.8 2.500-2.300 0-2.400-2.700-4.600-5.200-4.600ZM5.600 9.300c-1.100.3-1.600 1.600-1.200 2.900s1.500 2.100 2.600 1.800 1.600-1.600 1.200-2.900-1.500-2.100-2.600-1.800Zm12.800 0c-1.100-.3-2.200.5-2.600 1.800s.1 2.600 1.200 2.900 2.200-.5 2.600-1.800-.1-2.600-1.200-2.900ZM9.300 4.300c-1.200.1-2 1.400-1.800 2.900s1.200 2.600 2.400 2.500 2-1.400 1.800-2.900-1.200-2.600-2.400-2.500Zm5.400 0c-1.200-.1-2.200 1-2.400 2.500s.6 2.800 1.800 2.900 2.200-1 2.400-2.500-.6-2.800-1.800-2.900Z';
/** The list's look inside a window (`box`: its selector): the guide's own, and a map's journal (js/map-journal.js). */
export const guideListCss = (box) => `${box} .mg-list h3{margin:12px 0 6px;font-family:inherit;font-weight:var(--fw-heavy);font-size:var(--fs-md);display:flex;justify-content:space-between;color:var(--text-moss)}
${box} .mg-list ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:6px}
${box} .mg-list li{display:flex;align-items:center;gap:8px;min-height:48px;padding:4px 8px;border-radius:var(--radius-lg);background:var(--surface-sunken)}
${box} .mg-list li[data-met="1"]{background:var(--surface-moss)}
${box} .mg-list li canvas,${box} .mg-list li svg{flex:none;width:40px;height:40px}
${box} .mg-list li svg{fill:var(--border-strong);opacity:.55}
${box} .mg-list li b{display:block;font-weight:var(--fw-heavy)}
${box} .mg-list li span{display:block;font-size:var(--fs-sm);color:var(--text-muted)}
${box} .mg-list li .mg-friend{color:var(--text-moss);font-weight:var(--fw-heavy)}`;
const CSS = `
#map-guide-button.is-new{animation:map-guide-new .6s ease-out}
@keyframes map-guide-new{30%{background:var(--surface-bright);color:var(--text)}}
#map-guide{position:fixed;left:12px;bottom:56px;z-index:calc(var(--z-dev) + 2);box-sizing:border-box;width:min(400px,calc(100vw - 24px));max-height:min(560px,calc(100dvh - 140px));display:flex;flex-direction:column;border-radius:var(--radius-2xl);background:var(--surface);color:var(--text);font-family:var(--font-round);font-weight:var(--fw-regular);font-size:var(--fs-md);line-height:var(--lh-body);box-shadow:var(--shadow-3);overflow:hidden}
#map-guide[hidden]{display:none}
#map-guide header{display:flex;align-items:center;gap:8px;padding:12px 12px 4px 16px}
#map-guide h2{margin:0;flex:1;font-family:inherit;font-weight:var(--fw-heavy);font-size:var(--fs-xl)}
#map-guide header button{font:inherit;cursor:pointer;min-height:var(--hit);padding:4px 14px;border-radius:var(--radius-pill);border:1px solid var(--border);background:var(--surface-raised);color:inherit}
#map-guide p{margin:0;padding:0 16px 10px;color:var(--text-muted)}
#map-guide .mg-list{overflow:auto;padding:0 16px 14px;overscroll-behavior:contain}
${guideListCss('#map-guide')}
@media (max-width:699px),(max-height:500px){#map-guide{inset:8px!important;width:auto;max-height:none}}
@media (prefers-reduced-motion:reduce){#map-guide-button.is-new{animation:none}}`;

/** PURE: hearts won of those there are, as they stand by a name. */
export const heartsOf = (n, max) => '♥'.repeat(Math.min(n, max)) + '♡'.repeat(Math.max(0, max - n));

/**
 * The guide's state and its page. `groups` is fieldGuide()'s answer; `title` the map's. meet(key,
 * picture) marks someone met (picture: a canvas of them, or null) and answers what that finished:
 * { fresh, met, all, street (its label when everyone on it is met), done }. friend(key) marks them your friend;
 * friends are counted only on a map where somebody can become one (js/map-routines.js). mount(host) puts the button
 * in the banner. No groups: null.
 */
export function createFieldGuide(doc, groups, { title = '' } = {}) {
  const all = (groups || []).reduce((n, g) => n + g.who.length, 0);
  if (!all) return null;
  const met = new Map();
  const pals = new Set();
  /** key -> hearts, of those who have any to give (js/map-routines.js). */
  const warm = new Map();
  const can = groups.reduce((n, g) => n + g.who.filter((w) => w.friend).length, 0);
  const words = () => GUIDE_COPY.button(met.size, all, can ? pals.size : null);
  let button = null;
  let panel = null;
  const el = (tag, attrs = {}, ...kids) => {
    const node = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null) continue;
      if (k === 'text') node.textContent = v; else node.setAttribute(k, v);
    }
    node.append(...kids.filter(Boolean));
    return node;
  };
  const paw = () => {
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', PAW);
    svg.append(path);
    return svg;
  };
  const row = (w) => {
    const got = met.has(w.key);
    return el('li', { 'data-met': got ? '1' : '0' }, (got && met.get(w.key)) || paw(),
      el('div', {}, el('b', { text: got ? w.name : w.about || '?' }), el('span', { text: got ? w.about : GUIDE_COPY.unknown }), got && w.hearts ? el('span', { class: 'mg-friend', role: 'img', 'aria-label': GUIDE_COPY.hearts(warm.get(w.key) || 0, w.hearts), text: heartsOf(warm.get(w.key) || 0, w.hearts) }) : null, pals.has(w.key) ? el('span', { class: 'mg-friend', text: w.hearts ? GUIDE_COPY.friend : `♥ ${GUIDE_COPY.friend}` }) : null));
  };
  /** The guide written into a paragraph and a list. */
  function into(p, list) {
    p.textContent = can ? `${GUIDE_COPY.intro(met.size, all)} ${GUIDE_COPY.friends(pals.size, can)}` : GUIDE_COPY.intro(met.size, all);
    list.replaceChildren(...groups.flatMap((g) => [
      el('h3', {}, el('span', { text: g.label }), el('span', { text: `${g.who.filter((w) => met.has(w.key)).length} of ${g.who.length}` })),
      el('ul', {}, ...g.who.map(row)),
    ]));
  }
  function fill() {
    if (button) button.textContent = words();
    if (panel && !panel.hidden) into(panel.querySelector('p'), panel.querySelector('.mg-list'));
  }
  const flash = () => {
    if (!button) return;
    button.classList.remove('is-new');
    void button.offsetWidth;
    button.classList.add('is-new');
  };
  function show(on) {
    if (!panel) return;
    panel.hidden = !on;
    button?.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) {
      placePanel(doc, panel);
      fill();
      panel.querySelector('button').focus();
    } else if (panel.contains(doc.activeElement)) button?.focus();
  }
  return {
    all,
    get met() { return met.size; },
    get friends() { return pals.size; },
    has: (key) => met.has(key),
    get open() { return Boolean(panel && !panel.hidden); },
    show,
    into,
    /** Take up a kept visit's: who was met, and who is a friend. */
    restore(keys, friends) {
      const here = (key) => groups.some((g) => g.who.some((w) => w.key === key));
      for (const key of keys) if (here(key) && !met.has(key)) met.set(key, null);
      for (const key of friends) if (here(key)) pals.add(key);
      fill();
    },
    /** Someone's hearts now. */
    hearts(key, n) {
      if (warm.get(key) === n) return;
      warm.set(key, n);
      fill();
    },
    /** Changes whenever the page would. */
    stamp: () => `${met.size},${pals.size},${[...met.values()].filter(Boolean).length},${[...warm.values()].join('')}`,
    /** Whether someone met still has no picture (a kept visit has none), and theirs once they are seen again. */
    faceless: (key) => met.has(key) && !met.get(key),
    picture(key, canvas) {
      if (!canvas || !met.has(key)) return;
      met.set(key, canvas);
      fill();
    },
    mount(host) {
      if (!host || button) return button;
      host.append(el('style', { text: CSS }));
      button = el('button', { type: 'button', id: 'map-guide-button', 'aria-expanded': 'false', 'aria-controls': 'map-guide' });
      // The banner's own look (js/map-vote.js's button beside it).
      button.style.cssText = ['font:inherit', 'cursor:pointer', 'padding:2px 10px', 'border-radius:999px', 'border:1px solid #ffe7a0', 'min-height:24px', 'white-space:nowrap', 'background:transparent', 'color:#ffe7a0'].join(';');
      button.addEventListener('click', () => show(panel.hidden));
      const close = el('button', { type: 'button', text: GUIDE_COPY.close });
      close.addEventListener('click', () => show(false));
      panel = el('section', { id: 'map-guide', role: 'dialog', 'aria-label': GUIDE_COPY.title }, el('header', {}, el('h2', { text: GUIDE_COPY.title }), close), el('p', {}), el('div', { class: 'mg-list', tabindex: '0' }));
      panel.hidden = true;
      // The game's keys stay the game's: only Escape is taken here, and nothing typed in the list walks the avatar.
      panel.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.preventDefault(); show(false); }
        e.stopPropagation();
      });
      host.append(button);
      // The banner's words and three buttons do not fit a phone's width on one line.
      Object.assign(host.style, { whiteSpace: 'normal', flexWrap: 'wrap', rowGap: '4px', maxWidth: 'calc(100vw - 24px)', boxSizing: 'border-box', borderRadius: '14px' });
      doc.body.append(panel);
      fill();
      doc.defaultView?.dispatchEvent?.(new doc.defaultView.Event('resize'));
      return button;
    },
    friend(key) {
      if (pals.has(key) || !groups.some((g) => g.who.some((w) => w.key === key && w.friend))) return false;
      pals.add(key);
      flash();
      fill();
      return true;
    },
    meet(key, picture = null) {
      const g = groups.find((x) => x.who.some((w) => w.key === key));
      const fresh = Boolean(g) && !met.has(key);
      if (fresh) {
        met.set(key, picture);
        flash();
        fill();
      }
      return { fresh, met: met.size, all, street: fresh && g.who.every((w) => met.has(w.key)) ? g.label : '', done: fresh && met.size === all, title };
    },
  };
}
