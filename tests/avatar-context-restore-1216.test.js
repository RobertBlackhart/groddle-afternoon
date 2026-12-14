/**
 * #1216 (live v0.104.0, Vaala Vina, Chrome webgl2 Intel UHD 630 D3D11): "buzzing noise then i disappeared",
 * and a refresh brought the Glitch back. The report's render line shows a lost and restored context
 * (CTX_LOST). A GPU reset clears every accelerated 2D canvas, and a custom look's sheets are painted
 * into 2D canvases (js/avatar-compositor.js bakeSheet); the restore baked the street and the street
 * map again (#1000, G1166) but never the looks, so the WebGL context re-uploaded them blank and the
 * player's own Glitch (and every other player's) drew as nothing. Now every baked look sheet is painted
 * again into its own canvas on a restore (game.js repaintVectorBakes, avatar-compositor repaintSheet),
 * and on its own canvas's `contextrestored`.
 * Browser part: a custom look, its canvases cleared as a GPU reset clears them, then WEBGL_lose_context
 * and restore: the look draws again. Holds the browser lock (one Chrome); GRODDLE_SHOTS=<dir> for pictures.
 * Run: node --test tests/avatar-context-restore-1216.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const PUB = join(ROOT, 'public');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

describe('#1216 a restored context paints the baked looks again', () => {
  it('the restore asks for every look to be painted again, after the street bakes', () => {
    assert.match(read('public/game.js'), /const dropped = bgLayer\?\.dropBakes\?\.\(\) \?\? 0;[\s\S]{0,900}repaintVectorBakes\(\);/);
  });

  it('every baked sheet (base, late, idle) knows its name and listens for its canvas coming back', () => {
    const src = read('public/game.js');
    const adopts = src.match(/new PIXI\.CanvasSource\(\{ resource: canvas, resolution: scale, scaleMode: 'linear', autoGarbageCollect: true \}\);\n\s*watchLookSheet\(bake, base, name\);/g) || [];
    assert.equal(adopts.length, 2, 'adopt (base and late sheets) and the idle loader');
    assert.match(src, /function watchLookSheet\(bake, base, name\) \{\n\s*base\.lookSheet = name;\n\s*base\.resource\?\.addEventListener\?\.\('contextrestored'/);
    assert.match(src, /repaintSheet\(bake\.prep, base\.lookSheet, bake\.scale, base\.resource,[\s\S]{0,200}base\.update\(\);/);
  });

  it('repaintSheet paints into the canvas it is given, with the bake\'s layout', () => {
    const src = read('public/js/avatar-compositor.js');
    assert.match(src, /export async function repaintSheet\(prep, name, scale, canvas, \{ budgetMs = 4 \} = \{\}\) \{\n\s*if \(!SHEET_ORDER\.includes\(name\) && !prep\.idleReady\) await prepareIdle\(prep\);\n\s*const layout = sheetLayout\(prep, name\);\n\s*return paintSheetSpread\(prep, layout, scale, \{ budgetMs, canvas \}\);/);
  });
});

let chromium = null;
try { await import('../tools/qa/playwright-env.mjs'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

describe('#1216 in the browser: the Glitch draws again after a GPU reset', { skip: !chromium && 'no Playwright' }, () => {
  it('a custom look, its 2D canvases cleared, WEBGL_lose_context and restore: the look is painted again', { timeout: 90_000 }, async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    const server = await startServer({ root: PUB });
    const chrome = await openBrowser({ label: 'avatar-context-restore-1216', waitMs: 30 * 60_000 });
    const shots = process.env.GRODDLE_SHOTS;
    try {
      const ctx = await chrome.browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.7 });
      await ctx.addInitScript(() => {
        try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* no storage */ }
        // Every GPU 2D canvas (not willReadFrequently: those live on the CPU and keep their pixels) and the WebGL contexts.
        window.__gpu2d = [];
        window.__gls = [];
        const gc = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...a) {
          const g = gc.call(this, type, ...a);
          if (g && type === '2d' && !this.__seen) {
            this.__seen = 1;
            if (!a[0]?.willReadFrequently) window.__gpu2d.push(this);
          }
          if (g && /webgl/.test(type) && !window.__gls.includes(g)) window.__gls.push(g);
          return g;
        };
      });
      // Reach the player and the look bakes.
      await ctx.route(/\/game\.js(\?|$)/, async (route) => {
        const r = await route.fetch();
        const body = (await r.text()).replace('window.groddleQA = qaHandlesAllowed()', 'globalThis.__look = () => ({ player, vectorBakes }); window.groddleQA = qaHandlesAllowed()');
        await route.fulfill({ response: r, body });
      });
      const page = await ctx.newPage();
      await page.goto(`http://127.0.0.1:${server.address().port}/play/?autostart=1&fresh=1&resetgame=1&questoffer=off&seasonnotice=off&hstip=0&prompt=off&timedemo=day&streetdemo=GHV27JP91G321HQ`);
      await page.waitForFunction(() => document.getElementById('overlay')?.classList.contains('hidden') && globalThis.__look?.().player, null, { timeout: 40_000 });
      await page.waitForTimeout(1000);
      // A custom look (the builder's Random, then Apply): painted in this browser into 2D canvases.
      await page.evaluate(() => { document.getElementById('avatar-random')?.click(); document.getElementById('avatar-apply')?.click(); });
      await page.waitForFunction(() => {
        const b = window.groddleQA.vectorBakes();
        return b.looks.some((l) => l.own) && !b.playerFrame.pending && !b.playerFrame.placeholder;
      }, null, { timeout: 30_000 });
      await page.waitForTimeout(800);
      // Opaque pixels in the player's current sheet and in every sheet of every baked look.
      const measure = () => page.evaluate(() => {
        const alpha = (canvas) => {
          if (!canvas?.width) return 0;
          const k = document.createElement('canvas');
          k.width = Math.min(canvas.width, 1024);
          k.height = Math.min(canvas.height, 1024);
          const g = k.getContext('2d', { willReadFrequently: true });
          g.drawImage(canvas, 0, 0, k.width, k.height);
          const d = g.getImageData(0, 0, k.width, k.height).data;
          let n = 0;
          for (let i = 3; i < d.length; i += 16) if (d[i]) n += 1;
          return n;
        };
        const { player, vectorBakes } = globalThis.__look();
        const sheets = [];
        for (const bake of vectorBakes.values()) for (const base of bake.bases) sheets.push({ sheet: base.lookSheet || '?', alpha: alpha(base.resource) });
        return { player: alpha(player.texture?.source?.resource), sheets, page: window.groddleQA.snapshot().player.page, repainted: document.querySelector('canvas[role="application"]')?.dataset.lookSheetsRepainted || '0' };
      });
      const before = await measure();
      assert.ok(before.player > 0 && before.sheets.length > 0 && before.sheets.every((s) => s.alpha > 0), `the look is not painted to begin with: ${JSON.stringify(before)}`);
      const crop = (p) => ({ x: Math.max(0, p.x - 120), y: Math.max(0, p.y - 230), width: 240, height: 270 });
      if (shots) await page.screenshot({ path: join(shots, 'avatar-context-restore-1216-1-before.png'), clip: crop(before.page) });
      // A GPU reset: clear accelerated 2D canvases and every baked look sheet canvas (which #1000 moved
      // onto CPU-backed willReadFrequently contexts), then lose and restore the WebGL context.
      const wiped = await page.evaluate(() => {
        const cleared = new Set();
        const clearCanvas = (c) => {
          if (!c || cleared.has(c) || c.width * c.height < 256 * 256) return;
          cleared.add(c);
          const g = c.getContext('2d');
          if (g?.reset) g.reset();
          else g?.clearRect(0, 0, c.width, c.height);
        };
        for (const c of window.__gpu2d) clearCanvas(c);
        for (const bake of globalThis.__look().vectorBakes.values()) for (const base of bake.bases) clearCanvas(base.resource);
        return cleared.size;
      });
      assert.ok(wiped >= before.sheets.length, `cleared ${wiped} canvases`);
      await page.evaluate(() => new Promise((resolve) => {
        const gl = window.__gls.slice().sort((a, b) => b.canvas.width * b.canvas.height - a.canvas.width * a.canvas.height)[0];
        const ext = gl.getExtension('WEBGL_lose_context');
        gl.canvas.addEventListener('webglcontextrestored', () => resolve(), { once: true });
        ext.loseContext();
        setTimeout(() => ext.restoreContext(), 800);
      }));
      await page.waitForTimeout(3500);
      const after = await measure();
      if (shots) await page.screenshot({ path: join(shots, 'avatar-context-restore-1216-2-after.png'), clip: crop(after.page) });
      console.log(JSON.stringify({ before: { player: before.player, sheets: before.sheets }, wiped, after }));
      assert.ok(after.player > 0, `the player's look is blank after the restore: ${JSON.stringify(after)}`);
      assert.ok(after.sheets.every((s) => s.alpha > 0), `a baked sheet stayed blank: ${JSON.stringify(after.sheets)}`);
      assert.ok(Number(after.repainted) >= after.sheets.length, `repainted ${after.repainted} of ${after.sheets.length}`);
      await ctx.close();
    } finally {
      await chrome.close();
      await server.stop();
    }
  });
});
