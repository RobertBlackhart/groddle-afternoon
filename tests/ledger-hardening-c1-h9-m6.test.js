/**
 * Batch 1 + Batch 2 ledger-core hardening tests:
 * - C1: Shrine emblem daily cap (EMBLEM_DAILY), no emblem/icon loss -> budget arbitrage, and
 *       honest Giant Icon crafting (11 emblems -> 1 icon, including emblem_ti -> icon_tii).
 * - H9: LedgerMath::remove() strips clamped items from ALL 10 feature containers counted by
 *       LedgerMath::holdings() (gifts.boxes, moving-box.boxes, craftybot.queue, garden-gnome.placed,
 *       giant-icons.placed, home-street-mp.poles, seasons.placed, cubimal-race.out,
 *       cubimal-battle.out, funpickle.out).
 * - M6: ButlerGifts::adoptFor() rejects creditOnly and dayCap > 0 items while still adopting
 *       ordinary tradeable gifts.
 *
 * Run: GRODDLE_SITE_DIR=<site> node --test tests/ledger-hardening-c1-h9-m6.test.js
 */
import assert from 'node:assert/strict';
import { describe, it, before } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { SITE_DIR, skipWithoutSite } from '../tools/repos.mjs';
import { HAS_PHP, PHP, phpSkip } from './php.js';

const skipPhp = skipWithoutSite || !HAS_PHP;
const engineDir = process.env.MINN_ENGINE_DIR || join(homedir(), 'Cove/Sites/minn-engine.localhost/public/minn');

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

const db = mysql();
const reachable = db && HAS_PHP && spawnSync(PHP, ['-r', 'mysqli_report(MYSQLI_REPORT_OFF); $m = @new mysqli($argv[1], $argv[2], $argv[3]); exit($m->connect_errno ? 1 : 0);', db.host, db.user, db.pass]).status === 0;
const skipDb = skipWithoutSite
  || phpSkip('mysqli')
  || (!existsSync(join(engineDir, 'src/Minn/Autoloader.php')) && 'Minn Engine not found (set MINN_ENGINE_DIR)')
  || (!reachable && 'no MariaDB to make a throwaway database on (set GRODDLE_TEST_MYSQL)');

function php(op, args) {
  const code = `
    foreach (['Economy', 'LedgerMath'] as $c) require ${JSON.stringify(SITE_DIR)} . "/src/$c.php";
    use Groddle\\Minn\\{Economy, LedgerMath};
    $in = json_decode(stream_get_contents(STDIN), true);
    $e = Economy::shared();
    $a = $in['args'];
    $out = match ($in['op']) {
      'check' => LedgerMath::check($a[0], $a[1], [], $a[2], (float) $a[3], 50000.0, $e, null, fn (): int => 0, 1765000000),
      'holdings' => LedgerMath::holdings($a[0], $e),
      'remove' => LedgerMath::remove($a[0], $a[1]),
      'roundtrip' => (static function () use ($a, $e) {
        $c = LedgerMath::check($a[0], $a[1], [], $a[2], (float) $a[3], 50000.0, $e, null, fn (): int => 0, 1765000000);
        $cleaned = LedgerMath::remove($a[2], $c['reconciled']['clamped']);
        return [
          'clamped' => $c['reconciled']['clamped'],
          'after' => $c['after'],
          'cleaned' => $cleaned,
          'holdingsAfter' => LedgerMath::holdings($cleaned, $e),
        ];
      })(),
    };
    echo json_encode($out);`;
  const raw = execFileSync(PHP, ['-r', code], { input: JSON.stringify({ op, args }) });
  return JSON.parse(String(raw), (k, v) => (Array.isArray(v) && !v.length && ['items', 'made', 'runs', 'capped', 'detail', 'held', 'built', 'spent'].includes(k) ? {} : v));
}

