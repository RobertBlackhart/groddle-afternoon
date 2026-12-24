/**
 * COMMUNITY MAPS on the game's own systems (js/map-real.js, features/map-real-feature.js), played in a browser:
 * a creature offers a quest on the real card, sticks go in the real pack behind the real progress bar, the Make
 * window makes something of them, the store window buys it, a real shrine takes it, the quest is paid and its badge
 * granted. Then the page is loaded again and all of it is still there; and none of it is in the player's save, on
 * the wire, or counted toward a Feat.
 *
 * The site's play route is mocked (tests/fixtures/builder/community-map.mjs). Serves this checkout's public/; one
 * Chrome behind the browser lock. Run: node --test tests/map-real-play.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { communityMapZone, playBundle, MAP_DRAFT_ID } from './fixtures/builder/community-map.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let chromium = null;
try { chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }
const SHOTS = join(root, 'shots/map-real');
const LANE = 'GZ0000000000001';

/** Mossy Lane with a living to be made on it. */
function bundle() {
  const zone = communityMapZone({ quoins: 0 });
  const lane = zone.streets[0].street;
  const pic = { sprite: 'bush_3', w: 40, h: 30 };
  const who = (n, x, name, more) => ({ id: `creature_${n}`, sprite: 'bush_3', x, y: -60, w: 90, h: 60, name, guide: false, ...more });
  zone.streets[0].population = { counts: {} };
  lane.shrine = { giant: 'pot', x: X + 420 };
  lane.creatures = [
    who(1, X - 130, 'Old branch', { verbs: [{ label: 'Break off a stick', secs: 0.4, energy: -1, gives: { id: 'stick', n: 2 }, every: 'day', times: 4 }] }),
    // Shy: you walk up to her for every verb, and she must not take that for running at her (Old Growth's Groundhog, 2026-12-23).
    who(2, X + 130, 'Fern', { guide: true, shy: { run: 280, back: 3 }, hearts: { max: 2 }, verbs: [{ label: 'Ask what is wrong', offers: 'supper' }, { label: 'Buy and sell', shop: 'stump' }, { label: 'Scratch her ears', hearts: 1 }] }),
    who(3, X + 260, 'Fire', { verbs: [{ label: 'Cook something', make: 'fire' }] }),
  ];
  return {
    ...playBundle(zone), journal: { name: 'Trail journal' },
    items: [{ id: 'stick', name: 'Dry stick', cost: 5, pic }, { id: 'treat', name: 'Stick treat', plural: 'Stick treats', cost: 15, pic, eat: { verb: 'Eat', energy: 5 } }],
    badges: [{ id: 'cook', name: 'Camp Cook', about: 'Cooked a stick.', pic }],
    stations: [{ id: 'fire', name: 'Campfire' }], recipes: [{ id: 'treat', at: 'fire', takes: [{ id: 'stick', n: 2 }], gives: 'treat', secs: 1 }],
    shops: [{ id: 'stump', name: 'Fern\'s stump', sells: [{ id: 'stick', price: 9 }, { id: 'flour' }] }],
    quests: [{ id: 'supper', title: 'Something for Supper', from: 'Fern', offer: [{ says: 'I am hungry.', answer: 'Oh dear' }, { says: 'Cook, sell, give?', answer: 'I will' }],
      steps: [{ text: 'Cook two', count: { make: 'treat', n: 2 } }, { text: 'Sell one', count: { sell: 'treat', n: 1 } }, { text: 'Give one', count: { donate: 'treat', n: 1 } }],
      rewards: { img: 100, currants: 50, badge: 'cook' }, done: { says: [{ says: 'Supper!', answer: 'Enjoy' }] } }],
  };
}
const X = -300;

