/**
 * #1612: The Drop (GHH12E1QP611OPA) and The Other Drop (GLI1D5DO1671QPA) are fog_map streets. The remake
 * drew the street's picture under a 70% black wash, so the street still showed through. Glitch drew no
 * picture there: MiniMapView.addGraphic (329-342) put a 70% black box in the bitmap's place, showed
 * "No map: You're on your own" (fog_tf, 290-294) and still added the signposts and players.
 * Austin 2026-12-20 (call 183, "mostly just bad visuals"): the black box and printed words became a calm
 * misty card with a crossed-out map in the middle; the words are the map's tooltip and screen reader text.
 * #1704 (Austin 2026-12-22, "a fusion of the two", "less illustrated"): the card is dark again with the words
 * printed on it, as a night fog instead of a flat black box; the crossed-out map is gone.
 * Run: node --test tests/minimap-fog-1612.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NO_MAP_CARD, NO_MAP_TEXT, createStreetMinimap, minimapVisibility } from '../public/js/ui/street-minimap.js?fresh=minimap-fog-1612';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const streetJson = (tsid) => JSON.parse(read(`public/assets/streets/${tsid}.json`));

/* A small stand-in DOM: enough of an element for createStreetMinimap (every querySelector answers with its own element). */
function fakeEl(tag = 'div') {
  const listeners = {};
  const el = {
    tagName: tag.toUpperCase(),
    hidden: false,
    inert: false,
    dataset: {},
    style: { props: {}, setProperty(k, v) { this.props[k] = v; } },
    attrs: {},
    children: [],
    parentElement: null,
    classList: {
      set: new Set(),
      add(c) { this.set.add(c); },
      remove(c) { this.set.delete(c); },
      contains(c) { return this.set.has(c); },
      toggle(c, on) { if (on ?? !this.set.has(c)) this.set.add(c); else this.set.delete(c); },
    },
    sel: new Map(),
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; },
    removeAttribute(k) { delete this.attrs[k]; if (k === 'src') this.src = ''; },
    addEventListener(t, fn) { (listeners[t] ||= []).push(fn); },
    dispatch(t, e = {}) { for (const fn of listeners[t] || []) fn({ target: el, ...e }); },
    append(...kids) { for (const k of kids) { k.parentElement = el; el.children.push(k); } },
    prepend(...kids) { el.append(...kids); },
    replaceChildren() { el.children = []; },
    remove() {},
    contains: () => false,
    closest: () => null,
    focus() {},
    querySelector(s) { if (!el.sel.has(s)) el.sel.set(s, fakeEl()); return el.sel.get(s); },
    querySelectorAll: () => [],
    decode: () => Promise.resolve(),
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 192, bottom: 100, width: 192, height: 100 }),
    clientWidth: 192,
    offsetWidth: 0,
    set innerHTML(v) { el._html = v; },
    get innerHTML() { return el._html || ''; },
  };
  if (tag === 'canvas') {
    el.width = 300;
    el.height = 150;
    el.draws = [];
    el.getContext = () => ({
      createLinearGradient: () => ({ addColorStop() {} }),
      clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
      drawImage: (img) => el.draws.push(img),
    });
    el.toDataURL = (type = 'image/png') => `data:${type === 'image/webp' ? 'image/webp' : type};base64,AAAA`;
  }
  return el;
}

function fakeDoc() {
  return { createElement: (tag) => fakeEl(tag), documentElement: { clientWidth: 1280 }, activeElement: null };
}

function makeView() {
  const view = createStreetMinimap(fakeDoc(), fakeEl(), { onLayout() {}, onReady() {}, raf: (fn) => fn(0) });
  const q = (s) => view.root.querySelector(s);
  return { view, pic: q('.smm-pic'), wash: q('.smm-fogwash'), fog: q('.smm-fog'), win: q('.smm-window') };
}
const plain = { tsid: 'LPLAIN', bounds: { l: -2000, r: 2000, t: -1000, b: 0 }, signposts: [], gradient: { top: 'ccddee', bottom: 'eeffff' } };

