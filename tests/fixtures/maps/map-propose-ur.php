<?php
/**
 * Runs the site repo's Propose for Ur (#1551, pick A: groddle-afternoon-site src/PlayerMaps.php
 * propose, withdraw and the ur column on maps/me; src/MapVotes.php the administrators' proposals
 * and their Accept / Decline) and the read-only look route (PlayerMaps me/look) against a throwaway
 * MariaDB database, and prints what happened as JSON (tests/map-propose-ur-site.test.js). The
 * database (test_groddle_maps_<hex>) is made here and dropped at the end. The players are made-up
 * fixtures.
 *
 *   php tests/fixtures/maps/map-propose-ur.php <engine public/minn> <groddle-afternoon-site> <game public/> <host> <user> <pass>
 */

declare(strict_types=1);

[, $engine, $extension, $game, $host, $user, $pass] = $argv;
$webroot = sys_get_temp_dir() . '/groddle-map-propose-test-' . bin2hex(random_bytes(4));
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

use Groddle\Minn\AdminConsole;
use Groddle\Minn\BuilderStore;
use Groddle\Minn\Characters;
use Groddle\Minn\Logins;
use Groddle\Minn\ClothingInbox;
use Groddle\Minn\CommunityClothes;
use Groddle\Minn\MapGates;
use Groddle\Minn\MapVotes;
use Groddle\Minn\MapsArt;
use Groddle\Minn\MapsPages;
use Groddle\Minn\PlayerMaps;
use Minn\Auth\Capabilities;
use Minn\Auth\Nonce;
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
const ADA = 920;    // a tester: makes and shares maps
const BEA = 921;    // another tester
const CY = 922;     // a player, not a tester
const ROOT = 924;   // an administrator
const CY2 = 925;    // Cy's second character (one login with Cy)
const ADA2 = 926;   // Ada's second character (one login with Ada)
const SAM = 927;    // a suspended player
const NOBODY = 928; // signed in, no character
const DEE = 929;    // a player, not a tester (the rate check)
const LOW = 930;    // level 4, account 10 days old: below the minimum level
const FRESH = 931;  // level 9, account 2 days old: too new
const BOTH = 932;   // level 2, account an hour old: both
const KEY = 'gmk_0123456789abcdef_' . 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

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

    // Every player is level 6 with an account 10 days old unless said otherwise (the minimum to vote: level 5, 3 days).
    $person = static function (int $id, string $character, string $role = 'subscriber', int $level = 6, int $age = 10 * 86400) use ($db, $at, $now): void {
        $db->execute('INSERT INTO ' . $db->table('users') . ' (ID, user_login, user_pass, user_email, user_registered, display_name) VALUES (?, ?, ?, ?, ?, ?)', [$id, "player-{$id}", '$P$none', "p{$id}@groddle.test", $at($now - $age), "player-{$id}"]);
        $db->execute('INSERT INTO ' . $db->table('usermeta') . ' (user_id, meta_key, meta_value) VALUES (?, ?, ?)', [$id, PREFIX . 'capabilities', serialize([$role => true])]);
        $db->execute('INSERT INTO ' . $db->table(Characters::TABLE) . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, $character, strtolower($character), $at($now - $age)]);
        $db->execute('INSERT INTO ' . $db->table('groddle_mp_saves') . ' (user_id, data, version, updated_at, level) VALUES (?, ?, 1, ?, ?)', [$id, '{}', $at($now), $level]);
    };
    $person(ADA, 'Zz Ada');
    $person(BEA, 'Zz Bea');
    $person(CY, 'Zz Cy');
    $person(ROOT, 'Zz Root', 'administrator');
    $person(CY2, 'Zz Cyan', 'subscriber', 1, 3600);   // a new low character: Cy's login meets the minimum
    $person(LOW, 'Zz Low', 'subscriber', 4);
    $person(FRESH, 'Zz Fresh', 'subscriber', 9, 2 * 86400);
    $person(BOTH, 'Zz Both', 'subscriber', 2, 3600);
    $person(ADA2, 'Zz Adair');
    $person(SAM, 'Zz Sam');
    $person(DEE, 'Zz Dee');
    $db->execute('INSERT INTO ' . $db->table('users') . ' (ID, user_login, user_pass, user_email, user_registered, display_name) VALUES (?, ?, ?, ?, ?, ?)', [NOBODY, 'player-' . NOBODY, '$P$none', 'p' . NOBODY . '@groddle.test', $at($now - 86400), 'nobody']);
    $db->execute('INSERT INTO ' . $db->table('usermeta') . ' (user_id, meta_key, meta_value) VALUES (?, ?, ?)', [NOBODY, PREFIX . 'capabilities', serialize(['subscriber' => true])]);
    $logins = new Logins($db);
    $logins->link(CY2, CY, $now - 3600);
    $logins->link(ADA2, ADA, $now - 3600);
    $db->execute('INSERT INTO ' . $db->table(AdminConsole::BANS) . ' (user_id, reason, admin_user_id, created_at) VALUES (?, ?, ?, ?)', [SAM, 'test', ROOT, $at($now - 60)]);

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
    $create = static fn (int $as, array $body): array => $maps($as, 'create', Method::Post, '/groddle/v1/maps/drafts', $body);
    $ops = static fn (int $as, string $id, array $ops, ?int $rev): array => $maps($as, 'ops', Method::Post, "/groddle/v1/maps/drafts/{$id}/ops", ['ops' => $ops, 'note' => 'test'], $rev === null ? [] : ['if-match' => "\"{$rev}\""], $id);
    $play = static fn (int $as, string $id, array $headers = []): array => $maps($as, 'play', Method::Get, "/groddle/v1/maps/drafts/{$id}/play", null, $headers, $id);
    $share = static fn (int $as, string $id): array => $maps($as, 'share', Method::Post, "/groddle/v1/maps/drafts/{$id}/share", null, [], $id);
    $shared = static function (int $as, array $query = []) use ($request, $seams, $answer): array {
        $r = $request(Method::Get, '/groddle/v1/maps/shared', null, [], $query);
        return $answer(static fn (): Response => (new PlayerMaps($seams($as, $r)))->shared($r));
    };
    $vote = static function (int $as, string $id, bool $up = true, array $headers = []) use ($request, $seams, $answer): array {
        $r = $request($up ? Method::Post : Method::Delete, "/groddle/v1/maps/{$id}/vote", null, $headers);
        return $answer(static fn (): Response => $up ? (new MapVotes($seams($as, $r)))->vote($r, $id) : (new MapVotes($seams($as, $r)))->unvote($r, $id));
    };
    $voters = static function (int $as, array $query = []) use ($request, $seams, $answer): array {
        $r = $request(Method::Get, '/groddle/v1/admin/maps/votes', null, [], $query);
        return $answer(static fn (): Response => (new MapVotes($seams($as, $r)))->voters($r));
    };
    $listing = static function (int $as, array $query = []) use ($request, $seams, $answer): array {
        $r = $request(Method::Get, MapsPages::LIST_PATH, null, [], $query);
        return $answer(static fn (): Response => (new MapsPages($seams($as, $r)))->listing($r));
    };
    $form = static function (int $as, string $id, array $fields) use ($request, $seams, $answer): array {
        $r = $request(Method::Post, "/maps/{$id}/vote/", $fields);
        return $answer(static fn (): Response => (new MapsPages($seams($as, $r)))->vote($r, $id));
    };
    $file = static function (int $as, string $id, string $sha) use ($seams, $answer): array {
        $r = new Request(Method::Get, "/maps-art/{$id}/{$sha}", [], [], [], '', true, 'groddle.test');
        $a = $answer(static fn (): Response => (new MapsArt($seams($as, $r)))->art($r, $id, $sha));
        return [$a['status'], $a['code'] ?? ($a['headers']['content-type'] ?? null)];
    };
    $short = static fn (array $a): array => [$a['status'], $a['code'] ?? null];
    $votes = static fn (array $a): array => [$a['status'], $a['code'] ?? null, $a['body']['votes'] ?? null, $a['body']['mine'] ?? null];
    $count = static fn (string $id): int => (int) $db->value('SELECT COUNT(*) FROM ' . $db->table(MapVotes::VOTES) . ' WHERE map_id = ?', [$id]);
    $html = static fn (array $a): string => (string) ($a['html'] ?? '');
    // A card's part of the listing: from its <li> to the next.
    $card = static function (string $page, string $id): string {
        $at = strpos($page, 'id="map-' . $id . '"');
        if ($at === false) {
            return '';
        }
        $from = strrpos(substr($page, 0, $at), '<li class="map-card">');
        $to = strpos($page, '</article></li>', $at);
        return substr($page, (int) $from, (int) $to - (int) $from);
    };


    $site->setOption(PlayerMaps::ENABLED, '1');
    $site->setOption(PlayerMaps::TESTERS, ADA . ',' . BEA);
    $t = $db->table(BuilderStore::DRAFTS);
    $newMap = static function (int $owner, string $title, string $tsid) use ($create, $ops): string {
        $id = (string) ($create($owner, ['title' => $title])['body']['id'] ?? '');
        $ops($owner, $id, [['op' => 'street.add', 'street' => 'lane', 'draftStreet' => street('lane', $tsid)]], 1);
        return $id;
    };
    $a = $newMap(ADA, 'Ada Hollow', 'GZPROP000000001');   // shared, proposed
    $u = $newMap(ADA, 'Ada Secret', 'GZPROP000000002');   // never shared
    $b = $newMap(BEA, 'Bea Bridge', 'GZPROP000000003');   // shared, Bea's
    $share(ADA, $a);
    $share(BEA, $b);
    $out['maps'] = ['a' => $a, 'u' => $u, 'b' => $b];
    $urCall = static fn (int $as, string $id, bool $on, array $headers = []): array => $maps($as, $on ? 'propose' : 'withdraw', Method::Post, "/groddle/v1/maps/drafts/{$id}/" . ($on ? 'propose' : 'withdraw'), null, $headers, $id);
    $ur = static fn (array $x): array => [$x['status'], $x['code'] ?? $x['body']['code'] ?? null, $x['body']['ur']['state'] ?? null];
    // The cooldown is the map's: put its last change back past it between steps.
    $cool = static fn (string $id) => $db->execute("UPDATE {$t} SET ur_changed_at = ? WHERE id = ?", [$at($now - 3600), $id]);
    $meDrafts = static function (int $as) use ($maps): array {
        $out = [];
        foreach ($maps($as, 'me', Method::Get, '/groddle/v1/maps/me')['body']['drafts'] ?? [] as $d) {
            $out[$d['id']] = array_key_exists('ur', $d) ? $d['ur']['state'] : 'no ur';
        }
        return $out;
    };
    $proposals = static function (int $as) use ($request, $seams, $answer): array {
        $r = $request(Method::Get, '/groddle/v1/admin/maps/proposals');
        return $answer(static fn (): Response => (new MapVotes($seams($as, $r)))->proposals($r));
    };
    $decide = static function (int $as, string $id, mixed $decision) use ($request, $seams, $answer): array {
        $r = $request(Method::Post, "/groddle/v1/admin/maps/proposals/{$id}", ['decision' => $decision]);
        return $answer(static fn (): Response => (new MapVotes($seams($as, $r)))->decide($r, $id));
    };

    // == Before: nothing proposed ==
    $out['before'] = ['me' => $meDrafts(ADA), 'admin' => $proposals(ROOT)['body']['proposals'] ?? null];

    // == Refusals: signed out, not the owner, a key, a map not shared, a map not there ==
    $out['refused'] = [
        'guest' => $ur($urCall(0, $a, true)),
        'bea' => $ur($urCall(BEA, $a, true)),
        'cy' => $ur($urCall(CY, $a, true)),
        'key' => $ur($urCall(ADA, $a, true, ['authorization' => 'Bearer ' . KEY])),
        'unshared' => $ur($urCall(ADA, $u, true)),
        'missing' => $ur($urCall(ADA, 'm920-000000', true)),
        'sam' => $ur($urCall(SAM, $a, true)),
        'rows' => (int) $db->value("SELECT COUNT(*) FROM {$t} WHERE ur_proposed_at IS NOT NULL"),
    ];

    // == Propose, again (the same), the cooldown on a withdraw, then withdraw, withdraw again ==
    $first = $urCall(ADA, $a, true);
    $out['propose'] = [
        'first' => $ur($first),
        'at' => is_string($first['body']['ur']['proposedAt'] ?? null),
        'again' => $ur($urCall(ADA, $a, true)),
        'tooSoon' => [$ur($rs = $urCall(ADA, $a, false)), $rs['headers']['retry-after'] ?? null],
        'me' => $meDrafts(ADA),
        'drafts' => array_column($maps(ADA, 'drafts', Method::Get, '/groddle/v1/maps/drafts')['body']['drafts'] ?? [], 'ur', 'id')[$a]['state'] ?? null,
    ];
    $cool($a);
    $out['withdraw'] = ['first' => $ur($urCall(ADA, $a, false)), 'again' => $ur($urCall(ADA, $a, false)), 'me' => $meDrafts(ADA)[$a]];
    $cool($a);
    $urCall(ADA, $a, true);
    $urCall(BEA, $b, true);
    $db->execute("UPDATE {$t} SET ur_proposed_at = ? WHERE id = ?", [$at($now - 7200), $b]);

    // == The administrators' list: waiting ones, oldest first, with votes, plays and links ==
    $db->execute('INSERT INTO ' . $db->table(MapVotes::VOTES) . ' (map_id, login_id, user_id, created_at) VALUES (?, ?, ?, ?), (?, ?, ?, ?)', [$a, CY, CY, $at($now), $a, BEA, BEA, $at($now)]);
    MapVotes::recordPlay($db, $a, CY);
    $list = $proposals(ROOT);
    $out['admin'] = [
        'status' => $list['status'],
        'rows' => array_map(static fn (array $p): array => [$p['id'], $p['title'], $p['owner']['id'], $p['owner']['name'], $p['votes'], $p['plays'], $p['shared'], $p['archived'], $p['ownerAllowed'], $p['ur']['state'], $p['play'], $p['card']], $list['body']['proposals'] ?? []),
    ];

    // == Decide: records only; bad decision; not proposed; changing a decision ==
    $acc = $decide(ROOT, $a, 'accept');
    $out['decide'] = [
        'accept' => [$acc['status'], $acc['body']['proposal']['ur']['state'] ?? null, $acc['body']['proposal']['decidedBy']['name'] ?? null, is_string($acc['body']['proposal']['ur']['decidedAt'] ?? null)],
        'bad' => [$decide(ROOT, $a, 'link')['code'] ?? null, $decide(ROOT, $a, null)['code'] ?? null],
        'notProposed' => [$decide(ROOT, $u, 'accept')['status'], $decide(ROOT, $u, 'accept')['code'] ?? null],
        'zoneSame' => (int) $db->value("SELECT rev FROM {$t} WHERE id = ?", [$a]),
        'decline' => $decide(ROOT, $b, 'decline')['body']['proposal']['ur']['state'] ?? null,
        'me' => [$meDrafts(ADA)[$a], $meDrafts(BEA)[$b]],
    ];
    $cool($a);
    $cool($b);
    $out['after'] = [
        'withdrawAccepted' => $ur($urCall(ADA, $a, false)),
        'proposeAccepted' => $ur($urCall(ADA, $a, true)),
        'withdrawDeclined' => $ur($urCall(BEA, $b, false)),
        'proposeDeclined' => $ur($urCall(BEA, $b, true)),
        'order' => array_column($proposals(ROOT)['body']['proposals'] ?? [], 'id'),
    ];

    // == Unsharing takes back a waiting proposal; a decision stays ==
    $share(ADA, $u);
    $cool($u);
    $urCall(ADA, $u, true);
    $maps(ADA, 'unshare', Method::Post, "/groddle/v1/maps/drafts/{$u}/unshare", null, [], $u);
    $maps(ADA, 'unshare', Method::Post, "/groddle/v1/maps/drafts/{$a}/unshare", null, [], $a);
    $maps(BEA, 'archive', Method::Post, "/groddle/v1/maps/drafts/{$b}/archive", null, [], $b);
    $rowsNow = array_column($proposals(ROOT)['body']['proposals'] ?? [], null, 'id');
    $out['unshare'] = [
        'u' => array_key_exists($u, $mine = $meDrafts(ADA)) ? $mine[$u] : 'gone',
        'a' => [$rowsNow[$a]['ur']['state'] ?? null, $rowsNow[$a]['shared'] ?? null],
        'b' => isset($rowsNow[$b]),
        'ids' => array_keys($rowsNow),
    ];

    // == The routes behind the switch ==
    $site->setOption(PlayerMaps::ENABLED, '0');
    $out['off'] = ['propose' => $ur($urCall(ADA, $a, true)), 'admin' => [$proposals(ROOT)['code'] ?? null, $decide(ROOT, $a, 'accept')['code'] ?? null]];
    $site->setOption(PlayerMaps::ENABLED, '1');

    // == changeUr on its own clock: the cooldown's retryAfter ==
    $db->execute("UPDATE {$t} SET shared_at = ?, ur_proposed_at = NULL, ur_decision = '', ur_changed_at = ? WHERE id = ?", [$at($now), $at($now), $u]);
    try {
        PlayerMaps::changeUr($db, $u, true, true, $now + 10);
        $out['clock'] = 'no refusal';
    } catch (RestError $e) {
        $out['clock'] = [$e->errorCode, $e->extra['retryAfter'] ?? null];
    }
    $out['clockLater'] = PlayerMaps::changeUr($db, $u, true, true, $now + PlayerMaps::UR_COOLDOWN)['state'];

    // == The look: only the appearance entry, read only ==
    $look = static function (int $as) use ($request, $seams, $answer): array {
        $r = $request(Method::Get, '/groddle/v1/me/look');
        return $answer(static fn (): Response => (new PlayerMaps($seams($as, $r)))->look($r));
    };
    $appearance = json_encode(['bodyStyle' => 'vector', 'vector' => ['outfit' => ['hat' => 'viking']]]);
    $save = json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['appearance' => $appearance, 'playerState' => json_encode(['currants' => 999, 'bag' => ['apple' => 3]])]]);
    $db->execute('UPDATE ' . $db->table('groddle_mp_saves') . ' SET data = ?, version = 7 WHERE user_id = ?', [$save, CY]);
    $before = $db->value('SELECT CONCAT(version, ":", updated_at, ":", writer) FROM ' . $db->table('groddle_mp_saves') . ' WHERE user_id = ?', [CY]);
    $cyLook = $look(CY);
    $out['look'] = [
        'cy' => [$cyLook['status'], $cyLook['body'], $cyLook['headers']['cache-control'] ?? null],
        'raw' => $cyLook['raw'] ?? '',
        'guest' => $look(0)['body'],
        'empty' => $look(BEA)['body'],
        'nobody' => $look(NOBODY)['body'],
        'sam' => $look(SAM)['body'],
        'unchanged' => $before === $db->value('SELECT CONCAT(version, ":", updated_at, ":", writer) FROM ' . $db->table('groddle_mp_saves') . ' WHERE user_id = ?', [CY]),
    ];
    $site->setOption(PlayerMaps::ENABLED, '0');
    $out['look']['off'] = $look(CY)['status'];
    $site->setOption(PlayerMaps::ENABLED, '1');

    // == Entrances on Ur's streets (MapGates): a shared map with an entrance picture, put up by an administrator ==
    $gates = static function (string $fn, int $as, mixed $body = null) use ($request, $seams, $answer): array {
        $r = $request($body === null ? Method::Get : Method::Post, '/groddle/v1/maps/gates', $body);
        return $answer(static fn (): Response => (new MapGates($seams($as, $r)))->{$fn}($r));
    };
    $g = $newMap(ADA, 'Ada Gate', 'GZPROP000000009');
    $spot = ['map' => $g, 'tsid' => 'GLI23FELDHD1O3C', 'x' => -108.4, 'y' => -104, 'scale' => 9];
    $out['gates'] = ['notShared' => $short($gates('put', ROOT, $spot))];
    $share(ADA, $g);
    $out['gates']['noPicture'] = $short($gates('put', ROOT, $spot));
    $zone = json_decode((string) $db->value("SELECT zone FROM {$t} WHERE id = ?", [$g]));
    $zone->assets = (object) ['gz_u920_my_entrance' => ['origin' => 'player', 'sha256' => str_repeat('ab', 32), 'w' => 1000, 'h' => 600]];
    $zone->streets[0]->editor = (object) ['spawn' => ['x' => 700, 'y' => 910], 'wayOut' => ['x' => 700.4, 'y' => 910, 'w' => 9999]];
    $db->execute("UPDATE {$t} SET zone = ? WHERE id = ?", [json_encode($zone), $g]);
    $out['gates'] += [
        'badMap' => $short($gates('put', ROOT, ['map' => '../x', 'tsid' => 'GLI23FELDHD1O3C', 'x' => 1, 'y' => 1])),
        'badSpot' => $short($gates('put', ROOT, ['map' => $g, 'tsid' => 'GLI23FELDHD1O3C', 'x' => '1', 'y' => 1])),
        'badStreet' => $short($gates('put', ROOT, ['map' => $g, 'tsid' => '<b>', 'x' => 1, 'y' => 1])),
        'put' => $gates('put', ROOT, $spot)['body'] ?? null,
        'guest' => $gates('gates', 0)['body'] ?? null,
        'moved' => count($gates('put', ROOT, ['x' => 5] + $spot)['body']['gates'] ?? []),
        'wayOuts' => $play(0, $g)['body']['wayOuts'] ?? null,
        'me' => [$maps(ROOT, 'me', Method::Get, '/groddle/v1/maps/me')['body']['entrances'] ?? null, $maps(ADA, 'me', Method::Get, '/groddle/v1/maps/me')['body']['entrances'] ?? null],
    ];
    $maps(ADA, 'unshare', Method::Post, "/groddle/v1/maps/drafts/{$g}/unshare", null, [], $g);
    $out['gates']['unshared'] = [$gates('gates', 0)['body'], array_column($gates('all', ROOT)['body']['gates'], 'shared')];
    $share(ADA, $g);
    $site->setOption(PlayerMaps::ENABLED, '0');
    $out['gates']['off'] = $gates('gates', 0)['body'];
    $site->setOption(PlayerMaps::ENABLED, '1');
    // == A map's wardrobe, through the maker's own ops, to a visitor's play bundle ==
    $c = $newMap(ADA, 'Ada Clothes', 'GZPROP000000010');
    $share(ADA, $c);
    $svg = '<svg viewBox="0 0 1920 1480" data-groddle-outfit="1"><g data-piece="hat"><g data-part="hat"><circle r="9"/></g></g></svg>';
    $wear = static fn (int $as, mixed $outfit, int $rev, string $id = 'keeper'): array => $ops($as, $c, [['op' => 'wardrobe.set', 'id' => $id, 'outfit' => $outfit]], $rev);
    $rev = static fn (): int => (int) $db->value("SELECT rev FROM {$t} WHERE id = ?", [$c]);
    $out['wardrobe'] = [
        'put' => $wear(ADA, ['name' => 'Uniform', 'svg' => $svg], $rev())['status'],
        'script' => $short($wear(ADA, ['name' => 'Uniform', 'svg' => str_replace('<circle', '<script/><circle', $svg)], $rev())),
        'rude' => $short($wear(ADA, ['name' => 'Glitch hat', 'svg' => $svg], $rev())),
        'big' => $short($wear(ADA, ['name' => 'Big', 'svg' => str_replace('</svg>', str_repeat(' ', 60000) . '</svg>', $svg)], $rev())),
        'bea' => $wear(BEA, ['name' => 'Mine', 'svg' => $svg], $rev())['status'],
        'play' => $play(0, $c)['body']['wardrobe'] ?? null,
        'out' => $wear(ADA, null, $rev())['status'],
        'gone' => $play(0, $c)['body']['wardrobe'] ?? null,
    ];

    // == Clothes players submit, beside the maps and voted on by the maps' own rules (CommunityClothes, MapVotes) ==
    $hat = static fn (int $r): string => str_replace('r="9"', 'r="' . $r . '"', $svg);
    $rail = static function (string $fn, int $as, array $args = [], mixed $body = null) use ($request, $seams, $answer): array {
        $r = $request($fn === 'show' ? Method::Get : Method::Post, '/groddle/v1/clothes', $body);
        return $answer(static fn (): Response => (new CommunityClothes($seams($as, $r)))->{$fn}($r, ...$args));
    };
    $give = static fn (int $as, int $n, string $name, array $more = []): array => $rail('submit', $as, [], $more + ['name' => $name, 'svg' => $hat($n), 'cc0' => true]);
    $listed = static fn (int $as, string $show, array $query = []): string => (string) ($answer(static function () use ($request, $seams, $as, $show, $query): Response {
        $r = $request(Method::Get, "/{$show}/", null, [], $query);
        $pages = new MapsPages($seams($as, $r));
        return $show === 'maps' ? $pages->listing($r) : $pages->made($r, $show);
    })['html'] ?? '');
    $out['made'] = ['off' => [$short($give(BEA, 1, 'Hat')), str_contains($listed(0, 'maps'), 'maps-filters')]];
    $site->setOption(CommunityClothes::ENABLED, '1');
    $out['made']['atOnce'] = $give(ADA, 3, 'Ada hat')['body']['item']['state'] ?? null;
    $site->setOption(CommunityClothes::REVIEW, 'first');
    $first = $give(BEA, 1, 'Bea hat');
    $h = (string) ($first['body']['item']['id'] ?? 0);
    $out['made'] += [
        'guest' => $short($give(0, 2, 'Hat')),
        'sam' => $short($give(SAM, 2, 'Hat')),
        'noCc0' => $short($rail('submit', BEA, [], ['name' => 'Hat', 'svg' => $hat(2)])),
        'rude' => $short($give(BEA, 2, 'Glitch hat')),
        'script' => $short($give(BEA, 2, 'Hat', ['svg' => str_replace('<circle', '<script/><circle', $svg)])),
        'again' => $short($give(ADA, 1, 'Mine now')),
        'notTester' => $short($give(CY, 2, 'Cy hat')),
        'waits' => [$first['status'], $first['body']['item']['state'] ?? null, $short($rail('show', CY, [$h])), $rail('show', BEA, [$h])['status'], str_contains($listed(CY, 'clothes'), 'Bea hat'), str_contains($listed(BEA, 'clothes'), 'Yours, not up yet'), str_contains($listed(ROOT, 'creations'), 'Waiting for you')],
        'notYours' => $short($rail('decide', CY, [$h], ['state' => 'live'])),
        'letIn' => $rail('decide', ROOT, [$h], ['state' => 'live'])['body']['item']['state'] ?? null,
        'own' => $short($vote(BEA, "c-{$h}")),
        'untried' => $short($vote(CY, "c-{$h}")),
        'low' => [$rail('worn', LOW, [$h])['status'], $short($vote(LOW, "c-{$h}"))],
        'worn' => $rail('worn', CY, [$h])['body']['mine'] ?? null,
        'voted' => $votes($vote(CY, "c-{$h}")),
        'sibling' => $votes($vote(CY2, "c-{$h}")),
        'missing' => $short($vote(CY, 'c-999')),
    ];
    $page = $listed(CY, 'creations', ['sort' => 'top']);
    $out['made']['page'] = [str_contains($page, '<h1>Community Creations</h1>'), strpos($page, 'Bea hat') < strpos($page, 'id="map-' . $c . '"'), str_contains($page, 'href="/clothing-sandbox/?wear=' . $h . '"'), str_contains($page, 'action="/maps/c-' . $h . '/vote/"'), substr_count($listed(0, 'maps'), 'clothes-card'), str_contains($listed(0, 'clothes'), 'id="map-' . $c . '"')];
    $out['made']['back'] = $votes($vote(CY, "c-{$h}", false));
    foreach ([ADA, CY, LOW] as $who) {
        $rail('change', $who, [$h, 'report']);
    }
    $out['made']['reported'] = $db->value('SELECT state FROM ' . $db->table(CommunityClothes::TABLE) . ' WHERE id = ?', [$h]);
    $out['made']['taken'] = [$short($rail('change', CY, [$h, 'withdraw'])), $rail('change', BEA, [$h, 'withdraw'])['status'], $short($rail('show', BEA, [$h]))];
    $site->setOption(CommunityClothes::REVIEW, '');
    $quick = $give(BEA, 7, 'Quick hat')['body']['item'] ?? [];
    $q = (string) ($quick['id'] ?? 0);
    $out['made']['after'] = [$quick['state'] ?? null, str_contains($listed(0, 'clothes'), 'Quick hat'), $rail('worn', CY, [$q])['status'], $votes($vote(CY, "c-{$q}"))[0]];
    // Bea is no tester any more: hers are off the page, out of reach and out of the voting, and back when she is.
    $site->setOption(PlayerMaps::TESTERS, (string) ADA);
    $out['made']['letGo'] = [str_contains($listed(0, 'clothes'), 'Quick hat'), $short($rail('show', CY, [$q])), $short($vote(CY, "c-{$q}"))];
    $site->setOption(PlayerMaps::TESTERS, ADA . ',' . BEA);
    $out['made']['letBack'] = str_contains($listed(0, 'clothes'), 'Quick hat');
    for ($i = 0; $i < CommunityClothes::PER_DAY; $i++) {
        $last = $give(BEA, 20 + $i, "Hat {$i}");
    }
    $out['made']['many'] = $short($last);

    // == The Clothing Sandbox's inbox (ClothingInbox): a code, a drawing sent to it, the page that reads it ==
    $inbox = static function (string $fn, string $code = '', mixed $body = null, array $query = []) use ($request, $seams, $answer): array {
        $r = $request($fn === 'read' ? Method::Get : Method::Post, '/groddle/v1/clothing/inbox', $body, ['x-real-ip' => '203.0.113.9'], $query);
        return $answer(static fn (): Response => $code === '' ? (new ClothingInbox($seams(0, $r)))->{$fn}($r) : (new ClothingInbox($seams(0, $r)))->{$fn}($r, $code));
    };
    $out['clothes'] = ['off' => $short($inbox('open'))];
    $site->setOption(ClothingInbox::ENABLED, '1');
    $code = (string) ($inbox('open')['body']['code'] ?? '');
    $out['clothes'] += [
        'code' => $code,
        'kept' => (int) $db->value('SELECT COUNT(*) FROM ' . $db->table(ClothingInbox::TABLE) . ' WHERE code_hash = ?', [$code]),
        'empty' => $inbox('read', $code)['body'],
        'sent' => $inbox('send', $code, $svg)['status'],
        'read' => array_column($inbox('read', $code)['body']['drawings'] ?? [], 'svg') === [$svg],
        'after' => $inbox('read', $code, null, ['after' => '999'])['body'],
        'unknown' => $short($inbox('send', 'aaaa-bbbb-cccc', $svg)),
        'bad' => array_map(static fn (string $b): ?int => $inbox('send', $code, $b)['status'], ['hello', str_replace('<circle', '<image href="x"/><circle', $svg), str_replace('r="9"', 'onclick="x()"', $svg), str_replace('r="9"', 'fill="url(https://x.example/)"', $svg)]),
    ];
    $db->execute('UPDATE ' . $db->table(ClothingInbox::TABLE) . ' SET created_at = ?', [$at($now - ClothingInbox::TTL - 60)]);
    $out['clothes']['stale'] = $short($inbox('read', $code));
    for ($i = 0; $i < ClothingInbox::CODES_PER_HOUR; $i++) {
        $last = $inbox('open');
    }
    $out['clothes']['many'] = $short($last);

    $out['gates']['removed'] = [$gates('put', ROOT, ['map' => $g, 'remove' => true])['body'], $gates('gates', 0)['body']];
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
    rmtree($webroot);
}
echo json_encode($out, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