describe('a community map on the game\'s own systems', { skip: !chromium && 'no playwright' }, () => {
  it('a whole loop, kept over a reload, and nothing of it leaves the map', { timeout: 2_700_000 }, async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    mkdirSync(SHOTS, { recursive: true });
    const server = await startServer({ root: join(root, 'public') });
    const base = `http://127.0.0.1:${server.address().port}`;
    const sent = [];
    const errors = [];
    try {
      const chrome = await openBrowser({ label: 'map real play', waitMs: 1_800_000 });
      try {
        const ctx = await chrome.browser.newContext({ viewport: { width: 1280, height: 720 } });
        await ctx.addInitScript(() => { try { if (!localStorage.getItem('groddle_player_state_v1')) localStorage.setItem('groddle_player_state_v1', '{"mine":true}'); } catch { /* no storage here */ } });
        await ctx.route(/\/(wp-json|wp-admin)\//, (route) => {
          const url = new URL(route.request().url());
          sent.push(`${route.request().method()} ${url.pathname}`);
          if (url.searchParams.get('action') === 'rest-nonce') return route.fulfill({ status: 200, body: '0123456789' });
          if (url.pathname.endsWith(`/maps/drafts/${MAP_DRAFT_ID}/play`)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(bundle()) });
          return route.fulfill({ status: 404, contentType: 'application/json', body: '{"code":"rest_no_route"}' });
        });
        const tab = await ctx.newPage();
        tab.on('pageerror', (e) => errors.push(String(e)));
        const open = async () => {
          await tab.goto(`${base}/play/?mapdraft=${MAP_DRAFT_ID}&street=lane&autostart=1&hstip=0&questoffer=off&qurazy=off&timedemo=day&streetx=${X + 1500}&streety=940`);
          await tab.waitForFunction((want) => window.groddleQA?.snapshot?.()?.street?.tsid === want && document.querySelector('canvas')?.dataset.mapQuests !== undefined && document.getElementById('overlay')?.classList.contains('hidden'), LANE, { timeout: 90_000 });
          await tab.waitForTimeout(1500);
        };
        const has = (key, want) => tab.waitForFunction(([k, w]) => (document.querySelector('canvas').dataset[k] || '').includes(w), [key, want], { timeout: 15_000 }).catch(async (e) => { throw new Error(`${key} never had ${want}: ${JSON.stringify(await tab.evaluate(() => ({ ...document.querySelector('canvas').dataset })))}`, { cause: e }); });
        const act = async (name, verb) => {
          for (let n = 0; ; n += 1) {
            const t = await tab.evaluate((w) => window.groddleQA.snapshot().interactables.find((i) => i.label.startsWith(w)), name);
            if (t) await tab.mouse.click(t.page.x, t.page.y + 4);
            try { await tab.locator('#verb-menu').getByText(verb, { exact: false }).first().click({ timeout: 4000 }); return; } catch (e) { if (n >= 2) { await tab.screenshot({ path: join(SHOTS, 'failed.png') }); throw e; } await tab.keyboard.press('Escape'); }
          }
        };
        const shot = (n) => tab.screenshot({ path: join(SHOTS, `${n}.png`) });

        await open();
        await act('Fern', 'Ask what is wrong');
        await tab.click('#quest-dialogue-next');
        await tab.waitForTimeout(400);
        await tab.click('#quest-dialogue-next');
        await has('mapQuests', 'supper:0/3');
        for (const n of [2, 4, 6]) { await act('Old branch', 'Break off'); await has('mapPack', `stick:${n}`); }
        await act('Fire', 'Cook something');
        await tab.click('#make-list [data-make-recipe="gzr_treat"]');
        await tab.click('#make-panel [data-mq="max"]');
        await tab.click('[data-make-go]');
        await has('mapPack', 'treat:3');
        await has('mapQuests', 'supper:1/3');
        await shot('made');
        await tab.keyboard.press('Escape');
        await tab.keyboard.press('Escape');
        await act('Fern', 'Buy and sell');
        await tab.locator('#vendor-panel').getByText('Sell', { exact: true }).first().click();
        await tab.click('#vendor-list [data-vendor-item="gzi_treat"]');
        await tab.click('[data-v-go]');
        await has('mapQuests', 'supper:2/3');
        await shot('sold');
        // A real thing bought here is the visit's too: it is there after coming back (The Slow Pour, 2026-12-22: paid for, then gone).
        await tab.locator('#vendor-panel').getByText('Buy', { exact: true }).first().click();
        await tab.click('#vendor-list [data-vendor-item="flour"]');
        await tab.click('[data-v-go]');
        await tab.waitForFunction(() => /icons\/flour/.test(document.getElementById('pack-bar')?.innerHTML || ''), null, { timeout: 10_000 });
        await tab.keyboard.press('Escape');
        await tab.keyboard.press('Escape');
        await act('Fern', 'Scratch her ears');
        await has('mapHearts', '1');
        await act('Shrine', 'Donate');
        await tab.locator('#shrine-list').getByText('Stick treat').first().click();
        await tab.locator('#shrine-panel button').filter({ hasText: /^Donate \d/ }).last().click();
        await has('mapQuests', 'supper:done');
        await has('mapBadges', 'cook');
        await tab.waitForTimeout(2500);
        const cards = [];
        for (let i = 0; i < 6; i += 1) { cards.push(await tab.evaluate(() => document.body.innerText)); await tab.keyboard.press('Enter'); await tab.waitForTimeout(900); }
        assert.ok(cards.some((t) => /Something for Supper/.test(t)) && cards.some((t) => /Camp Cook/.test(t)), 'the real award screens');
        assert.ok(!cards.some((t) => /First Feat|Quick on Your Feat|Down To The Wire|towards the Feat/i.test(t)), 'and no Feat of the world\'s');
        await act('Old branch', 'Break off');
        await has('mapPack', 'stick:2');
        await tab.waitForTimeout(1500);
        const purse = () => tab.evaluate(() => (document.querySelector('.top-bar')?.innerText || '').replace(/\s+/g, ' '));
        const before = await purse();
        await tab.click('#map-journal-button');
        await tab.click('#map-journal-tab-makings');
        const lines = await tab.locator('#map-journal').innerText();
        for (const w of ['From Old branch: Break off a stick', 'Makes Stick treat (Campfire)', 'Sells for 10', 'favor']) assert.ok(lines.includes(w), `${w} in ${lines}`);
        await shot('makings');

        await open();
        await has('mapQuests', 'supper:done');
        const kept = await tab.evaluate(() => { const c = document.querySelector('canvas').dataset; return [c.mapPack, c.mapBadges, c.mapHearts]; });
        assert.deepEqual(kept, ['stick:2', 'cook', '1']);
        assert.ok(await tab.evaluate(() => /icons\/flour/.test(document.getElementById('pack-bar')?.innerHTML || '')), 'the flour that was bought');
        const numbers = (t) => (t.match(/\d,\d{3} \d+/) || [''])[0];
        assert.equal(numbers(await purse()), numbers(before), 'iMG and currants are as they were');
        await shot('again');

        await tab.goto(`${base}/play/whats-new.json`);
        const real = await tab.evaluate(() => Object.fromEntries(Object.entries({ ...localStorage })));
        assert.equal(real.groddle_player_state_v1, '{"mine":true}', 'the player\'s own save is not touched');
        assert.deepEqual(Object.keys(real).filter((k) => /gz[iaqrt]_/.test(k)), []);
        await ctx.close();
      } finally {
        await chrome.close();
      }
    } finally {
      await server.stop();
    }
    assert.deepEqual(errors, []);
    assert.deepEqual([...new Set(sent)].filter((r) => !/admin-ajax\.php$/.test(r)), [`GET /wp-json/groddle/v1/maps/drafts/${MAP_DRAFT_ID}/play`]);
  });
});
