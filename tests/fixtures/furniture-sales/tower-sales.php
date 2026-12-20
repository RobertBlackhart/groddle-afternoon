<?php
/**
 * Real-database integration test for I422 (Tower furniture sales):
 * runs groddle-afternoon-site src/LedgerFurniture.php against a throwaway MariaDB
 * database and prints JSON results for tests/tower-furniture-sale-i422.test.js.
 *
 *   php tests/fixtures/furniture-sales/tower-sales.php <engine public/minn> <groddle-afternoon-site> <host> <user> <pass>
 */

declare(strict_types=1);

[, $engine, $extension, $host, $user, $pass] = $argv;
define('ABSPATH', sys_get_temp_dir() . '/');
define('MINN_ENGINE_DIR', $engine);
define('GRODDLE_REALTIME_SECRET', str_repeat('k', 48));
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
use Groddle\Minn\LedgerFurniture;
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
const OWNER = 7;
const VISITOR = 9;
const OTHER = 10;

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

$name = 'test_groddle_tower_furn_' . bin2hex(random_bytes(4));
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
    foreach ([OWNER => 'Ada', VISITOR => 'Bo', OTHER => 'Cy'] as $id => $who) {
        $db->execute('INSERT INTO ' . $db->table('users') . " (ID, user_login, user_registered, display_name) VALUES (?, ?, '2026-01-01 00:00:00', ?)", [$id, strtolower($who), $who]);
    }

    // Owner has:
    // - House ground floor: piece id 4 (furniture_chair)
    // - Built 3-floor Tower (floors 0, 1, 2):
    //   - Floor 0: piece id 4 (furniture_chair)
    //   - Floor 1: empty
    //   - Floor 2: piece id 4 (furniture_table), piece id 5 (furniture_tablelamp, on: 4),
    //              piece id 6 (non-empty SDB), piece id 7 (empty SDB), piece id 8 (unsellable furniture_door)
    $ownerState = [
        'inventory' => (object) [],
        'player' => ['currants' => 0],
        'systems' => [
            'home' => ['owned' => true],
            'features' => [
                'home-tower' => ['built' => true, 'floors' => 3],
                'homes' => [
                    'decor' => [
                        'wallSegments' => 7,
                        'placed' => [
                            ['id' => 4, 'classTsid' => 'furniture_chair', 'x' => 150, 'y' => 620],
                        ],
                        'storage' => (object) [],
                    ],
                    'towerDecor' => [
                        [
                            'wallSegments' => 6,
                            'placed' => [
                                ['id' => 4, 'classTsid' => 'furniture_chair', 'x' => 220, 'y' => 620],
                            ],
                            'storage' => (object) [],
                        ],
                        [
                            'wallSegments' => 6,
                            'placed' => [],
                            'storage' => (object) [],
                        ],
                        [
                            'wallSegments' => 6,
                            'placed' => [
                                ['id' => 4, 'classTsid' => 'furniture_table', 'x' => 420, 'y' => 620],
                                ['id' => 5, 'classTsid' => 'furniture_tablelamp', 'x' => 420, 'y' => 560, 'on' => 4],
                                ['id' => 6, 'classTsid' => 'bag_furniture_sdb', 'x' => 500, 'y' => 620, 'display' => ['classTsid' => 'apple', 'count' => 2]],
                                ['id' => 7, 'classTsid' => 'bag_furniture_sdb', 'x' => 580, 'y' => 620],
                                ['id' => 8, 'classTsid' => 'furniture_door', 'x' => 660, 'y' => 620],
                            ],
                            'storage' => (object) [],
                        ],
                    ],
                ],
            ],
        ],
    ];
    $visitorState = [
        'inventory' => (object) [],
        'player' => ['currants' => 5000],
        'systems' => ['home' => ['owned' => true], 'features' => ['homes' => ['decor' => ['wallSegments' => 7, 'placed' => [], 'storage' => (object) []]]]],
    ];
    $writeSave = static function (int $id, array $s) use ($db, $now): void {
        $payload = json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => json_encode($s)]]);
        $db->execute(
            'INSERT INTO ' . $db->table(MultiplayerSave::TABLE) . ' (user_id, data, version, updated_at) VALUES (?, ?, 1, ?) ON DUPLICATE KEY UPDATE data = VALUES(data), version = version + 1, updated_at = VALUES(updated_at)',
            [$id, $payload, gmdate('Y-m-d H:i:s', $now)]
        );
    };
    $writeSave(OWNER, $ownerState);
    $writeSave(VISITOR, $visitorState);
    $writeSave(OTHER, $visitorState);

    $ledger = new Ledger($db, Economy::shared(), Ledger::RATE, Ledger::CAPACITY);
    Ledger::atomically($db, static function () use ($ledger, $now): void {
        foreach ([OWNER, VISITOR, OTHER] as $id) {
            $ledger->lock($id, $now);
        }
    });

    $caps = Capabilities::fromDb($db);
    $seams = static fn (int $as, Request $r): Seams => new Seams($db, $site, $r, Reader::forUser($as, $caps, '', $as > 0 ? 'token-' . $as : ''));
    $asOwner = static function (Method $m, string $path, string $body, callable $call) use ($seams): array {
        $r = new Request($m, $path, [], [], [], $body, true, 'groddle.test');
        try {
            $res = $call(new LedgerFurniture($seams(OWNER, $r)), $r);
            return ['http' => $res->status] + json_decode($res->body, true);
        } catch (RestError $e) {
            return ['http' => $e->status, 'code' => $e->errorCode, 'text' => $e->getMessage()];
        }
    };
    $price = static fn (int $uid, int $p): array => $asOwner(Method::Put, '/groddle/v1/homes/sales', (string) json_encode(['uid' => $uid, 'price' => $p]), static fn (LedgerFurniture $f, Request $r) => $f->price($r));
    $dontSell = static fn (int $uid): array => $asOwner(Method::Delete, "/groddle/v1/homes/sales/{$uid}", '', static fn (LedgerFurniture $f, Request $r) => $f->dontSell($r, (string) $uid));
    $mine = static fn (): array => $asOwner(Method::Get, '/groddle/v1/homes/sales', '', static fn (LedgerFurniture $f, Request $r) => $f->mine($r));
    $collect = static fn (string $op): array => $asOwner(Method::Post, "/groddle/v1/homes/sales/{$op}/collect", '', static fn (LedgerFurniture $f, Request $r) => $f->collect($r, $op));
    $buy = static function (string $op, int $buyer, int $p, ?string $street = null) use ($seams): array {
        $payload = ['op' => $op, 'buyer' => $buyer, 'owner' => OWNER, 'price' => $p];
        if ($street !== null) {
            $payload['street'] = $street;
        }
        $json = (string) json_encode($payload);
        $sig = ServiceCall::sign('POST', LedgerFurniture::ROUTE, time(), bin2hex(random_bytes(8)), $json, GRODDLE_REALTIME_SECRET);
        $r = new Request(Method::Post, LedgerFurniture::ROUTE, [], [ServiceCall::HEADER => $sig], [], $json, true, 'groddle.test');
        try {
            $res = (new LedgerFurniture($seams(0, $r)))->buy($r);
            return ['http' => $res->status] + json_decode($res->body, true);
        } catch (RestError $e) {
            return ['http' => $e->status, 'code' => $e->errorCode];
        }
    };

    $tower2TableUid = LedgerFurniture::towerUid(2, 4); // 3000004
    $tower2FullSdbUid = LedgerFurniture::towerUid(2, 6); // 3000006
    $tower2EmptySdbUid = LedgerFurniture::towerUid(2, 7); // 3000007
    $tower2DoorUid = LedgerFurniture::towerUid(2, 8); // 3000008
    $tower3UnbuiltUid = LedgerFurniture::towerUid(3, 1); // 4000001

    // Listing rejections
    $out['priceNonEmpty'] = $price($tower2FullSdbUid, 200);
    $out['priceDoor'] = $price($tower2DoorUid, 200);
    $out['priceUnbuiltFloor'] = $price($tower3UnbuiltUid, 200);

    // Listing successes (house ground floor id=4, Tower floor 2 id=4 and id=7)
    $out['priceHouse'] = $price(4, 100);
    $out['priceTower'] = $price($tower2TableUid, 500);
    $out['priceTowerEdit'] = $price($tower2TableUid, 750);
    $out['priceTowerEmptySdb'] = $price($tower2EmptySdbUid, 300);

    $listed = $mine()['listed'] ?? [];
    $out['listedUids'] = array_column($listed, 'uid');
    $byUid = [];
    foreach ($listed as $row) {
        $byUid[$row['uid']] = $row;
    }
    $towerOp = $byUid[$tower2TableUid]['op'];
    $sdbOp = $byUid[$tower2EmptySdbUid]['op'];
    $houseOp = $byUid[4]['op'];

    // Buy rejections on Tower floor 2 piece
    $out['buyWrongTowerFloor'] = $buy($towerOp, VISITOR, 750, 'TOWER_7_0');
    $out['buyFromHouse'] = $buy($towerOp, VISITOR, 750, 'HOUSE_7');
    $out['buyNoStreet'] = $buy($towerOp, VISITOR, 750, null);
    $out['buyHouseFromTower'] = $buy($houseOp, VISITOR, 100, 'TOWER_7_2');
    $out['buyStalePrice'] = $buy($towerOp, VISITOR, 500, 'TOWER_7_2');
    $out['buySelf'] = $buy($towerOp, OWNER, 750, 'TOWER_7_2');

    // Fill the previously empty SDB on Tower floor 2 after listing it -> buy must refuse!
    $ownerState['systems']['features']['homes']['towerDecor'][2]['placed'][3]['display'] = ['classTsid' => 'apple', 'count' => 1];
    $writeSave(OWNER, $ownerState);
    $out['buyFilledSdb'] = $buy($sdbOp, VISITOR, 300, 'TOWER_7_2');

    // Valid buy on exact Tower floor TOWER_7_2
    $out['buyTowerOk'] = $buy($towerOp, VISITOR, 750, 'TOWER_7_2');
    $out['buyTowerDoubleOther'] = $buy($towerOp, OTHER, 750, 'TOWER_7_2');
    $out['buyTowerRetrySame'] = $buy($towerOp, VISITOR, 750, 'TOWER_7_2');
    $out['visitorAfter'] = $ledger->peek(VISITOR);

    // catchUp on owner's stored save: removes ONLY piece id=4 on towerDecor[2], clears lamp on=4, leaves house & floor 0 untouched
    $rawSave = json_decode((string) $db->value('SELECT data FROM ' . $db->table(MultiplayerSave::TABLE) . ' WHERE user_id = ?', [OWNER]), true);
    $caught = $ledger->catchUp(OWNER, $rawSave['entries'], $now);
    $caughtState = json_decode((string) $caught['entries']['playerState'], true);
    $out['catchUpChanged'] = $caught['changed'];
    $out['catchUpHouseIds'] = array_column($caughtState['systems']['features']['homes']['decor']['placed'], 'id');
    $out['catchUpTower0Ids'] = array_column($caughtState['systems']['features']['homes']['towerDecor'][0]['placed'], 'id');
    $out['catchUpTower2Ids'] = array_column($caughtState['systems']['features']['homes']['towerDecor'][2]['placed'], 'id');
    $lamp = $caughtState['systems']['features']['homes']['towerDecor'][2]['placed'][0] ?? [];
    $out['catchUpLampOn'] = array_key_exists('on', $lamp) ? $lamp['on'] : 'MISSING';
    $out['catchUpApplied'] = $caughtState['systems']['features']['trade']['applied'] ?? [];

    // Owner collects pile & cancels house listing
    $piles = $mine()['piles'] ?? [];
    $out['piles'] = $piles;
    $out['collect'] = $collect($towerOp);
    $out['ownerCurrantsAfter'] = (int) ($ledger->peek(OWNER)['currants'] ?? -1);
    $out['dontSellHouse'] = array_column($dontSell(4)['listed'] ?? [], 'uid');
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
}
echo json_encode($out);
