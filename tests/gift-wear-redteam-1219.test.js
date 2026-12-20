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
    assert.deepEqual(pointsOf(r.bag.items, 'pick'), [90, 4], 'highest claim gets highest copy, second clamped to worn copy');
    assert.deepEqual(pointsOf(r.bagRow, 'pick'), [90, 4]);
    assert.deepEqual(pointsOf(r.bagRow, 'cherry'), [null], 'a class with no points is left as it is');
  });

  it('W3: a freshly repaired Hoe given while carrying a broken Hoe arrives repaired (50), not clamped to 0', () => {
    assert.equal(r.repaired.status, 'settled', JSON.stringify(r.repaired));
    assert.deepEqual(r.repaired.items, [{ c: 'hoe', n: 1, r: 50 }]);
    assert.deepEqual(pointsOf(r.repairedRow, 'hoe'), [50]);
    assert.deepEqual(r.repairedApplied.hoe.copies, [50]);
  });

  it('honest give of a broken Pick while carrying a new Pick still arrives at 0', () => {
    assert.equal(r.wornHonest.status, 'settled', JSON.stringify(r.wornHonest));
    assert.deepEqual(r.wornHonest.items, [{ c: 'pick', n: 1, r: 0 }]);
    assert.deepEqual(pointsOf(r.wornHonestRow, 'pick'), [0]);
  });
});

const pureSkip = skipWithoutSite || (!HAS_PHP && 'php not installed');

function runHeldWearBatch(cases) {
  const code = `
    foreach (['Economy', 'LedgerMath', 'WordFilter', 'CopyTags', 'LedgerDrop', 'LedgerGift'] as $c) {
      require ${JSON.stringify(SITE_DIR)} . "/src/$c.php";
    }
    $cases = json_decode(stream_get_contents(STDIN), false);
    $out = [];
    foreach ($cases as $tc) {
      $items = json_decode(json_encode($tc->items), true);
      $out[] = Groddle\\Minn\\LedgerGift::heldWear($tc->state, $items, (bool) ($tc->box ?? false), (string) ($tc->ref ?? ''));
    }
    echo json_encode($out, JSON_UNESCAPED_SLASHES);
  `;
  return JSON.parse(execFileSync(PHP, ['-r', code], { input: JSON.stringify(cases), timeout: 30000 }).toString());
}

const stateWith = (inv, cond = {}, boxes = null) => ({
  inventory: inv,
  systems: {
    tools: { condition: cond },
    ...(boxes ? { features: { gifts: { boxes } } } : {}),
  },
});

