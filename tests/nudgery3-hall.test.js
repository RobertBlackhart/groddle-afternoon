/**
 * Nudgery III, Steward in a group hall, in the real game (ours: Austin 2026-12-12, the simplified
 * Nudgery plan): a member the group does not let decorate, who has learned Steward, gets Arrange in
 * the hall's bar. Its window moves and flips what is in the room and nothing else (no pack, store,
 * Pick up or walls), and the demo site (js/hall-demo.js, the site's HallSocial::arrangeOnly) takes the
 * change. A plain member still gets only the note.
 *
 * Run: node --test tests/nudgery3-hall.test.js
 */
import { after as afterAll, before as beforeAll, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.GRODDLE_SHOTS || '';

let chromium = null;
try { chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

describe('in Chrome: arranging a group hall as a Steward', { skip: !chromium && 'no playwright' }, () => {
  const LOCK_WAIT_MS = 30 * 60_000;
  let server = null;
  let chrome = null;
  beforeAll(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    chrome = await openBrowser({ label: 'nudgery3-hall test', waitMs: LOCK_WAIT_MS });
    server = await startServer({ root: join(root, 'public') });
  }, { timeout: LOCK_WAIT_MS + 60_000 });
  afterAll(async () => {
    await chrome?.close();
    await server?.stop();
  });

  async function hall(role) {
    const base = `http://127.0.0.1:${server.address().port}`;
    const ctx = await chrome.browser.newContext({ viewport: { width: 1280, height: 800 } });
    const tab = await ctx.newPage();
    const errors = [];
    tab.on('pageerror', (e) => errors.push(e.message));
    await tab.goto(`${base}/play/?autostart=1&fresh=1&resetgame=1&questoffer=off&seasonnotice=off&halldemo=built&hallstart=room&hallrole=${role}`);
    await tab.waitForFunction(() => /^room:/.test(document.querySelector('canvas')?.dataset.hallSocial || '') && document.querySelector('canvas')?.dataset.hallDecor, null, { timeout: 60_000 });
    await tab.waitForTimeout(800);
    const data = (k) => tab.evaluate((key) => document.querySelector('canvas')?.dataset[key] || '', k);
    return { ctx, tab, data, errors };
  }

  it('a Steward arranges: Arrange, move and flip only, and the change is kept', { timeout: 120_000 }, async () => {
    const { ctx, tab, data, errors } = await hall('steward');
    const open = tab.locator('[data-hall-decorate="arrange"]');
    await open.waitFor({ timeout: 10_000 });
    await open.click();
    await tab.locator('[data-hall-arrange-only]').waitFor({ timeout: 5000 });
    assert.equal(await tab.locator('[data-hall-pickup]').count(), 0, 'no Pick up');
    assert.equal(await tab.locator('[data-hall-texture], [data-hall-swatch]').count(), 0, 'no walls');
    // The window's Undo and Redo are buttons (they once read "[object HTMLButtonElement]").
    assert.equal(await tab.locator('[data-hall-deco] [data-hall-arrange="undo"]').count(), 1, 'Undo shows');
    assert.doesNotMatch(await tab.locator('[data-hall-deco]').innerText(), /\[object /);
    const rev = Number((await data('hallDecor')).split(':')[0]);
    const flips = tab.locator('[data-hall-flip]');
    assert.ok(await flips.count() > 0, 'pieces to flip');
    await flips.first().click();
    await tab.waitForFunction((r) => Number((document.querySelector('canvas')?.dataset.hallDecor || '').split(':')[0]) > r, rev, { timeout: 5000 });
    if (SHOTS) await tab.screenshot({ path: join(SHOTS, 'hall-steward-arrange.png') });
    assert.doesNotMatch(await data('hallSocialLast'), /refused/);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  it('a plain member still gets the note, not Arrange', { timeout: 90_000 }, async () => {
    const { ctx, tab, errors } = await hall('member');
    await tab.locator('[data-hall-decorate-not]').waitFor({ timeout: 10_000 });
    assert.equal(await tab.locator('[data-hall-decorate]').count(), 0);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
