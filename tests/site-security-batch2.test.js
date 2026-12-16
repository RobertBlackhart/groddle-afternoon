/**
 * Security Batch 1 + Batch 2 site tests (throwaway MariaDB database):
 * - HallSocial: N2 (cleanDecor lit/strung validation + decorate unstring prevention) & M3 (postNoteRoute silence)
 * - HallLibrary: H1 (symmetric book ledger accounting, no Ledger::refund, shelve/take throttles)
 * - ChatHistory: H8 + M4 (PHP throttle, 50-revision cap, realtime-before-DB commit, deleted-parent checks)
 * - Books: M5 (removed book refusal in publish(), group membership enforcement for shelved hall books)
 * - HostEvents: M3 + L3 (silence in create/invite, transactional FOR UPDATE state guards)
 * - Moderation: L4 (token ban mandatory hours, deleteLine pre-mutation admin/un-ingested guard)
 *
 * Run: GRODDLE_SITE_DIR=<site checkout> node --test tests/site-security-batch2.test.js
 */
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { GAME_DIR, HAS_SITE, SITE_DIR } from '../tools/repos.mjs';
import { HAS_PHP, PHP, phpSkip } from './php.js';

function mysql() {
  const env = String(process.env.GRODDLE_TEST_MYSQL || '').trim();
  if (env) {
    const [host, user, ...pass] = env.split(/\s+/);
    return { host, user, pass: pass.join(' ') };
  }
  const cfg = join(homedir(), 'Cove/Sites/groddle.localhost/public/wp-config.php');
  if (!existsSync(cfg)) return null;
  const t = readFileSync(cfg, 'utf8');
  const def = (k) => t.match(new RegExp(`define\\(\\s*'${k}',\\s*'([^']*)'`))?.[1];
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

describe('Batch 1 + Batch 2 site security fixes (throwaway database)', { skip: skipDb }, () => {
  let r;
  before(() => {
    r = JSON.parse(execFileSync(PHP, [...phpArgs, join(GAME_DIR, 'tests/fixtures/security-batch2/batch2.php'), engineDir, SITE_DIR, db.host, db.user, db.pass], { timeout: 90000 }).toString());
  });

  it('ran clean and dropped its throwaway database', () => {
    assert.equal(r.error, undefined, r.error);
    assert.equal(r.dropped, true);
  });

  it('N2 + M3 (HallSocial): validates lit/strung on glitchmas_tree only, blocks unstringing hall trees, and blocks silenced notes', () => {
    assert.deepEqual(r.hallCleanStripped, [
      { id: 1, classTsid: 'furniture_chair' },
      { id: 2, classTsid: 'glitchmas_tree', lit: true, strung: false },
    ], 'lit/strung stripped from non-tree furniture and kept as booleans on glitchmas_tree');
    assert.deepEqual([r.hallCleanBadLit.status, r.hallCleanBadLit.code], [400, 'groddle_hall_decor']);
    assert.deepEqual([r.hallCleanBadStrung.status, r.hallCleanBadStrung.code], [400, 'groddle_hall_decor']);

    assert.equal(r.hallPlaceStrung.body.status, 'settled');
    assert.equal(r.hallToggleLit.body.status, 'settled', 'toggling lit off while keeping strung=true is allowed');
    for (const k of ['hallUnstringFalse', 'hallUnstringUnset', 'hallPickupStrung', 'hallSwapStrung']) {
      assert.deepEqual([r[k].status, r[k].body.status, r[k].body.why], [409, 'refused', 'halls'], k);
      assert.equal(r[k].body.text, 'That belongs to the hall.', k);
    }

    assert.deepEqual([r.hallNoteSilenced.status, r.hallNoteSilenced.code], [403, 'groddle_chat_silenced']);
    assert.equal(r.hallNoteAllowed.status, 201);
  });

  it('H1 (HallLibrary): symmetric book ledger accounting, never calls Ledger::refund, and rate-limits shelve/take', () => {
    assert.deepEqual([r.libShelveShort.status, r.libShelveShort.body.why], [409, 'short']);
    assert.equal(r.libShelveAda.body.status, 'shelved');
    assert.equal(r.libAdaBooksAfterShelve, 1, 'shelving deducts 1 book from shelver ledger');
    assert.equal(r.libAdaBudgetAfterShelve, 0);

    assert.equal(r.libTakeBea.body.status, 'taken');
    assert.equal(r.libBeaBooksAfterTake, 1, 'taking credits +1 book item to taker ledger');
    assert.equal(r.libBeaBudgetAfterTake, 0, 'taking NEVER refills earning budget');
    assert.equal(r.libTakeBeaAgain.body.status, 'taken');
    assert.equal(r.libBeaBooksAfterRetry, 1, 'idempotent retry never double-credits book');

    assert.ok(r.libShelveThrottle && r.libShelveThrottle.res.status === 429 && r.libShelveThrottle.res.code === 'groddle_hall_book_busy');
    assert.ok(r.libTakeThrottle && r.libTakeThrottle.res.status === 429 && r.libTakeThrottle.res.code === 'groddle_hall_book_busy');

    const src = readFileSync(join(SITE_DIR, 'src/HallLibrary.php'), 'utf8');
    assert.doesNotMatch(src, /->refund\(/, 'HallLibrary must never call Ledger::refund()');
  });

  it('H8 + M4 (ChatHistory): calls realtime before DB commit, enforces PHP throttle, caps revisions at 50, and blocks deleted-parent replies', () => {
    assert.deepEqual([r.chatEditSlowDown.status, r.chatEditSlowDown.code], [429, 'groddle_chat_slow']);
    assert.deepEqual([r.chatEditSilencedRt.status, r.chatEditSilencedRt.code], [403, 'groddle_chat_silenced']);
    assert.deepEqual([r.chatEditBannedRt.status, r.chatEditBannedRt.code], [403, 'groddle_suspended']);
    assert.deepEqual(r.chatLineAfterRefusals, { text: 'hello world', revs: 0 }, 'realtime refusals must not mutate MySQL');

    assert.equal(r.chatEditOk.body.live, true);
    assert.deepEqual(r.chatLineAfterOk, { text: 'edited ok', revs: 1 });
    assert.equal(r.chatEditOfflineFallback.status, 200);
    assert.equal(r.chatEditOfflineFallback.body.live, false, 'falls back to DB-only only when realtime is unreachable');

    assert.deepEqual([r.chatEditDeletedParent.status, r.chatEditDeletedParent.code], [404, 'groddle_chat_no_line']);
    assert.deepEqual([r.chatRevsDeletedParent.status, r.chatRevsDeletedParent.code], [404, 'groddle_chat_no_line']);
    assert.equal(r.chatRevsActiveParent.status, 200);

    assert.deepEqual([r.chatEditRevCap.status, r.chatEditRevCap.code], [409, 'groddle_chat_edit_limit']);
    assert.equal(r.chatRevCapCount, 50);
    assert.ok(r.chatEditThrottle && r.chatEditThrottle.res.status === 429 && r.chatEditThrottle.res.code === 'groddle_chat_slow');

    assert.deepEqual([r.imEditSlowDown.status, r.imEditSlowDown.code], [429, 'groddle_chat_slow']);
    assert.deepEqual([r.imEditRestrictedRt.status, r.imEditRestrictedRt.code], [403, 'groddle_im_restricted']);
    assert.deepEqual(r.imLineAfterRefusals, { text: 'im hello', revs: 0 }, 'realtime IM refusals must not mutate MySQL');
    assert.deepEqual([r.imEditRevCap.status, r.imEditRevCap.code], [409, 'groddle_chat_edit_limit']);
    assert.ok(r.imEditThrottle && r.imEditThrottle.res.status === 429 && r.imEditThrottle.res.code === 'groddle_chat_slow');
  });

  it('M5 (Books): blocks non-members from reading/publishing shelved hall books and refuses removed books in publish()', () => {
    assert.deepEqual([r.booksShelvedOutsiderRead.status, r.booksShelvedOutsiderRead.code], [403, 'groddle_hall_not_member']);
    assert.deepEqual([r.booksShelvedOutsiderPublish.status, r.booksShelvedOutsiderPublish.code], [403, 'groddle_hall_not_member']);
    assert.equal(r.booksShelvedMemberRead.status, 200);
    assert.equal(r.booksShelvedMemberPublish.status, 200);
    assert.deepEqual([r.booksRemovedPublish.status, r.booksRemovedPublish.code], [404, 'groddle_book_missing']);
    assert.deepEqual([r.booksRemovedIdempotentPublish.status, r.booksRemovedIdempotentPublish.code], [404, 'groddle_book_missing']);
  });

  it('M3 + L3 (HostEvents): enforces silence in create/invite and wraps create/cancel/serviceStatus in FOR UPDATE transactions', () => {
    assert.deepEqual([r.eventCreateSilenced.status, r.eventCreateSilenced.code], [403, 'groddle_chat_silenced']);
    assert.deepEqual([r.eventInviteSilenced.status, r.eventInviteSilenced.code], [403, 'groddle_chat_silenced']);
    assert.equal(r.eventCreate1.status, 200);
    assert.deepEqual([r.eventCreateSecond.status, r.eventCreateSecond.code], [409, 'groddle_event_busy']);
    assert.equal(r.eventRunningStatus.body.status, 'ok');
    assert.deepEqual([r.eventCancelRunning.status, r.eventCancelRunning.code], [409, 'groddle_event_started']);
    assert.equal(r.eventCancelOk.body.status, 'cancelled');
    assert.equal(r.eventLateRunning.body.status, 'ok');
    assert.equal(r.eventStatusAfterLateRunning, 'cancelled', 'late serviceStatus(running) must not overwrite cancelled');

    const src = readFileSync(join(SITE_DIR, 'src/HostEvents.php'), 'utf8');
    assert.match(src, /Ledger::atomically/);
    assert.match(src, /FOR UPDATE/);
  });

  it('L4 (Moderation): requires bounded hours on token bans and blocks deleting un-ingested or admin lines before mutation', () => {
    assert.deepEqual([r.modTokenBanNoHours.status, r.modTokenBanNoHours.code], [400, 'groddle_mod_hours']);
    assert.deepEqual([r.modTokenBanZeroHours.status, r.modTokenBanZeroHours.code], [400, 'groddle_mod_hours']);
    assert.equal(r.modTokenBan24Hours.status, 200);
    assert.equal(r.modAdminBanNoHours.status, 200);

    assert.deepEqual([r.modDelUningested.status, r.modDelUningested.code], [404, 'groddle_chat_no_line']);
    assert.equal(r.modDelUningestedSent, 0, 'un-ingested line must never trigger chat_delete mutation');
    assert.deepEqual([r.modDelAdminLine.status, r.modDelAdminLine.code], [409, 'groddle_mod_admin']);
    assert.equal(r.modDelAdminLineSent, 0, 'admin line must never trigger chat_delete mutation');
    assert.equal(r.modDelPlayerLine.status, 200);
    assert.equal(r.modDelPlayerLineSent, 1);
  });
});
