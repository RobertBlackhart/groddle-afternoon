/**
 * A community map's banner on a phone (Austin 2026-12-22: "The community maps are difficult to play on the phone",
 * a screenshot with the banner on the stick, Act and Jump): js/map-banner-phone.js makes it a small row under the
 * street's name, folded, with the rest behind "Map".
 * Run: node --test tests/map-banner-phone.test.js
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bannerFolded, foldForPhone, placePanel } from '../public/js/map-banner-phone.js?v=4ca4efb6';
import { GAME_DIR } from '../tools/repos.mjs';

/** Just enough of a page. */
function page({ phone = true, hud = [[8, 48], [50, 76]], banner = { top: 82, bottom: 116, left: 8 }, tall = 700, packTop = 636 } = {}) {
  const classes = new Set(phone ? ['touch-phone'] : []);
  const timers = [];
  const on = {};
  const el = (rect = {}) => {
    const kids = [];
    const cls = new Set();
    return { style: { cssText: '' }, dataset: {}, kids, listeners: {}, attrs: {}, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle: (c, v) => (v ? cls.add(c) : cls.delete(c)) }, setAttribute(k, v) { this.attrs[k] = v; }, prepend(...n) { kids.unshift(...n); }, contains(n) { return n === this || kids.includes(n); }, blur() {}, addEventListener(t, f) { this.listeners[t] = f; }, getBoundingClientRect: () => ({ height: (rect.bottom ?? 0) - (rect.top ?? 0), width: 100, ...rect }) };
  };
  const note = el(banner);
  const parts = { 'draft-banner': note, 'street-nameplate': el({ left: 8, top: hud[1][0], bottom: hud[1][1] }), 'pack-bar': el({ left: 0, top: packTop, bottom: tall }) };
  const top = el({ left: 8, top: hud[0][0], bottom: hud[0][1] });
  const win = { innerHeight: tall, setTimeout: (f, ms) => { timers.push([f, ms]); return timers.length; }, clearTimeout: (n) => { if (timers[n - 1]) timers[n - 1][0] = () => {}; }, addEventListener: (t, f) => { on[t] = f; }, removeEventListener() {}, MutationObserver: class { constructor(f) { on.class = f; } observe() {} disconnect() {} } };
  const doc = { defaultView: win, documentElement: { classList: { contains: (c) => classes.has(c) } }, createElement: () => el(), getElementById: (id) => parts[id] || null, querySelector: () => top, addEventListener: (t, f) => { on[t] = f; }, removeEventListener() {} };
  return { doc, note, classes, on, wait: (ms) => timers.filter(([, m]) => m <= ms).forEach(([f]) => f()), more: () => note.kids.find((k) => k.id === 'draft-banner-more') };
}

describe('a map\'s banner on a phone', () => {
  it('stands under the street\'s name, open on arrival, and folds by itself or at a touch elsewhere', () => {
    const p = page();
    foldForPhone(p.doc, p.note);
    assert.equal(p.note.dataset.phone, 'open');
    assert.equal(p.note.style.top, '82px');
    p.wait(6000);
    assert.equal(p.note.dataset.phone, 'shut');
    p.more().listeners.click();
    assert.equal(p.note.dataset.phone, 'open');
    p.on.pointerdown({ target: p.more() });
    assert.equal(p.note.dataset.phone, 'open', 'a press on the row itself is not elsewhere');
    p.on.pointerdown({ target: {} });
    assert.equal(p.note.dataset.phone, 'shut');
    assert.equal(p.more().attrs['aria-expanded'], 'false');
  });

  it('becomes the row when the phone\'s controls arrive after it, and a computer never sees it', () => {
    const p = page({ phone: false });
    foldForPhone(p.doc, p.note);
    assert.equal(p.note.dataset.phone, undefined);
    assert.equal(bannerFolded(p.doc), false);
    p.classes.add('touch-phone');
    p.on.class();
    assert.equal(bannerFolded(p.doc), true);
    p.classes.delete('touch-phone');
    p.on.class();
    assert.equal(p.note.dataset.phone, undefined);
    assert.equal(p.note.style.top, '');
  });

  it('a window hangs over the banner on a computer, and from the row down to the pack on a phone', () => {
    const wide = page({ phone: false, banner: { top: 640, bottom: 670, left: 12 } });
    const a = { style: {} };
    placePanel(wide.doc, a);
    assert.deepEqual([a.style.bottom, a.style.top], ['68px', '']);
    const p = page();
    foldForPhone(p.doc, p.note);
    const b = { style: {} };
    placePanel(p.doc, b);
    assert.deepEqual([b.style.top, b.style.bottom, b.style.maxHeight], ['82px', 'auto', '546px']);
  });

  it('the banner, the journal, the guide and Time and weather all use it; the Minn button leaves a phone\'s HUD', () => {
    const read = (f) => readFileSync(join(GAME_DIR, 'public', f), 'utf8');
    assert.match(read('js/builder/draft-play.js'), /foldForPhone\(doc, note\)/);
    for (const f of ['js/map-journal.js', 'js/map-field-guide.js']) assert.match(read(f), /placePanel\(doc, /, f);
    assert.match(read('js/map-view-panel.js'), /bannerFolded\(doc\)/);
    assert.match(read('style.css'), /:root\.touch-phone #minn-cornerbar \{ display: none; \}/);
  });
});
