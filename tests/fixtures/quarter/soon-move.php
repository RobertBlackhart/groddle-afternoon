<?php
/**
 * Floor 1 kept for something new (Austin 2026-12-12): runs the site's one-time move (groddle-afternoon-site
 * src/SoonMove.php, bin/apartment-soon-move.php) against a throwaway MariaDB database, the floors read from the
 * game's own street JSON, and prints what happened as JSON (tests/apartment-soon-move.test.js): the plan
 * without apply writing nothing; Ada's apartment on 110 moving to 210 with everything that was hers (paid,
 * claimed_at, show_name, lot_name, home_house, her key holder, her save); Bo's 120 going to 320 because Cy holds
 * 220; one op and one letter each; a second run changing nothing. The database
 * (test_groddle_soonmove_<hex>) is made here and dropped at the end. The players are made-up fixtures.
 *
 *   php tests/fixtures/quarter/soon-move.php <engine public/minn> <groddle-afternoon-site> <game public/> <host> <user> <pass>
 */

declare(strict_types=1);

[, $engine, $extension, $public, $host, $user, $pass] = $argv;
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

use Groddle\Minn\HomesMap;
use Groddle\Minn\LedgerMail;
use Groddle\Minn\MultiplayerSave;
use Groddle\Minn\Quarter;
use Groddle\Minn\SoonMove;
use Minn\Db;

const PREFIX = 'wp_';
const ADA = 961;  // holds 110 on floor 1, with a key given to Bo and things in her apartment
const BO = 962;   // holds 120 on floor 1; 220 is Cy's
const CY = 963;   // holds 220 on floor 2
const DI = 964;   // a Quarter lot, nothing to do with it
const SD1 = 'GNV6EBBIS2V2JB8';
const SD2 = 'GNV6ECKIS2V26JU';
const SD3 = 'GNV6EDVIS2V2SFD';
const BLOCK = 'GQRMM1100BLOCK1';
const CLAIMED = '2026-12-12 08:00:00';

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

$name = 'test_groddle_soonmove_' . bin2hex(random_bytes(4));
$root = connect($host, $user, $pass);
$root->query("CREATE DATABASE `{$name}`");
$out = ['db' => $name];
try {
    $conn = connect($host, $user, $pass, $name);
    $conn->query("SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'");
    $manifest = json_decode((string) file_get_contents($extension . '/minn.json'), true);
    foreach ($manifest['tables'] as $t => $cols) {
        $conn->query('CREATE TABLE ' . PREFIX . $t . ' (' . implode(', ', $cols) . ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    }
    $db = new Db($conn, PREFIX);
    $lots = $db->table(Quarter::TABLE);
    $ops = $db->table(Quarter::OPS);
    $mail = $db->table(LedgerMail::TABLE);
    $keys = $db->table('groddle_apartment_keys');
    $saves = $db->table(MultiplayerSave::TABLE);
    $add = static fn (string $street, int $lot, int $id, string $kind, array $o = []) => $db->execute(
        "INSERT INTO {$lots} (street, lot, user_id, claimed_at, show_name, lot_name, paid, home_house, kind) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [$street, $lot, $id, CLAIMED, $o['show'] ?? 1, $o['name'] ?? '', $o['paid'] ?? 1500, $o['house'] ?? 0, $kind]
    );
    $add(SD1, 110, ADA, 'apartment', ['show' => 0, 'name' => 'Nook', 'house' => 1]);
    $add(SD1, 120, BO, 'apartment', ['paid' => 0]);
    $add(SD2, 220, CY, 'apartment');
    $add(BLOCK, 1105, DI, 'lot', ['paid' => 4000]);
    $db->execute("INSERT INTO {$keys} (owner_id, holder_id, granted_at) VALUES (?, ?, ?)", [ADA, BO, CLAIMED]);
    // Ada's apartment as her save holds it: furniture placed, a balcony garden (keyed by her, not by the door).
    $state = ['player' => ['currants' => 10], 'systems' => ['features' => ['homes' => ['apartment' => ['placed' => [['id' => 1, 'classTsid' => 'furniture_chair', 'x' => 40]], 'balcony' => ['plots' => ['a' => 'herb']]]]]]];
    $saveJson = (string) json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => json_encode($state)]]);
    $db->execute("INSERT INTO {$saves} (user_id, data, version, updated_at) VALUES (?, ?, 1, ?)", [ADA, $saveJson, CLAIMED]);

    $all = static fn (): array => $db->rows("SELECT street, lot, user_id, claimed_at, show_name, lot_name, paid, home_house, kind FROM {$lots} ORDER BY user_id");
    $before = $all();
    $places = HomesMap::placesAt($public);
    $now = strtotime('2026-12-13 09:00:00 UTC');

    // —— The plan: nothing written ——
    $out['plan'] = SoonMove::run($db, $places, false, $now);
    $out['planWrote'] = ['rows' => $all() === $before, 'ops' => (int) $db->value("SELECT COUNT(*) FROM {$ops}"), 'mail' => (int) $db->value("SELECT COUNT(*) FROM {$mail}")];

    // —— The move ——
    $out['apply'] = SoonMove::run($db, $places, true, $now);
    $out['rows'] = $all();
    $out['ops'] = $db->rows("SELECT op, user_id, kind, street, lot, currants, at FROM {$ops} ORDER BY user_id");
    $out['letters'] = array_map(static fn (array $r): array => $r + ['subject' => LedgerMail::subject($r)], $db->rows("SELECT from_id, to_id, deliver_to, text, class_tsid, count, currants, postage, status FROM {$mail} ORDER BY to_id"));
    $out['keys'] = $db->rows("SELECT owner_id, holder_id FROM {$keys}");
    $out['saveKept'] = (string) $db->value("SELECT data FROM {$saves} WHERE user_id = ?", [ADA]) === $saveJson;
    $out['heldAda'] = Quarter::apartmentFor($db, ADA, ADA);

    // —— Again: nobody left on the floor, nothing changes ——
    $rowsAfter = $all();
    $out['again'] = SoonMove::run($db, $places, true, $now + 60);
    $out['againWrote'] = ['rows' => $all() === $rowsAfter, 'ops' => (int) $db->value("SELECT COUNT(*) FROM {$ops}"), 'mail' => (int) $db->value("SELECT COUNT(*) FROM {$mail}")];
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
}
echo json_encode($out);
