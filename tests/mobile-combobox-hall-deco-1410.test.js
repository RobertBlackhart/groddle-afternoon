/**
 * #1410: Mobile Group Hall decoration pickers (and all standard select-replacing comboboxes on
 * touch/coarse-pointer devices) open their option popover cleanly without summoning the iOS
 * virtual keyboard, skip input.select() when readOnly, respect window.visualViewport in
 * position(), keep .combo-input >= 16px via design tokens under html.touch-phone, and keep
 * .hall-deco CSS scoped away from combobox internals.
 *
 * Run: node --test tests/mobile-combobox-hall-deco-1410.test.js
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { LIST_GAP, createCombobox, createSuggestBox } from '../public/js/combobox.js?fresh=1410';

const root = join(import.meta.dirname, '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

function makeClassList(initial = []) {
  const set = new Set(initial);
  return {
    add(...names) { for (const n of names) if (n) set.add(n); },
    remove(...names) { for (const n of names) set.delete(n); },
    contains(n) { return set.has(n); },
    toggle(n, force) {
      if (force === undefined) {
        if (set.has(n)) { set.delete(n); return false; }
        set.add(n); return true;
      }
      if (force) set.add(n); else set.delete(n);
      return Boolean(force);
    },
    toString() { return [...set].join(' '); },
  };
}

function makeStyle() {
  const map = new Map();
  return new Proxy({
    setProperty(k, v) { map.set(k, String(v)); },
    getPropertyValue(k) { return map.get(k) || ''; },
  }, {
    get(target, prop) { return prop in target ? target[prop] : (map.get(String(prop)) || ''); },
    set(target, prop, value) { map.set(String(prop), String(value)); return true; },
  });
}

function makeFakeDom({ touchPhone = false, coarsePointer = false, innerWidth = 390, innerHeight = 844, visualViewport = null } = {}) {
  const prev = {
    document: globalThis.document,
    window: globalThis.window,
    MutationObserver: globalThis.MutationObserver,
    Event: globalThis.Event,
  };

  let activeElement = null;
  const makeEmitter = () => {
    const map = new Map();
    return {
      listeners: map,
      addEventListener(type, fn) {
        if (!map.has(type)) map.set(type, new Set());
        map.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        map.get(type)?.delete(fn);
      },
      dispatchEvent(ev) {
        for (const fn of [...(map.get(ev.type) || [])]) fn(ev);
        return true;
      },
    };
  };

  const doc = {
    activeElement: null,
    documentElement: {
      clientWidth: innerWidth,
      classList: makeClassList(touchPhone ? ['touch-phone'] : []),
    },
    getElementById() { return null; },
    createElement(tag) {
      const em = makeEmitter();
      const attrs = new Map();
      const cl = makeClassList();
      let popoverOpen = false;
      const node = {
        tagName: tag.toUpperCase(),
        nodeType: 1,
        id: '',
        type: '',
        value: '',
        placeholder: '',
        textContent: '',
        innerHTML: '',
        hidden: false,
        disabled: false,
        readOnly: false,
        inputMode: '',
        tabIndex: 0,
        isConnected: true,
        scrollHeight: 240,
        dataset: {},
        style: makeStyle(),
        classList: cl,
        children: [],
        childNodes: [],
        labels: [],
        parentNode: null,
        ownerDocument: null,
        selectCalls: 0,
        _rect: { left: 20, right: 240, top: 200, bottom: 236, width: 220, height: 36 },
        get className() { return cl.toString(); },
        set className(v) {
          for (const existing of cl.toString().split(/\s+/).filter(Boolean)) cl.remove(existing);
          for (const next of String(v || '').split(/\s+/).filter(Boolean)) cl.add(next);
        },
        getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
        setAttribute(k, v) { attrs.set(k, String(v)); },
        removeAttribute(k) { attrs.delete(k); },
        append(...kids) {
          for (const k of kids) {
            if (typeof k === 'string') { this.childNodes.push({ nodeType: 3, textContent: k }); continue; }
            k.parentNode = this;
            this.children.push(k);
            this.childNodes.push(k);
          }
        },
        prepend(...kids) {
          for (const k of [...kids].reverse()) {
            k.parentNode = this;
            this.children.unshift(k);
            this.childNodes.unshift(k);
          }
        },
        insertAdjacentElement(_pos, el) { el.parentNode = this.parentNode; return el; },
        querySelector(sel) {
          if (sel.startsWith('.')) {
            const cls = sel.slice(1);
            for (const c of this.children) {
              if (c.classList?.contains(cls)) return c;
              const deep = c.querySelector?.(sel);
              if (deep) return deep;
            }
          }
          return null;
        },
        getBoundingClientRect() { return this._rect; },
        scrollIntoView() {},
        showPopover() { popoverOpen = true; },
        hidePopover() { popoverOpen = false; },
        matches(sel) { return sel === ':popover-open' ? popoverOpen : false; },
        select() { this.selectCalls += 1; },
        focus() {
          activeElement = this;
          doc.activeElement = this;
          this.dispatchEvent({ type: 'focus', preventDefault() {}, stopPropagation() {} });
        },
        blur() {
          if (activeElement === this) { activeElement = null; doc.activeElement = null; }
          this.dispatchEvent({ type: 'blur', preventDefault() {}, stopPropagation() {} });
        },
        addEventListener: em.addEventListener,
        removeEventListener: em.removeEventListener,
        dispatchEvent: em.dispatchEvent,
        _listeners: em.listeners,
      };
      node.ownerDocument = doc;
      if (tag === 'ul') {
        Object.defineProperty(node, 'innerHTML', {
          get() { return ''; },
          set(v) { if (v === '') { node.children = []; node.childNodes = []; } },
        });
      }
      return node;
    },
  };

  const winEm = makeEmitter();
  const vvEm = visualViewport ? makeEmitter() : null;
  const vv = visualViewport ? Object.assign({}, visualViewport, {
    addEventListener: vvEm.addEventListener,
    removeEventListener: vvEm.removeEventListener,
    dispatchEvent: vvEm.dispatchEvent,
    _listeners: vvEm.listeners,
  }) : null;

  const win = {
    innerWidth,
    innerHeight,
    visualViewport: vv,
    matchMedia(q) { return { matches: q === '(pointer: coarse)' ? coarsePointer : false }; },
    addEventListener: winEm.addEventListener,
    removeEventListener: winEm.removeEventListener,
    dispatchEvent: winEm.dispatchEvent,
  };

  class FakeMutationObserver {
    observe() {}
    disconnect() {}
  }

  class FakeEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.bubbles = Boolean(init.bubbles);
      this.defaultPrevented = false;
    }
    preventDefault() { this.defaultPrevented = true; }
    stopPropagation() {}
  }

  globalThis.document = doc;
  globalThis.window = win;
  globalThis.MutationObserver = FakeMutationObserver;
  globalThis.Event = FakeEvent;

  function makeSelect(items, initial = items[0]?.value || '') {
    const sel = doc.createElement('select');
    sel.options = items.map((it) => {
      const o = doc.createElement('option');
      o.value = it.value;
      o.textContent = it.label;
      return o;
    });
    let val = initial;
    Object.defineProperty(sel, 'value', {
      configurable: true,
      enumerable: true,
      get() { return val; },
      set(v) { val = String(v); },
    });
    Object.defineProperty(sel, 'selectedIndex', {
      configurable: true,
      enumerable: true,
      get() { return sel.options.findIndex((o) => o.value === val); },
      set(i) { if (sel.options[i]) val = sel.options[i].value; },
    });
    return sel;
  }

  return {
    doc,
    win,
    vv,
    makeSelect,
    restore() {
      globalThis.document = prev.document;
      globalThis.window = prev.window;
      globalThis.MutationObserver = prev.MutationObserver;
      globalThis.Event = prev.Event;
    },
  };
}

describe('#1410 touch comboboxes, visualViewport positioning, and .hall-deco CSS', () => {
  it('sets readOnly and inputMode=none on touch-phone/coarse-pointer select pickers, skips select(), and still picks options', async () => {
    for (const mode of [{ touchPhone: true, coarsePointer: false }, { touchPhone: false, coarsePointer: true }]) {
      const env = makeFakeDom(mode);
      try {
        const sel = env.makeSelect([
          { value: 'creamy_stripes', label: 'Creamy Stripes' },
          { value: 'woodpanel', label: 'Wood Panel' },
        ], 'creamy_stripes');
        const events = [];
        sel.addEventListener('input', () => events.push('input'));
        sel.addEventListener('change', () => events.push('change'));

        const combo = createCombobox(sel);
        assert.equal(combo.input.readOnly, true, 'readOnly prevents iOS keyboard');
        assert.equal(combo.input.inputMode, 'none', 'inputMode=none prevents iOS keyboard');

        // Focusing opens the popover without calling input.select() (no iOS selection loupe).
        combo.input.focus();
        assert.equal(combo.input.selectCalls, 0, 'skips input.select() when readOnly');
        assert.equal(combo.list.hidden, false, 'option list opens on tap/focus');
        assert.equal(combo.list.children.length, 2);

        // Tapping an option chooses it, updates select.value, fires input+change, and closes.
        combo.list.children[1].dispatchEvent(new Event('click'));
        assert.equal(sel.value, 'woodpanel');
        assert.deepEqual(events, ['input', 'change']);
        assert.equal(combo.list.hidden, true, 'list closes after choosing');

        // Upgrading the combobox to searchable restores editability.
        combo.configure({ search: true });
        assert.equal(combo.input.readOnly, false, 'searchable combobox stays editable');
        assert.equal(combo.input.inputMode, '');
        await Promise.resolve();
      } finally { env.restore(); }
    }
  });

  it('keeps searchable comboboxes, free-text suggest boxes, and desktop comboboxes editable', async () => {
    const touchEnv = makeFakeDom({ touchPhone: true, coarsePointer: true });
    try {
      const searchSel = touchEnv.makeSelect([{ value: 'groddle', label: 'Groddle Forest' }]);
      const searchCombo = createCombobox(searchSel, { search: true });
      assert.equal(searchCombo.input.readOnly, false);

      const freeInput = touchEnv.doc.createElement('input');
      const suggest = createSuggestBox(freeInput, { suggestions: ['Ada', 'Bo'] });
      assert.equal(suggest.input.readOnly, false);
      await Promise.resolve();
    } finally { touchEnv.restore(); }

    const deskEnv = makeFakeDom({ touchPhone: false, coarsePointer: false, innerWidth: 1440, innerHeight: 900 });
    try {
      const sel = deskEnv.makeSelect([{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]);
      const combo = createCombobox(sel);
      assert.equal(combo.input.readOnly, false);
      assert.notEqual(combo.input.inputMode, 'none');
      combo.input.focus();
      assert.equal(combo.input.selectCalls, 1, 'desktop still selects input text on focus');
      await Promise.resolve();
    } finally { deskEnv.restore(); }
  });

  it('position() respects window.visualViewport height/offsets and cleans up listeners on close', async () => {
    const env = makeFakeDom({
      touchPhone: true,
      innerWidth: 390,
      innerHeight: 844,
      visualViewport: { width: 390, height: 420, offsetLeft: 0, offsetTop: 0 },
    });
    try {
      const sel = env.makeSelect([{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }], 'a');
      const combo = createCombobox(sel, { search: true });
      // Field sits near the top of the virtual keyboard (bottom 396 vs visualViewport height 420).
      combo.input._rect = { left: 20, right: 240, top: 360, bottom: 396, width: 220, height: 36 };
      combo.list.scrollHeight = 200;

      combo.open('');
      assert.equal(combo.list.classList.contains('is-above'), true, 'flips above field to avoid virtual keyboard');
      // Layout viewport bottom for y = 360 - LIST_GAP is 844 - (360 - LIST_GAP) = 484 + LIST_GAP.
      assert.equal(combo.list.style.bottom, `${844 - 360 + LIST_GAP}px`);
      assert.equal(env.vv._listeners.get('resize')?.size, 1, 'subscribes to visualViewport resize');
      assert.equal(env.vv._listeners.get('scroll')?.size, 1, 'subscribes to visualViewport scroll');

      // Pan visualViewport down and place field near top of visual viewport so it opens below.
      env.vv.offsetTop = 100;
      env.vv.offsetLeft = 10;
      combo.input._rect = { left: 30, right: 250, top: 120, bottom: 156, width: 220, height: 36 };
      env.vv.dispatchEvent(new Event('scroll'));
      assert.equal(combo.list.classList.contains('is-above'), false);
      assert.equal(combo.list.style.top, `${156 + LIST_GAP}px`);
      assert.equal(combo.list.style.left, '30px');

      combo.close();
      assert.equal(env.vv._listeners.get('resize')?.size || 0, 0, 'unsubscribes visualViewport resize on close');
      assert.equal(env.vv._listeners.get('scroll')?.size || 0, 0, 'unsubscribes visualViewport scroll on close');
      await Promise.resolve();
    } finally { env.restore(); }
  });

  it('public/style.css keeps .combo-input >= 16px via --fs-lg on touch-phone and .hall-deco CSS excludes combobox internals', () => {
    const css = read('public/style.css');
    assert.match(css, /html\.touch-phone \.combo-input[\s\S]*?font-size:\s*var\(--fs-lg\)/);

    const hallSrc = read('public/js/features/group-hall-social-feature.js');
    assert.match(hallSrc, /\.hall-deco button:not\(\.combo-toggle\)/);
    assert.match(hallSrc, /\.hall-deco ul:not\(\.combo-list\)/);
    assert.match(hallSrc, /\.hall-deco li:not\(\.combo-option, \.combo-empty\)/);
    assert.match(hallSrc, /\.hall-deco li:not\(\.combo-option, \.combo-empty\) > span:not\(\.combo-name\)/);
    assert.match(hallSrc, /\.hall-deco \.combo\s*\{/);
  });
});