const EMBLEM_DAILY = skipPhp ? 0 : Number(/const EMBLEM_DAILY = (\d+);/.exec(readFileSync(join(SITE_DIR, 'src/LedgerMath.php'), 'utf8'))?.[1]);
const counts = (items = {}, currants = 0) => ({ items, currants });
const baseCredited = (extra = {}) => ({
  base: { base: 1 },
  level: { level: 5 },
  mark: { base: 1, base905: 1, ...(extra.mark || {}) },
  ...(extra.markday ? { markday: extra.markday } : {}),
  builtn: { base: 1, ...(extra.builtn || {}) },
});

function save({ inv = {}, currants = 0, emblems = {}, features = {}, dropped = null } = {}) {
  const entries = {
    playerState: JSON.stringify({
      version: 7,
      inventory: inv,
      player: { currants, xp: 5000, level: 5 },
      systems: {
        quests: { completed: [] },
        achievements: { unlocked: [] },
        shrines: { emblems, favor: {}, donations: 0 },
        features,
      },
    }),
  };
  if (dropped !== null) entries.droppedItems = JSON.stringify(dropped);
  return entries;
}

describe('C1: Shrine emblem cap, zero emblem->currant arbitrage, and honest Giant Icon crafting', { skip: skipPhp }, () => {
  const ALL_GIANTS = ['alph', 'cosma', 'friendly', 'grendaline', 'humbaba', 'lem', 'mab', 'pot', 'spriggan', 'ti', 'zille'];

  it('caps forged shrine emblem minting at EMBLEM_DAILY and clamps the rest (cannot mint 1,000,000 emblems)', () => {
    const r = php('check', [counts(), baseCredited(), save({ inv: { emblem_lem: 1000000 }, emblems: { lem: 1000000 } }), 0]);
    assert.equal(r.after.items.emblem_lem, EMBLEM_DAILY);
    assert.equal(r.reconciled.clamped.items.emblem_lem, 1000000 - EMBLEM_DAILY);
    assert.deepEqual(r.held.items, {});
    // A second write on the same UTC day cannot mint any more emblems with 0 budget.
    const nextCredited = baseCredited({ mark: { 'emblem:lem': 1000000 }, markday: { emblem: EMBLEM_DAILY } });
    const r2 = php('check', [r.after, nextCredited, save({ inv: { emblem_lem: EMBLEM_DAILY, emblem_alph: 5 }, emblems: { lem: 1000000, alph: 5 } }), 0]);
    assert.equal(r2.after.items.emblem_alph, undefined);
    assert.equal(r2.reconciled.clamped.items.emblem_alph, 5);
  });

  it('honest player claiming 1 emblem from every one of the 11 Giants in a day succeeds with 0 budget', () => {
    const inv = Object.fromEntries(ALL_GIANTS.map((g) => [`emblem_${g}`, 1]));
    const emblems = Object.fromEntries(ALL_GIANTS.map((g) => [g, 1]));
    const r = php('check', [counts(), baseCredited(), save({ inv, emblems }), 0]);
    assert.deepEqual(r.reconciled.clamped, counts());
    assert.deepEqual(r.after.items, inv);
  });

  it('blocks 1:1 emblem-to-currant and emblem-to-item arbitrage (emblem losses never refill $budget)', () => {
    // Player holds 10 emblem_lem in ledger, budget = 0. Deletes all 10 and tries to mint 10,000 currants + 200 apples.
    const r = php('check', [counts({ emblem_lem: 10 }), baseCredited(), save({ inv: { apple: 200 }, currants: 10000 }), 0]);
    assert.deepEqual(r.after, counts(), 'emblem losses stand, currants and apples are NOT funded');
    assert.deepEqual(r.reconciled.clamped, counts({ apple: 200 }, 10000));
    assert.equal(r.reconciled.budget, 0);
  });

  it('blocks icon-to-currant arbitrage and emblem-to-machine-part laundering', () => {
    // Deleting icon_alph must not generate 1,000 currants.
    const r1 = php('check', [counts({ icon_alph: 1 }), baseCredited(), save({ currants: 1000 }), 0]);
    assert.deepEqual(r1.reconciled.clamped, counts({}, 1000));
    assert.equal(r1.after.currants, 0);
    // Deleting 10 emblem_lem must not fund bankPaidMachineParts() for a forged metalmaker.
    const r2 = php('check', [counts({ emblem_lem: 10 }), baseCredited(), save({ inv: { metalmaker: 1 } }), 0]);
    const builtRows = r2.rows.filter(([kind]) => kind === 'built');
    assert.deepEqual(builtRows, [], 'emblem losses must not inflate itemUnspent to bank machine parts');
  });

  it('honest Giant Icon crafting (11 emblems -> 1 icon) still works at 0 budget, including emblem_ti -> icon_tii', () => {
    const rAlph = php('check', [counts({ emblem_alph: 11 }), baseCredited(), save({ inv: { icon_alph: 1 } }), 0]);
    assert.deepEqual(rAlph.reconciled.clamped, counts());
    assert.deepEqual(rAlph.after.items, { icon_alph: 1 });
    assert.deepEqual(rAlph.reconciled.made, { icon_alph: 1 });

    const rTii = php('check', [counts({ emblem_ti: 11 }), baseCredited(), save({ inv: { icon_tii: 1 } }), 0]);
    assert.deepEqual(rTii.reconciled.clamped, counts());
    assert.deepEqual(rTii.after.items, { icon_tii: 1 });
    assert.deepEqual(rTii.reconciled.made, { icon_tii: 1 });

    // Only 10 emblems -> NOT enough for an icon, and cannot fund it via $budget.
    const rShort = php('check', [counts({ emblem_alph: 10 }), baseCredited(), save({ inv: { icon_alph: 1 } }), 0]);
    assert.deepEqual(rShort.reconciled.clamped, counts({ icon_alph: 1 }));
    assert.deepEqual(rShort.after.items, {});

    // 11 emblems -> 1 icon PLUS forged 10,000 currants in same write: icon stands, currants clamped.
    const rMixed = php('check', [counts({ emblem_alph: 11 }), baseCredited(), save({ inv: { icon_alph: 1 }, currants: 10000 }), 0]);
    assert.deepEqual(rMixed.after, counts({ icon_alph: 1 }, 0));
    assert.deepEqual(rMixed.reconciled.clamped, counts({}, 10000));
  });
});

