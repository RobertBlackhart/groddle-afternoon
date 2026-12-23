<?php
/**
 * I718: a seller's slip with an auction (site src/LedgerAuction.php slipText), through the real routes on a
 * throwaway MariaDB database (test_groddle_i718_<hex>, from the site's minn.json declarations, dropped at the
 * end): listed, browsed, bought, delivered, cancelled, reported and taken down. Prints JSON for
 * tests/auction-slip-i718.test.js.
 *
 *   php tests/fixtures/auction-slip-i718/slip.php <engine public/minn> <groddle-afternoon-site> <host> <user> <pass>
 */

declare(strict_types=1);

[, $engine, $extension, $host, $user, $pass] = $argv;
define('ABSPATH', sys_get_temp_dir() . '/');
define('MINN_ENGINE_DIR', $engine);
define('GRODDLE_REALTIME_SECRET', str_repeat('n', 48));
require $engine . '/src/Minn/Autoloader.php';
Minn\Autoloader::register();
spl_autoload_register(static function (string $class) use ($extension): void {
    $prefix = 'Groddle\\Minn\\';
    if (str_starts_with($class, $prefix) && is_file($file = $extension . '/src/' . substr($class, strlen($prefix)) . '.php')) {
        require $file;
    }
});
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

use Groddle\Minn\AdminAuctions;
use Groddle\Minn\AdminConsole;
use Groddle\Minn\LedgerAuction;
use Groddle\Minn\MultiplayerSave;
use Groddle\Minn\TicketStore;
use Minn\Auth\Capabilities;
use Minn\Content\Reader;
use Minn\Content\Site;
use Minn\Db;
use Minn\Extension\Seams;
use Minn\Http\Method;
use Minn\Http\Request;
use Minn\RestError;

const PREFIX = 'wp_';
const BO = 9;
const CY = 11;
const ADMIN = 1;

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

$name = 'test_groddle_i718_' . bin2hex(random_bytes(4));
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
    foreach ([ADMIN => 'Admin', BO => 'Bo', CY => 'Cy'] as $id => $n) {
        $db->execute('INSERT INTO ' . $db->table('users') . ' (ID, user_login, display_name, user_registered) VALUES (?, ?, ?, ?)', [$id, "player-{$id}", $n, $stamp]);
        $db->execute('INSERT INTO ' . $db->table('groddle_players') . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, $n, strtolower($n), $stamp]);
        // Each holds nine Cherries.
        $state = ['inventory' => ['cherry' => 9], 'player' => ['currants' => 100, 'level' => 10]];
        $data = json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => json_encode($state)]]);
        $db->execute('INSERT INTO ' . $db->table(MultiplayerSave::TABLE) . ' (user_id, data, version, updated_at) VALUES (?, ?, 1, ?)', [$id, $data, $stamp]);
    }

    $caps = Capabilities::fromDb($db);
    $seams = static fn (int $as, Request $r): Seams => new Seams($db, $site, $r, Reader::forUser($as, $caps, '', $as > 0 ? 'token-' . $as : ''));
    $as = static function (int $who, Method $method, string $path, array $body, callable $call) use ($seams): array {
        $r = new Request($method, $path, [], [], [], $body === [] ? '' : (string) json_encode($body), true, 'groddle.test');
        try {
            $res = $call($seams($who, $r), $r);
            return ['http' => $res->status] + json_decode($res->body, true);
        } catch (RestError $e) {
            return ['http' => $e->status, 'code' => $e->errorCode];
        }
    };
    $t = $db->table(LedgerAuction::TABLE);
    $sell = static fn (int $who, array $body) => $as($who, Method::Post, '/groddle/v1/auctions', $body, static fn (Seams $s, Request $r) => (new LedgerAuction($s))->start($r));
    $do = static fn (int $who, string $id, string $verb, array $body = []) => $as($who, Method::Post, "/groddle/v1/auctions/{$id}/{$verb}", $body, static fn (Seams $s, Request $r) => (new LedgerAuction($s))->{$verb}($r, $id));
    $mine = static fn (int $who) => $as($who, Method::Get, '/groddle/v1/auctions/mine', [], static fn (Seams $s, Request $r) => (new LedgerAuction($s))->mine($r));
    $browse = static fn (int $who) => $as($who, Method::Get, '/groddle/v1/auctions', [], static fn (Seams $s, Request $r) => (new LedgerAuction($s))->browse($r));
    $id = static fn (int $n): string => sprintf('d%015d', $n);
    $words = "  Found under\nthe <b>old</b> bridge\u{202E} by\u{0007} Uralia  ";
    $out['listed'] = $sell(BO, ['id' => $id(1), 'c' => 'cherry', 'n' => 2, 'cost' => 10, 'slip' => $words]);
    $out['again'] = $sell(BO, ['id' => $id(1), 'c' => 'cherry', 'n' => 2, 'cost' => 10, 'slip' => 'Other words']);
    $out['old'] = $sell(BO, ['id' => $id(2), 'c' => 'cherry', 'n' => 1, 'cost' => 10]);
    $out['third'] = $sell(BO, ['id' => $id(3), 'c' => 'cherry', 'n' => 1, 'cost' => 10, 'slip' => 'Mean words']);
    $out['fourth'] = $sell(BO, ['id' => $id(4), 'c' => 'cherry', 'n' => 1, 'cost' => 10, 'slip' => 'Coming home']);
    $out['odd'] = $sell(BO, ['id' => $id(5), 'c' => 'cherry', 'n' => 1, 'cost' => 10, 'slip' => ['x' => 1]]);
    $out['stored'] = array_column($db->rows("SELECT id, slip FROM {$t} ORDER BY id"), 'slip', 'id');
    $out['browse'] = $browse(CY);
    $out['report'] = $do(CY, $id(3), 'report', ['why' => 'rude']);
    $out['reportAgain'] = $do(CY, $id(3), 'report', ['why' => 'rude']);
    $out['reportPlain'] = $do(CY, $id(2), 'report', []);
    $ticket = (array) (new TicketStore($db))->find((int) ($out['report']['ticket'] ?? 0));
    $out['ticket'] = $db->value('SELECT body FROM ' . $db->table(TicketStore::MESSAGES) . ' WHERE ticket_id = ? ORDER BY id LIMIT 1', [(int) ($out['report']['ticket'] ?? 0)]);
    $out['thread'] = AdminAuctions::forContext($db, TicketStore::contextOf($ticket));
    $out['takedown'] = $as(ADMIN, Method::Post, '/groddle/v1/admin/auction_takedown', ['id' => $id(3)], static fn (Seams $s, Request $r) => (new AdminAuctions($s))->takeDown($r));
    $out['action'] = json_decode((string) $db->value('SELECT detail FROM ' . $db->table(AdminConsole::ACTIONS)), true);
    $out['bought'] = $do(CY, $id(1), 'buy');
    $out['boughtOld'] = $do(CY, $id(2), 'buy');
    $out['cancelled'] = $do(BO, $id(4), 'cancel');
    $out['buyer'] = $mine(CY);
    $out['seller'] = $mine(BO);
    $out['clean'] = array_map(LedgerAuction::slipText(...), ['', "  \n ", null, 7, str_repeat('é', 300), 'what the fuck', str_repeat('a', 5000), 'plain']);
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['droppedDb'] = true;
}
echo json_encode($out, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
