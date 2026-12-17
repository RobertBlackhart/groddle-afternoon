/**
 * The Modern player card is a dressing room (Austin 2026-12-16: "This feels like a weak part of the UI",
 * then "build the dressing room"): js/ui/dressing-room.js. Your Glitch in a room whose brain, mirror, wardrobe and
 * bookcase are the Skills, Vanity, Wardrobe and Encyclopedia buttons. Classic keeps Glitch's list.
 *
 * Browser part, solo QA: 1280x800, a phone upright and sideways, and Classic. Holds the browser lock.
 * Run: node --test tests/dressing-room-1216.test.js
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { join } from 'node:path';
import { ROOM_ART, ROOM_THINGS, roomModel } from '../public/js/ui/dressing-room.js?v=ba20018f';

const root = join(import.meta.dirname, '..');
const game = readFileSync(join(root, 'public/game.js'), 'utf8');
let chromium = null;
try { await import('../tools/qa/playwright-env.mjs'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

describe('the dressing room (js/ui/dressing-room.js)', () => {
  const info = { level: 5, remaining: 1085, progress: 0.52, atCap: false };
  it('says the level, what the next one needs and the skill being learned', () => {
    const m = roomModel(info, { name: 'Animal Kinship II', left: '1:56', progress: 0.25 });
    assert.equal(m.levelLine, 'Level 5');
    assert.equal(m.toNext + m.nextLine, '1,085 iMG to level 6');
    assert.deepEqual(m.study, { name: 'Animal Kinship II', left: '1:56', progress: 0.25 });
    assert.equal(m.skillsTip, 'Skills. Learning Animal Kinship II, 1:56 left');
  });
  it('at the top level asks for nothing more; with nothing being learned Skills is just Skills', () => {
    const m = roomModel({ level: 60, remaining: 0, progress: 1, atCap: true });
    assert.equal(m.toNext + m.nextLine, '');
    assert.equal(m.progress, 1);
    assert.equal(m.study, null);
    assert.equal(m.skillsTip, 'Skills');
  });
  it('every picture is a file of the game', () => {
    for (const src of Object.values(ROOM_ART).flat()) assert.ok(existsSync(join(root, 'public', src)), src);
  });
  it('Modern only, and the buttons run what the list ran', () => {
    assert.match(game, /if \(modernUi\(\)\) \{\n\s+renderPlayerRoom\(menu, info\);\n\s+return;/);
    const room = game.slice(game.indexOf('function renderPlayerRoom('), game.indexOf('\n}\n', game.indexOf('function renderPlayerRoom(')));
    for (const run of ["skills: () => document.getElementById('skills-btn')?.click()", "vanity: () => openLookBuilderOn('hair')", "wardrobe: () => openLookBuilderOn('top')", 'encyclopedia: () => openEncyclopedia(null)']) assert.ok(room.includes(run), run);
  });
});

describe('the player card in the browser', { skip: !chromium && 'no Playwright' }, () => {
  const h = {};
  before(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    h.server = await startServer({ root: join(root, 'public') });
    h.chrome = await openBrowser({ label: 'dressing-room-1216', waitMs: 30 * 60_000 });
  });
  after(async () => {
    await h.chrome?.close();
    await h.server?.stop();
  });

  const open = async (context, query, run) => {
    const ctx = await h.chrome.browser.newContext({ deviceScaleFactor: 1, ...context });
    try {
      await ctx.addInitScript(() => { try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* no storage */ } });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(`http://127.0.0.1:${h.server.address().port}/play/?autostart=1&resetgame=1&questoffer=off&hstip=0&awardautoclose=1&homedemo=home${query}`);
      await page.waitForFunction(() => !document.body.classList.contains('is-booting') && document.querySelector('canvas')?.dataset.homePlace === 'street', null, { timeout: 60_000 });
      await page.evaluate(() => document.getElementById('player-menu-btn').click());
      await page.waitForFunction(() => !document.getElementById('player-menu').hidden);
      await run(page);
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  };
  const drawn = (page) => page.waitForFunction(() => {
    const c = document.querySelector('#player-menu .dr-you');
    return c?.dataset.frame && document.querySelector('.dr-face')?.style.backgroundImage && [...document.querySelectorAll('#player-menu img')].every((i) => i.complete && i.naturalWidth);
  }, null, { timeout: 15_000 });
  const layout = (page) => page.evaluate(() => {
    const box = (e) => e.getBoundingClientRect();
    const menu = document.getElementById('player-menu');
    const m = box(menu);
    const tags = [...menu.querySelectorAll('.dr-tag')];
    const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    return {
      things: [...menu.querySelectorAll('[data-room-thing]')].map((b) => b.dataset.roomThing),
      onScreen: m.left >= 0 && m.right <= innerWidth && m.bottom <= innerHeight,
      tagsIn: tags.every((t) => { const b = box(t); const r = box(menu.querySelector('.dr-room')); return b.left >= r.left && b.right <= r.right && b.top >= r.top && b.bottom <= r.bottom; }),
      tagsApart: tags.every((t, i) => tags.every((u, j) => i === j || !hit(box(t), box(u)))),
      // The middle of each label is that thing's button: nothing lies over it.
      reach: tags.every((t) => { const b = box(t); return document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2)?.closest('[data-room-thing]') === t.closest('[data-room-thing]'); }),
      big: tags.every((t) => { const b = box(t.closest('button')); return b.width >= 44 && b.height >= 44; }),
    };
  });
  const GOOD = { things: [...ROOM_THINGS], onScreen: true, tagsIn: true, tagsApart: true, reach: true, big: true };

  it('1280x800: the room is drawn, the wardrobe opens, Learning shows, and Vanity opens the look builder', { timeout: 120_000 }, async () => {
    await open({ viewport: { width: 1280, height: 800 } }, '&skilldemo=animalkinship_2', async (page) => {
      await drawn(page);
      assert.deepEqual(await layout(page), GOOD);
      assert.match(await page.evaluate(() => document.querySelector('.dr-foot').innerText), /Level \d+\s+[\d,]+ iMG to level \d+\s+Learning Animal Kinship II/);
      const still = () => page.evaluate(() => getComputedStyle(document.querySelector('.dr-door-left')).transform);
      assert.equal(await still(), 'none');
      await page.hover('[data-room-thing="wardrobe"]');
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.dr-door-left')).transform.startsWith('matrix3d'));
      await page.click('[data-room-thing="vanity"]');
      await page.waitForFunction(() => document.getElementById('player-menu').hidden && !document.getElementById('avatar-panel').hidden);
    });
  });

  it('Esc closes it and the Glitch in it stops', { timeout: 120_000 }, async () => {
    await open({ viewport: { width: 1280, height: 800 } }, '', async (page) => {
      await drawn(page);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.getElementById('player-menu').hidden);
      const frame = () => page.evaluate(() => document.querySelector('.dr-you').dataset.frame);
      const at = await frame();
      await page.waitForTimeout(700);
      assert.equal(await frame(), at);
    });
  });

  for (const [name, viewport] of [['upright', { width: 360, height: 740 }], ['sideways', { width: 740, height: 360 }]]) {
    it(`a phone ${name} (${viewport.width}x${viewport.height}): the whole room fits`, { timeout: 120_000 }, async () => {
      await open({ viewport, isMobile: true, hasTouch: true }, '&skilldemo=animalkinship_2', async (page) => {
        await drawn(page);
        assert.deepEqual(await layout(page), GOOD);
      });
    });
  }

  it('Classic keeps the list', { timeout: 120_000 }, async () => {
    await open({ viewport: { width: 1280, height: 800 } }, '&ui=classic', async (page) => {
      const got = await page.evaluate(() => ({ room: Boolean(document.querySelector('.dr-room')), cls: document.getElementById('player-menu').className, buttons: [...document.querySelectorAll('#player-menu .pm-buttons button')].map((b) => b.textContent) }));
      assert.deepEqual(got, { room: false, cls: 'player-menu', buttons: ['Skills', 'Vanity', 'Wardrobe', 'Encyclopedia'] });
    });
  });
});
