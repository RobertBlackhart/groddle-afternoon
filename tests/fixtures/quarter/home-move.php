<?php
// Moving house against a real database (tests/home-move.test.js): Quarter::move's money, keys and races.
declare(strict_types=1);
[, $engine, $extension, $public, $host, $user, $pass] = $argv;
define('ABSPATH', sys_get_temp_dir() . '/');
define('MINN_ENGINE_DIR', $engine);
define('GRODDLE_REALTIME_SECRET', str_repeat('a', 48));
require $engine . '/src/Minn/Autoloader.php';
Minn\Autoloader::register();
spl_autoload_register(static function (string $class) use ($extension): void {
    $prefix = 'Groddle\\Minn\\';
    if (str_starts_with($class, $prefix) && is_file($file = $extension . '/src/' . substr($class, strlen($prefix)) . '.php')) {
        require $file;
    }
});
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

use Groddle\Minn\Characters;
use Groddle\Minn\Economy;
use Groddle\Minn\HomesMap;
use Groddle\Minn\Ledger;
use Groddle\Minn\MultiplayerSave;
use Groddle\Minn\Neighbours;
use Groddle\Minn\PlayerHomes;
use Groddle\Minn\Quarter;
use Groddle\Minn\ServiceCall;
use Minn\Auth\Capabilities;
use Minn\Content\Reader;
use Minn\Content\Site;
use Minn\Db;
use Minn\Extension\Seams;
use Minn\Http\Method;
use Minn\Http\Request;
use Minn\RestError;
use Minn\Runtime\DbDelta;

const PREFIX = 'wp_';
const LOTS = 'GQRTEST1100BLK1';
const TOWER = 'GAPTTEST000FLR1';
const SOON = 'GAPTTEST000FLR2';
const BOG = 'GQFTEST00000001';
const BOG2 = 'GQFTEST00000002';
const TREES = 'GTRDW1100BLOCK1';
const GROUND = 'GTRTS1100BLOCK1';

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