describe('LedgerGift::heldWear unit cases (W3 + red-team 12-19 invariants)', { skip: pureSkip }, () => {
  it('handles repaired tools alongside worn copies, honest worn gives, cheats, bags, stacks, unseen copies, NEW_EMPTY and wrapped boxes', () => {
    const cases = [
      // 0: W3 normal repair alongside broken hoe (explicit r=50)
      {
        state: stateWith({ hoe: 2 }, { hoe: { copies: [0, 50] } }),
        items: [{ c: 'hoe', n: 1, r: 50 }],
      },
      // 1: W3 normal repair alongside worn hoe (omitted r -> stays unset for full/new)
      {
        state: stateWith({ hoe: 2 }, { hoe: { copies: [12, 50] } }),
        items: [{ c: 'hoe', n: 1 }],
      },
      // 2: Honest worn give while also carrying a fresh copy
      {
        state: stateWith({ hoe: 2 }, { hoe: { copies: [0, 50] } }),
        items: [{ c: 'hoe', n: 1, r: 0 }],
      },
      // 3: Cheat claiming full on a single worn copy
      {
        state: stateWith({ pick: 1 }, { pick: { copies: [10] } }),
        items: [{ c: 'pick', n: 1, r: 100 }],
      },
      // 4: Cheat omitting r on a single worn copy (old remaining + broken:true format)
      {
        state: stateWith({ hoe: 1 }, { hoe: { remaining: 25, broken: true } }),
        items: [{ c: 'hoe', n: 1 }],
      },
      // 5: Cheat giving BOTH copies as full in a bag when holding [0, 100]
      {
        state: stateWith({ pick: 2 }, { pick: { copies: [0, 100] } }),
        items: [{ c: 'bag_generic', n: 1 }, { c: 'pick', n: 1, r: 100 }, { c: 'pick', n: 1, r: 100 }],
      },
      // 6: Bag with claims [50, 90] against stored [10, 80] -> [10, 80] (sum never exceeds stored)
      {
        state: stateWith({ pick: 2 }, { pick: { copies: [10, 80] } }),
        items: [{ c: 'bag_generic', n: 1 }, { c: 'pick', n: 1, r: 50 }, { c: 'pick', n: 1, r: 90 }],
      },
      // 7: Bag honest give of two copies [0, 100] in ascending slot order
      {
        state: stateWith({ pick: 2 }, { pick: { copies: [0, 100] } }),
        items: [{ c: 'bag_generic', n: 1 }, { c: 'pick', n: 1, r: 0 }, { c: 'pick', n: 1, r: 100 }],
      },
      // 8: Bag with [60, 85] against stored [10, 50, 90] -> 85 keeps 85 (from 90), 60 clamps to 50
      {
        state: stateWith({ pick: 3 }, { pick: { copies: [10, 50, 90] } }),
        items: [{ c: 'bag_generic', n: 1 }, { c: 'pick', n: 1, r: 60 }, { c: 'pick', n: 1, r: 85 }],
      },
      // 9: Stack n=2 cheat against [0, 100] -> clamped to 0 so broken copy cannot be repaired
      {
        state: stateWith({ pick: 2 }, { pick: { copies: [0, 100] } }),
        items: [{ c: 'pick', n: 2, r: 100 }],
      },
      // 10: Stack n=2 legitimate against [0, 80, 90] claiming 80 -> allowed 80
      {
        state: stateWith({ pick: 3 }, { pick: { copies: [0, 80, 90] } }),
        items: [{ c: 'pick', n: 2, r: 80 }],
      },
      // 11: Unseen copy acquired after last save (inventory has 0) keeps claim, capped at class max
      {
        state: stateWith({}, {}),
        items: [{ c: 'hoe', n: 1, r: 999 }],
      },
      // 12: Stored [0] + 1 unseen copy in bag, honest [0, 50] -> [0, 50] (unseen copy not crushed)
      {
        state: stateWith({ hoe: 1 }, { hoe: { copies: [0] } }),
        items: [{ c: 'bag_generic', n: 1 }, { c: 'hoe', n: 1, r: 0 }, { c: 'hoe', n: 1, r: 50 }],
      },
      // 13: Stored [0] + 1 unseen copy in bag, cheat [50, 50] -> [50, 0] (stored broken copy stays 0)
      {
        state: stateWith({ hoe: 1 }, { hoe: { copies: [0] } }),
        items: [{ c: 'bag_generic', n: 1 }, { c: 'hoe', n: 1, r: 50 }, { c: 'hoe', n: 1, r: 50 }],
      },
      // 14: NEW_EMPTY firefly_jar: stored [0] claimed r=7 -> clamped to 0
      {
        state: stateWith({ firefly_jar: 1 }, { firefly_jar: { copies: [0] } }),
        items: [{ c: 'firefly_jar', n: 1, r: 7 }],
      },
      // 15: NEW_EMPTY firefly_jar: stored [0, 7] claimed r=7 -> 7; omitted r -> stays unset (0, empty)
      {
        state: stateWith({ firefly_jar: 2 }, { firefly_jar: { copies: [0, 7] } }),
        items: [{ c: 'bag_generic', n: 1 }, { c: 'firefly_jar', n: 1, r: 7 }, { c: 'firefly_jar', n: 1 }],
      },
      // 16: NEW_EMPTY emotional_bear: stored [3] with omitted r -> stays unset (0, never raised above claim)
      {
        state: stateWith({ emotional_bear: 1 }, { emotional_bear: { copies: [3] } }),
        items: [{ c: 'emotional_bear', n: 1 }],
      },
      // 17: Wrapped box uses stored box wear (12), NOT the fresh copy (50) in the giver's pack
      {
        state: stateWith({ hoe: 1 }, { hoe: { copies: [50] } }, [{ id: 'box-1', items: [{ c: 'hoe', n: 1, r: 12 }] }]),
        items: [{ c: 'bag_gift_box', n: 1 }, { c: 'hoe', n: 1, r: 50 }],
        box: true,
        ref: 'box-1',
      },
      // 18: Wrapped box with NEW_EMPTY firefly_jar omitted r (empty 0) claimed r=7 -> clamped to 0
      {
        state: stateWith({ firefly_jar: 1 }, { firefly_jar: { copies: [7] } }, [{ id: 'box-2', items: [{ c: 'firefly_jar', n: 1 }] }]),
        items: [{ c: 'bag_gift_box', n: 1 }, { c: 'firefly_jar', n: 1, r: 7 }],
        box: true,
        ref: 'box-2',
      },
      // 19: Newly wrapped box (not yet in save's boxes) falls back to pack [0, 50] -> repaired 50 preserved
      {
        state: stateWith({ hoe: 2 }, { hoe: { copies: [0, 50] } }, []),
        items: [{ c: 'bag_gift_box', n: 1 }, { c: 'hoe', n: 1, r: 50 }],
        box: true,
        ref: 'box-new',
      },
    ];

    const res = runHeldWearBatch(cases);
    assert.deepEqual(res[0], [{ c: 'hoe', n: 1, r: 50 }], 'case 0: repaired hoe alongside broken hoe');
    assert.deepEqual(res[1], [{ c: 'hoe', n: 1 }], 'case 1: repaired hoe with omitted r stays new');
    assert.deepEqual(res[2], [{ c: 'hoe', n: 1, r: 0 }], 'case 2: honest worn give');
    assert.deepEqual(res[3], [{ c: 'pick', n: 1, r: 10 }], 'case 3: cheat on worn pick');
    assert.deepEqual(res[4], [{ c: 'hoe', n: 1, r: 0 }], 'case 4: broken:true old format clamps to 0');
    assert.deepEqual(pointsOf(res[5], 'pick'), [100, 0], 'case 5: cheat both full in bag -> [100, 0]');
    assert.deepEqual(pointsOf(res[6], 'pick'), [10, 80], 'case 6: [50, 90] on [10, 80] -> [10, 80]');
    assert.deepEqual(pointsOf(res[7], 'pick'), [0, 100], 'case 7: honest [0, 100] bag preserved');
    assert.deepEqual(pointsOf(res[8], 'pick'), [50, 85], 'case 8: [60, 85] on [10, 50, 90] -> [50, 85]');
    assert.deepEqual(res[9], [{ c: 'pick', n: 2, r: 0 }], 'case 9: n=2 cheat on [0, 100] clamps to 0');
    assert.deepEqual(res[10], [{ c: 'pick', n: 2, r: 80 }], 'case 10: n=2 valid on [0, 80, 90] allows 80');
    assert.deepEqual(res[11], [{ c: 'hoe', n: 1, r: 50 }], 'case 11: unseen copy capped at class max 50');
    assert.deepEqual(pointsOf(res[12], 'hoe'), [0, 50], 'case 12: stored [0] + unseen copy honest [0, 50]');
    assert.deepEqual(pointsOf(res[13], 'hoe'), [50, 0], 'case 13: stored [0] + unseen copy cheat [50, 50]');
    assert.deepEqual(res[14], [{ c: 'firefly_jar', n: 1, r: 0 }], 'case 14: NEW_EMPTY firefly_jar clamped to 0');
    assert.deepEqual(res[15], [{ c: 'bag_generic', n: 1 }, { c: 'firefly_jar', n: 1, r: 7 }, { c: 'firefly_jar', n: 1 }], 'case 15: full + empty firefly_jar');
    assert.deepEqual(res[16], [{ c: 'emotional_bear', n: 1 }], 'case 16: NEW_EMPTY emotional_bear omitted r never raised');
    assert.deepEqual(res[17], [{ c: 'bag_gift_box', n: 1 }, { c: 'hoe', n: 1, r: 12 }], 'case 17: wrapped box uses stored box wear');
    assert.deepEqual(res[18], [{ c: 'bag_gift_box', n: 1 }, { c: 'firefly_jar', n: 1, r: 0 }], 'case 18: wrapped box NEW_EMPTY clamped to 0');
    assert.deepEqual(res[19], [{ c: 'bag_gift_box', n: 1 }, { c: 'hoe', n: 1, r: 50 }], 'case 19: unseen wrapped box falls back to pack');
  });

  it('exploit invariant: settled points never exceed claims or the top-k stored copies across pool/claim combinations', () => {
    const pools = [[0], [0, 0], [0, 100], [10, 80], [0, 30, 70, 100], [5, 5, 50]];
    const claimLists = [
      [0], [50], [100], [150],
      [0, 100], [100, 0], [50, 90], [90, 50], [100, 100], [10, 20],
      [0, 50, 100], [100, 100, 100], [20, 60, 80],
    ];
    const cases = [];
    const meta = [];
    for (const pool of pools) {
      for (const claims of claimLists) {
        if (claims.length > pool.length) continue;
        cases.push({
          state: stateWith({ pick: pool.length }, { pick: { copies: pool } }),
          items: [{ c: 'bag_generic', n: 1 }, ...claims.map((r) => ({ c: 'pick', n: 1, r }))],
        });
        meta.push({ pool, claims });
      }
    }
    const results = runHeldWearBatch(cases);
    for (let idx = 0; idx < results.length; idx++) {
      const { pool, claims } = meta[idx];
      const settled = pointsOf(results[idx], 'pick');
      assert.equal(settled.length, claims.length);
      for (let i = 0; i < claims.length; i++) {
        assert.ok(settled[i] <= Math.min(claims[i], 100), `never exceeds claim/cap: pool=${pool} claims=${claims} settled=${settled}`);
        assert.ok(settled[i] >= 0);
      }
      const topK = [...pool].sort((a, b) => b - a).slice(0, claims.length);
      const settledDesc = [...settled].sort((a, b) => b - a);
      for (let i = 0; i < claims.length; i++) {
        assert.ok(settledDesc[i] <= topK[i], `elementwise <= top-k stored copies: pool=${pool} claims=${claims} settled=${settled}`);
      }
      const sum = (xs) => xs.reduce((a, b) => a + b, 0);
      assert.ok(sum(settled) <= sum(topK), `sum never exceeds top-k stored copies: pool=${pool} claims=${claims} settled=${settled}`);
    }
  });
});
