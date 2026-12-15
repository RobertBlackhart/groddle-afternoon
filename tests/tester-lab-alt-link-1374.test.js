/**
 * #1374 Option C: Alt-character Testers' Lab access without merging leaderboard points.
 *
 * - Linking alt B -> main A grants B Lab access at A's tier (TesterLab::access/status/tierOf,
 *   ReportCredits::testerLabEligible, Player::me, RealtimeTicket).
 * - A's and B's ReportCredits::rank() / totals() / loginPoints() remain strictly separate.
 * - Admin-only (manage_options) GET / PUT /groddle/v1/admin/tester-lab/alt-link manage links.
 *
 * Run: node --test tests/tester-lab-alt-link-1374.test.js
 */
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SITE_DIR, sitePath, skipWithoutSite } from '../tools/repos.mjs';
import { HAS_PHP, PHP } from './php.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENGINE = process.env.MINN_ENGINE_DIR || join(homedir(), 'Cove/Sites/minn-engine.localhost/public/minn');

function mysql() {
  const env = process.env.GRODDLE_TEST_MYSQL;
  if (env) {
    const [host, user, ...pass] = env.split(/\s+/);
    return { host, user, pass: pass.join(' ') };
  }
  const cfg = join(homedir(), 'Cove/Sites/groddle.localhost/public/wp-config.php');
  if (!existsSync(cfg)) return null;
  const src = readFileSync(cfg, 'utf8');
  const def = (k) => (src.match(new RegExp(`define\\(\\s*'${k}'\\s*,\\s*'([^']*)'`)) || [])[1];
  return def('DB_HOST') && def('DB_USER') ? { host: def('DB_HOST'), user: def('DB_USER'), pass: def('DB_PASSWORD') || '' } : null;
}

const db = mysql();
const phpArgs = HAS_PHP && spawnSync(PHP, ['-r', 'exit(class_exists("mysqli") ? 0 : 1);']).status !== 0 ? ['-d', 'extension=mysqli'] : [];
const reachable = db && HAS_PHP && spawnSync(PHP, [...phpArgs, '-r', 'mysqli_report(MYSQLI_REPORT_OFF); $m = @new mysqli($argv[1], $argv[2], $argv[3]); exit($m->connect_errno ? 1 : 0);', db.host, db.user, db.pass]).status === 0;
const skipDb = skipWithoutSite || (!HAS_PHP && 'no php') || (!db && 'no database') || (!reachable && 'database not reachable') || (!existsSync(join(ENGINE, 'src/Minn/Autoloader.php')) && 'Minn Engine not found');

