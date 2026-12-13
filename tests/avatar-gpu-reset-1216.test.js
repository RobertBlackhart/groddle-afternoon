/**
 * #1216 (R68; Chrome webgl2 on an Intel UHD 630 under D3D11: "buzzing noise then i disappeared", back on a reload):
 * the avatar vanished after the browser reset the graphics. A GPU reset takes a GPU-backed 2D canvas's pixels with
 * it (the canvas fires contextlost, then contextrestored blank), and a custom look's sheets are such canvases
 * (js/avatar-compositor.js paintSheet / paintSheetSpread, CanvasSource in game.js vectorAnimPack): the restored
 * WebGL context uploaded them blank, and the restore (game.js watchGraphicsLoss onRestored) baked the street and
 * the street map again but never the looks. Main's fix (78b8f0735cf, v0.106.0) paints every baked look sheet
 * again (watchLookSheet, repaintVectorBakes; static checks in tests/avatar-context-restore-1216.test.js); this
 * file proves it with a real GPU crash and covers the siblings below.
 * Reproduced in Chrome by crashing its GPU process (CDP Browser.crashGpuProcess; WEBGL_lose_context alone keeps
 * the 2D canvases, so it never showed this): on main 1c2371f1b6c the avatar is gone after the crash.
 * Siblings (G1166, #621): the other canvases drawn into textures came back blank the same way, the sky's
 * gradient, a sign's number keys (#1030), the job "!", the ground skirt's ramps and a street extension's fade
 * and backstop; each now paints itself again on its contextrestored (js/canvas-restore.js repaintOnRestore).
 * Browser part: holds the browser lock under 55 s.
 * Run: node --test tests/avatar-gpu-reset-1216.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';

const root = join(import.meta.dirname, '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

describe('#1216 the canvases drawn into textures paint themselves again', () => {
  it('canvas-restore repaints on contextrestored and re-uploads; each painter registers its canvas', () => {
    assert.match(read('public/js/canvas-restore.js'), /canvas\.addEventListener\('contextrestored', \(\) => \{\n\s*try \{\n\s*paint\(canvas\);[\s\S]{0,200}s\.update\?\.\(\);/);
    const street = read('public/js/street-render.js');
    // The sign's number keys, the sky's gradient, the ground skirt's ramps, an extension's fade and backstop.
    assert.equal((street.match(/repaintOnRestore\(canvas, /g) || []).length, 5);
    assert.match(street, /function paintGradient\(canvas, stops\) \{\n[^\n]*\n\s*canvas\.skyStops = stops;/);
    assert.match(read('public/js/job-indicator.js'), /repaintOnRestore\(canvas, draw, tex\.source\);/);
  });
});

// ---------------------------------------------------------------------------

let chromium = null;
try { await import('../tools/qa/playwright-env.mjs'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

// Vaala Vina, the report's street.
// snow=off: skyship's snow spells fall through the avatar's crop and would read as a change.
const QUERY = 'autostart=1&fresh=1&resetgame=1&questoffer=off&hstip=0&prompt=off&timedemo=day&streetdemo=GHV27JP91G321HQ&snow=off';

/** Records every 2D canvas the page makes, so the look's sheets can be read back. */
function hooks() {
  try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* no storage */ }
  window.__c2 = [];
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function getContext(type, ...a) {
    const g = gc.call(this, type, ...a);
    if (g && type === '2d' && !window.__c2.includes(this)) {
      window.__c2.push(this);
      this.__made = new Error().stack || '';
    }
    return g;
  };
}

/** The alpha in each canvas made from index `from` on (big ones only: a look's sheets), read at 64x64. */
function alphas(from) {
  return window.__c2.slice(from).filter((c) => c.width * c.height > 200_000).map((c) => {
    const g = document.createElement('canvas');
    g.width = 64;
    g.height = 64;
    const x = g.getContext('2d', { willReadFrequently: true });
    x.drawImage(c, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data;
    let a = 0;
    for (let k = 3; k < d.length; k += 4) a += d[k];
    return a;
  });
}

/** The canvases drawn into street textures (by the function that made them): the alpha in each, read at 16x16. */
const TEXTURE_CANVASES = ['paintGradient', 'signKeyTexture', 'rampTexture', 'attachExtFade', 'attachExtBackstop', 'jobBangTexture'];
function textureCanvases(names) {
  const out = {};
  for (const c of window.__c2) {
    const name = names.find((n) => c.__made.includes(`${n} (`));
    if (!name || !c.width || !c.height) continue;
    const g = document.createElement('canvas');
    g.width = 16;
    g.height = 16;
    const x = g.getContext('2d', { willReadFrequently: true });
    x.drawImage(c, 0, 0, 16, 16);
    const d = x.getImageData(0, 0, 16, 16).data;
    let a = 0;
    for (let k = 3; k < d.length; k += 4) a += d[k];
    (out[name] ||= []).push(a);
  }
  return out;
}

/** The crop over the avatar as RGB bytes. */
async function avatarCrop(page, clip) {
  const png = await page.screenshot({ clip });
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    return Array.from(g.getImageData(0, 0, c.width, c.height).data);
  }, png.toString('base64'));
}

