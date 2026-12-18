<?php
/**
 * Runs the site repo's #1496 "Hide location" behavior (groddle-afternoon-site src/Snaps.php,
 * src/PlayerPages.php, src/SnapCards.php, src/SnapModeration.php) against a throwaway MariaDB
 * database and prints what happened as JSON (tests/snap-hide-location-1496.test.js).
 *
 *   php tests/fixtures/snaps/snap-hide-location-route.php <engine public/minn> <groddle-afternoon-site> <game public/> <host> <user> <pass>
 */

declare(strict_types=1);

[, $engine, $extension, $game, $host, $user, $pass] = $argv;
$webroot = sys_get_temp_dir() . '/groddle-snaphide-test-' . bin2hex(random_bytes(4));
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

use Groddle\Minn\BuddiesOnline;
use Groddle\Minn\Characters;
use Groddle\Minn\MultiplayerSave;
use Groddle\Minn\PlayerPages;
use Groddle\Minn\SnapCards;
use Groddle\Minn\SnapModeration;
use Groddle\Minn\Snaps;
use Groddle\Minn\StaticRoot;
use Groddle\Minn\TicketStore;
use Minn\Auth\Capabilities;
use Minn\Content\Reader;
use Minn\Content\Site;
use Minn\Db;
use Minn\Extension\Seams;
use Minn\Http\Method;
use Minn\Http\Request;
use Minn\Http\Response;
use Minn\Http\RouteMiss;
use Minn\RestError;

const PREFIX = 'wp_';
const ADA = 960;
const BEA = 961;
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

function makeJpeg(int $w = 640, int $h = 360): string
{
    $img = imagecreatetruecolor($w, $h);
    for ($y = 0; $y < $h; $y += 20) {
        imagefilledrectangle($img, 0, $y, $w - 1, $y + 19, (int) imagecolorallocate($img, ($y * 5) % 256, 130, 190));
    }
    ob_start();
    imagejpeg($img, null, 85);
    return (string) ob_get_clean();
}

