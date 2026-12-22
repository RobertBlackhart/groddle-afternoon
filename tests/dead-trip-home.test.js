/**
 * A dead player could teleport home from Hell (live chat 2026-12-21, root R73): Teleport home and the
 * trips that share its checks never asked whether you are dead. Glitch refused it (GSJS
 * players/inc_houses.js houses_teleport_to 1039: "You are dead.").
 *
 * Run: GRODDLE_BROWSER_LOCK=$HOME/.cache/groddle/locks/browser node --test tests/dead-trip-home.test.js
 *   (the Chrome half holds the browser lock itself, under 55 s).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';

const root = join(import.meta.dirname, '..');
const read = (f) => readFileSync(join(root, 'public', f), 'utf8');
let chromium = null;
try { await import('../tools/qa/playwright-env.mjs?v=00000000'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

/** game.js homeTripBlock, run on its own: the features answer `answers`, no quest and no Paradise course here. */
function homeTripBlock(answers) {
  const src = read('game.js').match(/function homeTripBlock\(\) \{[\s\S]*?\n\}\n/)[0];
  const names = [...new Set([...src.matchAll(/(\w+IsInstanced)\(\)/g)].map((m) => m[1]))];
  const run = new Function('features', 'engine', ...names, `${src}\nreturn homeTripBlock();`);
  return run({ query: (hook) => answers[hook] ?? null }, {}, ...names.map(() => () => false));
}

describe('the dead cannot start a trip home', () => {
  it('homeTripBlock refuses the dead in Glitch\'s words, and only them', () => {
    assert.deepEqual(homeTripBlock({ isDead: true }), { reason: 'dead', msg: 'You are dead.' });
    assert.equal(homeTripBlock({ isDead: false }), null);
    assert.equal(homeTripBlock({}), null);
  });

  it('every trip to a home asks it: yours, your abodes, your group hall, and a visit asks for itself', () => {
    assert.match(read('game.js'), /async function teleportHome\([\s\S]*?const blocked = homeTripBlock\(\);/);
    assert.equal((read('js/features/quarter-feature.js').match(/engine\.homeTripBlock\?\.\(\)/g) || []).length, 2);
    assert.match(read('js/features/treehouse-feature.js'), /engine\.homeTripBlock\?\.\(\)/);
    assert.match(read('js/features/group-hall-social-feature.js'), /engine\.homeTripBlock\?\.\(\)/);
    assert.match(read('js/features/neighbours-mp-feature.js'), /function visitBlock\(\) \{[^}]*query\?\.\('isDead', engine\) === true\) return 'You are dead\.'/);
  });
});

describe('in Chrome', { skip: !chromium && 'no Playwright' }, () => {
  const h = {};
  before(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs?v=00000000');
    const { startServer } = await import('../tools/qa/serve.mjs?v=00000000');
    h.server = await startServer({ root: join(root, 'public') });
    h.chrome = await openBrowser({ label: 'dead-trip-home', waitMs: 30 * 60_000 });
    h.kill = setTimeout(() => h.chrome.close(), 54_000);
    h.ctx = await h.chrome.browser.newContext({ viewport: { width: 1352, height: 802 } });
    await h.ctx.addInitScript(() => { try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* no storage */ } });
    h.page = await h.ctx.newPage();
    h.page.setDefaultTimeout(20_000);
  });
  after(async () => {
    clearTimeout(h.kill);
    await h.ctx?.close().catch(() => {});
    await h.chrome?.close();
    await h.server?.stop();
  });

  it('Teleport home from Hell One keeps a dead player there and says why', { timeout: 52_000 }, async () => {
    const { page } = h;
    const base = `http://127.0.0.1:${h.server.address().port}/play/?autostart=1&questoffer=off&hstip=0&prompt=off&seasondate=2026-07-01`;
    const ready = () => page.waitForFunction(() => !document.body.classList.contains('is-booting') && document.getElementById('overlay')?.classList.contains('hidden'));
    const says = (text) => page.waitForFunction((t) => document.body.innerText.includes(t), text);
    const press = async (action) => {
      await page.evaluate(() => document.getElementById('home-btn')?.click());
      await page.waitForFunction((a) => document.querySelector(`#home-body [data-home-action="${a}"]`), action);
      await page.evaluate((a) => document.querySelector(`#home-body [data-home-action="${a}"]`).click(), action);
    };
    await page.goto(`${base}&fresh=1&resetgame=1&homedemo=home`);
    await ready();
    await page.waitForTimeout(1500);
    // Dead at home, then out of the door: the street gate sends the dead to Hell One.
    await page.goto(`${base}&helldemo=dead`);
    await ready();
    await page.waitForFunction(() => document.querySelector('canvas').dataset.hellDead === '1');
    await press('return');
    await says('Hell One');
    await page.waitForTimeout(2500);
    await press('teleport');
    await says('You are dead.');
    await page.waitForTimeout(3000);
    const text = await page.evaluate(() => document.body.innerText);
    assert.match(text, /Hell One/);
    assert.doesNotMatch(text, /Your Home Street/);
  });
});
