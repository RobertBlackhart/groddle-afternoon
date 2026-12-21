/**
 * Red-team 12-19 (release blocker): a worn tool given to another player (an alt) arrived repaired. The
 * realtime server keeps the giver's "r" (points left; gifts.go stack, capped only at the class's points,
 * and each slot of a bag given whole, #1586), the ledger keeps counts only, and a tool given with no
 * "r" reads as new (js/tools.js clampPoints). Now the site settles each tool's points from the giver's
 * stored save, the lower of the claim and the save's copy (LedgerGift::heldWear), keeps them on the gift
 * row and answers them for the server to hand both games (gifts.go siteWear, gifts_wear_test.go).
 * Site half on a throwaway database: tests/fixtures/gift-wear/gift-wear.php.
 */
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { GAME_DIR, SITE_DIR, skipWithoutSite } from '../tools/repos.mjs';
import { HAS_PHP, PHP, phpSkip } from './php.js';

function mysql() {
  const env = String(process.env.GRODDLE_TEST_MYSQL || '').trim();
  if (env) {
    const [host, user, ...pass] = env.split(/\s+/);
    return { host, user, pass: pass.join(' ') };
  }
  const cfg = join(homedir(), 'Cove/Sites/groddle.localhost/public/wp-config.php');
  if (!existsSync(cfg)) return null;
  const text = readFileSync(cfg, 'utf8');
  const def = (k) => text.match(new RegExp(`define\\(\\s*'${k}',\\s*'([^']*)'`))?.[1];
  const host = def('DB_HOST');
  const user = def('DB_USER');
  return host && user ? { host, user, pass: def('DB_PASSWORD') || '' } : null;
}
const engineDir = process.env.MINN_ENGINE_DIR || join(homedir(), 'Cove/Sites/minn-engine.localhost/public/minn');
const db = mysql();
const reachable = db && HAS_PHP && spawnSync(PHP, ['-r', 'mysqli_report(MYSQLI_REPORT_OFF); $m = @new mysqli($argv[1], $argv[2], $argv[3]); exit($m->connect_errno ? 1 : 0);', db.host, db.user, db.pass]).status === 0;
const skip = skipWithoutSite
  || phpSkip('mysqli')
  || (!existsSync(join(engineDir, 'src/Minn/Autoloader.php')) && 'Minn Engine not found (set MINN_ENGINE_DIR)')
  || (!reachable && 'no MariaDB to make a throwaway database on (set GRODDLE_TEST_MYSQL)');

const pointsOf = (items, c) => items.filter((it) => it.c === c).map((it) => it.r ?? null);

describe('red-team 12-19: a give never raises a tool\'s points', { skip }, () => {
  let r;
  before(() => {
    r = JSON.parse(execFileSync(PHP, [join(GAME_DIR, 'tests/fixtures/gift-wear/gift-wear.php'), engineDir, SITE_DIR, db.host, db.user, db.pass], { timeout: 90000 }).toString());
    assert.equal(r.error, undefined, r.error);
    assert.equal(r.droppedDb, true);
  });

  it('a Pick with 3 points left given as new arrives with 3: the answer, the row, the list and the load', () => {
    assert.equal(r.pick.status, 'settled', JSON.stringify(r.pick));
    assert.deepEqual(r.pick.items, [{ c: 'pick', n: 1, r: 3 }], 'the server hands both games the site\'s points');
    assert.deepEqual(r.pickAgain.items, [{ c: 'pick', n: 1, r: 3 }], 'asked again, answered as recorded');
    assert.deepEqual(pointsOf(r.pickRow, 'pick'), [3]);
    assert.deepEqual(pointsOf(r.pickMine, 'pick'), [3], 'GET groddle/v1/gifts');
    assert.deepEqual(r.pickApplied.pick.copies, [3], 'the receiver\'s stored save');
  });

  it('a Hoe with 7 points left given with no "r" is not new', () => {
    assert.equal(r.hoe.status, 'settled', JSON.stringify(r.hoe));
    assert.deepEqual(r.hoe.items, [{ c: 'hoe', n: 1, r: 7 }]);
    assert.deepEqual(pointsOf(r.hoeRow, 'hoe'), [7]);
    assert.deepEqual(r.hoeApplied.hoe.copies, [7]);
  });

  it('a bag given whole: each Pick in it keeps its own wear, never raised', () => {
    assert.equal(r.bag.status, 'settled', JSON.stringify(r.bag));
    assert.deepEqual(pointsOf(r.bag.items, 'pick'), [4, 90], 'the most worn copy to the highest claim never');
    assert.deepEqual(pointsOf(r.bagRow, 'pick'), [4, 90]);
    assert.deepEqual(pointsOf(r.bagRow, 'cherry'), [null], 'a class with no points is left as it is');
  });
});
