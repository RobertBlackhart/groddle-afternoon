/**
 * #1537: a player followed another out of the follower's own home street; the leader teleported
 * away and the follow did not carry the follower along. The server did send the follower after the
 * leader (follow.go goFollowers, follow_go via teleport), but game.js travelTo refused every trip
 * out of a home stay ("home_instance", the way-out hint), so follow-mp-feature's pump read it as a
 * lost leader and stopped following. Glitch moved a follower wherever its leader went
 * (main.js doEndMove 'pc_follow_move'; inc_teleportation.js 404-414, 533-542 teleports with
 * followers), so a follow's trip now leaves the home stay as a teleport out of it does (engine.enter,
 * Ticket 57), and every other trip from home is still refused with the hint.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const PUBLIC = join(import.meta.dirname, '..', 'public');
const game = readFileSync(join(PUBLIC, 'game.js'), 'utf8');
const feature = readFileSync(join(PUBLIC, 'js/features/follow-mp-feature.js'), 'utf8');
const travel = game.slice(game.indexOf('async function travelTo('), game.indexOf('/** Where an ordinary signpost cannot be used'));

describe('#1537 a follow carries the follower out of their own home', () => {
  it('the follower travels with via follow, and any other refusal stops the follow', () => {
    assert.match(feature, /engine\.travel\?\.\(go\.street, \{ via: 'follow', arrive: go\.arrive \|\| undefined \}\)/);
    assert.match(feature, /plan\.ok === false && plan\.reason !== 'already_here'\) \{\n\s+line\(FOLLOW_TEXT\.lost/);
  });

  it('travelTo: at home a follow leaves the stay; every other trip still gets the hint', () => {
    assert.match(travel, /if \(homeIsInstanced\(\)\) \{\n(\s+\/\/[^\n]*\n)*\s+if \(meta\.via === 'follow'\) return followOutOfHome\(toTsid, meta\);\n\s+toast\(homeLeaveHint\(\)\);\n\s+return \{ ok: false, reason: 'home_instance' \};/);
  });

  it('followOutOfHome: planned as any trip, entered as a teleport out of home is (engine.enter), a failed one stays home', () => {
    const fn = game.slice(game.indexOf('async function followOutOfHome('), game.indexOf('async function travelTo('));
    assert.ok(fn.length > 0 && game.indexOf('async function followOutOfHome(') > 0, 'followOutOfHome exists before travelTo');
    assert.match(fn, /const plan = planTravel\(currentStreetTsid, toTsid, STREET_INDEX\.streets\);\n\s+if \(!plan\.ok\) return plan;/);
    assert.match(fn, /await engine\.enter\(plan\.toTsid, at\)\) \? plan : \{ ok: false, reason: 'load_failed' \}/);
    // engine.enter ends the stay at home for a world street and puts it back when the trip fails.
    const enter = game.slice(game.indexOf('  async enter(tsid, opts = {}) {'), game.indexOf('// G213: every energy/mood gain'));
    assert.match(enter, /if \(homeState\.inHome\) homeState\.inHome = false;/);
    assert.match(enter, /if \(!ok\) homeState\.inHome = wasHome;/);
  });
});
