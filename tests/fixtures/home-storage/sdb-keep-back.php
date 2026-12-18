<?php
/**
 * #1528 Keep back: runs the site repo's box ledger (groddle-afternoon-site src/LedgerBoxes.php and
 * src/BoxSellers.php) against a throwaway MariaDB database and prints what happened as JSON
 * (tests/sdb-keep-back-1528.test.js). The owner keeps some of a stack back; buyers see, find and
 * buy only the rest. The database is made here (test_groddle_keep_<hex>, from the site's minn.json
 * declarations) and dropped at the end; nothing else is touched.
 *
 *   php tests/fixtures/home-storage/sdb-keep-back.php <engine public/minn> <groddle-afternoon-site> run <host> <user> <pass>
 *   php ... child <host> <user> <pass> <db> <op> <buyer> <barrier file>   one buyer of the race
 */

declare(strict_types=1);

[, $engine, $extension, $mode] = $argv;
define('ABSPATH', sys_get_temp_dir() . '/');
define('MINN_ENGINE_DIR', $engine);
require $engine . '/src/Minn/Autoloader.php';
Minn\Autoloader::register();
spl_autoload_register(static function (string $class) use ($extension): void {
    $prefix = 'Groddle\\Minn\\';
    if (str_starts_with($class, $prefix) && is_file($file = $extension . '/src/' . substr($class, strlen($prefix)) . '.php')) {
        require $file;
    }
});
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

use Groddle\Minn\BoxSellers;
use Groddle\Minn\Economy;
use Groddle\Minn\Ledger;
use Groddle\Minn\LedgerBoxes;
use Groddle\Minn\Neighbours;
use Minn\Db;

const PREFIX = 'wp_';
const OWNER = 7;
const BUYER = 9;
const RICH = 10;
const PLUMS = 6;

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

function ledgerOf(Db $db): Ledger
{
    return new Ledger($db, Economy::shared(), Ledger::RATE, Ledger::CAPACITY);
}

function op(string $prefix): string
{
    return $prefix . '-' . bin2hex(random_bytes(8));
}

if ($mode === 'child') {
    [, , , , $host, $user, $pass, $name, $op, $buyer, $barrier] = $argv;
    $db = new Db(connect($host, $user, $pass, $name), PREFIX);
    $until = microtime(true) + 10;
    while (!is_file($barrier) && microtime(true) < $until) {
        usleep(500);
    }
    try {
        $out = Ledger::atomically($db, fn () => LedgerBoxes::buy($db, ledgerOf($db), $op, (int) $buyer, OWNER, PLUMS, 1, 5, time()));
    } catch (Throwable $e) {
        $out = ['status' => 'error', 'error' => get_class($e) . ': ' . $e->getMessage()];
    }
    echo json_encode($out);
    exit(0);
}

