/**
 * Austin 2026-12-12 (live, Chrome on a Mac): Esc doesn't close the group's window (the Group bank / The
 * hall's hopper / Crest / ID card panel, features/hall-extras-feature.js openGroupWindow). Fails on v0.105.0.
 *
 * Run (game root = a spike checkout; default the scratch worktree):
 *   node --test tests/group-window-esc.test.js
 */
import { after as afterAll, before as beforeAll, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const { chromium } = await import(join(root, 'node_modules/playwright/index.mjs'));

describe('the group window closes on Esc (Chrome, 2000x1300 desktop)', { skip: !chromium && 'no playwright' }, () => {
  let server = null;
  let chrome = null;
  beforeAll(async () => {
    const { openBrowser } = await import(join(root, 'tools/qa/browser.mjs'));
    const { startServer } = await import(join(root, 'tools/qa/serve.mjs'));
    chrome = await openBrowser({ label: 'group-window-esc trace', waitMs: 10 * 60_000 });
    server = await startServer({ root: join(root, 'public') });
  }, { timeout: 11 * 60_000 });
  afterAll(async () => {
    await chrome?.close();
    await server?.stop();
  });

  const open = async (tab) => tab.evaluate(() => Boolean(document.querySelector('.hx-win')));

  it('Esc closes it; and from inside the Currants field, Esc then Esc', { timeout: 55_000 }, async () => {
    const base = `http://127.0.0.1:${server.address().port}`;
    const ctx = await chrome.browser.newContext({ viewport: { width: 2000, height: 1180 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => localStorage.setItem('groddle-play-device', 'qa-game'));
    const tab = await ctx.newPage();
    const errors = [];
    tab.on('pageerror', (e) => errors.push(e.message));
    // The hall room by the vault; the demo opens the group's window on its Group bank tab.
    await tab.goto(`${base}/play/?autostart=1&fresh=1&questoffer=off&seasonnotice=off&halldemo=bank`);
    await tab.waitForSelector('.hx-win [data-hx-tab="bank"][aria-selected="true"]', { timeout: 40_000 });
    await tab.waitForTimeout(300);

    // 1. Opened with the mouse (focus on the page): Esc.
    await tab.keyboard.press('Escape');
    await tab.waitForTimeout(200);
    const afterPlainEsc = await open(tab);

    // 2. Typing in Currants: Esc closes it (today the first Esc only leaves the field, game.js's text-field rule, and the second does nothing).
    await tab.reload();
    await tab.waitForSelector('.hx-win [data-hx-tab="bank"][aria-selected="true"]', { timeout: 40_000 });
    await tab.waitForTimeout(300);
    const field = tab.locator('.hx-win input').first();
    await field.click();
    await field.type('5');
    await tab.keyboard.press('Escape');
    await tab.waitForTimeout(150);
    const firstEsc = await tab.evaluate(() => ({ open: Boolean(document.querySelector('.hx-win')), inField: document.activeElement?.tagName === 'INPUT' }));
    await tab.keyboard.press('Escape');
    await tab.waitForTimeout(200);
    const secondEsc = await open(tab);
    console.log(JSON.stringify({ afterPlainEsc, firstEsc, secondEsc, errors }));
    assert.equal(afterPlainEsc, false, 'Esc left the group window open (Group bank tab, focus on the page)');
    // As a cabinet's count field does (js/ui/storage-windows.js frame): one Esc from a field in the window closes it.
    assert.equal(firstEsc.open, false, 'Esc from the Currants field left the group window open');
    assert.equal(secondEsc, false, 'Esc, Esc from the Currants field left the group window open');
    await ctx.close();
  });

  it('sibling: Esc closes the Hall Room\'s Decorate window', { timeout: 55_000 }, async () => {
    const base = `http://127.0.0.1:${server.address().port}`;
    const ctx = await chrome.browser.newContext({ viewport: { width: 2000, height: 1180 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => localStorage.setItem('groddle-play-device', 'qa-game'));
    const tab = await ctx.newPage();
    await tab.goto(`${base}/play/?autostart=1&fresh=1&questoffer=off&seasonnotice=off&halldemo=mansion&hallstart=room`);
    await tab.waitForSelector('[data-hall-decorate]', { timeout: 40_000 });
    await tab.click('[data-hall-decorate]');
    await tab.waitForSelector('.hall-deco', { timeout: 5_000 });
    await tab.mouse.click(1000, 700); // back to the world, as after placing a piece
    await tab.waitForTimeout(200);
    await tab.keyboard.press('Escape');
    await tab.waitForTimeout(200);
    const open = await tab.evaluate(() => Boolean(document.querySelector('.hall-deco')));
    console.log(JSON.stringify({ decorateOpenAfterEsc: open }));
    assert.equal(open, false, 'Esc left the Decorate window open');
    await ctx.close();
  });
});
