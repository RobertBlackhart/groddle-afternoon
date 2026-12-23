/**
 * A journal: the book on the banner of a community map with quests, badges or items of its own (js/map-real.js).
 * It holds nothing: the quests are the game's (the same ones as in the quest log, Q), the badges and what is made of
 * what too, and the field guide (js/map-field-guide.js) is a page of it. What it shows comes in through one small
 * object of plain rows, so it knows nothing of maps and could open on any quests:
 *
 *   read()   { quests:  [{ id, status 'active' | 'later' | 'done', title, about, from, closing, again, pinned, takeable, steps [{ text, n, of }] }],
 *              badges:  [{ id, name, about, icon, earned, at }],
 *              makings: [{ id, name, icon, have, lines [{ text, item? }], ways [{ id, makes, takes [{ name, icon, n, have, item? }], at, here }] }] }
 *            (an `item` is the id of another of them: pressing the words goes there)
 *   act      { pin(id), offer(id), make(at), log(), over() }: each does the real thing
 *
 * It says where a visit is kept, and has the way to start the map over. Words are drawn as text.
 */
import { placePanel } from './map-banner-phone.js?v=4ca4efb6';
import { guideListCss } from './map-field-guide.js?v=882a5eec';

export const BOOK_COPY = Object.freeze({
  close: 'Close',
  quests: 'Quests',
  badges: 'Badges',
  guide: 'Field guide',
  makings: 'Makings',
  now: 'Under way',
  later: 'Not started yet',
  done: 'Finished',
  none: 'Nothing to do yet. Say hello to somebody.',
  from: (name) => `From ${name}`,
  of: (n, max) => `${n} of ${max}`,
  pin: 'Pin to screen',
  pinned: 'Pinned',
  read: 'Read it again',
  again: 'You can do this one again another day.',
  log: 'Open the quest log (Q)',
  badgeCount: (n, all) => (n >= all ? 'You have every badge there is here.' : `${n} of ${all} badges so far.`),
  noBadge: 'Not earned yet',
  earned: (day) => `Earned ${day}`,
  noMakings: 'Nothing yet. What you pick up here is listed, with where it comes from and what it is good for.',
  makes: (n) => (n > 1 ? `Makes ${n} from` : 'Made from'),
  carry: (n) => `You have ${n}`,
  has: (have, n) => `${have} of ${n}`,
  make: 'Make',
  kept: 'Your visit is remembered in this browser only, on this device. It is not part of your saved game.',
  over: 'Start this map over',
  sure: 'Start over? Everything you did and carry on this map is forgotten.',
  yes: 'Start over',
  no: 'Keep going',
});