$name = 'test_groddle_snaphide_' . bin2hex(random_bytes(4));
$root = connect($host, $user, $pass);
$root->query("CREATE DATABASE `{$name}`");
$out = ['db' => $name, 'gd' => function_exists('imagecreatetruecolor')];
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
    $conn->query('CREATE TABLE ' . PREFIX . "posts (ID bigint(20) unsigned NOT NULL AUTO_INCREMENT, post_author bigint(20) unsigned NOT NULL DEFAULT 0, post_date datetime NOT NULL DEFAULT '2000-01-01 00:00:00', post_content longtext NOT NULL, post_title text NOT NULL, post_status varchar(20) NOT NULL DEFAULT 'publish', post_type varchar(20) NOT NULL DEFAULT 'post', PRIMARY KEY (ID)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $db = new Db($conn, PREFIX);
    $site = new Site($db);
    $site->setOption('home', 'https://groddle.test');
    $site->setOption('groddle_static_root', rtrim($game, '/'));
    $site->setOption(Snaps::SEALED_OPTION, '1');
    $now = time();
    $at = static fn (int $t): string => gmdate('Y-m-d H:i:s', $t);

    $person = static function (int $id, string $character) use ($db, $at, $now): void {
        $db->execute('INSERT INTO ' . $db->table('users') . ' (ID, user_login, user_pass, user_email, user_registered, display_name) VALUES (?, ?, ?, ?, ?, ?)', [$id, "player-{$id}", '$P$none', "p{$id}@groddle.test", $at($now - 86400), "player-{$id}"]);
        $db->execute('INSERT INTO ' . $db->table('usermeta') . ' (user_id, meta_key, meta_value) VALUES (?, ?, ?)', [$id, PREFIX . 'capabilities', serialize(['subscriber' => true])]);
        $db->execute('INSERT INTO ' . $db->table(Characters::TABLE) . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, $character, strtolower($character), $at($now - 86400)]);
        $state = ['player' => ['level' => 7, 'imaginationUpgrades' => ['snapshotting']]];
        $db->execute('INSERT INTO ' . $db->table(MultiplayerSave::TABLE) . ' (user_id, data, version, updated_at) VALUES (?, ?, 1, ?)', [$id, json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => json_encode($state)]]), $at($now)]);
    };
    $person(ADA, 'Zz Hide Ada');
    $person(BEA, 'Zz Hide Bea');

    $caps = Capabilities::fromDb($db);
    $request = static fn (Method $method, string $path, array $body = [], array $query = []): Request => new Request($method, $path, $query, [], [], $body === [] ? '' : json_encode($body), true, 'groddle.test');
    $seams = static fn (int $as, ?Request $r = null): Seams => new Seams($db, $site, $r ?? $request(Method::Get, '/'), Reader::forUser($as, $caps, '', $as > 0 ? 'token-' . $as : ''));
    $answer = static function (Closure $call): array {
        try {
            $r = $call();
            $body = json_decode($r->body, true);
            return ['status' => $r->status, 'body' => is_array($body) ? $body : null, 'headers' => $r->headers, 'html' => is_array($body) ? '' : $r->body];
        } catch (RestError $e) {
            return ['status' => $e->status, 'code' => $e->errorCode];
        } catch (RouteMiss) {
            return ['status' => 404, 'code' => 'route_miss'];
        }
    };
    $snaps = static fn (int $as, ?Request $r = null): Snaps => new Snaps($seams($as, $r));
    $pages = static fn (int $as, Request $r): PlayerPages => new PlayerPages($seams($as, $r), StaticRoot::fromSite($seams($as, $r)));
    $cards = static fn (int $as, Request $r): SnapCards => new SnapCards($seams($as, $r));
    $mod = static fn (int $as, Request $r): SnapModeration => new SnapModeration($seams($as, $r));
    $table = $db->table(Snaps::TABLE);

    // Resolve the real street name and hub name from the game's street index.
    $index = json_decode((string) file_get_contents(rtrim($game, '/') . '/assets/streets/index.json'), true);
    $resolved = BuddiesOnline::where(STREET, $index['streets'] ?? []);
    $out['streetMeta'] = [
        'tsid' => STREET,
        'label' => $resolved['street'],
        'hubName' => $resolved['hub'],
    ];

    $jpegB64 = base64_encode(makeJpeg());

    // 1. Save with hideLocation: true (camelCase)
    $r1 = $request(Method::Post, '/groddle/v1/snaps', [
        'image' => $jpegB64,
        'caption' => 'Secret nook',
        'street' => STREET,
        'x' => 123,
        'y' => -45,
        'hideLocation' => true,
    ]);
    $savedHidden = $answer(static fn (): Response => $snaps(ADA, $r1)->save($r1));
    $hiddenId = (int) ($savedHidden['body']['snap']['id'] ?? 0);
    $hiddenRow = $db->row("SELECT id, street, x, y, place, hide_location FROM {$table} WHERE id = ?", [$hiddenId]);
    $out['saveHidden'] = [
        'status' => $savedHidden['status'],
        'snap' => $savedHidden['body']['snap'] ?? null,
        'dbRow' => $hiddenRow,
    ];

    // Push created_at back to bypass SNAP_GAP for next save.
    $db->execute("UPDATE {$table} SET created_at = ? WHERE id = ?", [$at($now - 120), $hiddenId]);

    // 2. Save with hide_location: true (snake_case)
    $r2 = $request(Method::Post, '/groddle/v1/snaps', [
        'image' => $jpegB64,
        'caption' => 'Snake hidden',
        'street' => STREET,
        'x' => 10,
        'y' => 20,
        'hide_location' => true,
    ]);
    $savedSnake = $answer(static fn (): Response => $snaps(ADA, $r2)->save($r2));
    $snakeId = (int) ($savedSnake['body']['snap']['id'] ?? 0);
    $out['saveSnake'] = [
        'status' => $savedSnake['status'],
        'snap' => $savedSnake['body']['snap'] ?? null,
    ];
    $db->execute("UPDATE {$table} SET created_at = ? WHERE id = ?", [$at($now - 90), $snakeId]);

    // 3. Invalid non-bool hideLocation returns 400
    $rBad = $request(Method::Post, '/groddle/v1/snaps', [
        'image' => $jpegB64,
        'caption' => 'Bad flag',
        'street' => STREET,
        'x' => 0,
        'y' => 0,
        'hideLocation' => 'yes',
    ]);
    $out['saveBadFlag'] = $answer(static fn (): Response => $snaps(ADA, $rBad)->save($rBad));

    // 4. Save normal snap (hideLocation omitted / false)
    $r3 = $request(Method::Post, '/groddle/v1/snaps', [
        'image' => $jpegB64,
        'caption' => 'Open meadow',
        'street' => STREET,
        'x' => 222,
        'y' => -33,
        'hideLocation' => false,
    ]);
    $savedNormal = $answer(static fn (): Response => $snaps(ADA, $r3)->save($r3));
    $normalId = (int) ($savedNormal['body']['snap']['id'] ?? 0);
    $out['saveNormal'] = [
        'status' => $savedNormal['status'],
        'snap' => $savedNormal['body']['snap'] ?? null,
    ];

    // Make hiddenId public ONLY first, so we can test Snaps::random excludes hidden_location snaps!
    $pubHiddenReq = $request(Method::Post, "/groddle/v1/snaps/{$hiddenId}/public", ['public' => true]);
    $snaps(ADA, $pubHiddenReq)->share($pubHiddenReq, (string) $hiddenId);

    // 5. Snaps::random for Bea when Ada's only public snap has hide_location = 1 -> must be null!
    $randReq = $request(Method::Get, '/groddle/v1/snaps/random');
    $out['randomOnlyHidden'] = $answer(static fn (): Response => $snaps(BEA, $randReq)->random($randReq));

    // 6. Snap page HTML (public hidden snap)
    $pageReq = $request(Method::Get, "/players/zz-hide-ada/snaps/{$hiddenId}/");
    $out['hiddenPage'] = $answer(static fn (): Response => $pages(BEA, $pageReq)->snapPage($pageReq, 'zz-hide-ada', (string) $hiddenId));

    // 7. Profile snaps tab HTML (only hiddenId is public right now)
    $profReq = $request(Method::Get, '/players/zz-hide-ada/snaps/');
    $out['hiddenProfileTab'] = $answer(static fn (): Response => $pages(BEA, $profReq)->subpage($profReq, 'zz-hide-ada', 'snaps'));

    // 8. Download Content-Disposition header (hidden snap)
    $dlReq = $request(Method::Get, '/players/' . ADA . "/snaps/{$hiddenId}/download");
    $dlRes = $answer(static fn (): Response => $pages(BEA, $dlReq)->snapPicture($dlReq, (string) ADA, (string) $hiddenId, 'download'));
    $out['hiddenDownload'] = [
        'status' => $dlRes['status'],
        'disposition' => $dlRes['headers']['Content-Disposition'] ?? '',
    ];

    // 9. SnapCards chat link preview (hidden snap)
    $keyHidden = "zz-hide-ada/{$hiddenId}";
    $cardReq = $request(Method::Get, '/groddle/v1/snaps/cards', [], ['s' => $keyHidden]);
    $out['hiddenCard'] = $answer(static fn (): Response => $cards(BEA, $cardReq)->cards($cardReq));

    // 10. Snap Frame route (hidden snap)
    $frameReq = $request(Method::Get, '/groddle/v1/snaps/framed/' . ADA . "/{$hiddenId}");
    $out['hiddenFramed'] = $answer(static fn (): Response => $snaps(BEA, $frameReq)->framed($frameReq, (string) ADA, (string) $hiddenId));

    // 11. Report by Bea: reporter ticket must NOT leak real street, admin moderation still sees real street + hideLocation: true
    $repReq = $request(Method::Post, '/groddle/v1/snaps/' . ADA . "/{$hiddenId}/report", ['why' => 'Testing report']);
    $repRes = $answer(static fn (): Response => $mod(BEA, $repReq)->report($repReq, (string) ADA, (string) $hiddenId));
    $ticketId = (int) ($repRes['body']['ticket'] ?? 0);
    $ticketMsg = $ticketId > 0
        ? (string) ($db->value('SELECT body FROM ' . $db->table(TicketStore::MESSAGES) . ' WHERE ticket_id = ? ORDER BY id ASC LIMIT 1', [$ticketId]) ?? '')
        : '';
    $adminList = SnapModeration::listFor($db, 'reported', $index['streets'] ?? []);
    $out['report'] = [
        'status' => $repRes['status'],
        'ticketId' => $ticketId,
        'ticketBody' => $ticketMsg,
        'adminRow' => $adminList['snaps'][0] ?? null,
    ];

    // 12. Make normalId public and check normal snap page, card, download, and Snaps::random
    $pubNormalReq = $request(Method::Post, "/groddle/v1/snaps/{$normalId}/public", ['public' => true]);
    $snaps(ADA, $pubNormalReq)->share($pubNormalReq, (string) $normalId);

    $normalPageReq = $request(Method::Get, "/players/zz-hide-ada/snaps/{$normalId}/");
    $out['normalPage'] = $answer(static fn (): Response => $pages(BEA, $normalPageReq)->snapPage($normalPageReq, 'zz-hide-ada', (string) $normalId));

    $keyNormal = "zz-hide-ada/{$normalId}";
    $normalCardReq = $request(Method::Get, '/groddle/v1/snaps/cards', [], ['s' => $keyNormal]);
    $out['normalCard'] = $answer(static fn (): Response => $cards(BEA, $normalCardReq)->cards($normalCardReq));

    $normalDlReq = $request(Method::Get, '/players/' . ADA . "/snaps/{$normalId}/download");
    $normalDlRes = $answer(static fn (): Response => $pages(BEA, $normalDlReq)->snapPicture($normalDlReq, (string) ADA, (string) $normalId, 'download'));
    $out['normalDownload'] = [
        'status' => $normalDlRes['status'],
        'disposition' => $normalDlRes['headers']['Content-Disposition'] ?? '',
    ];

    $out['randomWithNormal'] = $answer(static fn (): Response => $snaps(BEA, $randReq)->random($randReq));

    // 13. Darkroom edit toggles hideLocation off on hiddenId -> real street restored!
    $editOffReq = $request(Method::Post, "/groddle/v1/snaps/{$hiddenId}/edit", ['hideLocation' => false]);
    $out['editUnhide'] = $answer(static fn (): Response => $snaps(ADA, $editOffReq)->edit($editOffReq, (string) $hiddenId));
    $cardAfterUnhide = $answer(static fn (): Response => $cards(BEA, $cardReq)->cards($cardReq));
    $out['cardAfterUnhide'] = $cardAfterUnhide['body']['cards'][$keyHidden] ?? null;

    // Reset edited_at so EDIT_GAP doesn't block immediate re-hide
    $db->execute("UPDATE {$table} SET edited_at = ? WHERE id = ?", [$at($now - 60), $hiddenId]);

    // 14. Darkroom edit toggles hide_location back on (snake_case) -> masked again!
    $editOnReq = $request(Method::Post, "/groddle/v1/snaps/{$hiddenId}/edit", ['hide_location' => true]);
    $out['editRehide'] = $answer(static fn (): Response => $snaps(ADA, $editOnReq)->edit($editOnReq, (string) $hiddenId));
    $cardAfterRehide = $answer(static fn (): Response => $cards(BEA, $cardReq)->cards($cardReq));
    $out['cardAfterRehide'] = $cardAfterRehide['body']['cards'][$keyHidden] ?? null;

    $out['ids'] = ['hidden' => $hiddenId, 'snake' => $snakeId, 'normal' => $normalId];
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
    rmtree($webroot);
}
echo json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
