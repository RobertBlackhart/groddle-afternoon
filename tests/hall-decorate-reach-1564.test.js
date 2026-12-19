/**
 * #1564: in a Group Hall Room at 1895x837 (the Social drawer open, as it starts at that width) with Decorate
 * open, every hall piece the room shows can be pressed and dragged to another depth. The Decorate window had
 * stood on the side away from the avatar (group-hall-social-feature.js placeDecorWin), over the right of the
 * room, so a press on the pieces there landed on the window (DIV.hall-deco / its IMG icons). It now stands
 * away from the piece last pressed, or from the room's middle.
 *
 * Run: GRODDLE_BROWSER_LOCK=$HOME/.cache/groddle/locks/browser node --test --test-concurrency=1 tests/hall-decorate-reach-1564.test.js
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const spike = fileURLToPath(new URL('..', import.meta.url));
await import(join(spike, 'tools/qa/playwright-env.mjs'));
const { openBrowser } = await import(join(spike, 'tools/qa/browser.mjs'));
const { startServer } = await import(join(spike, 'tools/qa/serve.mjs'));

describe('#1564 hall Decorate: the pieces in view can be reached', () => {
  const h = {};
  before(async () => {
    h.server = await startServer({ root: join(spike, 'public') });
    h.chrome = await openBrowser({ label: 'hall-decorate-reach-1564', waitMs: 40 * 60_000 });
    h.kill = setTimeout(() => h.chrome.close(), 58_000);
    h.ctx = await h.chrome.browser.newContext({ viewport: { width: 1895, height: 837 }, deviceScaleFactor: 1 });
    await h.ctx.addInitScript(() => { try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch {} });
    h.page = await h.ctx.newPage();
    h.page.setDefaultTimeout(20_000);
  });
  after(async () => {
    clearTimeout(h.kill);
    await h.ctx?.close().catch(() => {});
    await h.chrome?.close();
    await h.server?.stop();
  });

  it('a press at the middle of each hall piece drawn on the canvas reaches the canvas, not the Decorate window', { timeout: 55_000 }, async () => {
    const { page } = h;
    await page.goto(`http://127.0.0.1:${h.server.address().port}/play/?autostart=1&fresh=1&questoffer=off&hstip=0&halldemo=built&halljob=697&hallstart=room`);
    await page.waitForFunction(() => globalThis.groddleHallSocial?.state?.()?.room && globalThis.groddleQA?.drawnArt);
    await page.waitForTimeout(1000);
    assert.equal(await page.evaluate(() => globalThis.groddleHallSocial.decorate()), true);
    await page.waitForTimeout(500);
    const hidden = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      const r = canvas.getBoundingClientRect();
      const out = [];
      for (const a of globalThis.groddleQA.drawnArt('hall_furniture_')) {
        const x = a.bounds.x + a.bounds.width / 2;
        const y = a.bounds.y + a.bounds.height / 2;
        if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue; // off screen: walk to it
        const el = document.elementFromPoint(x, y);
        if (el !== canvas) out.push(`${a.url.split('/').pop()} under ${el?.tagName}.${el?.className}`);
      }
      return out;
    });
    assert.deepEqual(hidden, [], 'pieces on screen that a press cannot reach');
  });
});