describe('H9: LedgerMath::remove() strips clamped items from all 10 feature containers counted by holdings()', { skip: skipPhp }, () => {
  it('1. gifts.boxes: strips clamped wrapped items and clamped bag_gift_box (spilling honest items & cleaning dropped pointer)', () => {
    // Forged wrapped items + forged bag_gift_box with 0 ledger.
    const entries = save({
      features: {
        gifts: {
          boxes: [
            { id: 'gb-1', items: [{ c: 'apple', n: 50 }, { c: 'cherry', n: 20 }] },
          ],
        },
      },
      dropped: {
        streets: {
          POL_1: [{ id: 'd1', classTsid: 'bag_gift_box_wrapped', count: 1, tags: [{ gift: { id: 'gb-1' } }] }],
        },
      },
    });
    const rt = php('roundtrip', [counts({ cherry: 20 }), baseCredited(), entries, 0]);
    assert.deepEqual(rt.clamped, counts({ apple: 50, bag_gift_box: 1 }));
    assert.deepEqual(rt.holdingsAfter, counts({ cherry: 20 }), 'honest cherry spilled to pack; forged apple & gift box stripped');
    const st = JSON.parse(rt.cleaned.playerState);
    assert.equal(st.inventory.cherry, 20);
    assert.deepEqual(st.systems.features.gifts.boxes, []);
    assert.deepEqual(JSON.parse(rt.cleaned.droppedItems).streets.POL_1, []);
  });

  it('2. moving-box.boxes: strips clamped stacks, nested bag contents, furniture map, and standalone wrapped gift box', () => {
    const entries = save({
      features: {
        'moving-box': {
          boxes: [
            {
              items: [
                { classTsid: 'apple', count: 40 },
                { classTsid: 'bag_generic', count: 1, contents: [{ classTsid: 'plank', count: 30 }, { classTsid: 'cherry', count: 5 }] },
                { classTsid: 'bag_gift_box_wrapped', count: 1, contents: [{ classTsid: 'tomato', count: 10 }] },
              ],
              furniture: { furniture_chair: 2, furniture_table: 1 },
            },
          ],
        },
      },
    });
    // Ledger holds only 5 cherries and 1 furniture_table.
    const rt = php('roundtrip', [counts({ cherry: 5, furniture_table: 1 }), baseCredited(), entries, 0]);
    assert.deepEqual(rt.holdingsAfter, counts({ cherry: 5, furniture_table: 1 }));
    assert.equal(rt.clamped.items.apple, 40);
    assert.equal(rt.clamped.items.plank, 30);
    assert.equal(rt.clamped.items.bag_generic, 1);
    assert.equal(rt.clamped.items.bag_gift_box, 1);
    assert.equal(rt.clamped.items.tomato, 10);
    assert.equal(rt.clamped.items.furniture_chair, 2);
  });

  it('3. craftybot.queue[*].holder.{general,complete}: strips clamped items (including empty {} tsid), preserves tsid-backed tools', () => {
    const entries = save({
      inv: { pick: 1 },
      features: {
        craftybot: {
          version: 1,
          owned: true,
          queue: [
            {
              item: 'crystallizer',
              count: 1,
              holder: {
                general: {
                  molybdenum: { count: 25 },
                  apple: { count: 10, tsid: {} },
                  pick: { count: 1, tsid: { pick: 1 } },
                },
                complete: {
                  crystallizer: { count: 2 },
                },
              },
            },
          ],
        },
      },
    });
    const rt = php('roundtrip', [counts({ pick: 1, molybdenum: 5 }), baseCredited(), entries, 0]);
    assert.deepEqual(rt.clamped, counts({ apple: 10, crystallizer: 2, molybdenum: 20 }));
    assert.deepEqual(rt.holdingsAfter, counts({ molybdenum: 5, pick: 1 }));
    const q0 = JSON.parse(rt.cleaned.playerState).systems.features.craftybot.queue[0];
    assert.equal(q0.holder.general.molybdenum.count, 5);
    assert.equal(q0.holder.general.apple, undefined);
    assert.equal(q0.holder.general.pick.count, 1, 'tsid-backed tool entry stays untouched');
    assert.deepEqual(q0.holder.complete, {});
  });

  it('4. garden-gnome.placed: strips clamped npc_garden_gnome rows', () => {
    const entries = save({
      features: {
        'garden-gnome': {
          placed: [
            { id: 'g1', place: 'street', x: 40, phrases: [] },
            { id: 'g2', place: 'house', x: 80, phrases: [] },
          ],
        },
      },
    });
    const rt = php('roundtrip', [counts({ npc_garden_gnome: 1 }), baseCredited(), entries, 0]);
    assert.deepEqual(rt.clamped, counts({ npc_garden_gnome: 1 }));
    assert.deepEqual(rt.holdingsAfter, counts({ npc_garden_gnome: 1 }));
    assert.equal(JSON.parse(rt.cleaned.playerState).systems.features['garden-gnome'].placed.length, 1);
  });

  it('5. giant-icons.placed: strips clamped placed Giant Icons per street', () => {
    const entries = save({
      features: {
        'giant-icons': {
          version: 2,
          placed: {
            LA5101HF7F429V5: [
              { id: 'i1', giant: 'alph', x: 100, y: 0 },
              { id: 'i2', giant: 'tii', x: 200, y: 0 },
            ],
            LA5101HF7F429V6: [
              { id: 'i3', giant: 'alph', x: 300, y: 0 },
            ],
          },
        },
      },
    });
    const rt = php('roundtrip', [counts({ icon_alph: 1 }), baseCredited(), entries, 0]);
    assert.deepEqual(rt.clamped, counts({ icon_alph: 1, icon_tii: 1 }));
    assert.deepEqual(rt.holdingsAfter, counts({ icon_alph: 1 }));
  });

  it('6. home-street-mp.poles: strips clamped note and note_pole (spilling honest note to pack)', () => {
    const entries = save({
      features: {
        'home-street-mp': {
          poles: [
            { id: 1, room: 'street', rx: 10, cfg: {}, note: { title: 'Honest' } },
            { id: 2, room: 'house', rx: 20, cfg: {}, note: { title: 'Forged' } },
          ],
        },
      },
    });
    // Ledger holds 1 honest note and 0 note_poles: 1 note + 2 note_poles clamped; honest note spills to pack.
    const rt = php('roundtrip', [counts({ note: 1 }), baseCredited(), entries, 0]);
    assert.deepEqual(rt.clamped, counts({ note: 1, note_pole: 2 }));
    assert.deepEqual(rt.holdingsAfter, counts({ note: 1 }));
    const st = JSON.parse(rt.cleaned.playerState);
    assert.deepEqual(st.systems.features['home-street-mp'].poles, []);
    assert.equal(st.inventory.note, 1);
  });

  it('7. seasons.placed: strips clamped seasonal placed items', () => {
    const entries = save({
      features: {
        seasons: {
          placed: [
            { cls: 'pumpkin_lit_2', tsid: 'home', x: 100 },
            { cls: 'pumpkin_lit_2', tsid: 'home', x: 200 },
          ],
        },
      },
    });
    const rt = php('roundtrip', [counts(), baseCredited(), entries, 0]);
    assert.deepEqual(rt.clamped, counts({ pumpkin_lit_2: 2 }));
    assert.deepEqual(rt.holdingsAfter, counts());
    assert.deepEqual(JSON.parse(rt.cleaned.playerState).systems.features.seasons.placed, []);
  });

  it('8. cubimal-race.out: strips clamped racing cubimals and keeps outNames/outTags aligned', () => {
    const entries = save({
      features: {
        'cubimal-race': {
          version: 2,
          out: ['npc_cubimal_gnome', 'npc_cubimal_chick'],
          outNames: ['Forged', 'Honest'],
          outTags: [{ name: 'Forged' }, { name: 'Honest' }],
        },
      },
    });
    const rt = php('roundtrip', [counts({ npc_cubimal_chick: 1 }), baseCredited(), entries, 0]);
    assert.deepEqual(rt.clamped, counts({ npc_cubimal_gnome: 1 }));
    assert.deepEqual(rt.holdingsAfter, counts({ npc_cubimal_chick: 1 }));
    const race = JSON.parse(rt.cleaned.playerState).systems.features['cubimal-race'];
    assert.deepEqual(race.out, ['npc_cubimal_chick']);
    assert.deepEqual(race.outNames, ['Honest']);
    assert.deepEqual(race.outTags, [{ name: 'Honest' }]);
  });

  it('9. cubimal-battle.out: strips clamped battling cubimal', () => {
    const entries = save({
      features: {
        'cubimal-battle': {
          version: 1,
          out: { c: 'npc_cubimal_chick', tag: null },
        },
      },
    });
    const rt = php('roundtrip', [counts(), baseCredited(), entries, 0]);
    assert.deepEqual(rt.clamped, counts({ npc_cubimal_chick: 1 }));
    assert.deepEqual(rt.holdingsAfter, counts());
    assert.equal(JSON.parse(rt.cleaned.playerState).systems.features['cubimal-battle'].out, null);
  });

  it('10. funpickle.out: strips forged funpickle.out AND prevents inventory+out shadow-copy resurrection', () => {
    // Pure funpickle.out = true with 0 in inventory.
    const entries1 = save({ features: { funpickle: { found: true, out: true } } });
    const rt1 = php('roundtrip', [counts(), baseCredited(), entries1, 0]);
    assert.deepEqual(rt1.clamped, counts({ special_item_that_only_beta_testers_get: 1 }));
    assert.deepEqual(rt1.holdingsAfter, counts());
    assert.equal(JSON.parse(rt1.cleaned.playerState).systems.features.funpickle.out, false);

    // Shadow-copy attack: BOTH inventory = 1 AND funpickle.out = true when ledger holds 0!
    const entries2 = save({
      inv: { special_item_that_only_beta_testers_get: 1 },
      features: { funpickle: { found: true, out: true } },
    });
    const rt2 = php('roundtrip', [counts(), baseCredited(), entries2, 0]);
    assert.deepEqual(rt2.clamped, counts({ special_item_that_only_beta_testers_get: 1 }));
    assert.deepEqual(rt2.holdingsAfter, counts(), 'funpickle.out must not resurrect clamped inventory Funpickle');
    assert.equal(JSON.parse(rt2.cleaned.playerState).systems.features.funpickle.out, false);
  });
});

