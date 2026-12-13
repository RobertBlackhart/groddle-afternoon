/**
 * #1278 / #1279 (diagnostics only): the arrows and A/D did nothing in two card rooms while Space worked; not
 * reproduced. The report's key line (js/key-trail.js) now also says the last arrow or A/D keydown (key, when,
 * the element it went to), whether it reached the game's movement handler ('held' once game.js took it as
 * down) or not, and the topmost open card then with its choice count (js/ui/enter-primary.js
 * enterCardSummary): under a card of two or more choices enter-primary moves the highlight with the arrows
 * and stops them (enterMoveTarget), while Space passes. Its listener now goes on first, so a key a card
 * takes is still seen. No player text: keys, tag#id names and counts only.
 *
 * Run: GRODDLE_BROWSER_LOCK=$HOME/.cache/groddle/locks/browser node --test tests/r1278-move-key-diagnostics.test.js
 *   (the Chrome half holds the browser lock itself, under 55 s).
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createKeyTrail, isMoveKey, keyLine } from '../public/js/key-trail.js?v=1ec81048';

const root = join(import.meta.dirname, '..');
const el = (tagName, id = '', field = false) => ({ tagName, id, matches: (sel) => field && /textarea/.test(sel) });
let chromium = null;
try { await import('../tools/qa/playwright-env.mjs?v=00000000'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

describe('#1278 the last walking key in the key line', () => {
  it('the arrows and A/D are walking keys; others are not', () => {
    assert.deepEqual(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'D'].map(isMoveKey), [true, true, true, true, true, true]);
    assert.deepEqual([' ', 'Enter', 'w', 'Escape'].map(isMoveKey), [false, false, false, false]);
  });

  it('says whether it reached the game, and the card open when it went down', () => {
    let card = { name: 'DIV#qi-dialogue', choices: 2 };
    const t = createKeyTrail({ cardNow: () => card });
    const eaten = { type: 'keydown', key: 'ArrowLeft', target: el('BUTTON'), isTrusted: true };
    t.note(eaten, 1000);
    assert.match(t.line({}, 2000), /; move ArrowLeft 1s ago on BUTTON# not reached, card DIV#qi-dialogue 2 choices$/);
    card = null;
    const walked = { type: 'keydown', key: 'd', target: el('CANVAS'), isTrusted: true };
    t.note(walked, 3000);
    t.reached(eaten, 'held');
    assert.match(t.line({}, 3000), /; move d 0s ago on CANVAS# not reached, card none$/, 'an older event marks nothing');
    t.reached(walked);
    assert.match(t.line({}, 3000), /move d 0s ago on CANVAS# reached, card none$/);
    t.reached(walked, 'held');
    t.reached(walked);
    assert.match(t.line({}, 3000), /move d 0s ago on CANVAS# held, card none$/);
    // Space, Enter and typing never replace it.
    t.note({ type: 'keydown', key: ' ', target: el('CANVAS') }, 3500);
    t.note({ type: 'keydown', key: 'a', target: el('TEXTAREA', 'local-chat-input', true) }, 3600);
    assert.match(t.line({}, 4000), /move d 1s ago on CANVAS# held/);
  });

  it('a card that throws or has no name still leaves a short line; none without a walking key', () => {
    const t = createKeyTrail({ cardNow: () => { throw new Error('x'); } });
    t.note({ type: 'keydown', key: 'ArrowRight', target: el('BODY') }, 0);
    assert.match(t.line({}, 0), /move ArrowRight 0s ago on BODY# not reached, card none$/);
    assert.doesNotMatch(keyLine({}, {}, 0), /; move /);
  });

  it('wired in game.js: heard first, marked at the movement handler and where the key is taken', () => {
    const game = readFileSync(join(root, 'public/game.js'), 'utf8');
    const first = game.indexOf("window.addEventListener('keydown', (e) => keyTrail.note(e), { capture: true });");
    assert.ok(first > 0 && first < game.indexOf('installEnterPrimary(window);'), 'before enter-primary\'s card keys');
    assert.match(game, /window\.addEventListener\('keydown', \(e\) => \{\n {4}if \(e\.target\?\.matches\?\.\('input, textarea, select, \[contenteditable="true"\]'\)\) \{[^]*?\n {6}return;\n {4}\}\n {4}\/\/ #1278[^\n]*\n {4}keyTrail\.reached\(e\);/);
    assert.match(game, /keys\.add\(e\.key\);\n {4}keyTrail\.reached\(e, 'held'\);/);
  });
});

describe('#1278 in Chrome', { skip: !chromium && 'no Playwright' }, () => {
  const h = {};
  before(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs?v=00000000');
    const { startServer } = await import('../tools/qa/serve.mjs?v=00000000');
    h.server = await startServer({ root: join(root, 'public') });
    h.chrome = await openBrowser({ label: 'move-keys-1278', waitMs: 30 * 60_000 });
    h.kill = setTimeout(() => h.chrome.close(), 54_000);
    h.ctx = await h.chrome.browser.newContext({ viewport: { width: 1352, height: 802 }, deviceScaleFactor: 1 });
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

  it('an arrow walks with no card; under a two-choice card it is taken by the card and the line says so', { timeout: 50_000 }, async () => {
    await h.page.goto(`http://127.0.0.1:${h.server.address().port}/play/?autostart=1&fresh=1&resetgame=1&questoffer=off&hstip=0&prompt=off`);
    await h.page.waitForFunction(() => !document.body.classList.contains('is-booting') && document.getElementById('overlay')?.classList.contains('hidden') && globalThis.groddleQA?.keyLine);
    await h.page.locator('canvas').first().click({ position: { x: 600, y: 300 } }).catch(() => {});
    await h.page.keyboard.down('ArrowRight');
    await h.page.waitForTimeout(150);
    await h.page.keyboard.up('ArrowRight');
    const walking = await h.page.evaluate(() => globalThis.groddleQA.keyLine());
    assert.match(walking, /; move ArrowRight [\d.]+s ago on [A-Z]+#[^ ]* held, card none/, walking);

    const id = await h.page.evaluate(() => globalThis.groddleQA.escapeCard('qi'));
    await h.page.waitForFunction((id) => { const c = document.getElementById(id); return c && !c.hidden; }, id);
    await h.page.waitForTimeout(300);
    await h.page.keyboard.press('ArrowRight');
    const eaten = await h.page.evaluate(() => globalThis.groddleQA.keyLine());
    assert.match(eaten, /; move ArrowRight [\d.]+s ago on [A-Z]+#[^ ]* not reached, card [A-Z]+[#.][\w-]+ 2 choices/, eaten);
    assert.doesNotMatch(eaten, /Pick one|Never mind|\bGo\b/, 'no card words');
  });
});
