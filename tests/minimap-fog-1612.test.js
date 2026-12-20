/**
 * #1612: The Drop (GHH12E1QP611OPA) and The Other Drop (GLI1D5DO1671QPA) are fog_map streets. The remake
 * drew the street's picture under a 70% black wash, so the street still showed through. Glitch drew no
 * picture there: MiniMapView.addGraphic (329-342) put a 70% black box in the bitmap's place, showed
 * "No map: You're on your own" (fog_tf, 290-294) and still added the signposts and players.
 * Run: node --test tests/minimap-fog-1612.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NO_MAP_TEXT, createStreetMinimap, minimapVisibility } from '../public/js/ui/street-minimap.js?fresh=minimap-fog-1612';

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
  return { view, pic: q('.smm-pic'), wash: q('.smm-fogwash'), fog: q('.smm-fog') };
}
const plain = { tsid: 'LPLAIN', bounds: { l: -2000, r: 2000, t: -1000, b: 0 }, signposts: [], gradient: { top: 'ccddee', bottom: 'eeffff' } };

describe('#1612 fog_map streets show the black box, not the street', () => {
  for (const [tsid, label] of [['GHH12E1QP611OPA', 'The Drop'], ['GLI1D5DO1671QPA', 'The Other Drop']]) {
    it(`${label}: no picture, the 70% box, the words and the signposts`, () => {
      const street = streetJson(tsid);
      assert.equal(street.fogMap, true);
      assert.equal(minimapVisibility({ street }), 'shown', 'a fog street still has its map card');
      const { view, pic, wash, fog } = makeView();
      view.setStreet(street);
      view.setState('shown');
      assert.equal(view.root.dataset.fog, 'true');
      assert.equal(pic.style.visibility, 'hidden', 'the street picture is not shown');
      assert.equal(wash.hidden, false, 'the black box shows');
      assert.equal(fog.hidden, false, 'the words show');
      assert.ok(Number(view.root.dataset.signs) >= 1, `signposts still marked (${view.root.dataset.signs})`);
      // A snapshot landing later keeps it hidden (it only makes the card ready).
      assert.equal(view.setPicture(fakeEl('canvas')), true);
      assert.equal(view.ready, true);
      assert.equal(pic.style.visibility, 'hidden');
    });
  }

  it('the next ordinary street shows its picture again', () => {
    const { view, pic, wash, fog } = makeView();
    view.setStreet(streetJson('GHH12E1QP611OPA'));
    view.setStreet(plain);
    assert.equal(view.root.dataset.fog, 'false');
    assert.equal(pic.style.visibility, '');
    assert.equal(wash.hidden, true);
    assert.equal(fog.hidden, true);
  });

  it('the words and the 70% black box are Glitch\'s', () => {
    assert.equal(NO_MAP_TEXT, "No map: You're on your own");
    assert.match(read('public/style.css'), /--minimap-fog-wash: rgba\(0, 0, 0, 0\.7\);/);
    assert.match(read('public/style.css'), /\.street-minimap \.smm-fogwash \{ position: absolute; inset: 0; background: var\(--minimap-fog-wash\); \}/);
  });
});