const BOX = '#map-journal';
const CSS = `
#map-journal-button.is-new{animation:map-book-new .6s ease-out}
@keyframes map-book-new{30%{background:var(--surface-bright);color:var(--text)}}
${BOX}{position:fixed;left:12px;bottom:56px;z-index:calc(var(--z-dev) + 2);box-sizing:border-box;width:min(420px,calc(100vw - 24px));max-height:min(600px,calc(100dvh - 140px));display:flex;flex-direction:column;border-radius:var(--radius-2xl);background:var(--surface);color:var(--text);font-family:var(--font-round);font-weight:var(--fw-regular);font-size:var(--fs-md);line-height:var(--lh-body);box-shadow:var(--shadow-3);overflow:hidden}
${BOX} [hidden],${BOX}[hidden]{display:none!important}
${BOX} header{display:flex;align-items:center;gap:8px;padding:12px 12px 6px 16px}
${BOX} h2{margin:0;flex:1;font-family:inherit;font-weight:var(--fw-heavy);font-size:var(--fs-xl)}
${BOX} button{font:inherit;cursor:pointer;min-height:var(--hit);padding:4px 14px;border-radius:var(--radius-pill);border:1px solid var(--border);background:var(--surface-raised);color:inherit}
${BOX} [role=tablist]{display:flex;gap:6px;padding:0 16px 8px;flex-wrap:wrap}
${BOX} [role=tab][aria-selected=true]{background:var(--surface-moss);border-color:var(--border-strong);font-weight:var(--fw-heavy)}
${BOX} .mb-page{overflow:auto;padding:0 16px 14px;overscroll-behavior:contain;flex:1 1 auto;min-height:0}
${BOX} p{margin:0 0 8px;color:var(--text-muted)}
${BOX} h3{margin:10px 0 6px;font-family:inherit;font-weight:var(--fw-heavy);font-size:var(--fs-md);color:var(--text-moss)}
${BOX} ul{list-style:none;margin:0;padding:0}
${BOX} .mb-quest{margin:0 0 8px;padding:10px 12px;border-radius:var(--radius-lg);background:var(--surface-sunken)}
${BOX} .mb-quest h4{margin:0;font-family:inherit;font-weight:var(--fw-heavy);font-size:var(--fs-md)}
${BOX} .mb-quest p{margin:2px 0 6px}
${BOX} .mb-from{font-size:var(--fs-sm)}
${BOX} .mb-steps li{display:flex;gap:8px;align-items:flex-start;padding:3px 0}
${BOX} .mb-steps svg{flex:none;width:18px;height:18px;margin-top:2px;fill:none;stroke:var(--border-strong);stroke-width:2}
${BOX} .mb-steps li[data-done="1"]{color:var(--text-muted)}
${BOX} .mb-steps li[data-done="1"] svg{stroke:var(--text-moss)}
${BOX} .mb-steps b{margin-left:auto;font-weight:var(--fw-heavy);white-space:nowrap}
${BOX} .mb-patches{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}
${BOX} .mb-patches li{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;padding:10px 6px;border-radius:var(--radius-lg);background:var(--surface-sunken);font-size:var(--fs-sm)}
${BOX} .mb-patches img{width:72px;height:72px;object-fit:contain}
${BOX} .mb-patches i{box-sizing:border-box;width:72px;height:72px;border:2px dashed var(--border-strong);border-radius:50%;opacity:.7}
${BOX} .mb-patches b{font-size:var(--fs-md);font-weight:var(--fw-heavy)}
${BOX} .mb-patches span{color:var(--text-muted)}
${BOX} .mb-foot{padding:8px 16px 12px;border-top:1px solid var(--border);font-size:var(--fs-sm)}
${BOX} .mb-foot p{margin:0 0 6px}
${BOX} .mb-foot div{display:flex;gap:8px;flex-wrap:wrap}
@media (max-height:460px){${BOX} .mb-foot p{display:none}${BOX} .mb-foot{padding:6px 16px}}
${BOX} .mb-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
${BOX} .mb-quest button,${BOX} .mb-recipe button{padding:2px 12px}
${BOX} [aria-pressed=true]{background:var(--surface-moss);border-color:var(--border-strong);font-weight:var(--fw-heavy)}
${BOX} .mb-recipe{display:flex;align-items:flex-start;gap:10px;padding:8px 10px;margin:0 0 6px;border-radius:var(--radius-lg);background:var(--surface-sunken)}
${BOX} .mb-recipe img{flex:none;width:44px;height:44px;object-fit:contain}
${BOX} .mb-recipe>div{flex:1;min-width:0}
${BOX} .mb-lines{font-size:var(--fs-sm);color:var(--text-muted);margin:2px 0}
${BOX} .mb-way{margin-top:4px}
${BOX} .mb-page button.mb-go{all:unset;cursor:pointer;text-decoration:underline;text-underline-offset:2px;min-height:24px}
${BOX} .mb-page button.mb-go:focus-visible,${BOX} .mb-recipe:focus{outline:2px solid var(--border-strong);outline-offset:2px;border-radius:4px}
${BOX} .mb-recipe b{font-weight:var(--fw-heavy)}
${BOX} .mb-takes{display:flex;gap:4px 12px;flex-wrap:wrap;font-size:var(--fs-sm);color:var(--text-muted)}
${BOX} .mb-takes li{display:flex;align-items:center;gap:4px}
${BOX} .mb-takes img{width:22px;height:22px}
${BOX} .mb-takes [data-short="0"]{color:var(--text-moss)}
${guideListCss('#map-journal')}
@media (max-width:699px),(max-height:500px){${BOX}{inset:8px!important;width:auto;max-height:none}}
@media (prefers-reduced-motion:reduce){#map-journal-button.is-new,#map-line div{animation:none}}`;

const BANNER_BUTTON = 'font:inherit;cursor:pointer;padding:2px 10px;border-radius:999px;border:1px solid #ffe7a0;min-height:24px;white-space:nowrap;background:transparent;color:#ffe7a0';
const TICK = 'M4 12.500l5 5L20 6.500';

/**
 * The window and its button. ctx: { name, has { quests, badges, makings } (which pages there are), read, act, guide
 * (createFieldGuide's, or null) }. Answers { mount(banner), open(page?), refresh(), flash() }.
 */
