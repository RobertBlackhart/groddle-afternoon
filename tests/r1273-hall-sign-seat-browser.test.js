/**
 * #1273 in Chrome: a built group hall's name sign stands on the walk line at its own x on every hall lot.
 * street-jobs-feature set its foot with floorYAt at the lot's height, which looks only within 40 px of it,
 * so on Waylon Way (lot 691, the sign on a rising floor) it took the lot's height and stood 47 px into the
 * slope. group-hall-lot.js walkFloorAt follows the lot's floor to the sign's x. The census stands the
 * avatar on the walk line at each sign's middle and compares the sign art's foot with the avatar's feet
 * (the sign sinks 4 px into the floor by design, as the other lots' always did).
 *
 * Run: GRODDLE_BROWSER_LOCK=$HOME/.cache/groddle/locks/browser node --test tests/r1273-hall-sign-seat-browser.test.js
 *   (holds the browser lock itself, under 115 s).
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
let chromium = null;
try { await import('../tools/qa/playwright-env.mjs?v=00000000'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

const LOTS = ['689', '690', '691', '692', '693', '694', '695', '696', '697', '698'];

describe('#1273 every hall lot\'s name sign stands on the walk line', { skip: !chromium && 'no Playwright' }, () => {
  const h = {};
  before(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs?v=00000000');
    const { startServer } = await import('../tools/qa/serve.mjs?v=00000000');
    h.server = await startServer({ root: join(root, 'public') });
    h.chrome = await openBrowser({ label: 'hall-sign-seat-1273', waitMs: 30 * 60_000 });
    h.kill = setTimeout(() => h.chrome.close(), 115_000);
    h.ctx = await h.chrome.browser.newContext({ viewport: { width: 1687, height: 967 }, deviceScaleFactor: 1 });
    await h.ctx.addInitScript(() => { try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* no storage */ } });
    h.page = await h.ctx.newPage();
    h.page.setDefaultTimeout(20_000);
  });
  after(async () => {
    clearTimeout(h.kill);
    await h.ctx?.close().catch(() => {});
    await h.chrome?.close();
    await h.server?.stop();
  });

  it('the sign art\'s foot is within a few px of the feet standing at its middle, on all 10 lots', { timeout: 110_000 }, async () => {
    const rows = [];
    for (const job of LOTS) {
      await h.page.goto(`http://127.0.0.1:${h.server.address().port}/play/?autostart=1&fresh=1&questoffer=off&hstip=0&halldemo=built&halljob=${job}&hallstart=lot`);
      await h.page.waitForFunction(() => document.querySelector('canvas')?.dataset.streetJobLotBuilding && globalThis.groddleQA?.snapshot && globalThis.groddleQA.drawnArt('hall_name_sign_post')[0]);
      await h.page.waitForTimeout(800);
      const street = await h.page.evaluate(() => {
        const qa = globalThis.groddleQA;
        const f = qa.idleState().feet;
        const s = qa.drawnArt('hall_name_sign_post')[0].bounds;
        const p = qa.snapshot().player;
        qa.placeAvatar(p.x + (s.x + s.width / 2 - f.x) / f.scale, p.y - 60);
        return qa.snapshot().street.label;
      });
      await h.page.waitForFunction(() => globalThis.groddleQA.snapshot().player.onGround === true);
      await h.page.waitForTimeout(400);
      const a = await h.page.evaluate(() => {
        const qa = globalThis.groddleQA;
        const f = qa.idleState().feet;
        const s = qa.drawnArt('hall_name_sign_post')[0].bounds;
        return { foot: (s.y + s.height - f.y) / f.scale, dx: (s.x + s.width / 2 - f.x) / f.scale };
      });
      rows.push({ job, street, ...a });
    }
    for (const r of rows) {
      assert.ok(Math.abs(r.dx) < 6, `${r.job} ${r.street}: the feet stand at the sign's middle (${r.dx.toFixed(1)})`);
      assert.ok(r.foot > -2 && r.foot < 7, `${r.job} ${r.street}: the sign's foot ${r.foot.toFixed(1)} px under the walk line`);
    }
  });
});
