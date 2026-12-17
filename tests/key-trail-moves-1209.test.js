/**
 * #1209 (v0.106.1/v0.107.0, iPad arrow keys): (a) the report's key line kept only the last keydown, so typing
 * the report hid whether arrows ever reached the page: it now keeps the last movement press and how many the
 * page heard since load. (b) iPad WebKit sends a hardware keyboard's keys only to a focused element: a press
 * on the street gives the game's canvas the keyboard when nothing has it (never from a text field or a sheet).
 * Playwright's WebKit already focuses a tapped canvas, so the iPad's loss is not reproduced here; the browser
 * checks are that keys still move the avatar after a street press and that a text field keeps its keys.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createKeyTrail, streetPressTakesFocus } from '../public/js/key-trail.js?v=09255be6';

const root = join(import.meta.dirname, '..');
const body = { tagName: 'BODY', id: '', matches: () => false };
const textarea = { tagName: 'TEXTAREA', id: 'reports-reply-text', matches: () => true };
const ev = (type, key, target, extra = {}) => ({ type, key, target, isTrusted: true, repeat: false, ...extra });

describe('#1209 (a) the key line keeps the last movement press', () => {
  it('still names the last arrow press after the report is typed', () => {
    const t = createKeyTrail();
    const t0 = 1_000_000;
    t.note(ev('keydown', 'ArrowRight', body), t0);
    t.note(ev('keyup', 'ArrowRight', body), t0 + 100);
    t.note(ev('keydown', 'x', textarea), t0 + 60_000);
    t.note(ev('keyup', 'x', textarea), t0 + 60_100);
    const line = t.line({ held: [], focused: body, blocked: '' }, t0 + 62_000);
    assert.match(line, /moved ArrowRight 62s ago on BODY# \(1 since load\)/);
  });
  it('counts movement presses since load: arrows and W A S D, not auto-repeats, not typing, not other keys', () => {
    const t = createKeyTrail();
    for (const k of ['ArrowLeft', 'a', 'D', 'w', 'ArrowDown']) t.note(ev('keydown', k, body), 0);
    t.note(ev('keydown', 'ArrowLeft', body, { repeat: true }), 0);
    t.note(ev('keydown', 'ArrowLeft', textarea), 0);
    t.note(ev('keydown', 'Enter', body), 0);
    t.note(ev('keyup', 'ArrowLeft', body), 0);
    assert.equal(t.snapshot().moves, 5);
    assert.equal(t.snapshot().moved.key, 'ArrowDown');
    assert.match(t.line({}, 0), /; moved ArrowDown 0s ago on BODY# \(5 since load\);/);
  });
});

describe('#1209 (b) a street press gives the game the keyboard when nothing has it', () => {
  const doc = { body: { tagName: 'BODY' }, documentElement: { tagName: 'HTML' } };
  it('takes it from the body, the page root, nothing, or an element gone from the page', () => {
    assert.equal(streetPressTakesFocus(doc.body, doc), true);
    assert.equal(streetPressTakesFocus(doc.documentElement, doc), true);
    assert.equal(streetPressTakesFocus(null, doc), true);
    assert.equal(streetPressTakesFocus({ tagName: 'BUTTON', isConnected: false }, doc), true);
  });
  it('never from a text field, a sheet\'s control or the canvas itself', () => {
    assert.equal(streetPressTakesFocus({ tagName: 'TEXTAREA', isConnected: true }, doc), false);
    assert.equal(streetPressTakesFocus({ tagName: 'BUTTON', isConnected: true }, doc), false);
    assert.equal(streetPressTakesFocus({ tagName: 'CANVAS', isConnected: true }, doc), false);
  });
  it('game.js asks it on a trusted press on the canvas and focuses without scrolling', () => {
    const game = readFileSync(join(root, 'public/game.js'), 'utf8');
    assert.match(game, /app\.canvas\.addEventListener\('pointerdown', \(e\) => \{\n\s+\/\/ #1209[^\n]*\n\s+if \(e\.isTrusted && streetPressTakesFocus\(document\.activeElement, document\)\) app\.canvas\.focus\(\{ preventScroll: true \}\);/);
    assert.match(game, /app\.canvas\.tabIndex = 0;/);
  });
});

let playwright = null;
try { await import('../tools/qa/playwright-env.mjs'); playwright = await import('playwright'); } catch { /* no Playwright */ }

