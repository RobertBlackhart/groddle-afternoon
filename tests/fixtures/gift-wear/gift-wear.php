<?php
/**
 * Red-team 12-19: a worn tool given to another player arrived repaired (the giver's "r" was kept, and a
 * tool with none counted as new). Runs the site repo's give (LedgerGift, as the realtime server posts
 * it) against a throwaway MariaDB database and prints what each give settled as JSON
 * (tests/gift-wear-redteam-1219.test.js): the answer the server hands both games, the gift row, the
 * receiver's GET groddle/v1/gifts and the receiver's stored save after the load-time apply. The
 * database is made here (test_groddle_giftwear_<hex>, from the site's minn.json declarations) and
 * dropped at the end; nothing else is touched.
 *
 *   php tests/fixtures/gift-wear/gift-wear.php <engine public/minn> <groddle-afternoon-site> <host> <user> <pass>
 */

declare(strict_types=1);

[, $engine, $extension, $host, $user, $pass] = $argv;
define('ABSPATH', sys_get_temp_dir() . '/');
define('MINN_ENGINE_DIR', $engine);
define('GRODDLE_REALTIME_SECRET', str_repeat('w', 48));
require $engine . '/src/Minn/Autoloader.php';
Minn\Autoloader::register();
spl_autoload_register(static function (string $class) use ($extension): void {
    $prefix = 'Groddle\\Minn\\';
    if (str_starts_with($class, $prefix) && is_file($file = $extension . '/src/' . substr($class, strlen($prefix)) . '.php')) {
        require $file;
    }
});
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

use Groddle\Minn\LedgerGift;
use Groddle\Minn\MultiplayerSave;
use Groddle\Minn\ServiceCall;
use Minn\Auth\Capabilities;
use Minn\Content\Reader;
use Minn\Content\Site;
use Minn\Db;
use Minn\Extension\Seams;
use Minn\Http\Method;
use Minn\Http\Request;
use Minn\RestError;

const PREFIX = 'wp_';
const ADA = 7;
const BO = 9;
const CY = 11;
const DI = 13;
const ED = 15;

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