[, , , , $host, $user, $pass] = $argv;
$name = 'test_groddle_keep_' . bin2hex(random_bytes(4));
$root = connect($host, $user, $pass);
$root->query("CREATE DATABASE `{$name}`");
$out = ['db' => $name];
try {
    $conn = connect($host, $user, $pass, $name);
    $manifest = json_decode((string) file_get_contents($extension . '/minn.json'), true);
    foreach (['groddle_ledger', 'groddle_ledger_items', 'groddle_trades', 'groddle_ledger_log', 'groddle_mp_saves', 'groddle_ignores', 'groddle_house_keys', 'groddle_furniture_sales', 'groddle_home_boxes', 'groddle_home_box_ops', 'groddle_ledger_credited', 'groddle_ledger_outcomes', 'groddle_players', 'groddle_character_logins', 'groddle_bans'] as $t) {
        $conn->query('CREATE TABLE ' . PREFIX . $t . ' (' . implode(', ', $manifest['tables'][$t]) . ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    }
    $conn->query('CREATE TABLE ' . PREFIX . 'users (ID bigint(20) unsigned NOT NULL, user_login varchar(60) NOT NULL, display_name varchar(250) NOT NULL, PRIMARY KEY (ID))');
    $db = new Db($conn, PREFIX);
    $now = time();
    $stamp = gmdate('Y-m-d H:i:s', $now);
    $run = static fn (callable $fn) => Ledger::atomically($db, $fn);
    $ledger = ledgerOf($db);

    // —— The houses ——
    $saveOf = static fn (array $state): string => (string) json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => json_encode($state)]]);
    $home = static fn (array $placed, array $tower = [], int $currants = 0): array => [
        'inventory' => (object) [],
        'player' => ['currants' => $currants, 'level' => 20],
        'systems' => ['home' => ['owned' => true], 'features' => [
            'homes' => ['decor' => ['placed' => $placed, 'storage' => (object) []], 'towerDecor' => [['placed' => $tower, 'storage' => (object) []]]],
            'home-tower' => $tower === [] ? ['built' => false] : ['built' => true, 'floors' => 1],
        ]],
    ];
    $box = static fn (int $id, string $class, int $count, ?array $points = null): array => ['id' => $id, 'classTsid' => 'bag_furniture_sdb', 'x' => 100 * $id, 'y' => 500, 'display' => ['classTsid' => $class, 'count' => $count] + ($points === null ? [] : ['points' => $points])];
    $ownerPlaced = [$box(4, 'apple', 10), $box(PLUMS, 'plum', 3), $box(9, 'pick', 3, [40, null, 7]), $box(12, 'cherry', 6)];
    $ownerTower = [$box(1, 'apple', 5)];
    $tower = LedgerBoxes::towerUid(0, 1);
    $saves = [OWNER => $home($ownerPlaced, $ownerTower), BUYER => $home([], [], 100), RICH => $home([], [], 1000)];
    foreach ($saves as $id => $state) {
        $db->execute('INSERT INTO ' . $db->table('groddle_mp_saves') . ' (user_id, data, version, updated_at) VALUES (?, ?, 1, ?)', [$id, $saveOf($state), $stamp]);
        $db->execute('INSERT INTO ' . $db->table('groddle_players') . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, "Player {$id}", "player {$id}", $stamp]);
    }
    $db->execute('INSERT INTO ' . PREFIX . "users (ID, user_login, display_name) VALUES (7, 'player-7', 'Owner')");
    $run(function () use ($ledger, $now): void {
        foreach ([OWNER, BUYER, RICH] as $id) {
            $ledger->lock($id, $now);
        }
    });
    $peek = static function () use ($ledger): array {
        $o = [];
        foreach ([OWNER, BUYER, RICH] as $id) {
            $p = $ledger->peek($id);
            $o[$id] = ['currants' => $p['currants'], 'items' => (array) $p['items']];
        }
        return $o;
    };
    $out['seeded'] = $peek();
    $mineBox = static fn (int $uid): ?array => array_values(array_filter(LedgerBoxes::mine($db, OWNER)['boxes'], static fn (array $b): bool => $b['uid'] === $uid))[0] ?? null;
    $shownBox = static fn (int $uid): ?array => array_values(array_filter(LedgerBoxes::shown($db, OWNER, Neighbours::state($db, OWNER)), static fn (array $b): bool => $b['uid'] === $uid))[0] ?? null;
    $keepRow = static fn (int $uid): int => (int) $db->value('SELECT keep_back FROM ' . $db->table(LedgerBoxes::TABLE) . ' WHERE owner_id = ? AND uid = ?', [OWNER, $uid]);

    // —— The owner prices with a Keep back ——
    $run(fn () => LedgerBoxes::setPrice($db, OWNER, 4, 12, $now));
    $out['noKeep'] = ['mine' => $mineBox(4), 'shown' => $shownBox(4)];
    $run(fn () => LedgerBoxes::setPrice($db, OWNER, 4, 12, $now, 4));
    $out['keep4'] = ['mine' => $mineBox(4), 'shown' => $shownBox(4)];
    $run(fn () => LedgerBoxes::setPrice($db, OWNER, 4, 13, $now));
    $out['repriced'] = ['mine' => $mineBox(4), 'row' => $keepRow(4)];
    $run(fn () => LedgerBoxes::setPrice($db, OWNER, 4, 12, $now, -5));
    $out['negative'] = $keepRow(4);
    $run(fn () => LedgerBoxes::setPrice($db, OWNER, 4, 12, $now, 4));
    // More than the stack: capped to it, and the whole stack kept is not for sale.
    $run(fn () => LedgerBoxes::setPrice($db, OWNER, PLUMS, 5, $now, 99));
    $out['plumsAllKept'] = ['mine' => $mineBox(PLUMS), 'shown' => $shownBox(PLUMS), 'row' => $keepRow(PLUMS),
        'buy' => $run(fn () => LedgerBoxes::buy($db, $ledger, op('sdb'), RICH, OWNER, PLUMS, 1, 5, $now))];
    $run(fn () => LedgerBoxes::setPrice($db, OWNER, PLUMS, 5, $now, 2));

    // —— Buying past the Keep back ——
    $before = $peek();
    $first = op('sdb');
    $out['buyMore'] = $run(fn () => LedgerBoxes::buy($db, $ledger, $first, RICH, OWNER, 4, 50, 12, $now));
    $out['buyAgain'] = $run(fn () => LedgerBoxes::buy($db, $ledger, $first, RICH, OWNER, 4, 50, 12, $now));
    $out['buyKept'] = $run(fn () => LedgerBoxes::buy($db, $ledger, op('sdb'), RICH, OWNER, 4, 1, 12, $now));
    $out['afterKept'] = ['mine' => $mineBox(4), 'shown' => $shownBox(4), 'ledger' => $peek(), 'before' => $before];

    // —— A buy after the owner raised the Keep back (the buyer saw 4 for sale on the Tower) ——
    $run(fn () => LedgerBoxes::setPrice($db, OWNER, $tower, 3, $now, 1));
    $out['sellersBefore'] = BoxSellers::find($db, BUYER, 'apple')['sellers'];
    $run(fn () => LedgerBoxes::setPrice($db, OWNER, $tower, 3, $now, 4));
    $out['sellersRaised'] = BoxSellers::find($db, BUYER, 'apple')['sellers'];
    $out['buyRaised'] = $run(fn () => LedgerBoxes::buy($db, $ledger, op('sdb'), BUYER, OWNER, $tower, 4, 3, $now));
    $out['buyRaisedAgain'] = $run(fn () => LedgerBoxes::buy($db, $ledger, op('sdb'), BUYER, OWNER, $tower, 1, 3, $now));
    $out['sellersAfter'] = BoxSellers::find($db, BUYER, 'apple')['sellers'];

    // —— Tools: the newest kept, the oldest sold, exactly the ones shown ——
    $unkept = LedgerBoxes::boxNow($db, OWNER, Neighbours::state($db, OWNER), 9, 'pick');
    $run(fn () => LedgerBoxes::setPrice($db, OWNER, 9, 2, $now, 1));
    $tools = $shownBox(9);
    $out['tools'] = ['shown' => $tools, 'keysMatch' => $tools['keys'] === array_slice(LedgerBoxes::keys($unkept), 0, 2)];
    $out['toolsKeptKey'] = $run(fn () => LedgerBoxes::buy($db, $ledger, op('sdb'), RICH, OWNER, 9, 3, 2, $now, [40, null, 7], LedgerBoxes::keys($unkept)[2]));
    $out['toolsBuy'] = $run(fn () => LedgerBoxes::buy($db, $ledger, op('sdb'), RICH, OWNER, 9, 2, 2, $now, [40, null], $tools['keys'][1]));
    $out['toolsAfter'] = $run(fn () => LedgerBoxes::buy($db, $ledger, op('sdb'), RICH, OWNER, 9, 1, 2, $now, [7], LedgerBoxes::keys($unkept)[0]));

    // —— Two buyers race for the one plum past the Keep back, in two processes ——
    $barrier = sys_get_temp_dir() . '/' . $name . '.go';
    $kids = [];
    foreach ([BUYER, RICH] as $who) {
        $cmd = [getenv('GRODDLE_PHP') ?: PHP_BINARY, __FILE__, $engine, $extension, 'child', $host, $user, $pass, $name, op('sdb'), (string) $who, $barrier];
        $p = proc_open($cmd, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        $kids[] = [$p, $pipes];
    }
    usleep(150000);
    touch($barrier);
    $race = [];
    foreach ($kids as [$p, $pipes]) {
        $race[] = json_decode((string) stream_get_contents($pipes[1]), true) ?? ['status' => 'error', 'error' => stream_get_contents($pipes[2])];
        proc_close($p);
    }
    @unlink($barrier);
    $out['race'] = $race;
    $out['afterRace'] = ['ledger' => $peek(), 'mine' => $mineBox(PLUMS), 'shown' => $shownBox(PLUMS)];

    // —— The owner takes some out: the stack drops below the Keep back ——
    $restore = static function (callable $edit) use ($db, $saveOf): void {
        $entries = json_decode((string) $db->value('SELECT data FROM ' . $db->table('groddle_mp_saves') . ' WHERE user_id = ?', [OWNER]), true)['entries'];
        $state = json_decode($entries['playerState'], true);
        $edit($state);
        $db->execute('UPDATE ' . $db->table('groddle_mp_saves') . ' SET data = ? WHERE user_id = ?', [$saveOf($state), OWNER]);
    };
    $cherries = static function (int $n) use ($restore): void {
        $restore(static function (array &$state) use ($n): void {
            foreach ($state['systems']['features']['homes']['decor']['placed'] as &$row) {
                if ($row['id'] === 12) {
                    $row['display']['count'] = $n;
                }
            }
        });
    };
    $run(fn () => LedgerBoxes::setPrice($db, OWNER, 12, 4, $now, 4));
    $out['cherries'] = ['six' => ['mine' => $mineBox(12), 'shown' => $shownBox(12)]];
    $cherries(3);
    $out['cherries']['three'] = ['mine' => $mineBox(12), 'shown' => $shownBox(12), 'buy' => $run(fn () => LedgerBoxes::buy($db, $ledger, op('sdb'), RICH, OWNER, 12, 1, 4, $now))];
    $run(fn () => LedgerBoxes::setPrice($db, OWNER, 12, 4, $now));
    $out['cherries']['repriced'] = $keepRow(12);
    $cherries(6);
    $out['cherries']['eight'] = ['mine' => $mineBox(12), 'shown' => $shownBox(12)];

    // —— The owner loads: the kept ones are still in the box ——
    $stored = json_decode((string) $db->value('SELECT data FROM ' . $db->table('groddle_mp_saves') . ' WHERE user_id = ?', [OWNER]), true)['entries'];
    $caught = $run(fn () => $ledger->catchUp(OWNER, $stored, $now));
    $state = json_decode($caught['entries']['playerState'], true);
    $boxes = [];
    foreach ($state['systems']['features']['homes']['decor']['placed'] as $row) {
        $boxes[$row['id']] = $row['display'] ?? null;
    }
    foreach ($state['systems']['features']['homes']['towerDecor'][0]['placed'] as $row) {
        $boxes['tower'] = $row['display'] ?? null;
    }
    $out['caughtUp'] = $boxes;
    $out['final'] = $peek();
    $out['income'] = (int) $db->value('SELECT SUM(income) FROM ' . $db->table(LedgerBoxes::TABLE) . ' WHERE owner_id = ?', [OWNER]);
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
}
echo json_encode($out, JSON_UNESCAPED_SLASHES);
