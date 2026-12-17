/**
 * Moderation Phase 1 behavioral safety audit, door-knock tracking, privacy-safe household
 * subnet hashing, and temporary bans (groddle-afternoon-site PlayerNet, PlayerAudit,
 * ChatHistory knock ingest & content-free IM counts, AdminConsole expires_at, console/moderation.js;
 * groddle-afternoon-server homes.go -> modsignals.go -> chatstore.go, admin.go).
 *
 * Run: node --test tests/moderation-audit.test.js
 */
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HAS_SERVER, HAS_SITE, SITE_DIR, serverPath, sitePath } from '../tools/repos.mjs';
import { HAS_PHP, PHP, phpSkip } from './php.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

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
const phpArgs = HAS_PHP && spawnSync(PHP, ['-r', 'exit(class_exists("mysqli") ? 0 : 1);']).status !== 0 ? ['-d', 'extension=mysqli'] : [];
const db = mysql();
const reachable = db && HAS_PHP && spawnSync(PHP, [...phpArgs, '-r', 'mysqli_report(MYSQLI_REPORT_OFF); $m = @new mysqli($argv[1], $argv[2], $argv[3]); exit($m->connect_errno ? 1 : 0);', db.host, db.user, db.pass]).status === 0;
const skipDb = (!HAS_SITE && 'no site repo')
  || phpSkip('mysqli')
  || (!existsSync(join(engineDir, 'src/Minn/Autoloader.php')) && 'Minn Engine not found (set MINN_ENGINE_DIR)')
  || (!reachable && 'no MariaDB to make a throwaway database on (set GRODDLE_TEST_MYSQL)');

describe('Moderation Phase 1: PlayerNet, knock tracking, PlayerAudit, and temp bans (DB)', { skip: skipDb }, () => {
  let r;
  before(() => {
    r = JSON.parse(execFileSync(PHP, [
      ...phpArgs,
      join(root, 'tests/fixtures/moderation-audit/moderation-audit.php'),
      engineDir,
      SITE_DIR,
      db.host,
      db.user,
      db.pass,
    ], { timeout: 60000 }).toString());
  });

  it('ran on a throwaway database without errors and dropped it', () => {
    assert.equal(r.error, undefined, r.error);
    assert.match(r.db, /^test_groddle_modaudit_[0-9a-f]{8}$/);
    assert.equal(r.dropped, true);
  });

  it('stores only salted subnet & IP hashes (never raw IPs) and links same-household /24 peers', () => {
    const rawJson = JSON.stringify(r.net);
    assert.doesNotMatch(rawJson, /203\.0\.113|198\.51\.100|192\.0\.2/, 'raw IPs must never be persisted');
    assert.equal(r.net.rows.length, 4);
    const byId = Object.fromEntries(r.net.rows.map((x) => [Number(x.user_id), x]));
    assert.match(byId[10].subnet_hash, /^[0-9a-f]{32}$/);
    assert.equal(byId[10].subnet_hash, byId[11].subnet_hash, 'Ada and Bo share /24 subnet hash');
    assert.notEqual(byId[10].ip_hash, byId[11].ip_hash, 'distinct IPs in same /24 have distinct ip_hash');
    assert.notEqual(byId[10].subnet_hash, byId[12].subnet_hash, 'external player has different subnet hash');
    assert.deepEqual(r.net.adaPeers.map((p) => p.id), [11]);
    assert.deepEqual(r.net.cyPeers, []);
  });

  it('stores door knocks and surfaces high-risk behavioral signals without ever reading IM text', () => {
    assert.equal(r.knocksStored, 7);
    const fullAuditJson = JSON.stringify({ overview: r.overview, cyDetail: r.cyDetail, adaDetail: r.adaDetail });
    assert.ok(!fullAuditJson.includes('SECRET_IM_WORDS_MUST_NEVER_APPEAR_IN_AUDIT'), 'IM text must never appear in audit output');

    const cy = r.overview.players.find((p) => p.player.id === 12);
    const ada = r.overview.players.find((p) => p.player.id === 10);
    assert.ok(cy, 'Cy is in overview');
    assert.equal(cy.tier, 'high');
    assert.ok(cy.score >= 80, `expected high score for Cy, got ${cy.score}`);
    const sigKeys = cy.signals.map((s) => s.key);
    for (const k of ['door_knock_push', 'door_knock_volume', 'stranger_keys', 'im_dominance', 'blocks_received', 'reports_and_flags']) {
      assert.ok(sigKeys.includes(k), `missing expected signal ${k} in ${sigKeys.join(', ')}`);
    }

    // Ada gave a key to Bo (same household): must NOT trigger stranger_keys and stays clean (excluded from risk queue)
    assert.equal(ada, undefined, 'clean household player Ada is omitted from risk list');
    assert.equal(r.adaDetail.score, 0, `clean household player Ada should score 0, got ${r.adaDetail.score}`);
    assert.equal(r.adaDetail.keys.given[0].sameHousehold, true);

    // Detail drill-down checks
    assert.equal(r.cyDetail.knocks.totals.total, 7);
    assert.equal(r.cyDetail.knocks.totals.cooldown, 1);
    assert.equal(r.cyDetail.knocks.totals.locked, 1);
    assert.equal(r.cyDetail.knocks.totals.blocked, 1);
    assert.equal(r.cyDetail.knocks.byOwner.length, 2);
    assert.equal(r.cyDetail.imPartners.length, 2);
    assert.equal(r.cyDetail.keys.held.length, 1);
    assert.equal(r.cyDetail.keys.held[0].sameHousehold, false);
    assert.equal(r.adaDetail.keys.given[0].sameHousehold, true);
    assert.equal(r.adaDetail.network.peers.length, 1);
    assert.equal(r.adaDetail.network.peers[0].player.id, 11);
  });

  it('saves review status (watch & trusted) and filters/scores accordingly', () => {
    assert.equal(r.review.watchSaved.status, 'watch');
    assert.equal(r.review.watchCount, 1);
    assert.equal(r.review.trustedSaved.status, 'trusted');
    assert.ok(!r.review.unreviewedIdsAfterTrusted.includes(12), 'trusted player is suppressed from unreviewed queue');
  });

  it('supports temporary bans with automatic expiry and permanent bans', () => {
    assert.ok(r.bans.activeTemp, 'temp ban is active');
    assert.ok(r.bans.activeTemp.until, 'temp ban carries ISO expiry');
    assert.deepEqual(r.bans.activeLogins, [12]);
    assert.equal(r.bans.activeSqlMatch, 1);
    assert.equal(r.bans.expired, null, 'expired temp ban automatically lifts');
    assert.equal(r.bans.expiredSqlMatch, 0);
    assert.deepEqual(r.bans.loginsAfterExpiry, []);
    assert.ok(r.bans.perm, 'permanent ban is active');
    assert.equal(r.bans.perm.until, null, 'permanent ban has null until');
  });

  it('snapshots flagged IM & Group threads with edit revisions, enforces Safety Hold preservation, and flags at 2 blockers', () => {
    assert.ok(r.safety.imSnapCount >= 10, `expected IM snapshot lines, got ${r.safety.imSnapCount}`);
    assert.equal(r.safety.imLine1Revs.length, 1, 'IM edit revision history is preserved in snapshot');
    assert.equal(r.safety.imLine1Revs[0].text, 'SECRET_IM_WORDS_MUST_NEVER_APPEAR_IN_AUDIT');
    assert.equal(r.safety.grpSnapCount, 1);
    assert.equal(r.safety.grpLineRevs.length, 1, 'Group edit revision history is preserved in snapshot');
    assert.equal(r.safety.grpLineRevs[0].text, 'original group threat');
    assert.ok(r.safety.holdActive, 'Safety Hold is active for held player');
    assert.deepEqual(r.safety.heldIds, [12]);
    assert.equal(r.safety.cyDeletedTextAfterClear, 'deleted bad chat evidence', 'Safety Hold preserves deleted chat text past 30d cleanup');
    assert.equal(r.safety.boDeletedTextAfterClear, '', 'Non-held player deleted chat text is still cleared after 30d');
    assert.equal(r.safety.blockFlagCount, 1, '2 unique blockers in 7 days triggers blocked_by_many signal');
  });
});

