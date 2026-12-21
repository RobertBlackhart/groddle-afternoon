/**
 * #1684 (Yen; Austin 2026-12-21, Explainer dec-21-morning-calls call 5): the screen stays awake while a
 * meditation runs, and a Keep screen awake setting holds it for any play (js/screen-wake.js).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { KEEP_AWAKE_STORAGE_KEY, createScreenWake, parseKeepAwake, wantsWakeLock } from '../public/js/screen-wake.js?v=3fc6397e';

const root = join(import.meta.dirname, '..');
const tick = () => new Promise((r) => setTimeout(r, 0));

function fakes({ supported = true, stored = null } = {}) {
  const listeners = {};
  const doc = { visibilityState: 'visible', addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); } };
  const fire = (t) => (listeners[t] || []).forEach((fn) => fn());
  const asked = [];
  const nav = supported ? {
    wakeLock: {
      async request(kind) {
        const s = { kind, released: false, handlers: [], addEventListener(t, fn) { this.handlers.push(fn); }, async release() { this.released = true; this.handlers.forEach((fn) => fn()); } };
        asked.push(s);
        return s;
      },
    },
  } : {};
  const mem = new Map(stored == null ? [] : [[KEEP_AWAKE_STORAGE_KEY, stored]]);
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  return { doc, nav, storage, mem, asked, fire };
}

test('parse and want', () => {
  assert.equal(parseKeepAwake(null), false);
  assert.equal(parseKeepAwake('on'), true);
  assert.equal(parseKeepAwake('off'), false);
  assert.equal(wantsWakeLock({ reasons: 1 }), true);
  assert.equal(wantsWakeLock({ setting: true }), true);
  assert.equal(wantsWakeLock({ reasons: 1, visible: false }), false);
  assert.equal(wantsWakeLock({}), false);
});

test('a meditation holds the screen lock and lets it go', async () => {
  const f = fakes();
  const w = createScreenWake({ win: {}, nav: f.nav, doc: f.doc, storage: f.storage });
  assert.equal(w.held(), false);
  w.hold('meditation');
  await tick();
  assert.equal(w.held(), true);
  assert.equal(f.asked[0].kind, 'screen');
  w.release('meditation');
  await tick();
  assert.equal(w.held(), false);
  assert.equal(f.asked[0].released, true);
});

test('hidden and shown again: asked for again (the browser let it go)', async () => {
  const f = fakes();
  const w = createScreenWake({ win: {}, nav: f.nav, doc: f.doc, storage: f.storage });
  w.hold('meditation');
  await tick();
  await f.asked[0].release(); // the browser drops it as the page hides
  f.doc.visibilityState = 'hidden';
  f.fire('visibilitychange');
  await tick();
  assert.equal(w.held(), false);
  f.doc.visibilityState = 'visible';
  f.fire('visibilitychange');
  await tick();
  assert.equal(w.held(), true);
  assert.equal(f.asked.length, 2);
});

test('the setting is off by default, stored on the device, and holds the lock on its own', async () => {
  const f = fakes();
  const w = createScreenWake({ win: {}, nav: f.nav, doc: f.doc, storage: f.storage });
  assert.equal(w.get(), false);
  w.set(true);
  await tick();
  assert.equal(f.mem.get(KEEP_AWAKE_STORAGE_KEY), 'on');
  assert.equal(w.held(), true);
  w.hold('meditation');
  w.release('meditation');
  await tick();
  assert.equal(w.held(), true, 'the setting still wants it after a meditation ends');
  w.set(false);
  await tick();
  assert.equal(w.held(), false);
});

test('a saved on takes the lock as the page comes up', async () => {
  const f = fakes({ stored: 'on' });
  const w = createScreenWake({ win: {}, nav: f.nav, doc: f.doc, storage: f.storage });
  await tick();
  assert.equal(w.held(), true);
});

test('no wake lock in the browser: nothing happens, no throw', async () => {
  const f = fakes({ supported: false });
  const w = createScreenWake({ win: {}, nav: f.nav, doc: f.doc, storage: f.storage });
  assert.equal(w.supported(), false);
  w.hold('meditation');
  w.set(true);
  await tick();
  assert.equal(w.held(), false);
});

test('wired: meditation holds it while a session runs; Display has the switch', () => {
  const med = readFileSync(join(root, 'public/js/features/meditation-feature.js'), 'utf8');
  assert.match(med, /screenWake\.hold\('meditation'\)/);
  assert.match(med, /screenWake\.release\('meditation'\)/);
  const settings = readFileSync(join(root, 'public/js/ui/settings-window.js'), 'utf8');
  assert.match(settings, /settings-keep-awake/);
});
