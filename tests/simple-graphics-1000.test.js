/**
 * #1000 SIMPLE GRAPHICS (Austin 2026-12-12: "Build it: after a crash with safe graphics on, offer Canvas 2D; also a
 * ?renderer=canvas link"; inventions simple-graphics):
 * - `?renderer=canvas` draws with Pixi's Canvas 2D renderer (no graphics card) for one load; the setting
 *   localStorage 'groddle.simpleGraphics' = 'on' does on every load (js/simple-graphics.js rendererChoice).
 * - The lost-graphics card offers it, with a reload, when a loss does not come back while safe graphics mode is
 *   already on, or on a visit's second loss (simpleGraphicsOffer); never on Canvas 2D or with it already on.
 * - Modern Settings (Display) and Classic Preferences show it beside safe graphics, so it can be turned off.
 *
 * Browser part: ?renderer=canvas on a street and in a house (no page errors), then safe mode + an unrecovered
 * WebGL loss -> the card's offer -> simple graphics after the reload -> off again from Settings.
 * GRODDLE_SHOTS=<dir> keeps the screenshots.
 * Run: node --test tests/simple-graphics-1000.test.js
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as simple from '../public/js/simple-graphics.js?v=578f2cc9';
import { mountContextLostCard, CONTEXT_LOST_TEXT, rendererFallbackDue } from '../public/js/renderer-fallback.js?v=1476a0a0';

const root = join(import.meta.dirname, '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

let chromium = null;
try { await import('../tools/qa/playwright-env.mjs'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

function memStore(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), map: m };
}

class FakeEl {
  constructor(tag) {
    Object.assign(this, { tag, children: [], attrs: {}, hidden: false, listeners: {}, textContent: '', className: '' });
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  append(...c) { this.children.push(...c); }
  replaceChildren(...c) { this.children = c; }
  addEventListener(k, fn) { (this.listeners[k] ||= []).push(fn); }
  click() { for (const fn of this.listeners.click || []) fn(); }
}
function fakeDoc() {
  const body = new FakeEl('body');
  const gameRoot = new FakeEl('div');
  return { body, gameRoot, createElement: (t) => new FakeEl(t), getElementById: (id) => (id === 'game-root' ? gameRoot : null) };
}
const find = (el, pred) => (pred(el) ? el : el.children?.map((c) => find(c, pred)).find(Boolean) || null);

describe('#1000 simple graphics: the choice', () => {
  it('?renderer=canvas draws with Canvas 2D; the setting does too; a ?renderer= asked for wins for that load', () => {
    assert.deepEqual(simple.rendererChoice({}), { preference: 'webgl', reason: 'default' });
    assert.deepEqual(simple.rendererChoice({ param: 'canvas' }), { preference: 'canvas', reason: 'param' });
    assert.deepEqual(simple.rendererChoice({ param: 'Canvas' }), { preference: 'canvas', reason: 'param' });
    assert.deepEqual(simple.rendererChoice({ param: 'webgpu' }), { preference: 'webgpu', reason: 'param' });
    assert.deepEqual(simple.rendererChoice({ simple: true }), { preference: 'canvas', reason: 'setting' });
    assert.deepEqual(simple.rendererChoice({ param: 'webgl', simple: true }), { preference: 'webgl', reason: 'param' });
    assert.deepEqual(simple.rendererChoice({ param: 'nonsense', simple: false }), { preference: 'webgl', reason: 'default' });
    // Asked for and given Canvas 2D is no fallback: the "backup renderer" notice stays away.
    assert.equal(rendererFallbackDue({ asked: 'canvas', used: 'canvas' }), null);
  });

  it('safe graphics on and the graphics lost for good: offer Canvas 2D; a second loss offers it too', () => {
    assert.equal(simple.simpleGraphicsOffer({ backend: 'webgl', safeAtBoot: true, losses: 1, stuck: true }), true);
    assert.equal(simple.simpleGraphicsOffer({ backend: 'webgpu', safeAtBoot: true, losses: 1, stuck: true }), true);
    assert.equal(simple.simpleGraphicsOffer({ backend: 'webgl', safeAtBoot: false, losses: 2, stuck: true }), true);
    // The first loss without safe graphics arms safe graphics (js/safe-graphics.js), not this.
    assert.equal(simple.simpleGraphicsOffer({ backend: 'webgl', safeAtBoot: false, losses: 1, stuck: true }), false);
    assert.equal(simple.simpleGraphicsOffer({ backend: 'webgl', safeAtBoot: true, losses: 1, stuck: false }), false);
    assert.equal(simple.simpleGraphicsOffer({ backend: 'canvas', safeAtBoot: true, losses: 3, stuck: true }), false, 'already Canvas 2D');
    assert.equal(simple.simpleGraphicsOffer({ backend: 'webgl', simpleOn: true, safeAtBoot: true, losses: 1, stuck: true }), false, 'already chosen');
  });

  it('the setting persists on the device and can be turned off; a reload drops ?renderer=', () => {
    const store = memStore();
    const s = simple.createSimpleGraphics({ storage: store, win: {} });
    const seen = [];
    s.onChange((on) => seen.push(on));
    assert.equal(s.get(), false);
    assert.equal(s.set(true), true);
    assert.equal(store.getItem(simple.SIMPLE_GRAPHICS_STORAGE_KEY), 'on');
    assert.equal(simple.createSimpleGraphics({ storage: store, win: {} }).get(), true, 'next load');
    s.set(false);
    assert.equal(store.getItem(simple.SIMPLE_GRAPHICS_STORAGE_KEY), null);
    assert.deepEqual(seen, [true, false]);
    const loc = { href: 'https://x.test/play/?renderer=canvas&a=1', reload() { this.reloaded = true; } };
    simple.reloadWithRendererPreference(loc);
    assert.equal(loc.href, 'https://x.test/play/?a=1');
    const plain = { href: 'https://x.test/play/', reload() { this.reloaded = true; } };
    simple.reloadWithRendererPreference(plain);
    assert.equal(plain.reloaded, true);
  });

  it('the lost-graphics card shows the offer only when asked, and its button takes it', () => {
    const doc = fakeDoc();
    let took = 0;
    const card = mountContextLostCard(doc, { onSimple: () => { took += 1; }, offerText: simple.SIMPLE_GRAPHICS_OFFER_TEXT, offerLabel: simple.SIMPLE_GRAPHICS_OFFER_LABEL });
    card.show();
    const box = doc.gameRoot.children[0];
    const offer = find(box, (e) => e.className === 'context-lost-simple');
    assert.ok(find(box, (e) => e.textContent === CONTEXT_LOST_TEXT));
    assert.equal(offer.hidden, true, 'a first loss: Reload only');
    card.show({ offerSimple: true });
    assert.equal(offer.hidden, false);
    const btn = find(offer, (e) => e.tag === 'button');
    assert.equal(btn.textContent, 'Use simple graphics');
    btn.click();
    assert.equal(took, 1);
    // Without onSimple (an older caller) the card is as it was.
    const doc2 = fakeDoc();
    mountContextLostCard(doc2).show({ offerSimple: true });
    assert.equal(find(doc2.gameRoot.children[0], (e) => e.className === 'context-lost-simple'), null);
  });

  it('plain words, no em-dashes; Modern\'s hint fits its 60', () => {
    for (const k of ['SIMPLE_GRAPHICS_LABEL', 'SIMPLE_GRAPHICS_HINT', 'SIMPLE_GRAPHICS_SHORT_HINT', 'SIMPLE_GRAPHICS_OFFER_TEXT', 'SIMPLE_GRAPHICS_OFFER_LABEL']) {
      assert.doesNotMatch(simple[k], /—/, k);
    }
    assert.ok(simple.SIMPLE_GRAPHICS_SHORT_HINT.length <= 60);
    assert.equal(simple.SIMPLE_GRAPHICS_LABEL, 'Simple graphics (no graphics card)');
  });

  it('wired into game.js, Modern Settings and Classic Preferences', () => {
    const game = read('public/game.js');
    assert.match(game, /const RENDERER_CHOICE = rendererChoice\(\{ param: new URLSearchParams\(location\.search\)\.get\('renderer'\), simple: simpleGraphicsOn\(\) \}\);/);
    assert.match(game, /function rendererPreference\(\) \{\n\s+return RENDERER_CHOICE\.preference;/);
    assert.match(game, /simpleGraphicsOffer\(\{ backend: rendererUsed, simpleOn: simpleGraphicsOn\(\), safeAtBoot: SAFE_GRAPHICS,/);
    assert.match(game, /contextLostCard\.show\(\{ offerSimple \}\)/);
    assert.match(read('public/js/ui/settings-window.js'), /data: \{ simpleGraphicsControl: 'settings' \}/);
    assert.match(read('public/js/classic/classic-prefs.js'), /'data-simple-graphics-control': 'prefs'/);
    // The online page runs the same game.js, so ?renderer=canvas works there too.
    assert.match(read('public/play/online/index.html'), /game\.js/);
  });
});

describe('#1000 simple graphics in Chrome', { skip: !chromium && 'no Playwright' }, () => {
  it('?renderer=canvas plays a street and a house; safe mode + a loss offers it; Settings turns it off', { timeout: 15 * 60_000 }, async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    const server = await startServer({ root: join(root, 'public'), port: 0 });
    const { browser, close } = await openBrowser({ label: 'simple-graphics-1000', waitMs: 14 * 60_000 });
    const kill = setTimeout(() => close(), 110_000);
    const shots = process.env.GRODDLE_SHOTS;
    try {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
      await ctx.addInitScript(() => {
        try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* ignore */ }
        window.__gls = [];
        const gc = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function getContext(type, ...a) {
          const g = gc.call(this, type, ...a);
          if (g && /webgl/.test(type) && !window.__gls.includes(g)) window.__gls.push(g);
          return g;
        };
        window.__gameGl = () => window.__gls.slice().sort((a, b) => b.canvas.width * b.canvas.height - a.canvas.width * a.canvas.height)[0];
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const base = `http://127.0.0.1:${server.port}/play/?autostart=1&questoffer=off&hstip=0&prompt=off&seasonnotice=off&timedemo=day`;
      const booted = () => page.waitForFunction(() => document.getElementById('overlay')?.classList.contains('hidden') && document.querySelector('#game-root canvas[role="application"]')?.dataset.renderProbe, null, { timeout: 30_000 });
      const state = () => page.evaluate(() => {
        const c = document.querySelector('#game-root canvas[role="application"]');
        const lost = document.getElementById('context-lost');
        return {
          renderer: c.dataset.renderer,
          fallback: c.dataset.rendererFallback,
          choice: c.dataset.rendererChoice,
          simple: c.dataset.simpleGraphics,
          lite: c.dataset.liteMemory,
          stored: localStorage.getItem('groddle.simpleGraphics'),
          offered: c.dataset.simpleGraphicsOffered,
          offerShown: Boolean(lost && !lost.hidden && lost.querySelector('.context-lost-simple') && !lost.querySelector('.context-lost-simple').hidden),
          street: document.getElementById('street-name')?.dataset.tsid || '',
        };
      });

      // 1. ?renderer=canvas: a street, walked, and a house, all on Canvas 2D with no fallback notice.
      await page.goto(`${base}&resetgame=1&renderer=canvas&streetdemo=GLI32G3NUTD100I&streetx=4450`, { timeout: 30_000 });
      await booted();
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(700);
      await page.keyboard.up('ArrowRight');
      let s = await state();
      assert.equal(s.renderer, 'canvas');
      assert.equal(s.lite, '1');
      assert.equal(s.fallback, '0');
      assert.equal(s.choice, 'param');
      assert.equal(s.simple, '0', 'a link, not the setting');
      if (shots) await page.screenshot({ path: join(shots, 'simple-graphics-street.png') });
      await page.goto(`${base}&renderer=canvas&homedemo=interior`, { timeout: 30_000 });
      await booted();
      s = await state();
      assert.equal(s.renderer, 'canvas');
      if (shots) await page.screenshot({ path: join(shots, 'simple-graphics-house.png') });

      // 2. Safe graphics on, then the graphics card lost for good: the card offers simple graphics.
      await page.goto(`${base}&safegfx=1&streetdemo=GLI32G3NUTD100I&streetx=4450`, { timeout: 30_000 });
      await booted();
      assert.equal((await state()).renderer, 'webgl');
      await page.evaluate(() => window.__gameGl().getExtension('WEBGL_lose_context').loseContext());
      await page.waitForFunction(() => document.querySelector('#game-root canvas[role="application"]')?.dataset.simpleGraphicsOffered === '1', null, { timeout: 8_000 });
      s = await state();
      assert.equal(s.offerShown, true);
      if (shots) await page.screenshot({ path: join(shots, 'simple-graphics-offer.png') });

      // 3. Use simple graphics: saved, reloaded on Canvas 2D by the setting.
      await Promise.all([
        page.waitForNavigation({ timeout: 30_000 }),
        page.locator('#context-lost .context-lost-simple-btn').click(),
      ]);
      await booted();
      s = await state();
      assert.equal(s.stored, 'on');
      assert.equal(s.renderer, 'canvas');
      assert.equal(s.choice, 'setting');
      assert.equal(s.simple, '1');
      assert.equal(s.lite, '1');
      assert.equal(s.fallback, '0');

      // 4. Settings shows it on; off, then its reload, and the game is back on the graphics card.
      await page.mouse.click(5, 5);
      await page.keyboard.press(',');
      await page.waitForSelector('#settings-simple-graphics', { timeout: 5_000 });
      assert.equal(await page.locator('#settings-simple-graphics').isChecked(), true);
      await page.locator('#settings-simple-graphics').click();
      assert.equal(await page.evaluate(() => localStorage.getItem('groddle.simpleGraphics')), null);
      if (shots) await page.screenshot({ path: join(shots, 'simple-graphics-settings.png') });
      const reload = page.locator('[data-simple-graphics-control="settings"] .set-reload-btn');
      assert.equal(await reload.isVisible(), true, 'the reload note shows while the page still draws with Canvas 2D');
      await Promise.all([page.waitForNavigation({ timeout: 30_000 }), reload.click()]);
      await booted();
      s = await state();
      assert.equal(s.renderer, 'webgl');
      assert.equal(s.simple, '0');
      assert.deepEqual(errors, []);
      await ctx.close();
    } finally {
      clearTimeout(kill);
      await close();
      await server.stop();
    }
  });
});
