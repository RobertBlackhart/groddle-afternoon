/**
 * #1570 (desktop 1621x967, Chrome): with a cabinet's window open, things on the street behind the
 * window lit up and showed their tips while the mouse moved over the window's slots. Pixi 8 hears
 * pointermove on the whole document, so the world was hit-tested under every window over the
 * canvas; only a hand-kept list of 8 window ids (game.js isScreenFxBlocking) stopped it.
 *
 * Root R96: one rule for every window (js/canvas-pointer-gate.js): the world hears a move only where
 * the canvas is the element under the pointer, and a mouse-over goes out when the pointer leaves the
 * canvas. Glitch's cabinet laid a blocker over the street view while open (CabinetDialog.as 48,
 * 88-95, 183-194), so the street heard no mouse under it.
 *
 * Browser part at the player's 1621x967, solo QA (homedemo=interior, the own home's cabinet opened
 * through groddleHomeStorage.open): the same points over the window are swept with the window hidden
 * (the street hovers there) and shown (it must not), and a click on the window acts on nothing behind.
 * Holds the browser lock (openBrowser).
 * Run: node --test tests/cabinet-hover-1570.test.js
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { join } from 'node:path';
import { installCanvasPointerGate, pointerOnCanvas } from '../public/js/canvas-pointer-gate.js?v=77fe3b74';

const root = join(import.meta.dirname, '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const client = join(root, '../glitch-client/com/tinyspeck/engine');
let chromium = null;
try { await import('../tools/qa/playwright-env.mjs'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

describe('#1570 the world hears the pointer only on the canvas (R96)', () => {
  const canvas = { id: 'canvas' };
  const win = { id: 'cabinet' };
  const docAt = (el) => ({ elementFromPoint: () => el });

  it('a move whose target is the canvas is on it; one over a window is not', () => {
    assert.equal(pointerOnCanvas({ target: canvas, clientX: 5, clientY: 5 }, canvas, docAt(win)), true);
    assert.equal(pointerOnCanvas({ target: win, clientX: 5, clientY: 5 }, canvas, docAt(win)), false);
  });

  it("Pixi's own re-sends (target the document) and captured drags ask what is under the point", () => {
    const docTarget = {};
    assert.equal(pointerOnCanvas({ target: docTarget, clientX: 5, clientY: 5 }, canvas, docAt(canvas)), true);
    assert.equal(pointerOnCanvas({ target: docTarget, clientX: 5, clientY: 5 }, canvas, docAt(win)), false);
    assert.equal(pointerOnCanvas({ target: docTarget }, canvas, docAt(canvas)), false, 'no point, not on the canvas');
    assert.equal(pointerOnCanvas(null, canvas), false);
  });

  it("the gate turns Pixi's move feature off over a window and on again over the canvas", () => {
    const listeners = {};
    const fakeWin = {
      addEventListener: (type, fn, capture) => { assert.equal(capture, true, 'capture: before Pixi\'s document listener'); listeners[type] = fn; },
      removeEventListener: (type) => { delete listeners[type]; },
    };
    let under = win;
    const events = { features: { move: true } };
    const changes = [];
    const gate = installCanvasPointerGate({ canvas, events, win: fakeWin, doc: { elementFromPoint: () => under }, onChange: (on) => changes.push(on) });
    listeners.pointermove({ target: win, clientX: 1, clientY: 1 });
    assert.equal(events.features.move, false);
    assert.equal(gate.onCanvas(), false);
    listeners.pointermove({ target: canvas, clientX: 2, clientY: 2 });
    assert.equal(events.features.move, true);
    listeners.pointermove({ target: {}, clientX: 3, clientY: 3 });
    assert.equal(events.features.move, false, 'a re-send at a point under a window');
    assert.deepEqual(changes, [false, true, false]);
    gate.uninstall();
    assert.equal(events.features.move, true);
    assert.equal(listeners.pointermove, undefined);
  });

  it('game.js installs the gate on the renderer and puts a mouse-over out when the pointer leaves', () => {
    const game = read('public/game.js');
    assert.match(game, /installCanvasPointerGate\(\{\s*canvas: app\.canvas,\s*events: app\.renderer\.events,/);
    const leave = game.slice(game.indexOf("app.canvas.addEventListener('pointerleave'"), game.indexOf("app.canvas.addEventListener('pointerleave'") + 500);
    assert.match(leave, /if \(hoverByPointer && !menuTarget\) clearHoverGlow\(\);/);
  });

  it('Glitch: the cabinet laid a blocker over the street view', { skip: !existsSync(client) && 'no client checkout' }, () => {
    const cab = readFileSync(join(client, 'port/CabinetDialog.as'), 'utf8');
    assert.match(cab, /private var blocker:Sprite = new Sprite\(\);/);
    assert.match(cab, /addChild\(blocker\);/);
    assert.match(cab, /g\.drawRoundRectComplex\(\s*0,\s*0,\s*model\.layoutModel\.loc_vp_w,\s*model\.layoutModel\.loc_vp_h/);
  });
});

describe('#1570 in the browser: no hover through the cabinet window (1621x967)', { skip: !chromium && 'no Playwright' }, () => {
  const h = {};
  before(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    h.server = await startServer({ root: join(root, 'public') });
    h.chrome = await openBrowser({ label: 'cabinet-hover-1570', waitMs: 30 * 60_000 });
    h.page = await h.chrome.browser.newPage({ viewport: { width: 1621, height: 967 } });
    h.page.setDefaultTimeout(15000);
  });
  after(async () => {
    await h.page?.close().catch(() => {});
    await h.chrome?.close();
    await h.server?.stop();
  });

  it('the street hovers under the hidden window, never under the shown one; a click there acts on nothing behind', { timeout: 120_000 }, async () => {
    const page = h.page;
    await page.goto(`http://127.0.0.1:${h.server.address().port}/play/?autostart=1&questoffer=off&hstip=0&fresh=1&resetgame=1&homedemo=interior`);
    await page.waitForFunction(() => window.groddleHomeStorage && window.groddleQA?.snapshot, null, { timeout: 60_000 });
    await page.waitForTimeout(1500);
    const opened = await page.evaluate(() => {
      const S = window.groddleHomeStorage;
      for (const uid of S.state().drawn) { S.open(uid); if (S.state().window === 'cabinet') return uid; }
      return null;
    });
    assert.ok(opened, 'a cabinet opened');
    await page.waitForTimeout(300);
    const rect = await page.evaluate(() => { const r = document.querySelector('.hst-win').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    const points = [];
    for (let y = rect.y + 8; y < rect.y + rect.h - 4; y += 24) for (let x = rect.x + 8; x < rect.x + rect.w - 4; x += 24) points.push([Math.round(x), Math.round(y)]);
    const sweep = async () => {
      const hits = [];
      for (const [x, y] of points) {
        await page.mouse.move(x, y);
        await page.waitForTimeout(30);
        const r = await page.evaluate(([px, py]) => {
          const c = document.querySelector('#game-root canvas');
          const top = document.elementFromPoint(px, py);
          return { top: top ? `${top.tagName}#${top.id}.${top.className}` : '', inWin: Boolean(top?.closest('.hst-win')), slot: Boolean(top?.closest('.hst-slot')), hover: c.dataset.hoverTarget || '', on: c.dataset.pointerOnCanvas };
        }, [x, y]);
        hits.push({ x, y, ...r });
      }
      return hits;
    };
    // The window hidden: the street answers the mouse at these points (the bare canvas still hovers).
    await page.evaluate(() => { document.querySelector('.hst-win').style.visibility = 'hidden'; });
    const bare = await sweep();
    // Points over another HUD piece (the Decorate button) keep the street quiet too.
    const lit = bare.filter((p) => p.hover && p.top.startsWith('CANVAS'));
    assert.ok(lit.length > 0, 'something on the street hovers under where the window sits');
    // The window shown: the same points light nothing.
    await page.evaluate(() => { document.querySelector('.hst-win').style.visibility = ''; });
    const shown = await sweep();
    const inside = shown.filter((p) => p.inWin);
    assert.ok(inside.length > points.length / 2, 'the points are over the window');
    const leaks = inside.filter((p) => p.hover);
    assert.equal(leaks.length, 0, `the street hovered through the window at ${leaks.length}/${inside.length} points: ${JSON.stringify(leaks.slice(0, 3))}`);
    assert.ok(inside.every((p) => p.on === '0'), 'the gate is shut over the window');
    const shut = bare.filter((p) => p.top.startsWith('CANVAS') && p.on !== '1');
    assert.equal(shut.length, 0, `the gate is open over the bare canvas: ${JSON.stringify(shut.slice(0, 3))}`);
    // A press on the window (not a slot) where the street hovered: no verb menu, no hover, the window stays.
    const spot = shown.find((p) => p.inWin && !p.slot && lit.some((l) => l.x === p.x && l.y === p.y));
    assert.ok(spot, 'a point on the window, off its slots, where the street hovered');
    await page.mouse.click(spot.x, spot.y);
    await page.waitForTimeout(250);
    const after = await page.evaluate(() => ({
      menu: !(document.getElementById('verb-menu')?.hidden ?? true),
      hover: document.querySelector('#game-root canvas').dataset.hoverTarget || '',
      win: window.groddleHomeStorage.state().window,
    }));
    assert.deepEqual(after, { menu: false, hover: '', win: 'cabinet' }, 'a click on the window acts on nothing behind it');
    // Back on the bare street (a lit point, the window moved off it) the hover returns.
    await page.evaluate(() => { document.querySelector('.hst-win').style.visibility = 'hidden'; });
    await page.mouse.move(lit[0].x + 3, lit[0].y + 3);
    await page.mouse.move(lit[0].x, lit[0].y);
    await page.waitForFunction(() => Boolean(document.querySelector('#game-root canvas').dataset.hoverTarget), null, { timeout: 3000 });
  });
});
