/**
 * Floor 1 closes with the next update (Austin 2026-12-12: "no hotfix; floor 1 closes with the next update. If
 * anyone buys a floor 1 apartment on live before then, they get moved up"). The site's one-time move
 * (groddle-afternoon-site src/SoonMove.php, run at deploy by bin/apartment-soon-move.php) takes each apartment
 * on a floor kept for something new (its street JSON's quarter.soon) to the same door on the next floor up that
 * has it free, else the lowest free door on the lowest floor above, keeps everything else about it, writes an op
 * and a letter, and changes nothing the second time.
 *
 * - the plan, pure (SoonMove::plan through php -r, the places from this repo's street JSON)
 * - the move on a throwaway database (tests/fixtures/quarter/soon-move.php)
 *
 * Run: GRODDLE_SITE_DIR=<site checkout> node --test tests/apartment-soon-move.test.js
 */
import assert from 'node:assert/strict';
import { describe, it, before } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { GAME_DIR, SITE_DIR, skipWithoutSite } from '../tools/repos.mjs';
import { HAS_PHP, PHP, phpSkip } from './php.js';

const PUB = join(GAME_DIR, 'public');
const skip = skipWithoutSite || phpSkip();
const SD1 = 'GNV6EBBIS2V2JB8';
const SD2 = 'GNV6ECKIS2V26JU';
const SD3 = 'GNV6EDVIS2V2SFD';
const SD4 = 'GNV6EEAJS2V26B2';
const WORDS = (door) => `Floor 1 of Sabudana Drama Towers is closing for something new, so your apartment has moved to door ${door}, with everything in it.`;

/** SoonMove::plan over the game's own places and the given rows. */
const plan = (rows) => JSON.parse(execFileSync(PHP, ['-r', `foreach (["WordFilter", "Quarter", "HouseArt", "HomesMap", "SoonMove"] as $c) require ${JSON.stringify(SITE_DIR)} . "/src/$c.php";
  $places = Groddle\\Minn\\HomesMap::placesAt(${JSON.stringify(PUB)});
  echo json_encode(Groddle\\Minn\\SoonMove::plan($places["areas"], json_decode(${JSON.stringify(JSON.stringify(rows))}, true)));`]).toString());
const row = (street, lot, user_id) => ({ street, lot, user_id });
const moves = (p) => p.map((m) => [m.user, `${m.from.street}:${m.from.lot}`, m.to ? `${m.to.street}:${m.to.lot}` : null]);

describe('the move up from a floor kept for something new: the plan (SoonMove::plan)', { skip }, () => {
  it('the same door on the next floor up: 110 to 210', () => {
    assert.deepEqual(moves(plan([row(SD1, 110, 7)])), [[7, `${SD1}:110`, `${SD2}:210`]]);
    assert.equal(plan([row(SD1, 110, 7)])[0].to.floor, 'Floor 2');
  });

  it('a taken 210 sends them to 310; 210 and 310 taken, to 410', () => {
    assert.deepEqual(moves(plan([row(SD1, 110, 7), row(SD2, 210, 8)])), [[7, `${SD1}:110`, `${SD3}:310`]]);
    assert.deepEqual(moves(plan([row(SD1, 110, 7), row(SD2, 210, 8), row(SD3, 310, 9)])), [[7, `${SD1}:110`, `${SD4}:410`]]);
  });

  it('that door taken on every floor above: the lowest free door on the lowest floor above', () => {
    assert.deepEqual(moves(plan([row(SD1, 160, 7), row(SD2, 260, 8), row(SD3, 360, 9), row(SD4, 460, 10), row(SD2, 210, 11)])), [[7, `${SD1}:160`, `${SD2}:220`]]);
  });

  it('two on the floor never get the same door; nobody on it, no moves; other towers and Quarter lots untouched', () => {
    assert.deepEqual(moves(plan([row(SD1, 120, 7), row(SD1, 110, 8), row(SD2, 210, 9)])), [[8, `${SD1}:110`, `${SD3}:310`], [7, `${SD1}:120`, `${SD2}:220`]]);
    assert.deepEqual(plan([row(SD2, 210, 9), row('GDOBRLULU2V24DS', 110, 10), row('GQRMM1100BLOCK1', 1105, 11)]), []);
  });

  it('every door above taken: no door, and the plan says so (to null)', () => {
    const full = [];
    let id = 100;
    for (const [tsid, f] of [[SD2, 2], [SD3, 3], [SD4, 4]]) for (const n of [10, 20, 30, 40, 60, 70, 80, 90]) full.push(row(tsid, f * 100 + n, id++));
    assert.deepEqual(moves(plan([row(SD1, 110, 7), ...full])), [[7, `${SD1}:110`, null]]);
  });

  it('the letter: plain words, no em dash, under the mail limit; its mailbox title', () => {
    const php = (body) => JSON.parse(execFileSync(PHP, ['-r', `foreach (["SoonMove"] as $c) require ${JSON.stringify(SITE_DIR)} . "/src/$c.php"; use Groddle\\Minn\\SoonMove; ${body}`]).toString());
    assert.equal(php('echo json_encode(SoonMove::text("Floor 1", "Sabudana Drama Towers", 210));'), WORDS(210));
    assert.ok(WORDS(210).length <= 300);
    assert.doesNotMatch(WORDS(210), /—|\bI\b|\bwe\b/);
    assert.equal(php(`echo json_encode(SoonMove::subject(${JSON.stringify(WORDS(310))}));`), 'Your apartment has moved');
    assert.equal(php('echo json_encode(SoonMove::subject("Hello"));'), null);
    assert.match(readFileSync(join(SITE_DIR, 'src/LedgerMail.php'), 'utf8'), /SoonMove::subject\(\$text\)/, 'the mailbox titles it');
  });

  it('bin/apartment-soon-move.php: the plan unless "apply", in the pattern of the site\'s other one-time scripts', () => {
    const bin = readFileSync(join(SITE_DIR, 'bin/apartment-soon-move.php'), 'utf8');
    assert.match(bin, /wp eval-file wp-content\/themes\/groddle\/bin\/apartment-soon-move\.php +\(the plan, changes nothing\)/);
    assert.match(bin, /\$apply = in_array\('apply', \$args \?\? \[\], true\);/);
    assert.match(bin, /SoonMove::run\(\$rt->db, \$places, \$apply\)/);
  });
});

