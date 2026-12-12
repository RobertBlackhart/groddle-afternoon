/**
 * "Moving to Corridor Five...": Glitch's line over the street when a move had not begun loading a
 * second after it was asked for (glitch-client NetController.as showMovingOverlay 456-477: delay_ms
 * 1000, nuxp_big, bubble_god; cancelled as loading starts, 1354). A player's 2012 footage
 * (OT-ogX7zIEo 16:16) shows it after a C5 door click in Corridor Six, then the loading card.
 * Ours (js/moving-overlay.js, game.js enterStreetWithTransition / streetTripTo): every trip with a
 * card starts the clock, the card going up cancels it.
 * Run: node --test tests/moving-overlay.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOVING_DELAY_MS, MOVING_BUBBLE, createMovingOverlay, movingText, movingWidth } from '../public/js/moving-overlay.js?v=dedb0cc5';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const game = readFileSync(join(root, 'public/game.js'), 'utf8');
const client = join(root, '../glitch-client/com/tinyspeck/engine');

function fakeDom() {
  const make = (tag) => {
    const node = {
      tagName: tag, style: {}, hidden: false, textContent: '', children: [], attrs: {}, handlers: {},
      className: '',
      setAttribute(k, v) { node.attrs[k] = v; },
      appendChild(child) { node.children.push(child); return child; },
      addEventListener(type, fn) { node.handlers[type] = fn; },
    };
    return node;
  };
  const head = make('head');
  const body = make('body');
  return { head, body, createElement: make, getElementById: () => null, defaultView: {} };
}

/** Timers you step by hand. */
function clock() {
  let now = 0;
  let id = 0;
  const jobs = new Map();
  const add = (fn, ms, every) => { id += 1; jobs.set(id, { fn, at: now + ms, every }); return id; };
  return {
    setTimeout: (fn, ms) => add(fn, ms, 0),
    setInterval: (fn, ms) => add(fn, ms, ms),
    clearTimeout: (i) => jobs.delete(i),
    clearInterval: (i) => jobs.delete(i),
    tick(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...jobs.entries()].filter(([, j]) => j.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        const [i, j] = next;
        now = j.at;
        if (j.every) j.at += j.every; else jobs.delete(i);
        j.fn();
      }
      now = end;
    },
  };
}