$name = 'test_groddle_move_' . bin2hex(random_bytes(4));
$root = connect($host, $user, $pass);
$root->query("CREATE DATABASE `{$name}`");
$out = ['db' => $name];
try {
    $conn = connect($host, $user, $pass, $name);
    $conn->query('CREATE TABLE ' . PREFIX . "options (option_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, option_name varchar(191) NOT NULL DEFAULT '', option_value longtext NOT NULL, autoload varchar(20) NOT NULL DEFAULT 'yes', PRIMARY KEY (option_id), UNIQUE KEY option_name (option_name)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $conn->query('CREATE TABLE ' . PREFIX . 'usermeta (umeta_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_id bigint(20) unsigned NOT NULL DEFAULT 0, meta_key varchar(255) DEFAULT NULL, meta_value longtext, PRIMARY KEY (umeta_id), KEY user_id (user_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    $conn->query('CREATE TABLE ' . PREFIX . "users (ID bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_login varchar(60) NOT NULL DEFAULT '', user_pass varchar(255) NOT NULL DEFAULT '', user_nicename varchar(50) NOT NULL DEFAULT '', user_email varchar(100) NOT NULL DEFAULT '', user_url varchar(100) NOT NULL DEFAULT '', user_registered datetime NOT NULL, user_activation_key varchar(255) NOT NULL DEFAULT '', user_status int(11) NOT NULL DEFAULT 0, display_name varchar(250) NOT NULL DEFAULT '', PRIMARY KEY (ID)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $db = new Db($conn, PREFIX);
    $site = new Site($db);
    $site->setOption('home', 'https://groddle.test');
    $site->setOption('groddle_static_root', $public);
    $statements = [];
    foreach (json_decode((string) file_get_contents($extension . '/minn.json'), true)['tables'] as $tn => $lines) {
        $statements[PREFIX . $tn] = 'CREATE TABLE IF NOT EXISTS ' . PREFIX . $tn . " (\n" . implode(",\n", array_map(static fn (string $l): string => '  ' . trim($l), $lines)) . "\n) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_520_ci";
    }
    (new DbDelta($db))->apply($statements, true);
    $tLots = $db->table(Quarter::TABLE);

    $now = time();
    $at = static fn (int $t): string => gmdate('Y-m-d H:i:s', $t);
    $savePlayer = static function (int $id, string $char, int $currants, int $level, array $completedQuests) use ($db, $at, $now): void {
        $state = [
            'inventory' => (object) [],
            'player' => ['currants' => $currants, 'level' => $level],
            'systems' => [
                'home' => ['owned' => true, 'style' => 'meadow'],
                'quests' => ['active' => (object) [], 'completed' => $completedQuests],
                'features' => ['homes' => (object) []],
            ],
        ];
        if ($db->value('SELECT ID FROM ' . $db->table('users') . ' WHERE ID = ?', [$id]) === null) {
            $db->execute('INSERT INTO ' . $db->table('users') . ' (ID, user_login, user_pass, user_email, user_registered, display_name) VALUES (?, ?, ?, ?, ?, ?)', [$id, "player-{$id}", '$P$none', "p{$id}@groddle.test", $at($now - 86400), "player-{$id}"]);
            $db->execute('INSERT INTO ' . $db->table('usermeta') . ' (user_id, meta_key, meta_value) VALUES (?, ?, ?)', [$id, PREFIX . 'capabilities', serialize(['subscriber' => true])]);
            $db->execute('INSERT INTO ' . $db->table(Characters::TABLE) . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, $char, strtolower($char), $at($now - 86400)]);
            $db->execute('INSERT INTO ' . $db->table(MultiplayerSave::TABLE) . ' (user_id, data, version, updated_at) VALUES (?, ?, 1, ?)',
                [$id, json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => json_encode($state)]]), $at($now)]);
        } else {
            $db->execute('UPDATE ' . $db->table(MultiplayerSave::TABLE) . ' SET data = ?, version = version + 1, updated_at = ? WHERE user_id = ?',
                [json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => json_encode($state)]]), $at($now), $id]);
        }
    };

    $savePlayer(7, 'Zz Ada', 20000, 24, []);
    $savePlayer(8, 'Zz Bo', 1700, 25, []);
    $savePlayer(9, 'Zz Cy', 20000, 40, []);

    $ledger = new Ledger($db, Economy::shared(), Ledger::RATE, Ledger::CAPACITY);
    Ledger::atomically($db, function () use ($ledger, $now): void {
        $ledger->lock(7, $now);
        $ledger->lock(8, $now);
        $ledger->lock(9, $now);
    });
    $purse = static fn (int $id): int => (int) ($ledger->peek($id)['currants'] ?? -1);

    $caps = Capabilities::fromDb($db);
    $seams = static fn (int $as, Request $r): Seams => new Seams($db, $site, $r, Reader::forUser($as, $caps, '', $as > 0 ? 'token-' . $as : ''));
    $postSigned = static function (string $route, array $body) use ($seams): array {
        $json = (string) json_encode($body);
        $sig = ServiceCall::sign('POST', $route, time(), bin2hex(random_bytes(8)), $json, GRODDLE_REALTIME_SECRET);
        $r = new Request(Method::Post, $route, [], [ServiceCall::HEADER => $sig], [], $json, true, 'groddle.test');
        $q = new Quarter($seams(0, $r));
        try {
            $res = $route === Quarter::MOVE ? $q->moveRoute($r) : ($route === Quarter::CLAIM ? $q->claimRoute($r) : ($route === Quarter::RELEASE ? $q->releaseRoute($r) : $q->lotsRoute($r)));
            $a = json_decode($res->body, true);
            unset($a['lots']);
            return ['http' => $res->status] + $a;
        } catch (RestError $e) {
            return ['http' => $e->status, 'code' => $e->errorCode];
        }
    };
    $claim = static fn (string $op, string $street, int $lot, int $id = 7): array => $postSigned(Quarter::CLAIM, ['op' => $op, 'id' => $id, 'street' => $street, 'lot' => $lot]);
    $release = static fn (string $op, array $extra = [], int $id = 7): array => $postSigned(Quarter::RELEASE, ['op' => $op, 'id' => $id] + $extra);

    $n = 0;
    $op = static function () use (&$n): string { return sprintf('quarter-%016x', ++$n); };
    $move = static fn (string $o, array $from, array $to, int $id = 7): array => $postSigned(Quarter::MOVE, ['op' => $o, 'id' => $id, 'street' => $to[0], 'lot' => $to[1], 'fromStreet' => $from[0], 'fromLot' => $from[1]]);
    $row = static fn (int $id, string $kind): array => $db->rows("SELECT street, lot, paid, show_name, lot_name, home_house, tree_style, claimed_at FROM {$tLots} WHERE user_id = ? AND kind = ? ORDER BY lot", [$id, $kind]);
    $try = static function (string $k, array $from, array $to, int $id = 7) use (&$out, $move, $op, $purse, $row): void {
        $before = $purse($id);
        $a = $move($op(), $from, $to, $id);
        $out[$k] = $a + ['spent' => $before - $purse($id)];
    };

    // An apartment, its plaque hidden, a key given and its door set.
    $claim($op(), TOWER, 110);
    $db->execute("UPDATE {$tLots} SET show_name = 0, claimed_at = '2026-12-01 10:00:00' WHERE user_id = 7");
    Neighbours::grantKey($db, 7, 9, Neighbours::PLACE_APARTMENT, true, $at($now));
    $out['aptBefore'] = $row(7, 'apartment');
    $o = $op();
    $was = $purse(7);
    $out['apt'] = $move($o, [TOWER, 110], [TOWER, 120]);
    $out['aptSpent'] = $was - $purse(7);
    $out['aptAfter'] = $row(7, 'apartment');
    $out['aptKey'] = Neighbours::keyIn($db, 7, 9, Neighbours::PLACE_APARTMENT);
    // The realtime server asks twice after a lost answer: the same words, nothing twice.
    $out['aptAgain'] = $move($o, [TOWER, 110], [TOWER, 120]);
    $out['aptAgainSpent'] = $was - $purse(7);
    // The old one is free: Cy buys it. Back to a cheaper one: what the old one brings pays for it and the move, to the currant.
    $out['cyBuys110'] = $claim($op(), TOWER, 110, 9)['status'];
    $try('cheaper', [TOWER, 120], [TOWER, 130]);
    // Refusals, each changing nothing.
    $out['beforeRefusals'] = [$row(7, 'apartment'), $purse(7)];
    $try('taken', [TOWER, 130], [TOWER, 110]);
    $try('notMine', [TOWER, 110], [TOWER, 140]);
    $try('soldAlready', [TOWER, 120], [TOWER, 140]);
    $try('noLot', [TOWER, 130], [TOWER, 999]);
    $try('soon', [TOWER, 130], [SOON, 210]);
    $try('shape', [TOWER, 130], [BOG, 101]);
    $try('kind', [TOWER, 130], [LOTS, 1105]);
    $out['samePlace'] = $move($op(), [TOWER, 130], [TOWER, 130]);
    $out['afterRefusals'] = [$row(7, 'apartment'), $purse(7)];
    // Bo has 1,700: an apartment at 1,500 leaves 200, and 2,500 and 500 less 1,200 back is 1,800.
    $claim($op(), TOWER, 140, 8);
    $try('poor', [TOWER, 140], [TOWER, 120], 8);
    $out['boStill'] = $row(8, 'apartment');
    // One Bottletree building to another.
    $release($op(), ['kind' => 'apartment']);
    $claim($op(), BOG, 101);
    $try('bog', [BOG, 101], [BOG2, 105]);
    // One bought for far more than the new one: currants come back, less the fee.
    $db->execute("UPDATE {$tLots} SET paid = 4000 WHERE user_id = 7 AND kind = 'apartment'");
    $try('dearer', [BOG2, 105], [BOG, 101]);
    // A Quarter lot keeps its sign, name and house pick.
    $claim($op(), LOTS, 1105);
    $db->execute("UPDATE {$tLots} SET show_name = 0, lot_name = 'Mossy Corner', home_house = 1 WHERE user_id = 7 AND kind = 'lot'");
    $try('lot', [LOTS, 1105], [LOTS, 1115]);
    $out['lotAfter'] = $row(7, 'lot');
    // A lot claimed while they were free sells for nothing, so the move costs the whole price and the fee.
    $db->execute("UPDATE {$tLots} SET paid = 0 WHERE user_id = 7 AND kind = 'lot'");
    $try('fromFree', [LOTS, 1115], [LOTS, 1125]);
    // A treehouse looks as it did: its lot's own style (gf01) written down, then dropped where the lot is that style itself.
    $claim($op(), TREES, 1105);
    $try('tree', [TREES, 1105], [TREES, 1115]);
    $out['treeAfter'] = $row(7, 'treehouse');
    $try('treeHome', [TREES, 1115], [TREES, 1125]);
    $out['treeHomeAfter'] = $row(7, 'treehouse');
    $try('treeGround', [TREES, 1125], [GROUND, 1105]);
    // There and back never makes currants.
    $was = $purse(7);
    $move($op(), [TREES, 1125], [TREES, 1115]);
    $move($op(), [TREES, 1115], [TREES, 1125]);
    $out['thereAndBack'] = $was - $purse(7);
    $r = new Request(Method::Get, '/groddle/v1/quarter/' . TOWER, [], [], [], '', true, 'groddle.test');
    $out['says'] = json_decode((new Quarter($seams(7, $r)))->block($r, TOWER)->body, true)['moves'] ?? null;
    echo json_encode($out, JSON_UNESCAPED_SLASHES), "\n";
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
}