describe('#1374 Option C: TesterLab alt-link route policies & leaderboard isolation', { skip: skipWithoutSite }, () => {
  it('declares manage_options-only GET and PUT /groddle/v1/admin/tester-lab/alt-link routes', () => {
    const php = readFileSync(sitePath('src/TesterLab.php'), 'utf8');
    assert.match(php, /public const ALT_OF_META = 'groddle_lab_alt_of';/);
    assert.match(php, /public const ALT_LINK_ROUTE = '\/groddle\/v1\/admin\/tester-lab\/alt-link';/);
    assert.match(php, /#\[Route\(Method::Get, self::ALT_LINK_ROUTE, policy: new Policy\(Access::Cap, Team::CAP\)\)\]/);
    assert.match(php, /#\[Route\(Method::Put, self::ALT_LINK_ROUTE, policy: new Policy\(Access::Cap, Team::CAP\)\)\]/);
  });

  it('keeps ReportCredits::rank and totals strictly per character (untouched)', () => {
    const rc = readFileSync(sitePath('src/ReportCredits.php'), 'utf8');
    assert.doesNotMatch(rc.slice(rc.indexOf('public static function rank('), rc.indexOf('public function find(')), /ALT_OF_META|altOf|labPoints/);
    assert.doesNotMatch(rc.slice(rc.indexOf('public function totals(')), /ALT_OF_META|altOf|labPoints/);
  });
});

describe('#1374 Option C: alt B -> main A grants Lab access at A\'s tier without merging scores (php)', { skip: skipDb }, () => {
  let r;
  before(() => {
    r = JSON.parse(execFileSync(PHP, [...phpArgs, join(root, 'tests/fixtures/minn-accounts/tester-lab-alt-link-1374.php'), ENGINE, SITE_DIR, db.host, db.user, db.pass], { timeout: 90000 }).toString());
    assert.equal(r.error, undefined, r.error);
    assert.equal(r.dropped, true, 'throwaway database dropped');
  });

  it('before linking, alt B has only its own 10 points (Tier 0, ineligible)', () => {
    assert.deepEqual(r.before.accessA, { points: 300, labPoints: 300, tier: 3, eligible: true, linkedMain: 0 });
    assert.deepEqual(r.before.accessB, { points: 10, labPoints: 10, tier: 0, eligible: false, linkedMain: 0 });
    assert.equal(r.before.tierB, 0);
    assert.equal(r.before.eligibleB, false);
    assert.equal(r.before.meB.testerPoints, 10);
    assert.equal(r.before.meB.testerTier, 0);
    assert.equal(r.before.meB.testerLab, false);
    assert.equal(r.before.ticketB.lab, undefined);
    assert.deepEqual(r.before.links, { links: [] });
  });

  it('linking B -> A unlocks Lab at A\'s Tier 3 for B while keeping leaderboard points separate', () => {
    assert.deepEqual(r.linked.user, { id: 20, name: 'AltBo' });
    assert.deepEqual(r.linked.main, { id: 10, name: 'MainAda' });
    assert.equal(r.linked.altOf, 10);

    assert.deepEqual(r.afterLink.links, {
      links: [{ user: { id: 20, name: 'AltBo' }, main: { id: 10, name: 'MainAda' }, altOf: 10 }],
    });
    assert.deepEqual(r.afterLink.accessB, { points: 10, labPoints: 300, tier: 3, eligible: true, linkedMain: 10 });
    assert.equal(r.afterLink.tierB, 3);
    assert.equal(r.afterLink.eligibleB, true);

    // /groddle/v1/me exposes B's own points (10) alongside effective Tier 3 & testerLab = true.
    assert.equal(r.afterLink.meB.testerPoints, 10);
    assert.equal(r.afterLink.meB.testerLabPoints, 300);
    assert.equal(r.afterLink.meB.testerLinkedMain, 10);
    assert.equal(r.afterLink.meB.testerTier, 3);
    assert.equal(r.afterLink.meB.testerLab, true);

    // Realtime ticket carries lab = true, labTier = 3 for alt B.
    assert.equal(r.afterLink.ticketB.lab, true);
    assert.equal(r.afterLink.ticketB.labTier, 3);

    // Leaderboard scores & loginPoints stay strictly separate (no merging!).
    assert.equal(r.afterLink.loginPointsA, 300);
    assert.equal(r.afterLink.loginPointsB, 10);
    assert.deepEqual(
      r.afterLink.rank.map((row) => ({ id: row.id, points: row.points })),
      [{ id: 10, points: 300 }, { id: 20, points: 10 }],
    );
  });

  it('refuses self-links, mutual cycles, and nonexistent users', () => {
    assert.deepEqual(r.errors.self, { code: 'groddle_tester_lab_self', status: 400 });
    assert.deepEqual(r.errors.cycle, { code: 'groddle_tester_lab_cycle', status: 409 });
    assert.deepEqual(r.errors.missingUser, { code: 'groddle_admin_no_player', status: 404 });
    assert.deepEqual(r.errors.missingMain, { code: 'groddle_admin_no_player', status: 404 });
  });

  it('clearing the link (main_user_id = 0) revokes inherited Lab access cleanly', () => {
    assert.equal(r.cleared.altOf, 0);
    assert.equal(r.cleared.main, null);
    assert.deepEqual(r.afterClear.links, { links: [] });
    assert.deepEqual(r.afterClear.accessB, { points: 10, labPoints: 10, tier: 0, eligible: false, linkedMain: 0 });
    assert.equal(r.afterClear.tierB, 0);
    assert.equal(r.afterClear.eligibleB, false);
    assert.equal(r.afterClear.meB.testerTier, 0);
    assert.equal(r.afterClear.meB.testerLab, false);
    assert.equal(r.afterClear.ticketB.lab, undefined);
  });
});
