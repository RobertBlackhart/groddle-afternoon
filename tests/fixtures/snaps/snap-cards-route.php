<?php
/**
 * Runs the site repo's Snap cards route (groddle-afternoon-site src/SnapCards.php; the game's Snap cards
 * in chat, js/snap-links.js) against a throwaway MariaDB database and prints what it answered as JSON
 * (tests/snapchat-cards.test.js): a public Snap's card for anyone, nothing for a private, hidden,
 * blocked, unlisted or missing one, its owner's own card marked, the paths it reads. The database
 * (test_groddle_snapcards_<hex>) and a folder under the system temp folder are made here and removed
 * at the end. The players are made-up fixtures.
 *
 *   php tests/fixtures/snaps/snap-cards-route.php <engine public/minn> <groddle-afternoon-site> <game public/> <host> <user> <pass>
 */

declare(strict_types=1);

[, $engine, $extension, $game, $host, $user, $pass] = $argv;
$webroot = sys_get_temp_dir() . '/groddle-snapcards-test-' . bin2hex(random_bytes(4));
mkdir($webroot . '/wp-content/uploads', 0755, true);
define('ABSPATH', $webroot . '/');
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

use Groddle\Minn\Characters;
use Groddle\Minn\MultiplayerSave;
use Groddle\Minn\SnapCards;
use Groddle\Minn\Snaps;
use Minn\Auth\Capabilities;
use Minn\Content\Reader;
use Minn\Content\Site;
use Minn\Db;
use Minn\Extension\Seams;
use Minn\Http\Method;
use Minn\Http\Request;

const PREFIX = 'wp_';
const ADA = 920;   // the owner
const BEA = 921;   // another player
const CY = 922;    // blocks Ada
const DEE = 923;   // below the listed level
const STREET = 'LLI32G3NUTD100I';

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

function rmtree(string $dir): void
{
    if (!is_dir($dir)) {
        return;
    }
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $f) {
        $f->isDir() ? rmdir($f->getPathname()) : unlink($f->getPathname());
    }
    rmdir($dir);
}

