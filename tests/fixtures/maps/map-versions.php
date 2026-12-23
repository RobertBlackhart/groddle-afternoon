<?php
/**
 * Runs the site repo's versions of a community map (groddle-afternoon-site src/MapVersions.php, its routes on
 * PlayerMaps, AdminMapImport's into, MapsArt, MapGates and the /maps/ card) against a throwaway MariaDB
 * database, and prints what happened as JSON (tests/map-versions-site.test.js). The database
 * (test_groddle_maps_<hex>) is made here and dropped at the end. The players are made-up fixtures.
 *
 *   php tests/fixtures/maps/map-versions.php <engine public/minn> <groddle-afternoon-site> <game public/> <host> <user> <pass>
 */

declare(strict_types=1);

[, $engine, $extension, $game, $host, $user, $pass] = $argv;
$webroot = sys_get_temp_dir() . '/groddle-maps-art-test-' . bin2hex(random_bytes(4));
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

use Groddle\Minn\AdminBuilder;
use Groddle\Minn\AdminBuilderAssets;
use Groddle\Minn\AdminMapImport;
use Groddle\Minn\BuilderAssets;
use Groddle\Minn\BuilderIntake;
use Groddle\Minn\MapFacts;
use Groddle\Minn\MapGates;
use Groddle\Minn\MapVersions;
use Groddle\Minn\MapVotes;
use Groddle\Minn\MapsArt;
use Groddle\Minn\StaticRoot;
use Groddle\Minn\AdminConsole;
use Groddle\Minn\BuilderStore;
use Groddle\Minn\Characters;
use Groddle\Minn\MapsPages;
use Groddle\Minn\PlayerMaps;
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
const ADA = 920;   // a tester
const BEA = 921;   // another tester
const CY = 922;    // a player, not a tester
const DEE = 923;   // a tester
const ROOT = 924;  // an administrator
const FORK = 'GLI104NPBDC1DC2';   // Market St: small enough for a player's map
const BIG = 'GLI1018LOKA18M6';    // Groddle Forest Junction: 8,000 wide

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

/** A small valid street for a player's map. */
function street(string $key, string $tsid, array $extra = []): array
{
    $s = ['tsid' => $tsid, 'label' => ucfirst($key), 'hubId' => '899', 'hubName' => 'Mossy Lane', 'bounds' => ['l' => -1500, 'r' => 1500, 't' => -1000, 'b' => 0], 'gradient' => ['top' => '87A8C9', 'bottom' => 'FFE7A0'],
        'platforms' => [['id' => 'plat_1', 'x1' => -1480, 'y1' => -60, 'x2' => 1480, 'y2' => -60, 'pc_perm' => -1, 'item_perm' => -1]],
        'layers' => [['id' => 'middleground', 'name' => 'middleground', 'z' => 0, 'w' => 3000, 'h' => 1000, 'decos' => [['id' => 'd_1', 'sprite' => 'evenground_platform_long', 'x' => 0, 'y' => -10, 'w' => 1215, 'h' => 67, 'z' => 0, 'r' => 0]]]],
        'signposts' => []];
    return ['key' => $key, 'street' => array_replace_recursive($s, $extra)];
}