describe('M6: ButlerGifts::adoptFor() rejects creditOnly and dayCap > 0 items on MariaDB', { skip: skipDb }, () => {
  let r;
  before(() => {
    const phpScript = `
      define('ABSPATH', sys_get_temp_dir() . '/');
      define('MINN_ENGINE_DIR', $argv[1]);
      require $argv[1] . '/src/Minn/Autoloader.php';
      Minn\\Autoloader::register();
      spl_autoload_register(static function (string $class) use ($argv): void {
        $prefix = 'Groddle\\\\Minn\\\\';
        if (str_starts_with($class, $prefix) && is_file($file = $argv[2] . '/src/' . substr($class, strlen($prefix)) . '.php')) {
          require $file;
        }
      });
      mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
      use Groddle\\Minn\\{ButlerGifts, Economy, Ledger, MultiplayerSave};
      use Minn\\Auth\\Capabilities;
      use Minn\\Content\\{Reader, Site};
      use Minn\\Db;
      use Minn\\Extension\\Seams;
      use Minn\\Http\\{Method, Request};

      const PREFIX = 'wp_';
      $name = 'test_groddle_m6_' . bin2hex(random_bytes(4));
      $root = new mysqli($argv[3], $argv[4], $argv[5]);
      $root->set_charset('utf8mb4');
      $root->query("CREATE DATABASE \`{$name}\`");
      $out = ['db' => $name];
      try {
        $conn = new mysqli($argv[3], $argv[4], $argv[5], $name);
        $conn->set_charset('utf8mb4');
        $manifest = json_decode((string) file_get_contents($argv[2] . '/minn.json'), true);
        foreach ($manifest['tables'] as $t => $cols) {
          $conn->query('CREATE TABLE ' . PREFIX . $t . ' (' . implode(', ', $cols) . ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
        }
        $conn->query('CREATE TABLE ' . PREFIX . "options (option_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, option_name varchar(191) NOT NULL DEFAULT '', option_value longtext NOT NULL, autoload varchar(20) NOT NULL DEFAULT 'yes', PRIMARY KEY (option_id), UNIQUE KEY option_name (option_name)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $conn->query('CREATE TABLE ' . PREFIX . 'usermeta (umeta_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_id bigint(20) unsigned NOT NULL DEFAULT 0, meta_key varchar(255) DEFAULT NULL, meta_value longtext, PRIMARY KEY (umeta_id), KEY user_id (user_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
        $conn->query('CREATE TABLE ' . PREFIX . "users (ID bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_login varchar(60) NOT NULL DEFAULT '', user_pass varchar(255) NOT NULL DEFAULT '', user_nicename varchar(50) NOT NULL DEFAULT '', user_email varchar(100) NOT NULL DEFAULT '', user_url varchar(100) NOT NULL DEFAULT '', user_registered datetime NOT NULL, user_activation_key varchar(255) NOT NULL DEFAULT '', user_status int(11) NOT NULL DEFAULT 0, display_name varchar(250) NOT NULL DEFAULT '', PRIMARY KEY (ID)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $db = new Db($conn, PREFIX);
        $site = new Site($db);
        $site->setOption('home', 'https://groddle.test');
        $now = time();
        $ledger = new Ledger($db, Economy::shared(), Ledger::RATE, Ledger::CAPACITY);
        $caps = Capabilities::fromDb($db);
        $tryAdopt = static function (int $uid, string $cls, int $cnt) use ($db, $site, $caps, $ledger, $now): array {
          $state = [
            'inventory' => (object) [],
            'player' => ['currants' => 0],
            'systems' => ['features' => ['butler' => ['owned' => true, 'gift' => ['classTsid' => $cls, 'count' => $cnt]]]],
          ];
          $db->execute('REPLACE INTO ' . $db->table(MultiplayerSave::TABLE) . ' (user_id, data, version, updated_at) VALUES (?, ?, 1, ?)',
            [$uid, json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => json_encode($state)]]), gmdate('Y-m-d H:i:s', $now)]);
          Ledger::atomically($db, fn () => $ledger->lock($uid, $now));
          $db->execute('UPDATE ' . $db->table(Ledger::TABLE) . ' SET budget = 50000, budget_at = ? WHERE user_id = ?', [$now, $uid]);
          $req = new Request(Method::Post, '/groddle/v1/butler/stock/adopt', [], [], [], '{}', true, 'groddle.test');
          $seams = new Seams($db, $site, $req, Reader::forUser($uid, $caps, '', 'tok-' . $uid));
          $res = (new ButlerGifts($seams))->adopt($req);
          $stockRow = $db->row('SELECT class_tsid, count FROM ' . $db->table(ButlerGifts::STOCK) . ' WHERE owner_id = ?', [$uid]);
          return [
            'http' => $res->status,
            'body' => json_decode($res->body, true),
            'stock' => $stockRow,
            'budget' => (float) $ledger->peek($uid)['budget'],
          ];
        };
        // 1. creditOnly class -> refused (409, why: type), 0 stock row, 0 budget spent.
        $out['creditOnly'] = $tryAdopt(21, 'fuelmaker_engine', 1);
        // 2. capped class (dayCap > 0) -> refused (409, why: type).
        $out['capped'] = $tryAdopt(22, 'artifact_butterfly_hair_clip_piece1', 1);
        // 3. dcap class (dayCap > 0) -> refused (409, why: type).
        $out['dcap'] = $tryAdopt(23, 'gameshow_ticket', 1);
        // 4. ordinary tradeable class -> adopted (200), stock created, budget charged.
        $out['ordinary'] = $tryAdopt(24, 'apple', 5);
      } catch (Throwable $e) {
        $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine();
      } finally {
        $root->query("DROP DATABASE IF EXISTS \`{$name}\`");
        $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
      }
      echo json_encode($out);
    `;
    r = JSON.parse(String(execFileSync(PHP, ['-r', phpScript, engineDir, SITE_DIR, db.host, db.user, db.pass], { timeout: 90000 })));
  });

  it('ran cleanly on throwaway database and dropped it', () => {
    assert.equal(r.error, undefined, r.error);
    assert.equal(r.dropped, true);
  });

  it('refuses creditOnly items (fuelmaker_engine) with 409 why=type and charges 0 budget', () => {
    assert.equal(r.creditOnly.http, 409);
    assert.deepEqual(r.creditOnly.body, { status: 'refused', why: 'type' });
    assert.equal(r.creditOnly.stock, null);
    assert.equal(r.creditOnly.budget, 50000);
  });

  it('refuses capped items (artifact_butterfly_hair_clip_piece1) with 409 why=type and charges 0 budget', () => {
    assert.equal(r.capped.http, 409);
    assert.deepEqual(r.capped.body, { status: 'refused', why: 'type' });
    assert.equal(r.capped.stock, null);
    assert.equal(r.capped.budget, 50000);
  });

  it('refuses dcap items (gameshow_ticket) with 409 why=type and charges 0 budget', () => {
    assert.equal(r.dcap.http, 409);
    assert.deepEqual(r.dcap.body, { status: 'refused', why: 'type' });
    assert.equal(r.dcap.stock, null);
    assert.equal(r.dcap.budget, 50000);
  });

  it('still adopts ordinary tradeable gifts (apple x5) and charges earning budget', () => {
    assert.equal(r.ordinary.http, 200);
    assert.deepEqual(r.ordinary.body, { status: 'adopted', gift: { c: 'apple', n: 5 } });
    assert.equal(r.ordinary.stock.class_tsid, 'apple');
    assert.equal(Number(r.ordinary.stock.count), 5);
    assert.ok(r.ordinary.budget < 50000, 'budget was charged for adopted apples');
  });
});