$name = 'test_groddle_snapcards_' . bin2hex(random_bytes(4));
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
    $conn->query('CREATE TABLE ' . PREFIX . "users (ID bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_login varchar(60) NOT NULL DEFAULT '', user_pass varchar(255) NOT NULL DEFAULT '', user_nicename varchar(50) NOT NULL DEFAULT '', user_email varchar(100) NOT NULL DEFAULT '', user_url varchar(100) NOT NULL DEFAULT '', user_registered datetime NOT NULL, user_activation_key varchar(255) NOT NULL DEFAULT '', user_status int(11) NOT NULL DEFAULT 0, display_name varchar(250) NOT NULL DEFAULT '', PRIMARY KEY (ID)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $conn->query('CREATE TABLE ' . PREFIX . "options (option_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, option_name varchar(191) NOT NULL DEFAULT '', option_value longtext NOT NULL, autoload varchar(20) NOT NULL DEFAULT 'yes', PRIMARY KEY (option_id), UNIQUE KEY option_name (option_name)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $conn->query('CREATE TABLE ' . PREFIX . 'usermeta (umeta_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_id bigint(20) unsigned NOT NULL DEFAULT 0, meta_key varchar(255) DEFAULT NULL, meta_value longtext, PRIMARY KEY (umeta_id), KEY user_id (user_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    $db = new Db($conn, PREFIX);
    $site = new Site($db);
    $site->setOption('home', 'https://groddle.test');
    $site->setOption('groddle_static_root', rtrim($game, '/'));
    $now = time();
    $at = static fn (int $t): string => gmdate('Y-m-d H:i:s', $t);

    $person = static function (int $id, string $character, int $level) use ($db, $at, $now): void {
        $db->execute('INSERT INTO ' . $db->table('users') . ' (ID, user_login, user_pass, user_email, user_registered, display_name) VALUES (?, ?, ?, ?, ?, ?)', [$id, "player-{$id}", '$P$none', "p{$id}@groddle.test", $at($now - 86400), "player-{$id}"]);
        $db->execute('INSERT INTO ' . $db->table('usermeta') . ' (user_id, meta_key, meta_value) VALUES (?, ?, ?)', [$id, PREFIX . 'capabilities', serialize(['subscriber' => true])]);
        $db->execute('INSERT INTO ' . $db->table(Characters::TABLE) . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, $character, strtolower($character), $at($now - 86400)]);
        $state = ['player' => ['level' => $level, 'imaginationUpgrades' => ['snapshotting']]];
        $db->execute('INSERT INTO ' . $db->table(MultiplayerSave::TABLE) . ' (user_id, data, version, updated_at) VALUES (?, ?, 1, ?)', [$id, json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => json_encode($state)]]), $at($now)]);
    };
    $person(ADA, 'Zz Ada', 7);
    $person(BEA, 'Zz Bea', 7);
    $person(CY, 'Zz Cy', 7);
    $person(DEE, 'Zz Dee', 1);
    $db->execute('INSERT INTO ' . $db->table(Groddle\Minn\Buddies::IGNORES) . ' (user_id, ignored_id, added_at) VALUES (?, ?, ?)', [CY, ADA, $at($now)]);

    $dir = Snaps::dir();
    @mkdir($dir, 0755, true);
    $table = $db->table(Snaps::TABLE);
    $insert = static function (int $owner, int $public, string $caption, int $hidden = 0) use ($db, $table, $at, $now, $dir): int {
        $file = bin2hex(random_bytes(16)) . '.jpg';
        file_put_contents("{$dir}/{$file}", "\xFF\xD8\xFF" . str_repeat('x', 200) . "\xFF\xD9");
        $db->execute("INSERT INTO {$table} (user_id, file, street, x, y, caption, width, height, bytes, created_at, public, hidden) VALUES (?, ?, ?, 10, 20, ?, 640, 360, 205, ?, ?, ?)", [$owner, $file, STREET, $caption, $at($now - 3600), $public, $hidden]);
        return $db->insertId();
    };
    $ids = [
        'public' => $insert(ADA, 1, 'Ada public'),
        'private' => $insert(ADA, 0, 'Ada private'),
        'hidden' => $insert(ADA, 1, 'Ada hidden', 1),
        'bea' => $insert(BEA, 1, 'Bea public'),
        'dee' => $insert(DEE, 1, 'Dee public'),
    ];
    $out['ids'] = $ids;

    $caps = Capabilities::fromDb($db);
    $ask = static function (int $as, string $s) use ($db, $site, $caps): array {
        $r = new Request(Method::Get, '/groddle/v1/snaps/cards', ['s' => $s], [], [], '', true, 'groddle.test');
        $seams = new Seams($db, $site, $r, Reader::forUser($as, $caps, '', $as > 0 ? 'token-' . $as : ''));
        $res = (new SnapCards($seams))->cards($r);
        return ['status' => $res->status, 'cache' => $res->headers['Cache-Control'] ?? null, 'raw' => $res->body, 'cards' => json_decode($res->body, true)['cards'] ?? null];
    };
    $k = static fn (string $slug, int $id): string => "{$slug}/{$id}";
    $all = implode(',', [
        $k('zz-ada', $ids['public']),
        $k('zz-ada', $ids['private']),
        $k('zz-ada', $ids['hidden']),
        $k('zz-bea', $ids['public']),
        $k('zz-dee', $ids['dee']),
        $k('zz-nobody', $ids['bea']),
        $k('zz-ada', 999999),
    ]);
    $out['bea'] = $ask(BEA, $all);
    $out['signedOut'] = $ask(0, $all);
    $out['ada'] = $ask(ADA, $all);
    $out['cy'] = $ask(CY, $all);
    $out['dee'] = $ask(DEE, $k('zz-dee', $ids['dee']));
    // A numbered path (bo-peep.57) finds its character too, as the page does.
    $out['numbered'] = $ask(BEA, $k('zz-ada.' . ADA, $ids['public']));
    $out['junk'] = $ask(BEA, 'zz-ada/0,../etc/1,ZZ-ADA/' . $ids['public'] . ',zz-ada/' . $ids['public'] . ',zz-ada/' . $ids['public'] . ', ,zz-ada/12x');
    $many = [];
    for ($i = 1; $i <= 20; $i++) {
        $many[] = "zz-ada/{$i}";
    }
    $out['many'] = count($ask(BEA, implode(',', $many))['cards'] ?? []);
    $out['keys'] = SnapCards::keys('a/1,a/1,b/2,bad,c/03');
    $out['empty'] = $ask(BEA, '');
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
    rmtree($webroot);
}
echo json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