$name = 'test_groddle_maps_' . bin2hex(random_bytes(4));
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
    $conn->query('CREATE TABLE ' . PREFIX . "posts (ID bigint(20) unsigned NOT NULL AUTO_INCREMENT, post_author bigint(20) unsigned NOT NULL DEFAULT 0, post_date datetime NOT NULL DEFAULT '2000-01-01 00:00:00', post_content longtext NOT NULL, post_title text NOT NULL, post_status varchar(20) NOT NULL DEFAULT 'publish', post_type varchar(20) NOT NULL DEFAULT 'post', PRIMARY KEY (ID)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $db = new Db($conn, PREFIX);
    $site = new Site($db);
    $site->setOption('home', 'https://groddle.test');
    $site->setOption('groddle_static_root', rtrim($game, '/'));
    $now = time();
    $at = static fn (int $t): string => gmdate('Y-m-d H:i:s', $t);

    $person = static function (int $id, string $character, string $role = 'subscriber') use ($db, $at, $now): void {
        $db->execute('INSERT INTO ' . $db->table('users') . ' (ID, user_login, user_pass, user_email, user_registered, display_name) VALUES (?, ?, ?, ?, ?, ?)', [$id, "player-{$id}", '$P$none', "p{$id}@groddle.test", $at($now - 86400), "player-{$id}"]);
        $db->execute('INSERT INTO ' . $db->table('usermeta') . ' (user_id, meta_key, meta_value) VALUES (?, ?, ?)', [$id, PREFIX . 'capabilities', serialize([$role => true])]);
        $db->execute('INSERT INTO ' . $db->table(Characters::TABLE) . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, $character, strtolower($character), $at($now - 86400)]);
    };
    $person(ADA, 'Zz Ada');
    $person(BEA, 'Zz Bea');
    $person(CY, 'Zz Cy');
    $person(DEE, 'Zz Dee');
    $person(ROOT, 'Zz Root', 'administrator');

    $caps = Capabilities::fromDb($db);
    $request = static fn (Method $method, string $path, mixed $body = null, array $headers = [], array $query = []): Request => new Request($method, $path, $query, $headers, [], $body === null ? '' : (is_string($body) ? $body : json_encode($body)), true, 'groddle.test');
    $seams = static fn (int $as, Request $r): Seams => new Seams($db, $site, $r, Reader::forUser($as, $caps, '', $as > 0 ? 'token-' . $as : ''));
    $answer = static function (Closure $call): array {
        try {
            $r = $call();
            $body = json_decode($r->body, true);
            return ['status' => $r->status, 'body' => is_array($body) ? $body : null, 'raw' => $r->body, 'headers' => array_change_key_case($r->headers, CASE_LOWER), 'html' => is_array($body) ? '' : $r->body];
        } catch (RestError $e) {
            return ['status' => $e->status, 'code' => $e->errorCode, 'extra' => $e->extra, 'message' => $e->getMessage()];
        } catch (RouteMiss) {
            return ['status' => 404, 'code' => 'route_miss'];
        }
    };
    // One call to a PlayerMaps route as $as.
    $maps = static function (int $as, string $fn, Method $method, string $path, mixed $body = null, array $headers = [], ?string $id = null) use ($request, $seams, $answer): array {
        $r = $request($method, $path, $body, $headers);
        return $answer(static fn (): Response => $id === null ? (new PlayerMaps($seams($as, $r)))->{$fn}($r) : (new PlayerMaps($seams($as, $r)))->{$fn}($r, $id));
    };
    $me = static fn (int $as): array => $maps($as, 'me', Method::Get, '/groddle/v1/maps/me');
    $list = static fn (int $as): array => $maps($as, 'drafts', Method::Get, '/groddle/v1/maps/drafts');
    $create = static fn (int $as, array $body): array => $maps($as, 'create', Method::Post, '/groddle/v1/maps/drafts', $body);
    $get = static fn (int $as, string $id): array => $maps($as, 'draft', Method::Get, "/groddle/v1/maps/drafts/{$id}", null, [], $id);
    $ops = static fn (int $as, string $id, array $ops, ?int $rev): array => $maps($as, 'ops', Method::Post, "/groddle/v1/maps/drafts/{$id}/ops", ['ops' => $ops, 'note' => 'test'], $rev === null ? [] : ['if-match' => "\"{$rev}\""], $id);
    $play = static fn (int $as, string $id): array => $maps($as, 'play', Method::Get, "/groddle/v1/maps/drafts/{$id}/play", null, [], $id);
    $archive = static fn (int $as, string $id): array => $maps($as, 'archive', Method::Post, "/groddle/v1/maps/drafts/{$id}/archive", null, [], $id);
    $page = static function (int $as) use ($request, $seams, $answer): array {
        $r = $request(Method::Get, MapsPages::PATH);
        return $answer(static fn (): Response => (new MapsPages($seams($as, $r)))->page($r));
    };
    $short = static fn (array $a): array => [$a['status'], $a['code'] ?? null];
    $store = new BuilderStore($db);
    $revOf = static fn (string $id): int => (int) $db->value('SELECT rev FROM ' . $db->table(BuilderStore::DRAFTS) . ' WHERE id = ?', [$id]);


    $site->setOption(PlayerMaps::ENABLED, '1');
    $site->setOption(PlayerMaps::TESTERS, ADA . ',' . BEA . ',' . DEE);
    $site->setOption(AdminBuilder::OPTION, '1');

    // Pictures: a filled ellipse on transparency, standing on the file's bottom edge.
    $png = static function (int $w, int $h, int $seed): string {
        $im = imagecreatetruecolor($w, $h);
        imagealphablending($im, false);
        imagesavealpha($im, true);
        imagefill($im, 0, 0, imagecolorallocatealpha($im, 0, 0, 0, 127));
        imagefilledellipse($im, intdiv($w, 2), intdiv($h, 2), $w - 4, $h, imagecolorallocatealpha($im, (40 * $seed) % 256, (90 + 30 * $seed) % 256, (160 + 50 * $seed) % 256, 0));
        ob_start();
        imagepng($im);
        return base64_encode((string) ob_get_clean());
    };
    $art = static fn (string $name, int $seed, array $extra = []): array => ['name' => $name, 'file2' => $png(120, 80, $seed), 'cc0' => true, 'role' => 'middleground'] + $extra;

    $upload = static fn (int $as, string $id, array $body): array => $maps($as, 'upload', Method::Post, "/groddle/v1/maps/drafts/{$id}/art", $body, [], $id);
    $artList = static fn (int $as, string $id): array => $maps($as, 'art', Method::Get, "/groddle/v1/maps/drafts/{$id}/art", null, [], $id);
    $share = static fn (int $as, string $id): array => $maps($as, 'share', Method::Post, "/groddle/v1/maps/drafts/{$id}/share", null, [], $id);
    $unshare = static fn (int $as, string $id): array => $maps($as, 'unshare', Method::Post, "/groddle/v1/maps/drafts/{$id}/unshare", null, [], $id);
    $shared = static fn (int $as): array => $maps($as, 'shared', Method::Get, '/groddle/v1/maps/shared');
    $file = static function (int $as, string $id, string $sha, array $query = []) use ($request, $seams, $answer): array {
        $r = new Request(Method::Get, "/maps-art/{$id}/{$sha}", $query, [], [], '', true, 'groddle.test');
        $a = $answer(static fn (): Response => (new MapsArt($seams($as, $r)))->art($r, $id, $sha));
        return [$a['status'], $a['code'] ?? ($a['headers']['content-type'] ?? null), isset($a['raw']) ? hash('sha256', (string) $a['raw']) === $sha : null, $a['headers']['content-security-policy'] ?? null];
    };
    $adminAssets = static function (int $as, array $query) use ($request, $seams, $answer): array {
        $r = $request(Method::Get, '/groddle/v1/admin/builder/assets', null, [], $query);
        return $answer(static fn (): Response => (new AdminBuilderAssets($seams($as, $r)))->list($r));
    };
    $adminRemove = static function (int $as, string $name) use ($request, $seams, $answer): array {
        $r = $request(Method::Delete, "/groddle/v1/admin/builder/assets/{$name}");
        return $answer(static fn (): Response => (new AdminBuilderAssets($seams($as, $r)))->remove($r, $name));
    };
    $import = static function (int $as, array $body) use ($request, $seams, $answer): array {
        $r = $request(Method::Post, '/groddle/v1/admin/maps/import', $body);
        return $answer(static fn (): Response => (new AdminMapImport($seams($as, $r)))->import($r));
    };
    $piece = static function (int $as, array $body) use ($request, $seams, $answer): array {
        $r = $request(Method::Post, '/groddle/v1/admin/maps/import/art', $body);
        return $answer(static fn (): Response => (new AdminMapImport($seams($as, $r)))->piece($r));
    };
    $assetRow = static fn (string $name): ?array => $db->row('SELECT name, sha256, draft_id, origin, owner_id, licence, bytes FROM ' . $db->table(BuilderAssets::TABLE) . ' WHERE name = ?', [$name]);


    // The map-key test token: well formed, never kept, so only the scope check can answer it.
    $key = ['authorization' => 'Bearer gmk_0123456789abcdef_' . str_repeat('A', 43)];
    $v = static fn (int $as, string $id, ?string $n = null, array $headers = []): array => $answer(static function () use ($request, $seams, $as, $id, $n, $headers): Response {
        $r = $request(Method::Get, "/groddle/v1/maps/drafts/{$id}/play", null, $headers, $n === null ? [] : ['v' => $n]);
        return (new PlayerMaps($seams($as, $r)))->play($r, $id);
    });
    $versions = static fn (int $as, string $id): array => $maps($as, 'versions', Method::Get, "/groddle/v1/maps/drafts/{$id}/versions", null, [], $id);
    $keep = static fn (int $as, string $id, array $body = [], array $headers = []): array => $maps($as, 'keepVersion', Method::Post, "/groddle/v1/maps/drafts/{$id}/versions", $body, $headers, $id);
    $change = static function (int $as, string $id, int $n, string $what, array $body = [], array $headers = []) use ($request, $seams, $answer): array {
        $r = $request(Method::Post, "/groddle/v1/maps/drafts/{$id}/versions/{$n}/{$what}", $body, $headers);
        return $answer(static fn (): Response => (new PlayerMaps($seams($as, $r)))->{'version' . ucfirst($what)}($r, $id, (string) $n));
    };
    $what = static fn (array $a): array => [$a['status'], $a['code'] ?? null, $a['body']['draft']['title'] ?? null, $a['body']['draft']['version'] ?? null, count($a['body']['streets'] ?? [])];
    $short2 = static fn (array $a): array => [$a['status'], $a['code'] ?? null, $a['body']['version'] ?? null, array_map(static fn (array $x): string => $x['n'] . ($x['main'] ? '*' : '') . ($x['newest'] ? '+' : ''), $a['body']['versions'] ?? []), $a['body']['changed'] ?? null];
    $listing = static function (int $as) use ($request, $seams, $answer): string {
        $r = $request(Method::Get, MapsPages::LIST_PATH);
        return (string) ($answer(static fn (): Response => (new MapsPages($seams($as, $r)))->listing($r))['html'] ?? '');
    };
    $gates = static function () use ($request, $seams, $answer): array {
        $r = $request(Method::Get, '/groddle/v1/maps/gates');
        return $answer(static fn (): Response => (new MapGates($seams(0, $r)))->gates($r))['body']['gates'] ?? [];
    };
    $rate = static fn () => $db->execute('UPDATE ' . $db->table(BuilderStore::REVISIONS) . ' SET at = ?', [$at($now - 3600)]);

    // == A shared map with no versions: players get the draft, as ever ==
    $id = (string) $create(ADA, ['title' => 'Mossy Zoo'])['body']['id'];
    $ops(ADA, $id, [['op' => 'street.add', 'street' => 'lane', 'draftStreet' => street('lane', 'GZLANE000000001')]], 1);
    $one = $upload(ADA, $id, $art('entrance', 1));
    $ops(ADA, $id, [$one['body']['op']], $revOf($id));
    $share(ADA, $id);
    $oneSha = (string) $one['body']['asset']['sha256'];
    $out['id'] = $id;
    $out['none'] = [
        'guest' => $what($v(0, $id)), 'keys' => array_key_exists('versions', $v(0, $id)['body']['draft'] ?? []), 'draft' => $what($v(0, $id, 'draft')), 'mine' => $what($v(ADA, $id, 'draft')), 'v1' => $what($v(0, $id, '1')),
        'list' => $short2($versions(ADA, $id)), 'art' => $file(0, $id, $oneSha)[0], 'shared' => array_key_exists('versions', $shared(0)['body']['maps'][0] ?? []),
    ];

    // == Refusals ==
    $empty = (string) $create(ADA, ['title' => 'Empty Lane'])['body']['id'];
    $out['refused'] = [
        'guest' => $short($keep(0, $id)), 'bea' => $short($keep(BEA, $id)), 'cy' => $short($keep(CY, $id)), 'key' => $short($keep(ADA, $id, [], $key)),
        'keyMain' => $short($change(ADA, $id, 1, 'main', [], $key)), 'guestList' => $short($versions(0, $id)), 'beaList' => $short($versions(BEA, $id)),
        'long' => $short($keep(ADA, $id, ['note' => str_repeat('a', 121)])), 'dash' => $short($keep(ADA, $id, ['note' => "New \u{2014} better"])), 'name' => $short($keep(ADA, $id, ['note' => 'Like Glitch'])), 'type' => $short($keep(ADA, $id, ['note' => ['x']])),
        'rev' => $short($keep(ADA, $id, ['rev' => 1])), 'empty' => $short($keep(ADA, $empty)), 'noSuch' => $short($change(ADA, $id, 3, 'main')),
        'rows' => (int) $db->value('SELECT COUNT(*) FROM ' . $db->table(MapVersions::TABLE)),
    ];

    // == v1 kept; the draft goes on in private: a new name, a second street, a new picture ==
    $first = $keep(ADA, $id, ['note' => "  The first\n zoo ", 'rev' => $revOf($id)]);
    $out['first'] = [$short2($first), $first['body']['made'] ?? null, $first['body']['versions'][0]['note'] ?? null, $short($keep(ADA, $id))];
    $two = $upload(ADA, $id, $art('stump', 2));
    $twoSha = (string) $two['body']['asset']['sha256'];
    $ops(ADA, $id, [['op' => 'zone.set', 'set' => ['title' => 'Secret Zoo']], ['op' => 'street.add', 'street' => 'secret', 'draftStreet' => street('secret', 'GZSECRET0000001')], $two['body']['op'], ['op' => 'asset.set', 'name' => 'gz_u920_entrance', 'asset' => null]], $revOf($id));
    $site->setOption(MapGates::OPTION, (string) json_encode([['map' => $id, 'tsid' => 'GLI1018LOKA18M6', 'x' => 1, 'y' => 0, 'scale' => 1, 'flip' => false, 'by' => ROOT, 'at' => gmdate('c')]]));
    $guestSees = json_encode([$v(0, $id)['body'], $shared(0)['body'], $listing(0), $gates()]);
    $out['private'] = [
        'guest' => $what($v(0, $id)), 'cy' => $what($v(CY, $id)), 'owner' => $what($v(ADA, $id)), 'draft' => $what($v(ADA, $id, 'draft')), 'guestDraft' => $what($v(0, $id, 'draft')), 'beaDraft' => $what($v(BEA, $id, 'draft')), 'rootDraft' => $what($v(ROOT, $id, 'draft')),
        'leak' => str_contains((string) $guestSees, 'ecret') || str_contains((string) $guestSees, $twoSha),
        'art' => [$file(0, $id, $oneSha)[0], $file(0, $id, $twoSha)[0], $file(ADA, $id, $twoSha)[0], $file(BEA, $id, $twoSha)[0]],
        'gate' => [count($gates()), $gates()[0]['title'] ?? null], 'changed' => $versions(ADA, $id)['body']['changed'] ?? null, 'me' => count(($me(ADA)['body']['drafts'][0]['versions'] ?? $me(ADA)['body']['drafts'][1]['versions']) ?? []),
        'card' => str_contains($listing(0), 'map-versions'),
    ];

    // == v2: the newest is what Play opens, v1 stays playable, an unknown one is a 404 ==
    $second = $keep(ADA, $id, ['note' => 'Calmer']);
    $card = $listing(0);
    $out['second'] = [
        'answer' => $short2($second), 'guest' => $what($v(0, $id)), 'v1' => $what($v(0, $id, '1')), 'v2' => $what($v(CY, $id, '2')),
        'odd' => array_map(static fn (string $n): array => $short($v(0, $id, $n)), ['3', '0', '01', '-1', 'x', '99999999999999999999', "1' OR 1=1"]),
        'notes' => array_column($v(0, $id)['body']['draft']['versions'] ?? [], 'note'),
        'art' => [$file(0, $id, $oneSha)[0], $file(0, $id, $twoSha)[0]], 'bundleArt' => [array_keys($v(0, $id, '1')['body']['art']), array_keys($v(0, $id)['body']['art'])],
        'card' => [str_contains($card, '/play/?mapdraft=' . $id . '&amp;v=1'), str_contains($card, '&amp;v=2"'), substr_count($card, 'Play opens this one'), str_contains($card, 'The first zoo')],
        'shared' => [$shared(0)['body']['maps'][0]['version'] ?? null, $shared(0)['body']['maps'][0]['title'] ?? null], 'plays' => (int) $db->value('SELECT COUNT(*) FROM ' . $db->table(MapVotes::PLAYS) . ' WHERE map_id = ? AND user_id = ?', [$id, CY]),
    ];

    // == The main one, a note, removing, carrying on ==
    $rate();
    $pin = $change(ADA, $id, 1, 'main');
    $out['manage'] = [
        'bea' => $short($change(BEA, $id, 1, 'main')), 'pin' => $short2($pin), 'pinned' => $what($v(0, $id)),
        'note' => $change(ADA, $id, 1, 'note', ['note' => 'Seventy animals'])['body']['versions'][1]['note'] ?? null,
        'badNote' => $short($change(ADA, $id, 1, 'note', ['note' => "a\u{2013}b"])),
        'noRev' => $short($change(ADA, $id, 1, 'draft')), 'oldRev' => $short($change(ADA, $id, 1, 'draft', ['rev' => 1])),
        'back' => $change(ADA, $id, 1, 'draft', ['rev' => $revOf($id)])['status'], 'draft' => $what($v(ADA, $id, 'draft')), 'still' => $what($v(0, $id)),
        'removeMain' => $short2($change(ADA, $id, 1, 'remove')), 'last' => $short($change(ADA, $id, 2, 'remove')), 'goneV1' => $what($v(0, $id, '1')), 'goneArt' => [$file(0, $id, $oneSha)[0], $file(ADA, $id, $oneSha)[0]],
    ];
    $third = $keep(ADA, $id);
    $out['manage']['third'] = [$short2($third), $third['body']['made'] ?? null];
    for ($i = 0; $i < 4; $i++) {
        $rate();
        $ops(ADA, $id, [['op' => 'zone.set', 'set' => ['title' => "Zoo {$i}"]]], $revOf($id));
        $last = $keep(ADA, $id);
    }
    $out['manage']['full'] = [$short($last), count($versions(ADA, $id)['body']['versions'] ?? [])];
    $unshare(ADA, $id);
    $out['manage']['unshared'] = [$short($v(0, $id)), $short($v(0, $id, '2')), $v(ADA, $id)['status'], $file(0, $id, $twoSha)[0]];

    // == Art: per version, and the whole map ==
    $size = static fn (string $n, int $bytes) => $db->execute('UPDATE ' . $db->table(BuilderAssets::TABLE) . ' SET bytes = ? WHERE name = ?', [$bytes, $n]);
    $m = (string) $create(BEA, ['title' => 'Big Zoo'])['body']['id'];
    $ops(BEA, $m, [['op' => 'street.add', 'street' => 'lane', 'draftStreet' => street('lane', 'GZLANE000000009')]], 1);
    $a1 = $upload(BEA, $m, $art('a', 1));
    $ops(BEA, $m, [$a1['body']['op']], $revOf($m));
    $size('gz_u921_a', 32 * 1048576);
    $blocked = $short($upload(BEA, $m, $art('b', 2)));
    $keep(BEA, $m);
    $ops(BEA, $m, [['op' => 'asset.set', 'name' => 'gz_u921_a', 'asset' => null]], $revOf($m));
    $free = $upload(BEA, $m, $art('b', 2));
    $usage = $artList(BEA, $m)['body']['usage'] ?? null;
    $size('gz_u921_b', 64 * 1048576);
    $over = $upload(BEA, $m, $art('c', 3));
    $size('gz_u921_b', 1000);
    $ops(BEA, $m, [$a1['body']['op'], $free['body']['op']], $revOf($m));
    $out['quota'] = [$blocked, $short($free), [$usage['pieces'] ?? null, ($usage['total'] ?? 0) > 32 * 1048576], $short($over), $short($keep(BEA, $m))];

    // == What is in a map, in numbers: counted once a rev, and once a version ==
    $some = static fn (array $creatures): \stdClass => json_decode((string) json_encode(['streets' => [['key' => 'a', 'street' => ['creatures' => $creatures]], ['key' => 'b', 'street' => ['label' => 'B']]], 'assets' => [
        'gz_u1_a' => ['origin' => 'player', 'sha256' => 'x'], 'gz_u1_b' => ['origin' => 'player', 'sha256' => 'x'], 'gz_u1_c' => ['origin' => 'player', 'sha256' => 'y'], 'gz_u1_gone' => ['origin' => 'player', 'sha256' => 'z'], 'tree' => ['origin' => 'tinyspeck-cc0', 'sha256' => 'w']]]));
    $counted = MapFacts::of($some([
        ['name' => 'Biscuit', 'friend' => 'trusts', 'verbs' => [['label' => 'Feed', 'takes' => 'melon'], ['label' => 'Feed again', 'takes' => 'melon']]], ['name' => 'Dot'], ['name' => 'Heap', 'guide' => false, 'verbs' => [['label' => 'Take one', 'gives' => ['id' => 'melon']]]],
        ['name' => 'Bin', 'guide' => false, 'verbs' => [['label' => 'Fill', 'takes' => 'melon']]], ['name' => 'Ghost', 'hidden' => true, 'friend' => 'trusts'], ['name' => '  ', 'friend' => 'trusts'], ['sprite' => 'fence'],
    ]), ['gz_u1_a' => 1000, 'gz_u1_b' => 1000, 'gz_u1_c' => 6 * 1048576]);
    $factsRow = static fn () => $db->value('SELECT facts FROM ' . $db->table(BuilderStore::DRAFTS) . ' WHERE id = ?', [$m]);
    $share(BEA, $m);
    $db->execute('DELETE FROM ' . $db->table(MapVersions::TABLE) . ' WHERE map_id = ?', [$m]);
    $ofM = static fn (): array => array_values(array_filter($shared(0)['body']['maps'] ?? [], static fn (array $x): bool => $x['id'] === $m))[0]['facts'] ?? [];
    $size('gz_u921_a', 2 * 1048576);
    $fa = $ofM();
    $keptRow = $factsRow();
    $size('gz_u921_a', 99);
    $fb = $ofM(); // the same rev: the kept count
    $ops(BEA, $m, [['op' => 'asset.set', 'name' => 'gz_u921_b', 'asset' => null]], $revOf($m));
    $fc = $ofM(); // a new rev: counted again
    $keep(BEA, $m);
    $size('gz_u921_a', 5);
    $page = $listing(0);
    $out['facts'] = ['counted' => $counted, 'a' => $fa, 'kept' => json_decode((string) $keptRow, true)['rev'] === $revOf($m) - 1, 'same' => $fa === $fb, 'c' => [$fc['pictures'], $fc['bytes']], 'version' => [$ofM()['bytes'], $v(0, $m)['body']['draft']['versions'][0]['facts']['bytes'] ?? null],
        'words' => [MapFacts::words(['streets' => 1, 'animals' => 0, 'quests' => 1, 'pictures' => 1, 'bytes' => 300]), MapFacts::words(['streets' => 5, 'animals' => 20, 'quests' => 20, 'pictures' => 24, 'bytes' => 6396314]), MapFacts::row(MapFacts::NONE, 'x'), MapFacts::read('{"streets":"9","animals":-3,"x":1}')],
        'row' => substr_count($page, 'class="map-stats"'), 'says' => preg_match('~</svg>1 street</li>.*?</svg>1 picture, 1 KB</li>~s', $page)];

    // == Import into a map: the draft kept as v1, the pack as v2, its votes and sharing as they were ==
    $rate();
    $z = (string) $create(ADA, ['title' => 'Old Zoo'])['body']['id'];
    $ops(ADA, $z, [['op' => 'street.add', 'street' => 'gate', 'draftStreet' => street('gate', 'GZGATE000000001')]], 1);
    $cover = $upload(ADA, $z, $art('zoo_cover', 5));
    $ops(ADA, $z, [$cover['body']['op']], $revOf($z));
    $share(ADA, $z);
    $db->execute('INSERT INTO ' . $db->table(MapVotes::VOTES) . ' (map_id, login_id, user_id, created_at) VALUES (?, ?, ?, ?)', [$z, CY, CY, $at($now)]);
    $piece1 = static fn (string $n, int $seed, array $more = []): array => ['owner' => ADA, 'name' => $n, 'file2' => $png(120, 80, $seed)] + $more;
    $mapArt = (int) $db->value('SELECT COUNT(*) FROM ' . $db->table(BuilderAssets::TABLE) . ' WHERE draft_id = ?', [$z]);
    $new = street('gate', 'GZGATE000000001', ['label' => 'Quiet Gate']);
    $new['street']['layers'][0]['decos'][] = ['id' => 'd_2', 'sprite' => 'gz_u920_z2_sign', 'x' => 50, 'y' => -60];
    $packed = ['owner' => ADA, 'title' => 'Quiet Zoo', 'into' => $z, 'note' => 'Quieter', 'firstNote' => 'The first one', 'zone' => ['format' => 'groddle-zone/1', 'streets' => [$new], 'edits' => [],
        'assets' => ['evenground_platform_long' => ['origin' => 'tinyspeck-cc0', 'licence' => 'CC0-1.0', 'source' => 'groddle1.swf#evenground_platform_long'], 'gz_u920_z2_sign' => ['origin' => 'new'], 'gz_u920_zoo_cover' => ['origin' => 'new']]]];
    $out['pieces'] = [
        'new' => $piece(ROOT, $piece1('gz_u920_z2_sign', 7, ['into' => $z]))['status'],
        'reused' => (static fn (array $a): array => [$a['status'], $a['body']['kept'] ?? null, $a['body']['reused'] ?? null])($piece(ROOT, $piece1('gz_u920_zoo_cover', 5, ['into' => $z]))),
        'other' => $short($piece(ROOT, $piece1('gz_u920_zoo_cover', 6, ['into' => $z]))),
        'without' => $short($piece(ROOT, $piece1('gz_u920_zoo_cover', 5))),
        'player' => $short($piece(ADA, $piece1('gz_u920_z2_x', 5, ['into' => $z]))),
    ];
    $before = [$revOf($z), (int) $db->value('SELECT COUNT(*) FROM ' . $db->table(MapVersions::TABLE) . ' WHERE map_id = ?', [$z])];
    $out['into'] = [
        'player' => $short($import(ADA, $packed)), 'notTheirs' => $short($import(ROOT, ['into' => $m] + $packed)), 'noSuch' => $short($import(ROOT, ['into' => 'm920-ffffff'] + $packed)),
        'badNote' => $short($import(ROOT, ['note' => 'Glitch 2'] + $packed)),
        'twice' => $short($import(ROOT, ['zone' => ['streets' => [$new, $new]] + $packed['zone']] + $packed)),
    ];
    // Refused at the last step, past the map's 96 MB, with v1 kept and the draft replaced by then: nothing stays.
    $loose = $upload(ADA, $z, $art('loose', 8));
    $size('gz_u920_loose', 70 * 1048576);
    $size('gz_u920_z2_sign', 30 * 1048576);
    $out['into'] += [
        'allOrNothing' => $short($import(ROOT, $packed)),
        'nothingKept' => $before === [$revOf($z), (int) $db->value('SELECT COUNT(*) FROM ' . $db->table(MapVersions::TABLE) . ' WHERE map_id = ?', [$z])] && $assetRow('gz_u920_z2_sign')['draft_id'] === '' && $v(0, $z)['body']['draft']['title'] === 'Old Zoo',
    ];
    $size('gz_u920_loose', 1000);
    $size('gz_u920_z2_sign', 1000);
    $mapArt++;
    $done = $import(ROOT, $packed);
    $out['into'] += [
        'done' => [$done['status'], $done['code'] ?? null, $done['message'] ?? null, $done['body']['id'] === $z, $done['body']['made'] ?? null, $done['body']['version'] ?? null, $done['body']['shared'] ?? null, array_column($done['body']['art'] ?? [], 'name')],
        'guest' => $what($v(0, $z)), 'v1' => $what($v(0, $z, '1')), 'notes' => array_column($v(0, $z)['body']['draft']['versions'] ?? [], 'note'), 'votes' => $v(0, $z)['body']['draft']['vote']['votes'] ?? null,
        'art' => array_keys($v(0, $z)['body']['art']), 'maps' => count($list(ADA)['body']['drafts'] ?? []), 'again' => $short($import(ROOT, $packed)),
        'draft' => $what($v(ADA, $z, 'draft')), 'reused' => (int) $db->value('SELECT COUNT(*) FROM ' . $db->table(BuilderAssets::TABLE) . ' WHERE draft_id = ?', [$z]) - $mapArt,
    ];

    // == Names: "2.1" beside "2"; what links and players read, never used twice ==
    $rate();
    $names = static fn (array $a): array => array_column($a['body']['versions'] ?? [], 'name');
    $was = $names($versions(ADA, $z));
    $fused = $import(ROOT, ['title' => 'Fused Zoo', 'as' => '2.1', 'note' => 'Both'] + $packed);
    $out['names'] = [
        'before' => $was, 'as' => [$fused['status'], $fused['message'] ?? null, $names($fused), $fused['body']['made'] ?? null, $fused['body']['version'] ?? null],
        'play' => [$what($v(0, $z, '2.1')), $what($v(0, $z, '2')), $what($v(0, $z, '3')), $what($v(0, $z, '2.10'))],
        'shared' => array_column($shared(0)['body']['maps'][0]['versions'] ?? [], 'name'), 'bundle' => array_column($v(0, $z)['body']['draft']['versions'] ?? [], 'name'),
        'importBad' => $short($import(ROOT, ['as' => 'two'] + $packed)), 'importTaken' => $short($import(ROOT, ['title' => 'Zoo again', 'as' => '2'] + $packed)),
        'next' => $versions(ADA, $z)['body']['next'] ?? null,
    ];
    $card = $listing(0);
    $out['names']['card'] = [str_contains($card, '&amp;v=2.1"') || str_contains($card, '&amp;v=2"'), str_contains($card, '>v2.1, newest<'), str_contains($card, '>Play v2<')];
    // == Votes are for a version, and the map's count is one over all of them (CY's is from before they were tracked) ==
    foreach ([ADA, BEA, CY, DEE] as $id) {
        $db->execute('REPLACE INTO ' . $db->table(Groddle\Minn\MultiplayerSave::TABLE) . ' (user_id, data, updated_at, level) VALUES (?, ?, ?, ?)', [$id, '{}', $at($now), 6]);
        $db->execute('UPDATE ' . $db->table('users') . ' SET user_registered = ? WHERE ID = ?', [$at($now - 10 * 86400), $id]);
    }
    $db->execute('INSERT IGNORE INTO ' . $db->table(MapVotes::PLAYS) . ' (map_id, user_id, day) VALUES (?, ?, ?)', [$z, CY, gmdate('Y-m-d', $now - 86400)]);
    $db->execute('DELETE FROM ' . $db->table(MapVotes::VERSION_PLAYS));
    $tally = static function () use ($db, $z): array {
        $list = (new MapVersions($db))->of($z);
        return [MapVotes::counts($db, [$z])[$z], array_combine(array_column($list, 'name'), array_column(MapVotes::withVotes($db, [$z => $list])[$z], 'votes'))];
    };
    $cast = static function (int $as, bool $up, string $ver = '') use ($seams, $request, $z): array {
        try {
            $r = MapVotes::change($seams($as, $request(Method::Post, '/')), $z, $up, 'player', $as, null, $ver);
            return [$r['votes'], $r['version'], $r['versionVotes'], $r['mine']['voted']];
        } catch (Minn\RestError $e) {
            return [$e->errorCode];
        }
    };
    $out['votes'] = ['before' => $tally(), 'unplayed' => $cast(BEA, true, '2')];
    $v(BEA, $z, '2');
    $v(BEA, $z);
    $out['votes'] += ['two' => $cast(BEA, true, '2'), 'main' => $cast(BEA, true), 'twice' => $cast(BEA, true, '2'), 'notOne' => $cast(BEA, true, '1'), 'none' => $cast(BEA, true, '9'), 'after' => $tally()];
    $v(CY, $z);
    $out['votes'] += ['old' => $cast(CY, true), 'oldTally' => $tally(), 'mine' => [$v(CY, $z, '1')['body']['draft']['vote']['voted'], $v(CY, $z, '2')['body']['draft']['vote']['voted'], $v(CY, $z)['body']['draft']['vote']['voted']]];
    $out['votes'] += ['back' => $cast(BEA, false, '2'), 'backAll' => $cast(BEA, false), 'left' => $tally(), 'oldBack' => $cast(CY, false, '1'), 'end' => $tally(), 'card' => str_contains($listing(0), '1 up-vote for v2.1.'),
        // Each version has a button of its own (Austin 2026-12-22): on the one voted for, up on one played, locked on one not played; a maker's too.
        'buttons' => [preg_match_all('/data-map-v="([^"]+)".*?aria-pressed="(\w+)"/', $listing(CY), $b) ? array_combine($b[1], $b[2]) : [], preg_match_all('/data-map-v="([^"]+)"/', $listing(ADA)), substr_count($listing(ADA), 'data-map-votes="not_played"')],
        'each' => array_map(static fn (array $m): ?string => $m['why'], MapVotes::mineByVersion($db, [$z => ADA], [$z => (new MapVersions($db))->of($z)], 'player', BEA)[$z]),
        'rows' => (int) $db->value('SELECT COUNT(*) FROM ' . $db->table(MapVotes::VERSION_VOTES) . ' WHERE map_id = ?', [$z])];
    $ops(ADA, $z, [['op' => 'zone.set', 'set' => ['title' => 'Next Zoo']]], $revOf($z));
    foreach (['01', '2.0', '0', '100', '2.1.1', 'v3', '-1', "3\n4", 2.1, ['3']] as $bad) {
        $out['names']['bad'][] = $short($keep(ADA, $z, ['name' => $bad]));
    }
    $change(ADA, $z, 3, 'remove');
    $taken = $keep(ADA, $z, ['name' => '2.1']);
    $out['names']['removed'] = [$short($taken), $taken['extra']['next'] ?? null];
    $blank = $keep(ADA, $z, ['name' => ' ']);
    $out['names']['blank'] = [$names($blank), $blank['body']['made'] ?? null, $blank['body']['next'] ?? null];
    // Kept before versions had names: called by their numbers, which stay used.
    $db->execute('UPDATE ' . $db->table(MapVersions::TABLE) . " SET name = '' WHERE map_id = ?", [$z]);
    $db->execute('UPDATE ' . $db->table(BuilderStore::DRAFTS) . ' SET version_names = NULL WHERE id = ?', [$z]);
    $ops(ADA, $z, [['op' => 'zone.set', 'set' => ['title' => 'Later Zoo']]], $revOf($z));
    $out['names']['old'] = [$names($versions(ADA, $z)), $what($v(0, $z, '4')), $versions(ADA, $z)['body']['next'] ?? null, $short($keep(ADA, $z, ['name' => '3'])), $names($keep(ADA, $z))];
    $archive(ADA, $z);
    $out['into']['archived'] = [$short($v(0, $z)), $short($v(ADA, $z, '1')), $short($import(ROOT, $packed))];
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
    rmtree($webroot);
}
echo json_encode($out, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
