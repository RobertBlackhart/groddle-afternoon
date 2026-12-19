// Stuck press #11 (High Jumper's Gully, phone): the ladder over plat_1351536423794 (ladder_1342201536038, screen x 2465).
// The phone's stick Up grabbed a ladder only from under 28 px (game.js ladderNear), the keys' Up from 40 (the jump path,
// findClimbWallNear xTol 40), a tapped ladder from 28. Glitch's Up took a ladder its 66 px hit box touched
// (AvatarController.as 434-438, MiddleGroundRenderer.as 1158-1167): 33 + 25 = 58 px from a 50 px ladder's middle.
// Every grab now uses js/reach.js ladderReach. Failed before: at 2430 (35 px off, drawn over the ladder) the stick's Up did nothing.
// Run: cd ~/Documents/glitch-audit/spike && GRODDLE_BROWSER_LOCK=$HOME/.cache/groddle/locks/browser node --test <this file>
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AVATAR_HIT_BOX, LADDER_REACH, LADDER_W, ladderReach } from '../public/js/reach.js?v=1cb48301';
import { openBrowser } from '../tools/qa/browser.mjs';
import { startServer } from '../tools/qa/serve.mjs';

const SPIKE = new URL('..', import.meta.url).pathname;

test('ladderReach: half the hit box plus half the ladder (58 px at scale 1)', () => {
  assert.equal(AVATAR_HIT_BOX.w, 66);
  assert.equal(LADDER_W, 50);
  assert.equal(LADDER_REACH, 58);
  assert.equal(ladderReach(), 58);
  assert.equal(ladderReach(0.5), 33 / 2 + 25);
  assert.equal(ladderReach(-1), 58, 'a bad scale reads as 1');
});

test('phone stick Up at 35 px from the gully ladder climbs, as the keys do; 70 px off it does not', { timeout: 150_000 }, async () => {
  const server = await startServer({ root: `${SPIKE}public` });
  const chrome = await openBrowser({ label: 'stuck-11 stick ladder', waitMs: 10 * 60_000 });
  try {
    const ctx = await chrome.browser.newContext({ viewport: { width: 411, height: 891 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/play/?autostart=1&fresh=1&resetgame=1&questoffer=off&hstip=0&prompt=off&timedemo=day&streetdemo=GA94O989H3D3RN7&streetx=2430&streety=1369`);
    await page.waitForTimeout(3000);
    await page.evaluate(() => { for (const b of document.querySelectorAll('button,a')) if (b.textContent.trim() === 'Play the game' && b.offsetParent) b.click(); });
    await page.waitForFunction(() => !document.body.classList.contains('is-booting') && window.groddleQA?.snapshot?.()?.street?.tsid, null, { timeout: 45_000 });
    await page.waitForTimeout(2500);
    const P = () => page.evaluate(() => window.groddleQA.snapshot().player);
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const run = async (how, x) => {
      await page.evaluate((x) => window.groddleQA.placeAvatar(x, 1369), x);
      await page.waitForTimeout(500);
      if (how === 'stick') {
        await touch('touchStart', 73, 752);
        for (let k = 1; k <= 5; k++) { await touch('touchMove', 73, 752 - 9 * k); await page.waitForTimeout(16); }
        await page.waitForTimeout(700);
        await touch('touchEnd');
      } else {
        await page.keyboard.down('ArrowUp'); await page.waitForTimeout(700); await page.keyboard.up('ArrowUp');
      }
      await page.waitForTimeout(200);
      const p = await P();
      // Off the ladder again before the next try.
      if (p.climbing) {
        // Off sideways (AvatarPhysicsHandler triggerGetOffLadder), held a moment, then let it land.
        await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(250); await page.keyboard.up('ArrowLeft');
        await page.waitForTimeout(1500);
      }
      assert.notEqual((await P()).climbing, true, 'off the ladder before the next try');
      return p;
    };
    const far = await run('stick', 2395);
    assert.notEqual(far.climbing, true, `stick Up at 70 px stays off (got x ${far.x}, y ${far.y})`);
    const stick = await run('stick', 2430);
    assert.equal(stick.climbing, true, `stick Up at 35 px climbs (got x ${stick.x}, y ${stick.y})`);
    const keys = await run('keys', 2430);
    assert.equal(keys.climbing, true, `keys Up at 35 px climb (got x ${keys.x}, y ${keys.y})`);
  } finally {
    await chrome.close();
    await server.stop();
  }
});
