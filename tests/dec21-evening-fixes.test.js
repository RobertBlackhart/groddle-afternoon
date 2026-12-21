/**
 * Evening check fixes (2026-12-21):
 * - #1698 (R6): Master of Many Doors (real_estate_deed_2) online boot-order race left base abode
 *   count at 0/3 when loading directly into Your House before realtimeClient attached.
 * - #1700 (R89): Bureaucratic Hall left exit door / right wall one-way room barriers so avatars
 *   stop cleanly in front of the angled glass doors instead of clipping off-screen.
 * - Chat (montuos, Bunny): harden realtimeTicket() and save-store.js to retry once with a fresh
 *   nonce on 401 rest_not_logged_in before declaring signed-out.
 *
 * Run: node --test tests/dec21-evening-fixes.test.js
 */
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { HALL, HALL_BARRIERS, HALL_LAYOUT } from '../public/js/bureaucratic-hall.js?v=7acab193';
import { HALL_ENTER_VERB, bureaucraticHallsFeature } from '../public/js/features/bureaucratic-halls-feature.js?v=a5ae5f12';
import { quarterFeature, _resetQuarter } from '../public/js/features/quarter-feature.js?v=42da0220';
import { ABODE_DEED_EVENTS, REAL_ESTATE_DEED_2 } from '../public/js/abode-deed-quests.js?v=5e7b3480';
import { createMinnAccount } from '../public/js/minn-account.js';
import { createMultiplayerSaveStore } from '../public/js/save-store.js';

const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms));