describe('Moderation Phase 1: console & realtime server wiring', () => {
  it('wires audit endpoints, temp ban hours, and knock_spam signal in site', { skip: !HAS_SITE && 'no site repo' }, () => {
    const mod = readFileSync(sitePath('src/Moderation.php'), 'utf8');
    assert.match(mod, /\/groddle\/v1\/mod\/audit/);
    assert.match(mod, /\/groddle\/v1\/mod\/audit\/\{player:[^\s']+\}\/review/);
    assert.match(mod, /'hours'/);
    const reports = readFileSync(sitePath('src/ModReports.php'), 'utf8');
    assert.match(reports, /'knock_spam'/);
    const ui = readFileSync(sitePath('console/moderation.js'), 'utf8');
    assert.match(ui, /api\.call\([`'"]audit/);
    assert.match(ui, /Ban duration/);
    const nonCommentUi = ui.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
    assert.doesNotMatch(nonCommentUi, /—/, 'no em-dashes in rendered console moderation UI copy');
  });

  it('wires knock tracking and temp ban expiry in realtime server', { skip: !HAS_SERVER && 'no server repo' }, () => {
    const homes = readFileSync(serverPath('homes.go'), 'utf8');
    assert.match(homes, /signalKnockLocked\(/);
    const sigs = readFileSync(serverPath('modsignals.go'), 'utf8');
    assert.match(sigs, /"knock_spam"/);
    assert.match(sigs, /K:\s*"knock"/);
    const adm = readFileSync(serverPath('admin.go'), 'utf8');
    assert.match(adm, /isBannedLocked\(/);
    assert.match(adm, /banUntil/);
  });
});