/** On the start street: blur, press the street where the canvas is on top, then the keys. */
async function check(page, base, press) {
  await page.goto(`${base}/play/?autostart=1&fresh=1&questoffer=off`);
  await page.waitForFunction(() => window.groddleQA?.snapshot?.()?.player, null, { timeout: 40_000 });
  await page.waitForTimeout(2500);
  const st = () => page.evaluate(() => ({ active: `${document.activeElement?.tagName}#${document.activeElement?.id || ''}`, x: Math.round(window.groddleQA.snapshot().player.x) }));
  // The phone and tablet tips ("Play full screen", Got it) take the focus when they come up: put them away first.
  await page.waitForTimeout(1500);
  // A fresh start's cards (the new item, a crab's question) hold the keys too: put each away.
  for (let k = 0; k < 6; k++) {
    const n = await page.evaluate(() => {
      let hit = 0;
      for (const b of document.querySelectorAll('button')) if (['Got it', 'OK!', 'Never mind'].includes(b.textContent.trim()) && b.offsetParent) { b.click(); hit += 1; }
      return hit;
    });
    await page.waitForTimeout(700);
    if (!n && k > 1) break;
  }
  await page.evaluate(() => document.activeElement?.blur?.());
  const pt = await page.evaluate(() => {
    for (let fy = 0.9; fy > 0.4; fy -= 0.04) for (let fx = 0.1; fx < 0.9; fx += 0.05) {
      const e = document.elementFromPoint(innerWidth * fx, innerHeight * fy);
      if (e?.tagName === 'CANVAS' && !e.id) return { x: innerWidth * fx, y: innerHeight * fy };
    }
    return null;
  });
  assert.ok(pt, 'a spot where the street is on top');
  await press(pt.x, pt.y);
  await page.waitForTimeout(600);
  const pressed = await st();
  assert.equal(pressed.active, 'CANVAS#', `the street press gave the game the keyboard (${JSON.stringify(pressed)}, ${await page.evaluate(() => document.activeElement?.outerHTML?.slice(0, 160))})`);
  // The press may walk the avatar to it: let that end, then the keys.
  await page.waitForFunction(() => { const a = window.groddleQA.snapshot().player.x; return new Promise((r) => setTimeout(() => r(Math.abs(window.groddleQA.snapshot().player.x - a) < 1), 300)); }, null, { timeout: 10_000 });
  const x0 = (await st()).x;
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(300);
  const x2 = (await st()).x;
  if (x2 - x0 <= 20 && process.env.KEYS_1209_SHOT) await page.screenshot({ path: process.env.KEYS_1209_SHOT });
  assert.ok(x2 - x0 > 20, `ArrowRight walks after the press (${x0} to ${x2}; ${await page.evaluate(() => [document.querySelector('canvas')?.dataset.inputBlocked, document.getElementById('verb-menu')?.hidden, document.activeElement?.tagName, window.groddleQA?.keyLine?.()].join(' | '))})`);
  // A text field keeps its keys: the Finder's (I345; Modern's pack search button opens it).
  await page.evaluate(() => { document.getElementById('pack-search-btn')?.click(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById('finder-input')?.focus());
  const x1 = (await st()).x;
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.type('ap');
  await page.waitForTimeout(400);
  const s = await st();
  assert.equal(s.active, 'INPUT#finder-input');
  assert.equal(s.x, x1, 'an arrow in a text field does not walk');
}

describe('#1209 in Chrome', { skip: !playwright && 'no Playwright' }, () => {
  const h = {};
  before(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    h.server = await startServer({ root: join(root, 'public') });
    h.chrome = await openBrowser({ label: 'key-trail-moves-1209 (Chrome)', waitMs: 30 * 60_000 });
    h.ctx = await h.chrome.browser.newContext({ viewport: { width: 1280, height: 720 } });
    h.page = await h.ctx.newPage();
    h.page.setDefaultTimeout(15_000);
  });
  after(async () => {
    await h.ctx?.close().catch(() => {});
    await h.chrome?.close();
    await h.server?.stop();
  });
  it('a click on the street, then the arrows; a text field keeps its keys', { timeout: 70_000 }, async () => {
    await check(h.page, `http://127.0.0.1:${h.server.address().port}`, (x, y) => h.page.mouse.click(x, y));
  });
});

describe('#1209 in WebKit, an iPad', { skip: !playwright && 'no Playwright' }, () => {
  const h = {};
  before(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    h.server = await startServer({ root: join(root, 'public') });
    try {
      h.wk = await openBrowser({ engine: 'webkit', label: 'key-trail-moves-1209 (WebKit)', waitMs: 30 * 60_000 });
    } catch (e) {
      h.skip = `no WebKit (${e.message.split('\n')[0]})`;
      return;
    }
    h.ctx = await h.wk.browser.newContext({ ...playwright.devices['iPad (gen 11) landscape'], reducedMotion: 'reduce' });
    await h.ctx.addInitScript(() => { try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* no storage */ } });
    h.page = await h.ctx.newPage();
    h.page.setDefaultTimeout(15_000);
  });
  after(async () => {
    // WebKit's web process crashes when closed with the game running: leave the page first, then wait.
    await h.page?.goto('about:blank').catch(() => {});
    if (h.page) await new Promise((r) => setTimeout(r, 1000));
    await h.ctx?.close().catch(() => {});
    await h.wk?.close();
    await h.server?.stop();
  });
  it('a tap on the street, then a hardware keyboard\'s arrows; a text field keeps its keys', { timeout: 70_000 }, async (t) => {
    if (h.skip) return t.skip(h.skip);
    await check(h.page, `http://127.0.0.1:${h.server.address().port}`, (x, y) => h.page.touchscreen.tap(x, y));
  });
});