describe('#1612 fog_map streets show the black box, not the street', () => {
  for (const [tsid, label] of [['GHH12E1QP611OPA', 'The Drop'], ['GLI1D5DO1671QPA', 'The Other Drop']]) {
    it(`${label}: no picture, the misty card, the words as a tooltip and the signposts`, () => {
      const street = streetJson(tsid);
      assert.equal(street.fogMap, true);
      assert.equal(minimapVisibility({ street }), 'shown', 'a fog street still has its map card');
      const { view, pic, wash, fog, win } = makeView();
      view.setStreet(street);
      view.setState('shown');
      assert.equal(view.root.dataset.fog, 'true');
      assert.equal(pic.style.visibility, 'hidden', 'the street picture is not shown');
      assert.equal(wash.hidden, false, 'the misty card shows');
      assert.equal(fog.hidden, false, 'the words stay for screen readers');
      assert.equal(win.getAttribute('title'), NO_MAP_TEXT, 'the words are the map\'s tooltip');
      assert.ok(Number(view.root.dataset.signs) >= 1, `signposts still marked (${view.root.dataset.signs})`);
      // A snapshot landing later keeps it hidden (it only makes the card ready).
      assert.equal(view.setPicture(fakeEl('canvas')), true);
      assert.equal(view.ready, true);
      assert.equal(pic.style.visibility, 'hidden');
    });
  }

  it('the next ordinary street shows its picture again', () => {
    const { view, pic, wash, fog, win } = makeView();
    view.setStreet(streetJson('GHH12E1QP611OPA'));
    view.setStreet(plain);
    assert.equal(win.getAttribute('title'), null, 'no tooltip on an ordinary street');
    assert.equal(view.root.dataset.fog, 'false');
    assert.equal(pic.style.visibility, '');
    assert.equal(wash.hidden, true);
    assert.equal(fog.hidden, true);
  });

  it('#1704: Glitch\'s words on a dark fog, no picture and no flat black box', () => {
    const css = read('public/style.css');
    const mod = read('public/js/ui/street-minimap.js');
    assert.equal(NO_MAP_TEXT, "No map: You're on your own");
    assert.equal(NO_MAP_CARD.replace(/<\/b><span>/, ': ').replace(/<[^>]+>/g, ''), NO_MAP_TEXT, 'the printed words are Glitch\'s');
    assert.match(NO_MAP_CARD, /^<p class="smm-nomap" aria-hidden="true">/, 'read out once, from .smm-fog');
    assert.doesNotMatch(NO_MAP_CARD, /<svg|<img/);
    assert.ok(mod.includes('<div class="smm-fogwash" hidden>${NO_MAP_CARD}</div>'));
    assert.doesNotMatch(css, /--minimap-fog-wash|rgba\(0, 0, 0, 0\.7\)[^\n]*fog/);
    const wash = css.match(/\n\.street-minimap \.smm-fogwash \{([^}]*)\}/)?.[1] || '';
    assert.match(wash, /linear-gradient\(180deg, var\(--minimap-fog-top\), var\(--minimap-fog-bottom\)\)/);
    assert.match(wash, /radial-gradient/, 'fog, not a flat box');
    assert.match(css, /\n  --minimap-fog-top: var\(--c-navy-23\);/);
    // Light words on dark: well over 4.5 to 1 on the lightest part of the card.
    const hex = (n) => css.match(new RegExp(`--${n}: #([0-9a-f]{6});`))[1].match(/../g).map((h) => parseInt(h, 16) / 255);
    const lum = (c) => c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
    const mist = hex('c-navy-30').map((v, i) => v * 0.8 + hex('c-slate-87')[i] * 0.2);
    assert.ok((lum(hex('c-slate-87')) + 0.05) / (lum(mist) + 0.05) > 4.5, 'readable');
    // The words read out are still in the card (visually hidden, not display: none).
    const words = css.match(/\n\.street-minimap \.smm-fog \{([^}]*)\}/)?.[1] || '';
    assert.match(words, /clip-path: inset\(50%\)/);
    assert.doesNotMatch(words, /display: none/);
  });
});