describe('#1216 in Chrome: the avatar after a GPU reset', { skip: !chromium && 'no Playwright' }, () => {
  const h = {};
  before(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    h.server = await startServer({ root: join(root, 'public') });
    h.chrome = await openBrowser({ label: 'avatar-gpu-reset-1216', waitMs: 30 * 60_000 });
    h.kill = setTimeout(() => h.chrome?.close(), 54_000);
    h.url = `http://127.0.0.1:${h.server.address().port}/play/?${QUERY}`;
  });
  after(async () => {
    clearTimeout(h.kill);
    await h.chrome?.close();
    await h.server?.stop();
  });

  it('a custom look\'s sheets and the avatar on screen come back', { timeout: 60_000 }, async () => {
    const ctx = await h.chrome.browser.newContext({ viewport: { width: 1536, height: 897 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(hooks);
    const page = await ctx.newPage();
    await page.goto(h.url, { timeout: 20_000 });
    await page.waitForFunction(() => document.getElementById('overlay')?.classList.contains('hidden'), null, { timeout: 20_000 });
    await page.addStyleTag({ content: '#notify-notices, .notify-notices, .classic-growl, .speech, .bubble { visibility: hidden !important; }' });
    // A look of the wardrobe's (painted, not the prerendered default), worn.
    const from = await page.evaluate(() => {
      const n = window.__c2.length;
      document.getElementById('avatar-random').click();
      document.getElementById('avatar-apply').click();
      return n;
    });
    await page.waitForFunction(() => { const v = window.groddleQA.vectorBakes(); return v.looks.some((l) => l.own) && !v.playerFrame.pending; }, null, { timeout: 15_000 });
    await page.waitForTimeout(800);
    const feet = await page.evaluate(() => window.groddleQA.idleState().feet);
    const clip = { x: Math.round(feet.x - 30), y: Math.round(feet.y - 100), width: 60, height: 95 };
    const sheetsBefore = await page.evaluate(alphas, from);
    const texBefore = await page.evaluate(textureCanvases, TEXTURE_CANVASES);
    const shotBefore = await avatarCrop(page, clip);
    // Chrome's GPU process crashes: every GPU-backed canvas and the game's WebGL context are lost and come back.
    const cdp = await h.chrome.browser.newBrowserCDPSession();
    await cdp.send('Browser.crashGpuProcess');
    await page.waitForFunction(() => document.querySelector('#game-root canvas[role="application"]')?.dataset.contextRestores === '1', null, { timeout: 15_000 });
    await page.waitForTimeout(3000);
    const sheetsAfter = await page.evaluate(alphas, from);
    const texAfter = await page.evaluate(textureCanvases, TEXTURE_CANVASES);
    const shotAfter = await avatarCrop(page, clip);
    await page.screenshot({ path: join(process.env.GRODDLE_SHOTS || '/tmp', 'avatar-gpu-reset-1216.png') }).catch(() => {});
    await ctx.close();
    let diff = 0;
    for (let i = 0; i < shotBefore.length; i += 4) diff += Math.abs(shotBefore[i] - shotAfter[i]) + Math.abs(shotBefore[i + 1] - shotAfter[i + 1]) + Math.abs(shotBefore[i + 2] - shotAfter[i + 2]);
    diff /= shotBefore.length / 4;
    assert.ok(sheetsBefore.length >= 1 && sheetsBefore.every((a) => a > 0), `the look painted its sheets (${sheetsBefore})`);
    assert.ok(sheetsBefore.every((a, i) => sheetsAfter[i] >= a * 0.95), `each sheet is painted again after the reset (${sheetsBefore} before, ${sheetsAfter} after)`);
    assert.ok(diff < 25, `the avatar is still on screen after the reset (mean change over it ${diff.toFixed(1)} per pixel)`);
    // Vaala Vina draws every kind: its sky, a sign's keys, the giver's "!", the skirt and an extension.
    assert.deepEqual(Object.keys(texBefore).sort(), [...TEXTURE_CANVASES].sort(), 'each kind of texture canvas is on the street');
    const blank = [];
    for (const [name, list] of Object.entries(texBefore)) {
      list.forEach((a, i) => { if (a > 0 && !(texAfter[name]?.[i] >= a * 0.95)) blank.push(`${name} #${i}: ${a} before, ${texAfter[name]?.[i]} after`); });
    }
    assert.deepEqual(blank, [], 'every canvas drawn into a texture is painted again after the reset');
  });
});