$name = 'test_groddle_giftwear_' . bin2hex(random_bytes(4));
$root = connect($host, $user, $pass);
$root->query("CREATE DATABASE `{$name}`");
$out = ['db' => $name];
try {
    $conn = connect($host, $user, $pass, $name);
    $manifest = json_decode((string) file_get_contents($extension . '/minn.json'), true);
    foreach ($manifest['tables'] as $t => $cols) {
        $conn->query('CREATE TABLE ' . PREFIX . $t . ' (' . implode(', ', $cols) . ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    }
    $conn->query('CREATE TABLE ' . PREFIX . "options (option_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, option_name varchar(191) NOT NULL DEFAULT '', option_value longtext NOT NULL, autoload varchar(20) NOT NULL DEFAULT 'yes', PRIMARY KEY (option_id), UNIQUE KEY option_name (option_name)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $conn->query('CREATE TABLE ' . PREFIX . 'usermeta (umeta_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_id bigint(20) unsigned NOT NULL DEFAULT 0, meta_key varchar(255) DEFAULT NULL, meta_value longtext, PRIMARY KEY (umeta_id), KEY user_id (user_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    $conn->query('CREATE TABLE ' . PREFIX . "users (ID bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_login varchar(60) NOT NULL DEFAULT '', user_pass varchar(255) NOT NULL DEFAULT '', user_nicename varchar(50) NOT NULL DEFAULT '', user_email varchar(100) NOT NULL DEFAULT '', user_url varchar(100) NOT NULL DEFAULT '', user_registered datetime NOT NULL, user_activation_key varchar(255) NOT NULL DEFAULT '', user_status int(11) NOT NULL DEFAULT 0, display_name varchar(250) NOT NULL DEFAULT '', PRIMARY KEY (ID)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $db = new Db($conn, PREFIX);
    $site = new Site($db);
    $site->setOption('home', 'https://groddle.test');
    $stamp = gmdate('Y-m-d H:i:s');
    // Ada: a single Pick at 3 points and a Hoe at 7 (an older save's one value). Cy: a Bigger Bag with
    // two Picks (4 and 90 points left) and cherries. Ed: a broken Hoe (0) alongside a freshly repaired
    // Hoe (50) and a broken Pick (0) alongside a new Pick (100) (W3 regression check). Bo and Di hold nothing.
    $saves = [
        ADA => ['inventory' => ['pick' => 1, 'hoe' => 1], 'systems' => ['tools' => ['condition' => ['pick' => ['copies' => [3], 'uses' => 0, 'repairs' => 0], 'hoe' => ['remaining' => 7, 'broken' => false]]]]],
        BO => ['inventory' => ['cherry' => 1]],
        CY => ['inventory' => ['bag_bigger_green' => 1, 'pick' => 2, 'cherry' => 5], 'systems' => ['tools' => ['condition' => ['pick' => ['copies' => [4, 90], 'uses' => 0, 'repairs' => 0]]]]],
        DI => ['inventory' => ['cherry' => 1]],
        ED => ['inventory' => ['hoe' => 2, 'pick' => 2], 'systems' => ['tools' => ['condition' => ['hoe' => ['copies' => [0, 50], 'uses' => 0, 'repairs' => 1], 'pick' => ['copies' => [0, 100], 'uses' => 0, 'repairs' => 0]]]]],
    ];
    foreach ([ADA => 'Ada', BO => 'Bo', CY => 'Cy', DI => 'Di', ED => 'Ed'] as $id => $n) {
        $db->execute('INSERT INTO ' . $db->table('users') . ' (ID, user_login, display_name, user_registered) VALUES (?, ?, ?, ?)', [$id, "player-{$id}", $n, $stamp]);
        $db->execute('INSERT INTO ' . $db->table('groddle_players') . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, $n, strtolower($n), $stamp]);
        $state = $saves[$id] + ['player' => ['currants' => 100, 'level' => 10]];
        $data = json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => json_encode($state)]]);
        $db->execute('INSERT INTO ' . $db->table(MultiplayerSave::TABLE) . ' (user_id, data, version, updated_at) VALUES (?, ?, 1, ?)', [$id, $data, $stamp]);
    }

    $caps = Capabilities::fromDb($db);
    $seams = static fn (int $as, Request $r): Seams => new Seams($db, $site, $r, Reader::forUser($as, $caps, '', $as > 0 ? 'token-' . $as : ''));
    $give = static function (array $body) use ($seams): array {
        $json = (string) json_encode($body);
        $sig = ServiceCall::sign('POST', LedgerGift::ROUTE, time(), bin2hex(random_bytes(8)), $json, GRODDLE_REALTIME_SECRET);
        $r = new Request(Method::Post, LedgerGift::ROUTE, [], [ServiceCall::HEADER => $sig], [], $json, true, 'groddle.test');
        try {
            $res = (new LedgerGift($seams(0, $r)))->give($r);
            return ['http' => $res->status] + json_decode($res->body, true);
        } catch (RestError $e) {
            return ['http' => $e->status, 'code' => $e->errorCode];
        }
    };
    $mine = static function (int $who) use ($seams): array {
        $r = new Request(Method::Get, '/groddle/v1/gifts', [], [], [], '', true, 'groddle.test');
        return json_decode((new LedgerGift($seams($who, $r)))->mine($r)->body, true);
    };
    $stored = static fn (string $op): array => json_decode((string) $db->value('SELECT goods FROM ' . $db->table(LedgerGift::TABLE) . ' WHERE id = ?', [$op]), true);
    // The receiver's stored save after the load-time apply (Ledger::catchUp -> LedgerGift::catchUp).
    $applied = static function (int $who, string $op, array $got) use ($db): mixed {
        $raw = json_decode((string) $db->value('SELECT data FROM ' . $db->table(MultiplayerSave::TABLE) . ' WHERE user_id = ?', [$who]), true);
        $e = LedgerGift::catchUp($db, $raw['entries'], $who, ['trade' => $op, 'gave' => ['items' => [], 'currants' => 0], 'got' => ['items' => $got, 'currants' => 0]]);
        return json_decode($e['playerState'], true)['systems']['tools']['condition'] ?? null;
    };

    // —— One Pick, 3 points left, claimed new ——
    $op = 'gift-' . bin2hex(random_bytes(8));
    $out['pick'] = $give(['op' => $op, 'from' => ADA, 'to' => BO, 'gave' => ['items' => [['c' => 'pick', 'n' => 1, 'r' => 100]], 'currants' => 0], 'box' => false]);
    $out['pickAgain'] = $give(['op' => $op, 'from' => ADA, 'to' => BO, 'gave' => ['items' => [['c' => 'pick', 'n' => 1, 'r' => 100]], 'currants' => 0], 'box' => false]);
    $out['pickRow'] = $stored($op);
    $out['pickMine'] = $mine(BO)['gifts'][0]['items'] ?? null;
    $out['pickApplied'] = $applied(BO, $op, ['pick' => 1]);

    // —— The Hoe, 7 points left, with no "r" (new to the receiver's game) ——
    $op = 'gift-' . bin2hex(random_bytes(8));
    $out['hoe'] = $give(['op' => $op, 'from' => ADA, 'to' => DI, 'gave' => ['items' => [['c' => 'hoe', 'n' => 1]], 'currants' => 0], 'box' => false]);
    $out['hoeRow'] = $stored($op);
    $out['hoeApplied'] = $applied(DI, $op, ['hoe' => 1]);

    // —— A bag given whole (#1586): both Picks claimed new ——
    $op = 'gift-' . bin2hex(random_bytes(8));
    $out['bag'] = $give(['op' => $op, 'from' => CY, 'to' => BO, 'bag' => ['key' => 'b1'], 'box' => false, 'gave' => ['items' => [
        ['c' => 'bag_bigger_green', 'n' => 1], ['c' => 'pick', 'n' => 1, 'r' => 100], ['c' => 'cherry', 'n' => 5], ['c' => 'pick', 'n' => 1],
    ], 'currants' => 0]]);
    $out['bagRow'] = $stored($op);

    // —— W3: freshly repaired Hoe (50) given while carrying a broken Hoe (0) ——
    $op = 'gift-' . bin2hex(random_bytes(8));
    $out['repaired'] = $give(['op' => $op, 'from' => ED, 'to' => BO, 'gave' => ['items' => [['c' => 'hoe', 'n' => 1, 'r' => 50]], 'currants' => 0], 'box' => false]);
    $out['repairedRow'] = $stored($op);
    $out['repairedApplied'] = $applied(BO, $op, ['hoe' => 1]);

    // —— Honest give of broken Pick (0) while also carrying a new Pick (100) ——
    $op = 'gift-' . bin2hex(random_bytes(8));
    $out['wornHonest'] = $give(['op' => $op, 'from' => ED, 'to' => ADA, 'gave' => ['items' => [['c' => 'pick', 'n' => 1, 'r' => 0]], 'currants' => 0], 'box' => false]);
    $out['wornHonestRow'] = $stored($op);
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['droppedDb'] = true;
}
echo json_encode($out, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
