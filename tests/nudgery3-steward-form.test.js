/**
 * The Steward's Qualification in the real game (ours: Austin 2026-12-12, simplified Nudgery plan;
 * js/stewards-qualification.js): someone the form is offered to (&stewarddemo=1: the Card-Carrying
 * Qualification badge, Nudgery I and II) walks into a Bureaucratic Hall, asks for it at the counter,
 * fills in its three sections, pays 250 currants, then signs it from the pack for the badge that
 * Nudgery III asks for.
 *
 * Run: node --test tests/nudgery3-steward-form.test.js
 */
import { after as afterAll, before as beforeAll, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.GRODDLE_SHOTS || '';

let chromium = null;
try { chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

describe('in Chrome: the form at the counter, then Sign', { skip: !chromium && 'no playwright' }, () => {
  const LOCK_WAIT_MS = 30 * 60_000;
  let server = null;
  let chrome = null;
  beforeAll(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    chrome = await openBrowser({ label: 'nudgery3-steward-form test', waitMs: LOCK_WAIT_MS });
    server = await startServer({ root: join(root, 'public') });
  }, { timeout: LOCK_WAIT_MS + 60_000 });
  afterAll(async () => {
    await chrome?.close();
    await server?.stop();
  });

  it('asks, fills in, pays 250, and signs it for the badge', { timeout: 120_000 }, async () => {
    const base = `http://127.0.0.1:${server.address().port}`;
    const ctx = await chrome.browser.newContext({ viewport: { width: 1280, height: 800 } });
    const tab = await ctx.newPage();
    const errors = [];
    tab.on('pageerror', (e) => errors.push(e.message));
    await tab.goto(`${base}/play/?autostart=1&fresh=1&questoffer=off&seasonnotice=off&stewarddemo=1&doordemo=GA5I10NJDL52TKD&hallautoplay=flow&hallpick=steward`);
    const data = (k) => tab.evaluate((key) => document.querySelector('canvas')?.dataset[key] || '', k);
    // The form's sections pass by on the way (hallFlow form), then the fee is paid.
    const seen = new Set();
    const start = Date.now();
    while (Date.now() - start < 60_000) {
      const flow = await data('hallFlow');
      if (flow) seen.add(flow);
      if (flow === 'done') break;
      await tab.waitForTimeout(150);
    }
    assert.ok(seen.has('form'), `the form was asked (${[...seen]})`);
    assert.equal(await data('hallFlow'), 'done', [...seen].join(','));
    const currants = await tab.evaluate(() => window.groddleQA.hudStats({}).currants);
    assert.equal(currants, 50, 'paid 250 of the 300 the demo gave');
    // Sign it from the pack: its card's Sign.
    const signed = await tab.evaluate(async () => {
      const slot = document.querySelector('.pack-slot[data-tsid="stewards_qualification"]');
      return Boolean(slot);
    });
    assert.ok(signed, 'the form is in the pack');
    await tab.click('.pack-slot[data-tsid="stewards_qualification"]');
    const sign = tab.locator('#pack-popover [data-feature-pack-verb="sign"]').first();
    await sign.waitFor({ timeout: 5000 });
    assert.equal(await sign.isDisabled(), false, 'Sign is on');
    if (SHOTS) await tab.screenshot({ path: join(SHOTS, 'steward-form-sign.png') });
    await sign.click();
    await tab.waitForFunction(() => document.querySelector('canvas')?.dataset.stewardSign === 'signed', null, { timeout: 10_000 });
    assert.equal(await tab.evaluate(() => Boolean(document.querySelector('.pack-slot[data-tsid="stewards_qualification"]'))), false, 'used up');
    const log = await tab.evaluate(() => window.groddleQA.notify.entries().map((e) => e.text).join(' | '));
    assert.match(log, /Steward's Qualification/);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
