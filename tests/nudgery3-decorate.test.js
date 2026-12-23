/**
 * Nudgery III, Steward in Decorate, in the real game (ours: Austin 2026-12-12, the simplified Nudgery
 * plan; js/home-steward.js, features/homes-feature.js STEWARD): Shift-clicks pick several pieces, a
 * box dragged on bare floor picks what it touches, a picked piece dragged moves them all, Line up and
 * Space evenly in their actions, Tilt on a small decoration, and the room's saved layouts. Every one
 * is one undo. Without Nudgery III, Shift-click and the box do nothing new and Layouts is greyed.
 *
 * Run: node --test tests/nudgery3-decorate.test.js
 */
import { after as afterAll, before as beforeAll, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.GRODDLE_SHOTS || '';
const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

let chromium = null;
try { chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

describe('in Chrome: Decorate with Nudgery III', { skip: !chromium && 'no playwright' }, () => {
  const LOCK_WAIT_MS = 30 * 60_000;
  let server = null;
  let chrome = null;
  beforeAll(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    chrome = await openBrowser({ label: 'nudgery3-decorate test', waitMs: LOCK_WAIT_MS });
    server = await startServer({ root: join(root, 'public') });
  }, { timeout: LOCK_WAIT_MS + 60_000 });
  afterAll(async () => {
    await chrome?.close();
    await server?.stop();
  });

  async function decorate(query, viewport = { width: 1280, height: 800 }, extra = {}) {
    const base = `http://127.0.0.1:${server.address().port}`;
    const ctx = await chrome.browser.newContext({ viewport, ...extra });
    // A phone plays the game, not the "add to Home Screen" page (as tests/phone-layout.test.js).
    await ctx.addInitScript(() => { try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* none */ } });
    const tab = await ctx.newPage();
    const errors = [];
    tab.on('pageerror', (e) => errors.push(e.message));
    await tab.goto(`${base}/play/?autostart=1&fresh=1&resetgame=1&questoffer=off&seasonnotice=off&hstip=0&homedemo=decorate${query}`);
    await tab.waitForFunction(() => globalThis.groddleHomePieces?.mode?.() === 'decorate' && typeof window.groddleHomeArrange === 'function', null, { timeout: 60_000 });
    await tab.waitForTimeout(1200);
    const qa = (...a) => tab.evaluate((args) => window.groddleHomeArrange(...args), a);
    const data = (k) => tab.evaluate((key) => document.querySelector('canvas')?.dataset[key] || '', k);
    return { ctx, tab, qa, data, errors };
  }

  it('Shift-click, a box, a group drag, Line up, Space evenly, Tilt and layouts (Modern, mouse)', { timeout: 120_000 }, async () => {
    const { ctx, tab, qa, data, errors } = await decorate('&nudgery=3');
    const a = await qa('place', 'furniture_painting', 420, 400);
    const b = await qa('place', 'furniture_painting', 600, 430);
    const c = await qa('place', 'furniture_walldeco', 790, 380);
    assert.ok(a && b && c, 'three pieces hung');
    await tab.waitForTimeout(500);
    const pieces = async () => Object.fromEntries((await qa('state')).pieces.map((p) => [p.id, p]));
    let p = await pieces();
    // Shift-clicks: a, then b and c join.
    await tab.mouse.click(p[a.id].page.x, p[a.id].page.y);
    await tab.keyboard.down('Shift');
    await tab.mouse.click(p[b.id].page.x, p[b.id].page.y);
    await tab.mouse.click(p[c.id].page.x, p[c.id].page.y);
    await tab.keyboard.up('Shift');
    await tab.waitForTimeout(300);
    assert.equal(await data('homeStewardPicked'), [a.id, b.id, c.id].join(','));
    assert.ok(await tab.locator('[data-home-steward="line"]').isVisible(), 'Line up shows');
    if (SHOTS) await tab.screenshot({ path: join(SHOTS, 'decorate-picked.png') });
    // A picked piece dragged: all three move by the same amount.
    p = await pieces();
    const was = [a.id, b.id, c.id].map((id) => p[id].x);
    await tab.mouse.move(p[b.id].page.x, p[b.id].page.y);
    await tab.mouse.down();
    for (let i = 1; i <= 6; i++) await tab.mouse.move(p[b.id].page.x - i * 8, p[b.id].page.y, { steps: 2 });
    await tab.mouse.up();
    await tab.waitForTimeout(300);
    p = await pieces();
    const now = [a.id, b.id, c.id].map((id) => p[id].x);
    const moved = now.map((x, i) => x - was[i]);
    assert.ok(moved[0] < 0 && moved.every((d) => d === moved[0]), `moved together: ${moved}`);
    assert.match(await data('homeStewardLast'), /^group:-\d+,0$/);
    const undo = (await data('homeArrange')).split(',')[0];
    // Line up, then Space evenly: each one undo.
    await tab.locator('[data-home-steward="line"]').click();
    await tab.waitForTimeout(200);
    p = await pieces();
    assert.equal(new Set([a.id, b.id, c.id].map((id) => p[id].y)).size, 1, 'one line');
    await tab.locator('[data-home-steward="space"]').click();
    await tab.waitForTimeout(200);
    assert.equal(await data('homeStewardLast'), 'space:ok');
    assert.equal(Number((await data('homeArrange')).split(',')[0]), Number(undo) + 2, 'two more undos');
    await tab.keyboard.press('Control+z');
    await tab.keyboard.press('Control+z');
    await tab.waitForTimeout(200);
    p = await pieces();
    assert.deepEqual([a.id, b.id, c.id].map((id) => p[id].x), now, 'undone back to after the drag');
    // A box on bare floor (below the pieces, between them): picks what it touches.
    await tab.keyboard.press('Escape');
    p = await pieces();
    const left = Math.min(p[a.id].page.x, p[b.id].page.x) - 60;
    const right = p[b.id].page.x + 20;
    const floorY = p[a.id].page.y + 140;
    await tab.mouse.move(left, floorY);
    await tab.mouse.down();
    await tab.mouse.move((left + right) / 2, p[a.id].page.y, { steps: 4 });
    await tab.mouse.move(right, p[a.id].page.y - 10, { steps: 4 });
    if (SHOTS) await tab.screenshot({ path: join(SHOTS, 'decorate-box.png') });
    await tab.mouse.up();
    await tab.waitForTimeout(300);
    const boxed = (await data('homeStewardPicked')).split(',').map(Number);
    assert.ok(boxed.includes(a.id) && boxed.includes(b.id) && !boxed.includes(c.id), `the box picked ${boxed}`);
    // Tilt a picture: its actions have Tilt left and right.
    await tab.keyboard.press('Escape');
    p = await pieces();
    await tab.mouse.click(p[c.id].page.x, p[c.id].page.y);
    await tab.locator('[data-home-action="tilt-right"]').click();
    await tab.locator('[data-home-action="tilt-right"]').click();
    await tab.waitForTimeout(200);
    assert.equal(await data('homeTilt'), '4');
    if (SHOTS) await tab.screenshot({ path: join(SHOTS, 'decorate-tilt.png') });
    // Layouts: keep this room in slot 1, move a piece, then use slot 1 again.
    await tab.keyboard.press('Escape');
    await tab.locator('[data-home-arrange="layouts"]:visible').first().click();
    await tab.locator('[data-home-layout="save:0"]').click();
    await tab.waitForTimeout(200);
    assert.equal(await data('homeLayouts'), 'Layout 1||');
    const kept = (await pieces())[c.id].x;
    await qa('select', 'furniture', c.id);
    await qa('nudge', [-1, 0], true);
    assert.notEqual((await pieces())[c.id].x, kept);
    await tab.keyboard.press('Escape');
    await tab.locator('[data-home-arrange="layouts"]:visible').first().click();
    if (SHOTS) await tab.screenshot({ path: join(SHOTS, 'decorate-layouts.png') });
    await tab.locator('[data-home-layout="use:0"]').click();
    await tab.waitForTimeout(200);
    assert.equal((await pieces())[c.id].x, kept, 'back as the layout keeps it');
    assert.equal(await data('homeStewardLast'), 'layout:use:0:0');
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  it('a stack on the wall lines up in a column and spaces up and down, on a computer and a phone (#1765)', { timeout: 120_000 }, async () => {
    for (const phone of [false, true]) {
      const { ctx, tab, qa, data, errors } = await (phone ? decorate('&nudgery=3', { width: 390, height: 844 }, { hasTouch: true, isMobile: true, userAgent: PHONE_UA }) : decorate('&nudgery=3'));
      const cls = 'furniture_painting';
      const ids = [];
      for (const [x, y] of [[520, 250], [532, 330], [509, 470]]) ids.push((await qa('place', cls, x, y)).id);
      await qa('pick', ids);
      await tab.waitForTimeout(400);
      const rows = async () => { const by = Object.fromEntries((await qa('state')).pieces.map((r) => [r.id, r])); return ids.map((id) => by[id]); };
      const was = await rows();
      if (SHOTS) await tab.screenshot({ path: join(SHOTS, `column-${phone ? 'phone' : 'computer'}-1.png`) });
      const press = (how) => (phone ? tab.locator(`[data-home-steward="${how}"]:visible`).tap() : tab.locator(`[data-home-steward="${how}"]:visible`).click());
      await press('line-column');
      await tab.waitForTimeout(250);
      let now = await rows();
      assert.deepEqual(now.map((r) => [r.x, r.y]), was.map((r) => [was[0].x, r.y]), 'one above another, each at its height');
      await press('space-column');
      await tab.waitForTimeout(250);
      now = await rows();
      assert.equal(await data('homeStewardLast'), 'space-column:ok');
      assert.ok(Math.abs(now[1].y - (now[0].y + now[2].y) / 2) <= 1, now.map((r) => r.y).join(' '));
      if (SHOTS) await tab.screenshot({ path: join(SHOTS, `column-${phone ? 'phone' : 'computer'}-2.png`) });
      await qa('undo');
      await qa('undo');
      assert.deepEqual((await rows()).map((r) => [r.x, r.y]), was.map((r) => [r.x, r.y]), 'two undos put it back');
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  });

  it('without Nudgery III: a Shift-click selects as ever, no box, and Layouts is greyed', { timeout: 90_000 }, async () => {
    const { ctx, tab, qa, data, errors } = await decorate('&nudgery=2');
    const a = await qa('place', 'furniture_painting', 420, 400);
    const b = await qa('place', 'furniture_painting', 600, 430);
    await tab.waitForTimeout(500);
    const p = Object.fromEntries((await qa('state')).pieces.map((x) => [x.id, x]));
    await tab.mouse.click(p[a.id].page.x, p[a.id].page.y);
    await tab.keyboard.down('Shift');
    await tab.mouse.click(p[b.id].page.x, p[b.id].page.y);
    await tab.keyboard.up('Shift');
    assert.equal(await data('homeStewardPicked'), '');
    assert.equal(await tab.locator('[data-home-arrange="layouts"]:visible').first().isDisabled(), true);
    assert.equal(await tab.locator('[data-home-action="tilt-right"]').count(), 0, 'no tilt');
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  it('on a phone: the picked group nudges with the pad (touch, Classic)', { timeout: 90_000 }, async () => {
    const { ctx, tab, qa, data, errors } = await decorate('&nudgery=3&ui=classic', { width: 390, height: 844 }, { hasTouch: true, isMobile: true, userAgent: PHONE_UA });
    const a = await qa('place', 'furniture_painting', 420, 400);
    const b = await qa('place', 'furniture_painting', 600, 430);
    await qa('pick', [a.id, b.id]);
    await tab.waitForTimeout(400);
    const before = (await qa('state')).pieces.filter((x) => [a.id, b.id].includes(x.id)).map((x) => x.x);
    const pad = tab.locator('#homes-pop [data-home-nudge="right"]').first();
    await pad.waitFor({ timeout: 5000 });
    if (SHOTS) await tab.screenshot({ path: join(SHOTS, 'decorate-phone-group.png') });
    await pad.tap();
    await tab.waitForTimeout(300);
    const after = (await qa('state')).pieces.filter((x) => [a.id, b.id].includes(x.id)).map((x) => x.x);
    assert.deepEqual(after, before.map((x) => x + 1), 'both a pixel right');
    assert.equal(await data('homeStewardPicked'), [a.id, b.id].join(','));
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
