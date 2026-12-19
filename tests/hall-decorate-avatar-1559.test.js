/**
 * #1559: the hall's Decorate window covered the player standing under it. Since #1564 it stands away from
 * the piece last pressed or the room's middle (group-hall-social-feature.js placeDecorWin); it now also
 * keeps off the avatar's screen rect: the other side when that covers no pieces (group-hall-social.js
 * decorWinSide), or shortened to end above the player's head (decorWinFit). In a Hall Room at 1687x967 with
 * Decorate open and nothing pressed, the avatar is stood along the room and the window must not cover it.
 *
 * Run: GRODDLE_BROWSER_LOCK=$HOME/.cache/groddle/locks/browser node --test --test-concurrency=1 tests/hall-decorate-avatar-1559.test.js
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const spike = fileURLToPath(new URL('..', import.meta.url));
await import(join(spike, 'tools/qa/playwright-env.mjs'));
const { openBrowser } = await import(join(spike, 'tools/qa/browser.mjs'));
const { startServer } = await import(join(spike, 'tools/qa/serve.mjs'));

describe('#1559 hall Decorate: the window keeps off the player', () => {
  const h = {};
  before(async () => {
    h.server = await startServer({ root: join(spike, 'public') });
    h.chrome = await openBrowser({ label: 'hall-decorate-avatar-1559', waitMs: 40 * 60_000 });
    h.kill = setTimeout(() => h.chrome.close(), 58_000);
    h.ctx = await h.chrome.browser.newContext({ viewport: { width: 1687, height: 967 }, deviceScaleFactor: 1 });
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

  it('with the avatar anywhere in the room, the Decorate window does not cover it', { timeout: 55_000 }, async () => {
    const { page } = h;
    await page.goto(`http://127.0.0.1:${h.server.address().port}/play/?autostart=1&fresh=1&questoffer=off&hstip=0&halldemo=built&halljob=697&hallstart=room`);
    await page.waitForFunction(() => globalThis.groddleHallSocial?.state?.()?.room && globalThis.groddleQA?.snapshot);
    await page.waitForTimeout(1000);
    assert.equal(await page.evaluate(() => globalThis.groddleHallSocial.decorate()), true);
    await page.waitForTimeout(500);
    const seen = [];
    for (const x of [100, 250, 700, 1450, 1600]) {
      seen.push(await page.evaluate(async (x) => {
        const qa = globalThis.groddleQA;
        qa.placeAvatar(x, (qa.cameraFrame().pin?.floorY || 600) - 40);
        await new Promise((res) => setTimeout(res, 1000)); // placeDecorWin runs every 400 ms
        const feet = qa.snapshot().player.page;
        const w = document.querySelector('[data-hall-deco]').getBoundingClientRect();
        return { x, feet: [Math.round(feet.x), Math.round(feet.y)], win: [Math.round(w.left), Math.round(w.right), Math.round(w.top), Math.round(w.bottom)] };
      }, x));
    }
    // The avatar's body: its middle 40 px, from its feet up about 90 px.
    const covered = seen.filter((s) => s.feet[0] + 20 > s.win[0] && s.feet[0] - 20 < s.win[1] && s.feet[1] - 90 < s.win[3]);
    assert.deepEqual(covered, [], JSON.stringify(seen));
  });
});
