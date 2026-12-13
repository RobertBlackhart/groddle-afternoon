/**
 * #1277 in Chrome: Groddle Forest Junction bobbed (about 2.5 px, about once a second) standing still a
 * little left of the Glitchmas tree. The tree's camera look (features/glitchmas-tree-feature.js tickCamera)
 * measured how far under the view's top the camera keeps the feet from the camera while it was still
 * easing, so the look and the camera chased each other. The anchor now comes from the engine
 * (engine.cameraAnchorY, game.js streetCameraAnchor). At the report's 1454 x 1014, resolution 1.45, the
 * camera must come to rest with one look.
 *
 * Run: GRODDLE_BROWSER_LOCK=$HOME/.cache/groddle/locks/browser node --test tests/r1277-tree-camera-rest-browser.test.js
 *   (holds the browser lock itself, under 55 s).
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
let chromium = null;
try { await import('../tools/qa/playwright-env.mjs?v=00000000'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

describe('#1277 the camera rests beside the Glitchmas tree', { skip: !chromium && 'no Playwright' }, () => {
  const h = {};
  before(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs?v=00000000');
    const { startServer } = await import('../tools/qa/serve.mjs?v=00000000');
    h.server = await startServer({ root: join(root, 'public') });
    h.chrome = await openBrowser({ label: 'tree-camera-rest-1277', waitMs: 30 * 60_000 });
    h.kill = setTimeout(() => h.chrome.close(), 54_000);
    h.ctx = await h.chrome.browser.newContext({ viewport: { width: 1454, height: 1014 }, deviceScaleFactor: 1.45 });
    await h.ctx.addInitScript(() => { try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* no storage */ } });
    h.page = await h.ctx.newPage();
    h.page.setDefaultTimeout(40_000);
  });
  after(async () => {
    clearTimeout(h.kill);
    await h.ctx?.close().catch(() => {});
    await h.chrome?.close();
    await h.server?.stop();
  });

  it('standing still at feet x 1020 and 1080 the camera holds one height and one look', { timeout: 50_000 }, async () => {
    await h.page.goto(`http://127.0.0.1:${h.server.address().port}/play/?autostart=1&fresh=1&resetgame=1&questoffer=off&hstip=0&ui=modern&streetdemo=GLI3272LOTD1B1F&seasondate=2026-12-13&glitchmastree=lit&streetx=1020`);
    await h.page.waitForFunction(() => !document.body.classList.contains('is-booting') && document.getElementById('overlay')?.classList.contains('hidden') && globalThis.groddleTree?.state?.().view);
    const out = [];
    for (const x of [1020, 1080]) {
      out.push(await h.page.evaluate(async (x) => {
        const q = globalThis.groddleQA;
        q.placeAvatar(x, q.cameraFrame().camY + 100);
        await new Promise((ok) => setTimeout(ok, 2500));
        const ys = [];
        const looks = new Set();
        const t0 = performance.now();
        while (performance.now() - t0 < 2000) {
          ys.push(q.cameraFrame().camY);
          looks.add(globalThis.groddleTree.state().camera.look);
          await new Promise((ok) => requestAnimationFrame(ok));
        }
        return { x, n: ys.length, span: Math.max(...ys) - Math.min(...ys), looks: [...looks] };
      }, x));
    }
    for (const r of out) {
      assert.ok(r.n > 20, `x ${r.x}: frames sampled (${r.n})`);
      assert.ok(r.looks.some((l) => l < 0), `x ${r.x}: the tree looks up here (${r.looks})`);
      assert.ok(r.span < 0.5, `x ${r.x}: the camera moved ${r.span.toFixed(2)} px standing still (looks ${r.looks})`);
      assert.equal(r.looks.length, 1, `x ${r.x}: one look, not ${r.looks}`);
    }
  });
});
