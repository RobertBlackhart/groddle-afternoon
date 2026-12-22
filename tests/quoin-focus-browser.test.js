/**
 * Quoin Focus in Chrome (#1710), a desktop and a phone page: the card is bought, a coin's menu
 * ignores its kind, the grey coin is walked through and stays, clearing collects it, and the
 * setting is there after a reload. GRODDLE_SHOTS=<folder> keeps a picture of each step.
 *
 * Run: node --test tests/quoin-focus-browser.test.js
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { join } from 'node:path';
import '../tools/qa/playwright-env.mjs';

let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { /* skipped below */ }
const root = join(import.meta.dirname, '..');
const URL_BASE = '/play/?autostart=1&questoffer=off&hstip=0&qurazy=off&companions=0&ui=modern';
/** Six coins of four kinds within 500 px, low enough to walk through (js/quoin-spots-data.js). */
const STREET = 'GA9FDN44SG92SDQ';
const FRESH = `&fresh=1&resetgame=1&streetdemo=${STREET}&imgdemo=1&imglevel=12&imgcard=quoin_focus`;
const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

describe('Quoin Focus (Chrome)', { skip: !chromium && 'no playwright' }, () => {
  let server;
  let base;
  let chrome;
  before(async () => {
    const { startServer } = await import('../tools/qa/serve.mjs');
    server = await startServer({ root: join(root, 'public') });
    base = `http://127.0.0.1:${server.address().port}`;
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    chrome = await openBrowser({ label: 'quoin-focus', waitMs: 20 * 60 * 1000 });
  });
  after(async () => {
    await chrome?.close();
    server?.close();
  });

  for (const [name, options] of [
    ['desktop', { viewport: { width: 1440, height: 900 } }],
    ['phone', { viewport: { width: 402, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: PHONE_UA }],
  ]) {
    it(`${name}: ignores, leaves, restores and remembers`, async () => {
      const context = await chrome.browser.newContext(options);
      try {
        await context.addInitScript(() => { try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* fine */ } });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        const shot = (step) => (process.env.GRODDLE_SHOTS ? page.screenshot({ path: join(process.env.GRODDLE_SHOTS, `quoin-focus-${name}-${step}.png`) }) : null);
        const ready = () => page.waitForFunction(() => window.groddleQA?.quoins().length > 3 && !window.groddleQA.snapshot().busy, null, { timeout: 60000 });
        const data = () => page.evaluate(() => ({ ...document.querySelector('#game-root > canvas').dataset }));
        const press = (x, y) => (options.hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
        /** The coin nearest the player that is well inside the view, with its middle in page px. */
        const coin = () => page.evaluate(() => {
          const s = window.groddleQA.snapshot();
          const r = document.querySelector('#game-root > canvas').getBoundingClientRect();
          const foot = s.player;
          // The scale and the offset from the feet and another thing's place on the page.
          const other = s.interactables.find((t) => Math.abs(t.x - foot.x) > 40);
          const k = (other.page.x - foot.page.x) / (other.x - foot.x);
          return window.groddleQA.quoins()
            .map((q) => ({ ...q, px: foot.page.x + (q.x - foot.x) * k, py: foot.page.y + (q.drawnY - foot.y) * k }))
            .filter((q) => q.px > r.left + 40 && q.px < r.right - 40 && q.py > r.top + 120 && q.py < r.top + r.height * 0.6)
            .sort((a, b) => Math.abs(a.x - foot.x) - Math.abs(b.x - foot.x))[0] || null;
        });
        const stand = (q) => page.evaluate(({ x, y }) => window.groddleQA.placeAvatar(x, y + 56), q);
        const has = (q) => page.evaluate(({ x, type }) => window.groddleQA.quoins().some((o) => o.type === type && Math.abs(o.x - x) < 1), q);

        await page.goto(`${base}${URL_BASE}${FRESH}`);
        await page.waitForFunction(() => document.querySelector('.img-card') && window.groddleQA?.quoins().length, null, { timeout: 60000 });
        assert.equal(await page.locator('#quoin-focus-btn').count(), 0, 'no Menu row before the card');
        await page.waitForTimeout(1200);
        await page.locator('.img-card').first().click();
        await page.waitForTimeout(600);
        await shot('card');
        await page.locator('.img-card.flipped .img-buy').first().click();
        await page.locator('.img-reveal-btn').click();
        await page.waitForTimeout(800);
        await page.keyboard.press('Escape');
        await ready();
        await page.waitForTimeout(800);

        // Stand beside a coin, so it is in view, then ignore its kind from its own menu.
        const target = await page.evaluate(() => window.groddleQA.quoins().find((q) => q.x > 3000));
        await page.evaluate(({ x }) => window.groddleQA.placeAvatar(x + 110, window.groddleQA.snapshot().player.y), target);
        await page.waitForTimeout(1200);
        const q = await coin();
        assert.ok(q, 'a coin in view');
        await press(q.px, q.py);
        const menu = page.locator('.world-ctx-menu:visible');
        await menu.waitFor({ timeout: 5000 });
        await shot('menu');
        await menu.getByText(/^Ignore /).click();
        await page.waitForFunction((k) => document.querySelector('#game-root > canvas').dataset.quoinFocus === k, q.type);
        await page.waitForTimeout(400);
        assert.ok(Number((await data()).quoinFocusGrey) > 0, 'drawn grey');
        await shot('grey');
        const before = (await data()).quoinLast;
        for (let i = 0; i < 4; i += 1) {
          await stand(q);
          await page.waitForTimeout(120);
        }
        assert.equal(await has(q), true, 'still there after being walked through');
        assert.equal((await data()).quoinLast, before, 'nothing given');

        // The Menu's window, wherever you are.
        await page.locator('#more-btn').click();
        await page.locator('#quoin-focus-btn').waitFor({ state: 'visible' });
        await page.waitForTimeout(400);
        await page.locator('#quoin-focus-btn').scrollIntoViewIfNeeded();
        await shot('row');
        await page.locator('#quoin-focus-btn').click();
        const win = page.locator('[data-quoin-focus-window]');
        await win.waitFor({ state: 'visible' });
        await page.locator('[data-quoin-only="energy"]').click();
        await page.waitForTimeout(300);
        await shot('window');
        assert.equal((await data()).quoinFocus, 'xp,mood,currants,mystery,favor,time');
        const fits = await win.evaluate((n) => { const r = n.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && n.scrollWidth <= n.clientWidth; });
        assert.equal(fits, true, 'the window fits');
        await page.keyboard.press('Escape');
        await win.waitFor({ state: 'hidden' });

        // Kept with the character.
        await page.waitForTimeout(2500);
        await page.goto(`${base}${URL_BASE}`);
        await ready();
        assert.equal((await data()).quoinFocus, 'xp,mood,currants,mystery,favor,time');
        await page.waitForFunction(() => Number(document.querySelector('#game-root > canvas').dataset.quoinFocusGrey) > 0);

        // Cleared: collected at once.
        await page.locator('#more-btn').click();
        await page.locator('#quoin-focus-btn').click();
        await page.locator('[data-quoin-all]').click();
        await page.locator('.qf-x').click();
        const again = await page.evaluate(() => window.groddleQA.quoins()[1]);
        await stand(again);
        await page.waitForFunction(({ x }) => !window.groddleQA.quoins().some((o) => Math.abs(o.x - x) < 1), again, { timeout: 5000 });
        assert.match((await data()).quoinLast || '', new RegExp(`^${again.type}:`));
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
    });
  }
});
