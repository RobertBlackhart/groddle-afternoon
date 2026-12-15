<?php
/**
 * #1373 (R85/R3):
 * 1. Neighbours::home() / butlerView() includes packagesFull and messagesFull computed via
 *    ButlerParcels::room() across both the owner's save AND untaken rows in groddle_butler_parcels.
 * 2. ButlerParcels::take() retry of an op that was previously voided for `short` returns `short`
 *    (TEXT_SHORT), NEVER falsely `full` / TEXT_PACKAGE_FAIL ("Sorry, I can't carry any more packages.").
 *
 * Throwaway MariaDB database test_groddle_1373_<hex>, dropped at the end. Prints JSON.
 */

declare(strict_types=1);

[, $engine, $extension, $host, $user, $pass] = $argv;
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

use Groddle\Minn\ButlerParcels;
use Groddle\Minn\Characters;
use Groddle\Minn\Economy;
use Groddle\Minn\Ledger;
use Groddle\Minn\MultiplayerSave;
use Groddle\Minn\Neighbours;
use Minn\Auth\Capabilities;
use Minn\Content\Reader;
use Minn\Content\Site;
use Minn\Db;
use Minn\Extension\Seams;
use Minn\Http\Method;
use Minn\Http\Request;

const PREFIX = 'wp_';
const VISITOR = 7;
const OWNER = 9;

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

$name = 'test_groddle_1373_' . bin2hex(random_bytes(4));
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
    $now = time();
    $stamp = gmdate('Y-m-d H:i:s', $now);

    foreach ([VISITOR => 'Visitor', OWNER => 'Owner'] as $id => $who) {
        $db->execute('INSERT INTO ' . $db->table('users') . " (ID, user_login, user_registered, display_name) VALUES (?, ?, '2026-01-01 00:00:00', ?)", [$id, strtolower($who), $who]);
        $db->execute('INSERT INTO ' . $db->table(Characters::TABLE) . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, $who, strtolower($who), $stamp]);
    }
    $state = static fn (array $inv, array $features): array => [
        'version' => 7,
        'inventory' => (object) $inv,
        'player' => ['currants' => 0, 'xp' => 5000, 'level' => 5],
        'systems' => ['home' => ['owned' => true, 'style' => 'meadow'], 'quests' => ['completed' => []], 'achievements' => ['unlocked' => []], 'features' => (object) $features],
    ];
    $saveOf = static fn (array $s): string => (string) json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => json_encode($s)]]);
    $saves = [
        VISITOR => $state(['apple' => 1], []),
        OWNER => $state([], ['butler' => ['owned' => true, 'name' => 'Pip', 'packages' => [], 'messages' => []]]),
    ];
    foreach ($saves as $id => $s) {
        $db->execute('INSERT INTO ' . $db->table(MultiplayerSave::TABLE) . ' (user_id, data, version, updated_at) VALUES (?, ?, 1, ?)', [$id, $saveOf($s), $stamp]);
    }
    $ledger = new Ledger($db, Economy::shared(), Ledger::RATE, Ledger::CAPACITY);
    $run = static fn (callable $fn) => Ledger::atomically($db, $fn);
    $run(function () use ($ledger, $now): void {
        $ledger->lock(VISITOR, $now);
        $ledger->lock(OWNER, $now);
    });

    $caps = Capabilities::fromDb($db);
    $visitHome = static function () use ($db, $site, $caps): array {
        $r = new Request(Method::Get, '/groddle/v1/homes/' . OWNER, [], [], [], '', true, 'groddle.test');
        $n = new Neighbours(new Seams($db, $site, $r, Reader::forUser(VISITOR, $caps, '', 'token')));
        return json_decode($n->home($r, (string) OWNER)->body, true);
    };

    // 1. Empty butler: neither full.
    $out['empty'] = $visitHome()['butler'];

    // 2. Insert 5 untaken package rows in groddle_butler_parcels (waiting, not yet in owner's save):
    //    packagesFull becomes true while messagesFull stays false (5 packages without messages < 10).
    $parcelsTbl = $db->table(ButlerParcels::TABLE);
    for ($i = 0; $i < 5; $i++) {
        $db->execute("INSERT INTO {$parcelsTbl} (id, owner_id, from_id, class_tsid, count, message, box, at_ms, created_at) VALUES (?, ?, ?, 'apple', 1, '', '', ?, ?)", [
            sprintf('butler-%016x', $i + 1),
            OWNER,
            VISITOR,
            $now * 1000 + $i,
            $stamp,
        ]);
    }
    $out['fivePackages'] = $visitHome()['butler'];

    // 3. Add 5 untaken message-only rows (5 packagesNoMessages + 5 messages = 10 >= MESSAGE_LIMIT):
    //    both packagesFull and messagesFull are now true.
    for ($i = 0; $i < 5; $i++) {
        $db->execute("INSERT INTO {$parcelsTbl} (id, owner_id, from_id, class_tsid, count, message, box, at_ms, created_at) VALUES (?, ?, ?, '', 0, 'hello', '', ?, ?)", [
            sprintf('butler-%016x', $i + 100),
            OWNER,
            VISITOR,
            $now * 1000 + 100 + $i,
            $stamp,
        ]);
    }
    $out['fivePackagesFiveMessages'] = $visitHome()['butler'];

    // Clear parcels so the Butler has room, then test void-retry on a short package!
    $db->execute("DELETE FROM {$parcelsTbl}");
    $r = new Request(Method::Post, ButlerParcels::ROUTE, [], [], [], '', true, 'groddle.test');
    $parcels = new ButlerParcels(new Seams($db, $site, $r, Reader::forUser(0, $caps, '', '')));
    $take = new ReflectionMethod(ButlerParcels::class, 'take');
    $op = 'butler-000000000000beef';
    // Visitor has 1 apple in ledger, tries to leave 10 -> refused 'short', writes 'void' row in groddle_trades.
    $out['shortFirst'] = $run(fn () => $take->invoke($parcels, $op, VISITOR, OWNER, ['items' => ['apple' => 10], 'currants' => 0], '', $now));
    // Retry the exact same op -> must still return 'short' (TEXT_SHORT), NEVER 'full' / TEXT_PACKAGE_FAIL!
    $out['shortRetry'] = $run(fn () => $take->invoke($parcels, $op, VISITOR, OWNER, ['items' => ['apple' => 10], 'currants' => 0], '', $now));
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
}
echo json_encode($out, JSON_UNESCAPED_SLASHES);