describe('#1698 Master of Many Doors online holdings sync on boot', () => {
  beforeEach(() => _resetQuarter());

  it('fetches holdings in syncAbodeDeedQuests after boot when onStreetEnter ran before realtimeClient attached', async () => {
    const achievements = [];
    let client = null;
    const engine = {
      mode: 'multiplayer',
      started: true,
      pc: { level: 55, currants: 800000 },
      street: { tsid: 'RH_HOME_INT' },
      questState: {
        active: {
          [REAL_ESTATE_DEED_2]: {
            progress: {
              [ABODE_DEED_EVENTS.level35]: 35,
              [ABODE_DEED_EVENTS.allThreeAbodes]: 0,
              [ABODE_DEED_EVENTS.towerMultiFloor]: 1,
              [ABODE_DEED_EVENTS.streets150]: 150,
            },
          },
        },
        completed: ['real_estate_deed_1'],
      },
      visitedStreets: () => Array.from({ length: 200 }, (_, i) => `S${i}`),
      homeContext: () => ({ owned: true, inHome: true, room: 'interior' }),
      homeShortcutsChanged() {},
      setData() {},
      param: () => null,
      achievement: (name, amt) => {
        achievements.push([name, amt]);
        const p = engine.questState.active[REAL_ESTATE_DEED_2].progress;
        p[name] = (p[name] || 0) + amt;
      },
      query: (hook) => (hook === 'realtimeClient' ? client : null),
    };

    const keep = { document: globalThis.document, boot: globalThis.GRODDLE_MP_BOOT, fetch: globalThis.fetch };
    globalThis.document = { baseURI: 'https://groddle.localhost/play/online/' };
    globalThis.GRODDLE_MP_BOOT = { player: { id: 520 }, nonce: 'abcdef0123' };
    let quarterFetches = 0;
    globalThis.fetch = async () => {
      quarterFetches += 1;
      return new Response(
        JSON.stringify({
          street: 'GDOBRNDMU2V2Q34',
          lots: [],
          mine: null,
          held: {
            lot: { street: 'GQRMM1100BLOCK1', lot: 1105, paid: 4000 },
            apartment: { street: 'GDOBRNDMU2V2Q34', lot: 240, paid: 1500 },
            treehouse: { street: 'GTRFL1100BLOCK1', lot: 1125, paid: 2000 },
          },
          holdings: [
            { street: 'GQRMM1100BLOCK1', lot: 1105, kind: 'lot', paid: 4000 },
            { street: 'GDOBRNDMU2V2Q34', lot: 240, kind: 'apartment', paid: 1500 },
            { street: 'GTRFL1100BLOCK1', lot: 1125, kind: 'treehouse', paid: 2000 },
          ],
          slots: { bonusUnlocked: 1, counts: { lot: 1, apartment: 1, treehouse: 1 }, tiers: [{ tier: 1, unlocked: true }] },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    };

    try {
      // Boot step 1: onStreetEnter runs BEFORE realtimeClient attaches (Dr Flavius's boot race)
      quarterFeature.onStreetEnter({ tsid: 'RH_HOME_INT' }, engine);
      assert.equal(quarterFetches, 0, 'no realtimeClient yet during boot onStreetEnter');

      // Boot step 2: realtimeClient attaches, next tick runs syncAbodeDeedQuests
      client = { me: { id: 520 }, on: () => () => {}, send: () => true };
      quarterFeature.onTick(16, Date.now() + 2000, engine);
      await wait(40);

      assert.equal(quarterFetches, 1, 'syncAbodeDeedQuests fetched online holdings once realtimeClient attached');
      assert.equal(
        engine.questState.active[REAL_ESTATE_DEED_2].progress[ABODE_DEED_EVENTS.allThreeAbodes],
        3,
        'allThreeAbodes immediately updated from 0/3 to 3/3'
      );
    } finally {
      globalThis.document = keep.document;
      globalThis.GRODDLE_MP_BOOT = keep.boot;
      globalThis.fetch = keep.fetch;
    }
  });
});

describe('#1700 Bureaucratic Hall one-way room barriers', () => {
  beforeEach(() => bureaucraticHallsFeature._reset());

  it('defines one-way left and right room end walls inside the angled exit doorframe and right edge', () => {
    assert.equal(HALL_BARRIERS.length, 2);
    const left = HALL_BARRIERS.find((b) => b.id === 'wall_bhall_left');
    const right = HALL_BARRIERS.find((b) => b.id === 'wall_bhall_right');
    assert.ok(left && right);
    assert.equal(left.x, HALL_LAYOUT.walkLeft);
    assert.equal(left.pc_perm, 1, 'stops leftward walk, lets saved spot left of wall walk back in');
    assert.ok(left.x > HALL_LAYOUT.exitX && left.x < HALL_LAYOUT.arrival.x, 'between exit door center and arrival');
    assert.equal(right.x, HALL_LAYOUT.walkRight);
    assert.equal(right.pc_perm, -1, 'stops rightward walk at right room edge');
    assert.equal(left.h, HALL.height);
    assert.equal(right.h, HALL.height);
  });

  it('enterHall passes HALL_BARRIERS into enterScene', () => {
    const scenes = [];
    const sprite = () => ({ anchor: { set() {} }, position: { set() {} }, scale: { set() {} } });
    const engine = {
      streetTsid: 'GLI32G3NUTD100I',
      player: { x: 1101, y: 847 },
      interactables: [],
      entityLayer: { addChild() {} },
      transientInstance: () => false,
      travelGate: () => ({ ok: true }),
      bureaucraticHall: () => ({ layer: { platformsScreen: [{ id: 'floor' }] }, clerk: sprite, sprite }),
      enterScene: (scene) => scenes.push(scene),
      register: (t) => t,
      playSound() {},
      setData() {},
      param: () => null,
    };
    const ok = bureaucraticHallsFeature.runVerbOverride(
      { classId: 'street_door', door: { id: 'door_1300484753304', x: 1101, y: 847 } },
      HALL_ENTER_VERB,
      engine
    );
    assert.equal(ok, true);
    assert.equal(scenes.length, 1);
    assert.deepEqual(scenes[0].barriers.map((b) => [b.id, b.x, b.pc_perm]), [
      ['wall_bhall_left', HALL_LAYOUT.walkLeft, 1],
      ['wall_bhall_right', HALL_LAYOUT.walkRight, -1],
    ]);
  });
});

describe('Mid-game sign-in hardening: 401 rest_not_logged_in refreshes nonce once before signing out', () => {
  it('realtimeTicket refreshes nonce on 401 rest_not_logged_in instead of immediately throwing 401', async () => {
    let calls = 0;
    const acct = createMinnAccount({
      baseUri: 'https://groddle.localhost/play/online/',
      nonce: '0000000000',
      fetch: async (url) => {
        if (String(url).includes('action=rest-nonce')) {
          return { ok: true, status: 200, headers: { get: () => null }, text: async () => 'fedcba9876' };
        }
        calls += 1;
        if (calls === 1) {
          return {
            ok: false,
            status: 401,
            headers: { get: () => null },
            json: async () => ({ code: 'rest_not_logged_in', message: 'Not logged in' }),
          };
        }
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          json: async () => ({ ticket: 'fresh-ticket', expiresIn: 60, path: '/ws' }),
        };
      },
    });
    const res = await acct.realtimeTicket();
    assert.equal(res.ticket, 'fresh-ticket');
    assert.equal(calls, 2);
  });

  it('save-store retries once with fresh nonce on 401 rest_not_logged_in before transitioning to signed-out', async () => {
    let saves = 0;
    const states = [];
    const boot = {
      saveUrl: 'https://groddle.localhost/wp-json/groddle/v1/save',
      nonceUrl: 'https://groddle.localhost/wp-admin/admin-ajax.php?action=rest-nonce',
      nonce: '0000000000',
      version: 1,
      updatedAt: null,
      serverNow: null,
      entries: {},
      player: { id: 7, name: 'Ada' },
      writer: 'dev-1',
    };
    const store = createMultiplayerSaveStore({
      boot,
      scope: {},
      onState: (s) => states.push(s),
      fetch: async (url, init) => {
        if (String(url).includes('action=rest-nonce')) {
          return { ok: true, status: 200, headers: { get: () => null }, text: async () => '1234567890' };
        }
        if (init?.method === 'PUT') {
          saves += 1;
          if (saves === 1) {
            return {
              ok: false,
              status: 401,
              headers: { get: () => null },
              json: async () => ({ code: 'rest_not_logged_in' }),
            };
          }
          return {
            ok: true,
            status: 200,
            headers: { get: () => null },
            json: async () => ({ version: 2, savedAt: Date.now() }),
          };
        }
        return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ version: 1, data: {} }) };
      },
    });
    store.set('playerState', JSON.stringify({ level: 10 }));
    const endState = await store.flush();
    assert.equal(endState, 'saved');
    assert.equal(saves, 2);
    assert.ok(!states.includes('signed-out'));
  });
});
