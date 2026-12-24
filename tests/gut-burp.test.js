/**
 * Out of the Giant's Gut with a BURP (js/gut-burp.js, features/gut-burp-feature.js): the six street
 * pairs from location.js 289-299, the feature playing it on arrival and for the server's `sound`,
 * and its registration. The pairs are read against Tiny Speck's location.js when it is beside the repo.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { GUT_EXITS, GUT_FART_STREET, GUT_FART_Y, gutBurpDue, gutFartDue } from '../public/js/gut-burp.js?v=80308036';
import { gutBurpFeature } from '../public/js/features/gut-burp-feature.js?v=468f0a76';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GSJS = join(ROOT, '..', 'glitch-GameServerJS', 'locations', 'location.js');

function fakeEngine(mode = 'solo') {
  const played = [];
  const data = {};
  const handlers = {};
  const client = { on: (k, fn) => { handlers[k] = fn; } };
  return {
    mode,
    started: true,
    played,
    data,
    handlers,
    playSound: (k) => played.push(k),
    setData: (k, v) => { data[k] = v; },
    query: (name) => (name === 'realtimeClient' && mode === 'multiplayer' ? client : null),
  };
}

describe('Giant\'s Gut burp', () => {
  it('has the six pairs of location.js 289-299', { skip: !existsSync(GSJS) && 'no glitch-GameServerJS beside the repo' }, () => {
    const src = readFileSync(GSJS, 'utf8');
    const pairs = [...src.matchAll(/this\.tsid == "(L[A-Z0-9]+)" && last_tsid == "(L[A-Z0-9]+)"/g)].map((m) => [`G${m[1].slice(1)}`, `G${m[2].slice(1)}`]);
    assert.equal(pairs.length, 6);
    assert.deepEqual(Object.entries(GUT_EXITS).sort(), pairs.sort());
  });

  it('every street of the table is in the game', () => {
    const index = JSON.parse(readFileSync(join(ROOT, 'public/assets/streets/index.json'), 'utf8'));
    const streets = index.streets || index;
    for (const [exit, gut] of Object.entries(GUT_EXITS)) {
      assert.ok(streets[exit], exit);
      assert.ok(streets[gut], gut);
      assert.equal(streets[gut].hubId, '142', `${gut} is a gut street`);
    }
  });

  it('burps only coming out of the gut onto its own exit', () => {
    assert.equal(gutBurpDue('GA9TKSRJ7LD3SGK', 'GA9T7IFRDIA2N0K'), true);
    assert.equal(gutBurpDue('LA9TKSRJ7LD3SGK', 'LA9T7IFRDIA2N0K'), true, 'the source\'s L ids too');
    assert.equal(gutBurpDue('GA9T7IFRDIA2N0K', 'GA9TKSRJ7LD3SGK'), false, 'going in is quiet');
    assert.equal(gutBurpDue('GA931BPTNLD3E35', 'GA9T7IFRDIA2N0K'), false, 'another gut street\'s exit');
    assert.equal(gutBurpDue('', 'GA9T7IFRDIA2N0K'), false, 'a reload on the exit street');
    assert.equal(gutBurpDue('GA9T7IFRDIA2N0K', 'GA9T7IFRDIA2N0K'), false);
  });

  it('the feature plays BURP on the way out, not on a reload or the way in', () => {
    gutBurpFeature._reset();
    const e = fakeEngine();
    gutBurpFeature.onStreetEnter({ tsid: 'GA9T7IFRDIA2N0K' }, e);
    assert.deepEqual(e.played, []);
    gutBurpFeature.onStreetEnter({ tsid: 'GA9TKSRJ7LD3SGK' }, e);
    assert.deepEqual(e.played, []);
    gutBurpFeature.onStreetEnter({ tsid: 'GA9T7IFRDIA2N0K' }, e);
    assert.deepEqual(e.played, ['BURP']);
    assert.equal(e.data.gutBurp, 'GA9TKSRJ7LD3SGK>GA9T7IFRDIA2N0K');
    for (const [exit, gut] of Object.entries(GUT_EXITS)) {
      gutBurpFeature.onStreetEnter({ tsid: gut }, e);
      gutBurpFeature.onStreetEnter({ tsid: exit }, e);
    }
    assert.equal(e.played.length, 7);
  });

  it('Shim Shiri farts when you drop in from above, as its own player_enter says', () => {
    const xml = join(ROOT, '../streets/mnt/stos/location_data/LA9BT2I0ILD340S.xml');
    if (existsSync(xml)) assert.match(readFileSync(xml, 'utf8'), /pc\.y&lt;-500\)\s*\{\s*pc\.location\.announce_sound_to_all\(&quot;FART&quot;/);
    const shim = JSON.parse(readFileSync(join(ROOT, 'public/assets/streets', `${GUT_FART_STREET}.json`), 'utf8'));
    assert.equal(-500 - shim.bounds.t, GUT_FART_Y);
    // Every way down from the six guts, by teleport or by post, comes in above it.
    for (const gut of Object.values(GUT_EXITS)) {
      const text = JSON.stringify(JSON.parse(readFileSync(join(ROOT, 'public/assets/streets', `${gut}.json`), 'utf8')));
      const ys = [...text.matchAll(/"LA9BT2I0ILD340S"[^{}]*"arrive":\{"x":-?\d+,"y":(-?\d+)\}/g)].map((m) => Number(m[1]));
      assert.ok(ys.length, gut);
      for (const y of ys) assert.equal(gutFartDue(GUT_FART_STREET, Math.max(40, y)), true, `${gut} at ${y}`);
    }
    assert.equal(gutFartDue(GUT_FART_STREET, 884), false, 'on the floor');
    assert.equal(gutFartDue('GA9T7IFRDIA2N0K', 40), false);
    gutBurpFeature._reset();
    const e = fakeEngine();
    e.player = { y: 40 };
    gutBurpFeature.onStreetEnter({ tsid: 'GA9TKSRJ7LD3SGK' }, e);
    gutBurpFeature.onStreetEnter({ tsid: GUT_FART_STREET }, e);
    gutBurpFeature.onStreetEnter({ tsid: GUT_FART_STREET }, e);
    assert.deepEqual(e.played, ['FART'], 'once, not again for the same street');
    assert.ok(existsSync(join(ROOT, 'public/assets/audio/sfx/FART.mp3')));
  });

  it('online it plays the server\'s BURP for the others on the street, and no other sound', () => {
    gutBurpFeature._reset();
    const e = fakeEngine('multiplayer');
    gutBurpFeature.onTick(16, 0, e);
    assert.equal(typeof e.handlers['msg:sound'], 'function');
    e.handlers['msg:sound']({ t: 'sound', key: 'BURP' });
    e.handlers['msg:sound']({ t: 'sound', key: 'WILHELM_SCREAM' });
    e.handlers['msg:sound']({ t: 'sound', key: 'FART' });
    assert.deepEqual(e.played, ['BURP', 'FART']);
  });

  it('is registered with the features and BURP has its recording', () => {
    const index = readFileSync(join(ROOT, 'public/js/features/index.js'), 'utf8');
    assert.match(index, /gutBurpFeature/);
    assert.ok(existsSync(join(ROOT, 'public/assets/audio/sfx/BURP.mp3')));
  });
});