// —— On a throwaway database ——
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
const dbSkip = skip || (!existsSync(engineDir) ? 'no Minn engine' : !reachable ? 'no MariaDB' : false);

describe('the move on a throwaway database (bin/apartment-soon-move.php\'s SoonMove::run)', { skip: dbSkip }, () => {
  let r;
  before(() => {
    r = JSON.parse(execFileSync(PHP, [...phpArgs, join(GAME_DIR, 'tests/fixtures/quarter/soon-move.php'), engineDir, SITE_DIR, PUB, db.host, db.user, db.pass], { timeout: 60000 }).toString());
    assert.equal(r.error, undefined, r.error);
  });

  it('ran on its own database and dropped it', () => {
    assert.match(r.db, /^test_groddle_soonmove_[0-9a-f]{8}$/);
    assert.equal(r.dropped, true);
  });

  it('without apply: the plan, and nothing written', () => {
    assert.deepEqual(r.plan.soon, [SD1], 'it found the floor kept for something new in the built game');
    assert.deepEqual(r.plan.moves.map((m) => [m.user, m.from.lot, m.to.lot, m.moved, m.letter]), [[961, 110, 210, false, WORDS(210)], [962, 120, 320, false, WORDS(320)]]);
    assert.deepEqual(r.planWrote, { rows: true, ops: 0, mail: 0 });
  });

  it('a holder on floor 1 moves to floor 2 with everything: paid, claimed, name plaque, name, house, kind, key holder and save', () => {
    const ada = r.rows.find((x) => +x.user_id === 961);
    assert.deepEqual({ ...ada, user_id: +ada.user_id, lot: +ada.lot, paid: +ada.paid, show_name: +ada.show_name, home_house: +ada.home_house },
      { street: SD2, lot: 210, user_id: 961, claimed_at: '2026-12-12 08:00:00', show_name: 0, lot_name: 'Nook', paid: 1500, home_house: 1, kind: 'apartment' });
    assert.deepEqual(r.keys.map((k) => [+k.owner_id, +k.holder_id]), [[961, 962]], 'her key holder keeps the key (keys are by owner)');
    assert.equal(r.saveKept, true, 'her furniture and balcony are her save, by owner: untouched');
    assert.deepEqual(r.heldAda, { street: SD2, lot: 210 }, 'the site says her apartment is 210 now');
  });

  it('a taken 210 sends the next one to 310; a lot holder and floor 2 untouched; nobody left on floor 1', () => {
    const at = Object.fromEntries(r.rows.map((x) => [+x.user_id, `${x.street}:${x.lot}`]));
    assert.deepEqual(at, { 961: `${SD2}:210`, 962: `${SD3}:320`, 963: `${SD2}:220`, 964: 'GQRMM1100BLOCK1:1105' });
    assert.deepEqual(r.apply.moves.map((m) => [m.user, m.to.lot, m.moved]), [[961, 210, true], [962, 320, true]]);
  });

  it('one op and one letter from nobody per move, in plain words, titled in the mailbox', () => {
    assert.deepEqual(r.ops.map((o) => [o.op, +o.user_id, o.kind, o.street, +o.lot, +o.currants, o.at]), [
      [`soonmove-${SD1}-110-961`, 961, 'moved', SD2, 210, 0, '2026-12-13 09:00:00'],
      [`soonmove-${SD1}-120-962`, 962, 'moved', SD3, 320, 0, '2026-12-13 09:00:00'],
    ]);
    assert.deepEqual(r.letters.map((l) => [+l.from_id, +l.to_id, +l.deliver_to, l.text, l.class_tsid, +l.count, +l.currants, +l.postage, l.status, l.subject]), [
      [0, 961, 961, WORDS(210), '', 0, 0, 0, 'sent', 'Your apartment has moved'],
      [0, 962, 962, WORDS(320), '', 0, 0, 0, 'sent', 'Your apartment has moved'],
    ]);
  });

  it('a second run changes nothing', () => {
    assert.deepEqual(r.again.moves, []);
    assert.deepEqual(r.againWrote, { rows: true, ops: 2, mail: 2 });
  });
});