describe('Moving to...: Glitch\'s words and timing', () => {
  it('the line and its width are NetController.as\'s', () => {
    assert.equal(movingText('Corridor Five'), 'Moving to Corridor Five...');
    assert.equal(movingText(''), 'Moving...');
    assert.equal(MOVING_DELAY_MS, 1000);
    assert.deepEqual({ ...MOVING_BUBBLE }, { alpha: 0.7, radius: 15, pad: 15 });
    assert.equal(movingWidth(960, 800), 760);
    assert.equal(movingWidth(600, 800), 700);
  });

  it('the source says so', { skip: !existsSync(client) && 'no client checkout' }, () => {
    const nc = readFileSync(join(client, 'control/engine/NetController.as'), 'utf8');
    assert.match(nc, /dest_name = ' to '\+dest_loc\.label;/);
    assert.match(nc, /<span class="nuxp_big">Moving'\+dest_name\+'\.\.\.<\/span>/);
    assert.match(nc, /delay_ms: 1000,/);
    assert.match(nc, /cancelOverlay\('moving_client_msg'\)/);
    const iw = readFileSync(join(client, 'view/gameoverlay/InWindowAnnouncementOverlay.as'), 'utf8');
    assert.match(iw, /beginFill\(0x000000, \.7\);\s*tf_container\.graphics\.drawRoundRect\(-padd, -padd, tf_container\.width\+\(padd\*2\), tf_container\.height\+\(padd\*2\), 15\);/);
  });

  it('shows only when the move still waits a second on; the card going up takes it down', () => {
    const doc = fakeDom();
    const t = clock();
    const data = {};
    const ui = createMovingOverlay({ document: doc, timers: t, setData: (k, v) => { data[k] = v; } });
    // A quick move: the card is up before the second is out, nothing shows.
    let waiting = true;
    ui.begin('Corridor Five', { waiting: () => waiting });
    t.tick(400);
    ui.cancel();
    t.tick(2000);
    assert.equal(ui.state().shows, 0);
    // A slow one: after 1000 ms the line goes up, named lazily.
    ui.begin(() => 'Corridor Five', { waiting: () => waiting });
    t.tick(999);
    assert.equal(ui.state().text, '');
    t.tick(1);
    assert.equal(ui.state().text, 'Moving to Corridor Five...');
    assert.equal(data.movingOverlay, 'Moving to Corridor Five...');
    // The card goes up (or the trip ends): it is taken down within the watch.
    waiting = false;
    t.tick(150);
    assert.equal(ui.state().text, '');
    assert.equal(data.movingOverlay, '');
    // A move that ended before the second is out shows nothing either.
    ui.begin('Room 16', { waiting: () => false });
    t.tick(1500);
    assert.equal(ui.state().shows, 1);
  });

  it('game.js: a trip with a card starts it; the loading start cancels it', () => {
    const enter = game.slice(game.indexOf('async function enterStreetWithTransition('), game.indexOf('let movingOverlay = null;'));
    assert.match(enter, /if \(opts\.useTransition !== false\) beginMovingOverlay\(tsid\);\s*return streetMove\.queue/);
    assert.match(game, /\{ waiting: \(\) => streetMove\.moving\(\) && !streetCardUp\(\) \}/);
    const trip = game.slice(game.indexOf('async function streetTripTo('), game.indexOf('/** Energy tank size'));
    assert.ok(trip.indexOf('movingOverlayUi().cancel();') < trip.indexOf('await runStreetTransition(el'), 'cancelled before the card');
    assert.ok(trip.indexOf('movingOverlayUi().cancel();') < trip.indexOf('if (!useFx || !el)'), 'and on a trip with no card');
  });
});

let chromium = null;
try { await import('../tools/qa/playwright-env.mjs'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

describe('Moving to... in the browser: Corridor Six\'s C5 door on a slow move', { skip: !chromium && 'no Playwright' }, () => {
  it('&movingslow=1600: "Moving to Corridor Five..." goes up after a second, then the card, then Corridor Five', { timeout: 120_000 }, async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    const server = await startServer({ root: join(root, 'public') });
    const chrome = await openBrowser({ label: 'moving-overlay', waitMs: 30 * 60_000 });
    try {
      const page = await chrome.browser.newPage({ viewport: { width: 1280, height: 720 } });
      const shots = process.env.GRODDLE_SHOTS;
      await page.goto(`http://127.0.0.1:${server.address().port}/play/?autostart=1&fresh=1&resetgame=1&seasonnotice=off&questoffer=off&doordemo=GTJ110817812KO4&doorindex=1&doorautoplay=1&movingslow=1600`);
      await page.waitForFunction(() => document.querySelector('canvas')?.dataset.movingOverlay === 'Moving to Corridor Five...', null, { timeout: 60_000 });
      const box = await page.evaluate(() => {
        const el = document.getElementById('moving-overlay');
        const r = el.querySelector('.moving-box').getBoundingClientRect();
        return { shown: !el.hidden, text: el.textContent, w: r.width, bg: getComputedStyle(el.querySelector('.moving-box')).backgroundColor };
      });
      assert.equal(box.shown, true);
      assert.equal(box.text, 'Moving to Corridor Five...');
      assert.ok(box.w > 600, `a wide band (${box.w})`);
      assert.match(box.bg, /0\.7\)$|oklab\(.* \/ 0\.7\)|color\(.* \/ 0\.7\)/, box.bg);
      if (shots) await page.screenshot({ path: join(shots, 'moving-overlay-ours.png') });
      await page.waitForFunction(() => document.querySelector('canvas')?.dataset.movingOverlay === '', null, { timeout: 20_000 });
      await page.waitForFunction(() => /^[GL]TJ10M515812V0C$/.test(document.querySelector('canvas')?.dataset.doorArrived || ''), null, { timeout: 30_000 });
      await page.close();
    } finally {
      await chrome.close();
      await server.stop();
    }
  });
});