export function createMapBook(doc, { name, has = {}, read, act, guide = null }) {
  let page = '';
  let win = null;
  let drawn = '';
  const el = (tag, attrs = {}, ...kids) => {
    const node = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'text') node.textContent = v;
      else if (k === 'onclick') node.addEventListener('click', v);
      else node.setAttribute(k, v === true ? '' : v);
    }
    node.append(...kids.flat().filter(Boolean));
    return node;
  };
  const picture = (src) => (src ? el('img', { src, alt: '', 'aria-hidden': 'true' }) : el('i', { 'aria-hidden': 'true' }));
  const mark = (done) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = doc.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', done ? 'Done' : 'To do');
    const p = doc.createElementNS(ns, done ? 'path' : 'circle');
    if (done) p.setAttribute('d', TICK);
    else for (const [k, v] of [['cx', 12], ['cy', 12], ['r', 8]]) p.setAttribute(k, v);
    svg.append(p);
    return svg;
  };
  /** A button that finds the focus again when the page is drawn again under it. */
  const button = (key, text, onclick, more = {}) => el('button', { type: 'button', 'data-key': key, text, onclick, ...more });

  function questCard(q) {
    const on = q.status === 'active';
    return el('li', { class: 'mb-quest', 'data-quest': q.id, 'data-status': q.status },
      el('h4', { text: q.title }),
      q.from ? el('span', { class: 'mb-from', text: BOOK_COPY.from(q.from) }) : null,
      el('p', { text: q.status === 'done' ? q.closing : q.about }),
      q.status === 'done' && q.again ? el('p', { text: BOOK_COPY.again }) : null,
      on ? el('ul', { class: 'mb-steps' }, q.steps.map((s) => el('li', { 'data-done': s.n >= s.of ? '1' : '0' }, mark(s.n >= s.of), el('span', { text: s.text }), s.of > 1 && s.n < s.of ? el('b', { text: BOOK_COPY.of(s.n, s.of) }) : null))) : null,
      on ? el('div', { class: 'mb-row' }, button(`pin-${q.id}`, q.pinned ? BOOK_COPY.pinned : BOOK_COPY.pin, () => { act.pin(q.id); refresh(); }, { 'aria-pressed': q.pinned ? 'true' : 'false' })) : null,
      q.status === 'later' && q.takeable ? el('div', { class: 'mb-row' }, button(`offer-${q.id}`, BOOK_COPY.read, () => { show(false); act.offer(q.id); })) : null);
  }

  /** Words, or a way to the item they name. */
  const words = (to, text) => (to.item ? el('button', { type: 'button', class: 'mb-go', text, onclick: () => {
    const row = [...win.page.querySelectorAll('[data-making]')].find((n) => n.dataset.making === to.item);
    row?.scrollIntoView({ block: 'nearest' });
    row?.focus();
  } }) : el('span', { text }));

  const pages = {
    quests(rows) {
      const some = (status, words) => { const list = rows.quests.filter((q) => q.status === status); return list.length ? [el('h3', { text: words }), el('ul', {}, list.map(questCard))] : []; };
      return [
        ...(rows.quests.some((q) => q.status === 'active' || q.status === 'later') ? [] : [el('p', { text: BOOK_COPY.none })]),
        ...some('active', BOOK_COPY.now), ...some('later', BOOK_COPY.later), ...some('done', BOOK_COPY.done),
        el('div', { class: 'mb-row' }, button('log', BOOK_COPY.log, () => { show(false); act.log(); })),
      ];
    },
    badges: (rows) => [
      el('p', { text: BOOK_COPY.badgeCount(rows.badges.filter((b) => b.earned).length, rows.badges.length) }),
      el('ul', { class: 'mb-patches' }, rows.badges.map((b) => (b.earned
        ? el('li', { 'data-badge': b.id }, picture(b.icon), el('b', { text: b.name }), b.about ? el('span', { text: b.about }) : null, b.at ? el('span', { text: BOOK_COPY.earned(new Date(b.at).toLocaleDateString()) }) : null)
        : el('li', {}, el('i', { 'aria-hidden': 'true' }), el('span', { text: BOOK_COPY.noBadge }))))),
    ],
    makings: (rows) => (rows.makings.length ? [el('ul', {}, rows.makings.map((m) => el('li', { class: 'mb-recipe', 'data-making': m.id, tabindex: '-1' }, picture(m.icon),
      el('div', {}, el('b', { text: m.name }), el('span', { class: 'mb-from', text: ` ${BOOK_COPY.carry(m.have)}` }),
        el('ul', { class: 'mb-lines' }, m.lines.map((l) => el('li', {}, words(l, l.text)))),
        ...m.ways.map((w) => el('div', { class: 'mb-way' }, el('span', { class: 'mb-from', text: BOOK_COPY.makes(w.makes) }),
          el('ul', { class: 'mb-takes' }, w.takes.map((t) => el('li', { 'data-short': t.have >= t.n ? '0' : '1' }, picture(t.icon), words(t, `${t.name} ${BOOK_COPY.has(t.have, t.n)}`)))),
          w.here ? button(`make-${w.id}`, BOOK_COPY.make, () => { show(false); act.make(w.at); }) : null))))))] : [el('p', { text: BOOK_COPY.noMakings })]),
    guide: () => {
      const words = el('p');
      const list = el('div', { class: 'mg-list' });
      guide.into(words, list);
      return [words, list];
    },
  };
  const tabs = [...['quests', 'badges'].filter((k) => has[k]), ...(guide ? ['guide'] : []), ...(has.makings ? ['makings'] : [])];

  /** Where it is kept, and the way to start over, asked twice. */
  function footer() {
    const ask = el('button', { type: 'button', 'data-over': 'ask', text: BOOK_COPY.over, onclick: () => turn(true) });
    const no = el('button', { type: 'button', text: BOOK_COPY.no, onclick: () => turn(false) });
    const sure = el('div', { hidden: true, role: 'group', 'aria-label': BOOK_COPY.over }, el('p', { text: BOOK_COPY.sure }), el('button', { type: 'button', 'data-over': 'yes', text: BOOK_COPY.yes, onclick: () => act.over() }), no);
    const turn = (on) => { sure.hidden = !on; ask.hidden = on; (on ? no : ask).focus(); };
    return el('div', { class: 'mb-foot' }, el('p', { text: BOOK_COPY.kept }), ask, sure);
  }

  const stamp = (rows) => `${page}|${page === 'guide' ? guide.stamp() : JSON.stringify(rows[page])}`;
  function draw(rows) {
    const key = win.page.contains(doc.activeElement) ? doc.activeElement.dataset?.key : null;
    drawn = stamp(rows);
    win.page.replaceChildren(...pages[page](rows));
    if (key) (win.page.querySelector(`[data-key="${key}"]`) || win.page).focus();
  }
  function choose(id, focus = false) {
    page = id;
    for (const t of win.panel.querySelectorAll('[role=tab]')) {
      const on = t.dataset.page === id;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on) { win.page.setAttribute('aria-labelledby', t.id); if (focus) t.focus(); }
    }
    draw(read());
    win.page.scrollTop = 0;
  }
  function tablist() {
    const row = el('div', { role: 'tablist' }, tabs.map((id) => el('button', { type: 'button', role: 'tab', id: `map-journal-tab-${id}`, 'data-page': id, 'aria-controls': 'map-journal-page', text: BOOK_COPY[id], onclick: () => choose(id) })));
    row.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      choose(tabs[(tabs.indexOf(page) + step + tabs.length) % tabs.length], true);
    });
    return row;
  }
  /** The page brought up to date, only when something on it changed. */
  function refresh() {
    if (!win || win.panel.hidden) return;
    const rows = read();
    if (stamp(rows) === drawn) return;
    const at = win.page.scrollTop;
    draw(rows);
    win.page.scrollTop = at;
  }
  function show(on, to = '') {
    if (!win) return;
    if (on) guide?.show(false);
    const had = win.panel.contains(doc.activeElement);
    win.panel.hidden = !on;
    win.button.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (!on) { if (had) win.button.focus(); return; }
    placePanel(doc, win.panel);
    choose(tabs.includes(to) ? to : page || tabs[0]);
    win.panel.querySelector('button').focus();
  }

  return {
    refresh,
    get opened() { return Boolean(win && !win.panel.hidden); },
    /** Open it, on a page of it if it has that one. */
    open(to = '') { show(true, to); },
    flash() {
      if (!win) return;
      win.button.classList.remove('is-new');
      void win.button.offsetWidth;
      win.button.classList.add('is-new');
    },
    mount(host) {
      if (!host || win || !tabs.length) return;
      host.append(el('style', { text: CSS }));
      const inside = el('div', { class: 'mb-page', id: 'map-journal-page', role: 'tabpanel', tabindex: '0' });
      const button1 = el('button', { type: 'button', id: 'map-journal-button', style: BANNER_BUTTON, 'aria-expanded': 'false', 'aria-controls': 'map-journal', text: name });
      const panel = el('section', { id: 'map-journal', role: 'dialog', 'aria-label': name, hidden: true }, el('header', {}, el('h2', { text: name }), el('button', { type: 'button', text: BOOK_COPY.close, onclick: () => show(false) })), tablist(), inside, footer());
      button1.addEventListener('click', () => show(panel.hidden));
      // As the field guide's: only Escape is taken here, and nothing pressed in it walks the avatar.
      panel.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.preventDefault(); show(false); }
        e.stopPropagation();
      });
      win = { button: button1, panel, page: inside };
      host.append(button1);
      doc.body.append(panel);
      // Its words and buttons wrap inside the window, as the field guide has them.
      Object.assign(host.style, { whiteSpace: 'normal', flexWrap: 'wrap', rowGap: '4px', maxWidth: 'calc(100vw - 24px)', boxSizing: 'border-box', borderRadius: '14px' });
      doc.defaultView?.dispatchEvent?.(new doc.defaultView.Event('resize'));
    },
  };
}
