/**
 * #1278 / #1279: arrows and A/D did nothing in a ticket room while Space worked. The room was entered
 * from Decoration Mode at home: a Paradise course is a scene, so the home's onStreetClear drops the
 * home scene but keeps `mode` (an in-place rebuild needs it). homes-feature's window keydown listener
 * checked only `mode`, so it took the arrows and W A S D as camera pans (stopImmediatePropagation) and
 * game.js never heard them. The listener now follows homeEditMode()'s rule: a scene and a mode.
 *
 * Repro: Decoration Mode at home (homedemo=decorate), the Abysmal Thrill ticket activated from the
 * Pack tab, then ArrowRight, ArrowLeft, d and a in the course must move the avatar (Mac platform, as
 * reported).
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const homes = readFileSync(join(root, 'public/js/features/homes-feature.js'), 'utf8');

let chromium = null;
try { await import('../tools/qa/playwright-env.mjs?v=00000000'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

describe('#1278 the home edit keys follow homeEditMode()', () => {
  it('the window keydown listener lets every key through without a home scene', () => {
    assert.match(homes, /window\.addEventListener\('keydown', \(e\) => \{\n(?: *\/\/[^\n]*\n)* {4}if \(!mode \|\| !scene\) \{/);
    assert.match(homes, /homeEditMode\(\) \{\n {4}return scene && mode \? mode : null;/);
  });
});

describe('#1278 in Chrome: a ticket room entered while decorating', { skip: !chromium && 'no Playwright' }, () => {
  const h = {};
  before(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs?v=00000000');
    const { startServer } = await import('../tools/qa/serve.mjs?v=00000000');
    h.server = await startServer({ root: join(root, 'public') });
    h.chrome = await openBrowser({ label: 'decorate-ticket-keys-1278', waitMs: 30 * 60_000 });
    h.kill = setTimeout(() => h.chrome.close(), 80_000);
    h.ctx = await h.chrome.browser.newContext({ viewport: { width: 1600, height: 837 }, deviceScaleFactor: 1 });
    await h.ctx.addInitScript(() => {
      try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* no storage */ }
      Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' });
    });
    h.page = await h.ctx.newPage();
    h.page.setDefaultTimeout(20_000);
  });
  after(async () => {
    clearTimeout(h.kill);
    await h.ctx?.close().catch(() => {});
    await h.chrome?.close();
    await h.server?.stop();
  });

  it('ArrowRight, ArrowLeft, d and a move the avatar in the Abysmal Thrill course', { timeout: 75_000 }, async () => {
    const { page } = h;
    const data = () => page.evaluate(() => {
      const d = document.querySelector('canvas')?.dataset || {};
      return { x: Number(d.playerX), movement: d.paradiseMovement || '' };
    });
    await page.goto(`http://127.0.0.1:${h.server.address().port}/play/?autostart=1&fresh=1&resetgame=1&questoffer=off&homedemo=decorate&awardautoclose=1&hstip=0&seasonnotice=off&paradiseticket=all`);
    await page.waitForFunction(() => document.querySelector('canvas')?.dataset.playerX);
    await page.waitForTimeout(1200);

    // The Pack tab of the decorate bar, the bag that holds the ticket, its Activate.
    const packTab = page.getByRole('tab', { name: /^Pack$/ }).first();
    assert.ok(await packTab.count(), 'the decorate bar has a Pack tab');
    await packTab.click();
    await page.waitForTimeout(600);
    const ticket = page.locator('#pack-bag .pack-slot[data-tsid*="abysmal"], #pack-bag .pack-slot[data-class*="abysmal"], .pack-slot[data-tsid*="abysmal"]').first();
    const bags = page.locator('.pack-slot[data-tsid^="bag"]:visible');
    for (let i = 0; i < 4 && !(await ticket.count()); i++) {
      await bags.nth(i).click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(300);
    }
    assert.ok(await ticket.count(), 'the Abysmal Thrill ticket is in the pack');
    await ticket.click({ timeout: 4000 });
    await page.waitForTimeout(500);
    // The ticket's Activate row (by its words: the menu's order is the source's sort_on), then the
    // confirm's Activate.
    await page.locator('#pack-popover button, .vm-row').filter({ hasText: /^\d?Activate/ }).first().click({ timeout: 4000 });
    await page.waitForTimeout(500);
    const activate = page.getByRole('button', { name: /Activate/ }).last();
    if (await activate.count()) await activate.click({ timeout: 3000 }).catch(() => {});
    await page.waitForFunction(() => document.querySelector('canvas')?.dataset.paradiseMovement === 'swim', null, { timeout: 20_000 });
    await page.waitForTimeout(1500);

    const moved = {};
    for (const key of ['ArrowRight', 'ArrowLeft', 'd', 'a']) {
      const a = (await data()).x;
      await page.keyboard.down(key);
      await page.waitForTimeout(500);
      await page.keyboard.up(key);
      await page.waitForTimeout(100);
      moved[key] = Math.round((await data()).x - a);
    }
    assert.ok(moved.ArrowRight > 10, `ArrowRight moves right (${JSON.stringify(moved)})`);
    assert.ok(moved.ArrowLeft < -10, `ArrowLeft moves left (${JSON.stringify(moved)})`);
    assert.ok(moved.d > 10, `d moves right (${JSON.stringify(moved)})`);
    assert.ok(moved.a < -10, `a moves left (${JSON.stringify(moved)})`);
  });
});
