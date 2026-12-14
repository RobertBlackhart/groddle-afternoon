<?php
/**
 * Runs the site repo's carry of the shared stacks on a house (groddle-afternoon-site src/LedgerDrop.php
 * carryStacks, lane roofkeep) against a throwaway MariaDB database and prints what happened as JSON
 * (tests/roofkeep-house-carry.test.js): the owner's house changed, each named stack still on the ground on
 * the carry's street goes where it is sent (that street, or another floor of the same house), once per op,
 * all or none; nobody else's place and no other owner.
 *
 *   php tests/fixtures/drops/ledger-drop-carry.php <engine public/minn> <groddle-afternoon-site> run <host> <user> <pass>
 */

declare(strict_types=1);
[, $engine, $extension, $mode, $host, $user, $pass] = $argv;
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
use Groddle\Minn\LedgerDrop;
use Minn\Db;

const PREFIX = 'wp_';
const OWNER = 7;
const OTHER = 9;

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

$name = 'test_groddle_carry_' . bin2hex(random_bytes(4));
$root = connect($host, $user, $pass);
$root->query("CREATE DATABASE `{$name}`");
$out = ['db' => $name];
try {
    $conn = connect($host, $user, $pass, $name);
    $manifest = json_decode((string) file_get_contents($extension . '/minn.json'), true);
    foreach (['groddle_ledger', 'groddle_ledger_items', 'groddle_trades', 'groddle_ledger_log', 'groddle_drops', 'groddle_ledger_credited'] as $t) {
        $conn->query('CREATE TABLE ' . PREFIX . $t . ' (' . implode(', ', $manifest['tables'][$t]) . ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    }
    $db = new Db($conn, PREFIX);
    $now = time();
    $ledger = new Ledger($db, Economy::shared(), Ledger::RATE, Ledger::CAPACITY);
    $run = static fn (callable $fn) => Ledger::atomically($db, $fn);
    $stamp = gmdate('Y-m-d H:i:s', $now);
    // id => [street, x, y, status, dropper]
    $rows = [
        'drop-00000000000000a1' => ['HOUSE-7', 900, -16, 'ground', OWNER],  // on the roof
        'drop-00000000000000b2' => ['HOUSE-7', 300, 153, 'ground', OTHER],  // in the attic
        'drop-00000000000000c3' => ['HOUSE-7', 1000, 620, 'ground', OTHER], // on the floor: not named
        'drop-00000000000000d4' => ['HOUSE-7', 700, -16, 'taken', OTHER],  // picked up already
        'drop-00000000000000e5' => ['HOME-7', 50, 680, 'ground', OWNER],    // on the house on the home street
        'drop-00000000000000f6' => ['HOUSE-9', 900, -16, 'ground', OTHER],  // someone else's house
    ];
    foreach ($rows as $id => [$street, $x, $y, $status, $by]) {
        $db->execute('INSERT INTO ' . $db->table(LedgerDrop::TABLE) . " (id, dropper_id, street, x, y, class_tsid, count, status, created_at) VALUES (?, ?, ?, ?, ?, 'cherry', 1, ?, ?)", [$id, $by, $street, $x, $y, $status, $stamp]);
    }
    $where = static function () use ($db): array {
        $o = [];
        foreach ($db->rows('SELECT id, street, x, y FROM ' . $db->table(LedgerDrop::TABLE) . ' ORDER BY id') as $r) {
            $o[(string) $r['id']] = [(string) $r['street'], (int) $r['x'], (int) $r['y']];
        }
        return $o;
    };
    $op1 = 'carry-' . bin2hex(random_bytes(8));
    $up = [
        ['drop' => 'drop-00000000000000a1', 'street' => 'HOUSE-7-1', 'x' => 300, 'y' => 153],
        ['drop' => 'drop-00000000000000b2', 'street' => 'HOUSE-7-1', 'x' => 0, 'y' => 153],
        ['drop' => 'drop-00000000000000d4', 'street' => 'HOUSE-7-1', 'x' => 100, 'y' => 153],
        ['drop' => 'drop-00000000000000f6', 'street' => 'HOUSE-7-1', 'x' => 100, 'y' => 153],
    ];
    $call = LedgerDrop::carryCall(['op' => $op1, 'id' => OWNER, 'street' => 'HOUSE-7', 'moves' => $up]);
    $out['call'] = $call;
    $one = [['drop' => 'drop-00000000000000e5', 'street' => 'HOME-7', 'x' => 50, 'y' => 520]];
    $out['bad'] = [
        'op' => LedgerDrop::carryCall(['op' => 'shift-0000000000000001', 'id' => OWNER, 'street' => 'HOUSE-7', 'moves' => $up]),
        'tower' => LedgerDrop::carryCall(['op' => $op1, 'id' => OWNER, 'street' => 'TOWER-7-1', 'moves' => [['drop' => 'drop-00000000000000a1', 'street' => 'TOWER-7-1', 'x' => 1, 'y' => 1]]]),
        'public' => LedgerDrop::carryCall(['op' => $op1, 'id' => OWNER, 'street' => 'LA5101HF7F429V', 'moves' => $one]),
        'homeUp' => LedgerDrop::carryCall(['op' => $op1, 'id' => OWNER, 'street' => 'HOME-7', 'moves' => [['drop' => 'drop-00000000000000e5', 'street' => 'HOUSE-7', 'x' => 50, 'y' => 520]]]),
        'otherHouse' => LedgerDrop::carryCall(['op' => $op1, 'id' => OWNER, 'street' => 'HOUSE-7', 'moves' => [['drop' => 'drop-00000000000000a1', 'street' => 'HOUSE-9-1', 'x' => 1, 'y' => 1]]]),
        'twice' => LedgerDrop::carryCall(['op' => $op1, 'id' => OWNER, 'street' => 'HOUSE-7', 'moves' => [$up[0], $up[0]]]),
        'none' => LedgerDrop::carryCall(['op' => $op1, 'id' => OWNER, 'street' => 'HOUSE-7', 'moves' => []]),
    ];
    $out['before'] = $where();
    // Another player names the owner's house: refused, nothing moves.
    $out['other'] = $run(fn () => LedgerDrop::carryStacks($db, $ledger, ['op' => 'carry-' . bin2hex(random_bytes(8)), 'id' => OTHER, 'street' => 'HOUSE-7', 'moves' => $up], $now));
    $out['afterOther'] = $where();
    // A transaction that fails after the carry leaves nothing moved and nothing recorded.
    try {
        $run(function () use ($db, $ledger, $call, $now): void {
            LedgerDrop::carryStacks($db, $ledger, $call, $now);
            throw new RuntimeException('lost before commit');
        });
    } catch (RuntimeException) {
    }
    $out['afterFailed'] = $where();
    $out['first'] = $run(fn () => LedgerDrop::carryStacks($db, $ledger, $call, $now));
    $out['afterFirst'] = $where();
    // Asked again (an answer lost on the way back): nothing moves twice, the same answer.
    $out['retry'] = $run(fn () => LedgerDrop::carryStacks($db, $ledger, $call, $now));
    $out['afterRetry'] = $where();
    // On the home street: up onto the new roof, the same street.
    $out['street'] = $run(fn () => LedgerDrop::carryStacks($db, $ledger, LedgerDrop::carryCall(['op' => 'carry-' . bin2hex(random_bytes(8)), 'id' => OWNER, 'street' => 'HOME-7', 'moves' => $one]), $now));
    $out['logged'] = (int) $db->value('SELECT COUNT(*) FROM ' . $db->table(Ledger::LOG) . " WHERE kind = 'carry'");
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
}
echo json_encode($out, JSON_UNESCAPED_SLASHES);
