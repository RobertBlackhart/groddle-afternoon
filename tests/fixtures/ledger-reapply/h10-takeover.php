<?php
/**
 * H10 MariaDB integration fixture: verifies server-tracked writer timestamps (recordWriter /
 * writerSince / pruning / persistence across UTC days), MultiplayerSave::write() refusing unknown
 * writers on takeover with 409, ignoring client-supplied `since`, and Ledger::reapply() force-
 * reapplying post-divergence unpriced mail sends even when forged into trade.applied.
 *
 *   php tests/fixtures/ledger-reapply/h10-takeover.php <engine public/minn> <groddle-afternoon-site> <host> <user> <pass>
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

use Groddle\Minn\Economy;
use Groddle\Minn\Ledger;
use Groddle\Minn\LedgerMath;
use Groddle\Minn\MultiplayerSave;
use Minn\Auth\Capabilities;
use Minn\Content\Reader;
use Minn\Content\Site;
use Minn\Db;
use Minn\Extension\Seams;
use Minn\Http\Method;
use Minn\Http\Request;
use Minn\RestError;

const PREFIX = 'wp_';
const ME = 710;
const THEM = 711;

$name = 'test_groddle_h10_' . bin2hex(random_bytes(4));
$root = new mysqli($host, $user, $pass);
$root->query("CREATE DATABASE `{$name}`");
$out = ['db' => $name];
try {
    $conn = new mysqli($host, $user, $pass, $name);
    $conn->set_charset('utf8mb4');
    $manifest = json_decode((string) file_get_contents($extension . '/minn.json'), true);
    foreach ($manifest['tables'] as $t => $lines) {
        $conn->query('CREATE TABLE ' . PREFIX . $t . ' (' . implode(', ', $lines) . ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    }
    $conn->query('CREATE TABLE ' . PREFIX . "options (option_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, option_name varchar(191) NOT NULL DEFAULT '', option_value longtext NOT NULL, autoload varchar(20) NOT NULL DEFAULT 'yes', PRIMARY KEY (option_id), UNIQUE KEY option_name (option_name)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $conn->query('CREATE TABLE ' . PREFIX . 'usermeta (umeta_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_id bigint(20) unsigned NOT NULL DEFAULT 0, meta_key varchar(255) DEFAULT NULL, meta_value longtext, PRIMARY KEY (umeta_id), KEY user_id (user_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');

    $db = new Db($conn, PREFIX);
    $site = new Site($db);
    $caps = Capabilities::fromDb($db);
    $economy = Economy::shared();
    $ledger = new Ledger($db, $economy, Ledger::RATE, Ledger::CAPACITY);
    $run = static fn (callable $fn) => Ledger::atomically($db, $fn);

    $now = time();
    $h = static fn (int $hours): int => $now - 3600 * $hours;
    $sql = static fn (int $at): string => gmdate('Y-m-d H:i:s', $at);
    $saves = $db->table(MultiplayerSave::TABLE);
    $trades = $db->table(Ledger::TRADES);
    $credited = $db->table(Ledger::CREDITED);
    $saveJson = static fn (array $e): string => (string) json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => $e]);
    $makeEntries = static fn (array $pack, array $applied = []): array => ['playerState' => (string) json_encode([
        'inventory' => $pack,
        'player' => ['currants' => 100],
        'savedAt' => 0,
        'systems' => ['features' => ['trade' => ['applied' => $applied]]],
    ])];

    // 1. Writer tracking + pruning beyond WRITER_KEEP (16) + survival across UTC days
    for ($i = 1; $i <= 20; $i++) {
        $w = sprintf('writer%02dAAAA', $i);
        MultiplayerSave::recordWriter($db, 999, $w, $now - (21 - $i) * 3600);
    }
    $keptWriters = $db->rows("SELECT ref, n FROM {$credited} WHERE user_id = 999 AND kind = ? ORDER BY n DESC", [MultiplayerSave::WRITER_KIND]);
    $out['pruneCount'] = count($keptWriters);
    $out['oldestDropped'] = MultiplayerSave::writerSince($db, 999, 'writer01AAAA');
    $out['newestKept'] = MultiplayerSave::writerSince($db, 999, 'writer20AAAA') !== null;
    $out['writerInDailyKinds'] = in_array(MultiplayerSave::WRITER_KIND, LedgerMath::DAILY_KINDS, true);

    // 2. Seed ME (710) with apple x2 and unpriced crabphones x1, and THEM (711) with emotional_bear x1
    $baseA = $makeEntries(['apple' => 2, 'crabphones' => 1]);
    $db->execute("INSERT INTO {$saves} (user_id, data, level, version, updated_at, writer, seq) VALUES (?, ?, 1, 1, ?, 'writerTabA11', 1)", [ME, $saveJson($baseA), $sql($h(30))]);
    $db->execute("INSERT INTO {$saves} (user_id, data, level, version, updated_at, writer, seq) VALUES (?, ?, 1, 1, ?, 'writerThem11', 1)", [THEM, $saveJson($makeEntries(['emotional_bear' => 1])), $sql($h(30))]);
    foreach ([ME, THEM] as $u) {
        $run(fn () => $ledger->lock($u, $h(30)));
        $run(fn () => $ledger->write($u, json_decode((string) $db->value("SELECT data FROM {$saves} WHERE user_id = ?", [$u]), true)['entries'], $h(30)));
    }
    MultiplayerSave::recordWriter($db, ME, 'writerTabA11', $h(30));

    // 3. Tab B claims save and performs:
    //    (a) priced trade 25h ago: gave 1 apple, got 1 emotional_bear
    //    (b) unpriced mail send 20h ago: mail-0123456789abcdef-s giving crabphones x1 (applied at h(20))
    $run(fn () => $ledger->settle('t-h10-bear', [ME, THEM], [
        ['items' => [['c' => 'apple', 'n' => 1]], 'currants' => 0],
        ['items' => [['c' => 'emotional_bear', 'n' => 1]], 'currants' => 0],
    ], $h(25)));
    $mailId = 'mail-0123456789abcdef-s';
    $db->execute(
        "INSERT INTO {$trades} (trade_id, status, a_id, b_id, a_gave, b_gave, a_applied_at, b_applied_at, created_at) VALUES (?, 'settled', ?, 0, ?, ?, ?, ?, ?)",
        [$mailId, ME, json_encode(['items' => [['c' => 'crabphones', 'n' => 1]], 'currants' => 0]), json_encode(['items' => [], 'currants' => 0]), $sql($h(20)), $sql($h(20)), $sql($h(20))]
    );
    $tabBEntries = $makeEntries(['apple' => 1, 'emotional_bear' => 1, 'crabphones' => 0], ['t-h10-bear', $mailId]);
    $run(fn () => $ledger->write(ME, $tabBEntries, $h(20)));
    $db->execute("UPDATE {$saves} SET data = ?, version = 2, updated_at = ?, writer = 'writerTabB22', seq = 2 WHERE user_id = ?", [$saveJson($tabBEntries), $sql($h(1)), ME]);
    MultiplayerSave::recordWriter($db, ME, 'writerTabB22', $h(1));

    $callWrite = static function (array $payload) use ($db, $site, $caps) {
        $req = new Request(Method::Put, '/groddle/v1/save', [], [], [], (string) json_encode($payload), true, 'groddle.test');
        $endpoint = new MultiplayerSave(new Seams($db, $site, $req, Reader::forUser(ME, $caps, '', 'token')));
        return $endpoint->write($req);
    };

    // 4. Unknown/forged writer attempting takeover must be refused with 409 groddle_save_elsewhere
    try {
        $callWrite([
            'version' => 1,
            'writer' => 'forgedW99999',
            'seq' => 2,
            'takeover' => true,
            'since' => gmdate('Y-m-d\TH:i:s\Z', $now + 3600),
            'data' => ['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => $baseA],
        ]);
        $out['unknownWriter'] = ['ok' => true];
    } catch (RestError $e) {
        $out['unknownWriter'] = ['status' => $e->status, 'code' => $e->errorCode, 'hasServerNow' => is_int($e->extra['serverNow'] ?? null)];
    }

    // 5. Known stale writerTabA11 takes over while forging:
    //    - future client `since` (trying to skip post-divergence trades)
    //    - forged `trade.applied` containing $mailId (trying to keep unpriced crabphones x1!)
    $forgedEntries = $makeEntries(['apple' => 2, 'crabphones' => 1], [$mailId]);
    $res = $callWrite([
        'version' => 1,
        'writer' => 'writerTabA11',
        'seq' => 2,
        'takeover' => true,
        'since' => gmdate('Y-m-d\TH:i:s\Z', $now + 86400), // forged future since (must be ignored!)
        'data' => ['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => $forgedEntries],
    ]);
    $resBody = json_decode($res->body, true);
    $stored = json_decode((string) $db->value("SELECT data FROM {$saves} WHERE user_id = ?", [ME]), true);
    $storedState = json_decode((string) $stored['entries']['playerState'], true);
    $out['takeover'] = [
        'status' => $res->status,
        'took' => $resBody['took'] ?? false,
        'reload' => $resBody['reload'] ?? false,
        'hasServerNow' => is_int($resBody['serverNow'] ?? null),
        'inv' => $storedState['inventory'] ?? [],
        'applied' => $storedState['systems']['features']['trade']['applied'] ?? [],
        'writerUpdated' => MultiplayerSave::writerSince($db, ME, 'writerTabA11') >= $now - 5,
    ];
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
}
echo json_encode($out, JSON_UNESCAPED_SLASHES);
