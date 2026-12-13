<?php
/**
 * groupjoin (Austin 2026-12-12): runs the site repo's group join (groddle-afternoon-site src/Groups.php
 * join, inviteSomeone, mine) against a throwaway MariaDB database and prints what happened as JSON
 * (tests/group-join-site.test.js): the invitations list carries each group's description and mode, and
 * joining keeps who sent the invitation on the membership (groddle_group_members.invited_by) before the
 * invitation row goes. The database (test_groddle_groupjoin_<hex>) is made here and dropped at the end.
 * The players are made-up fixtures.
 *
 *   php tests/fixtures/groups/group-join.php <engine public/minn> <groddle-afternoon-site> <host> <user> <pass>
 */

declare(strict_types=1);

[, $engine, $extension, $host, $user, $pass] = $argv;
define('ABSPATH', sys_get_temp_dir() . '/');
define('MINN_ENGINE_DIR', $engine);
// A made-up secret, so the site signs its realtime calls; a fake answers them (nothing leaves the process).
define('GRODDLE_REALTIME_SECRET', 'group-join-test-secret-group-join-test-secret-x');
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
use Groddle\Minn\Groups;
use Minn\Auth\Capabilities;
use Minn\Content\Reader;
use Minn\Content\Site;
use Minn\Db;
use Minn\Extension\Seams;
use Minn\Http\Fake;
use Minn\Http\Method;
use Minn\Http\Request;
use Minn\Http\Response;
use Minn\Http\Route;
use Minn\RestError;

const PREFIX = 'wp_';
const ADA = 930;   // makes the group
const BEA = 931;   // invited to it
const CY = 932;    // not in it
const DI = 933;    // joins a public group uninvited

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

$name = 'test_groddle_groupjoin_' . bin2hex(random_bytes(4));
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
    $now = time();
    $at = static fn (int $t): string => gmdate('Y-m-d H:i:s', $t);

    foreach ([ADA => 'Zz Ada', BEA => 'Zz Bea', CY => 'Zz Cy', DI => 'Zz Di'] as $id => $character) {
        $db->execute('INSERT INTO ' . $db->table('users') . ' (ID, user_login, user_pass, user_email, user_registered, display_name) VALUES (?, ?, ?, ?, ?, ?)', [$id, "player-{$id}", '$P$none', "p{$id}@groddle.test", $at($now - 86400), "player-{$id}"]);
        $db->execute('INSERT INTO ' . $db->table('usermeta') . ' (user_id, meta_key, meta_value) VALUES (?, ?, ?)', [$id, PREFIX . 'capabilities', serialize(['subscriber' => true])]);
        $db->execute('INSERT INTO ' . $db->table(Characters::TABLE) . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, $character, strtolower($character), $at($now - 86400)]);
    }

    $groups = $db->table(Groups::TABLE);
    $members = $db->table(Groups::MEMBERS);
    $invites = $db->table(Groups::INVITES);
    $db->execute("INSERT INTO {$groups} (name, name_key, description, mode, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)", ['Doon-Doon-Doon', 'doon-doon-doon', 'Quoin runs on Sundays.', 'private', ADA, $at($now - 5000)]);
    $doon = $db->insertId();
    $db->execute("INSERT INTO {$members} (group_id, user_id, role, joined_at) VALUES (?, ?, 'admin', ?)", [$doon, ADA, $at($now - 5000)]);
    $db->execute("INSERT INTO {$groups} (name, name_key, description, mode, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)", ['Open House', 'open house', '', 'public', CY, $at($now - 4000)]);
    $open = $db->insertId();
    $db->execute("INSERT INTO {$members} (group_id, user_id, role, joined_at) VALUES (?, ?, 'admin', ?)", [$open, CY, $at($now - 4000)]);

    $caps = Capabilities::fromDb($db);
    $request = static fn (Method $method, string $path, array|string $body = []): Request => new Request($method, $path, [], [], [], $body === [] ? '' : (is_string($body) ? $body : json_encode($body)), true, 'groddle.test');
    $answer = static function (Closure $call): array {
        try {
            $r = $call();
            return ['status' => $r->status, 'body' => json_decode($r->body, true)];
        } catch (RestError $e) {
            return ['status' => $e->status, 'code' => $e->errorCode, 'message' => $e->getMessage()];
        }
    };
    $server = new Fake(['*' => ['status' => 'ok']]);
    $as = static function (int $who, Method $method, string $path, array|string $body = []) use ($db, $site, $caps, $request, $server): array {
        $r = $request($method, $path, $body);
        return [$r, new Groups(new Seams($db, $site, $r, Reader::forUser($who, $caps, '', 'token-' . $who), $server->http()))];
    };
    $mine = static function (int $who) use ($as, $answer): array {
        [$r, $g] = $as($who, Method::Get, '/groddle/v1/groups');
        return $answer(static fn (): Response => $g->mine($r));
    };
    $join = static function (int $who, int $gid) use ($as, $answer): array {
        [$r, $g] = $as($who, Method::Post, "/groddle/v1/groups/{$gid}/members");
        return $answer(static fn (): Response => $g->join($r, (string) $gid));
    };
    $row = static fn (int $gid, int $who): ?array => $db->row("SELECT role, invited_by FROM {$members} WHERE group_id = ? AND user_id = ?", [$gid, $who]);

    // The column, as minn.json declares it (additive: an old row reads 0).
    $out['column'] = array_values(array_filter($manifest['tables'][Groups::MEMBERS], static fn (string $c): bool => str_starts_with($c, 'invited_by ')));

    // == Ada invites Bea to her private group: Bea's invitations say what the group is ==
    [$r, $g] = $as(ADA, Method::Post, "/groddle/v1/groups/{$doon}/invites", ['id' => BEA]);
    $out['invite'] = $answer(static fn (): Response => $g->inviteSomeone($r, (string) $doon))['status'];
    $card = $mine(BEA)['body']['invites'][0] ?? [];
    $out['card'] = ['name' => $card['name'] ?? null, 'description' => $card['description'] ?? null, 'mode' => $card['mode'] ?? null, 'members' => $card['members'] ?? null, 'invitedBy' => $card['invitedBy']['name'] ?? null];

    // == Bea joins: who invited her is kept, the invitation goes ==
    $out['join'] = $join(BEA, $doon)['status'];
    $out['beaRow'] = $row($doon, BEA);
    $out['inviteLeft'] = (int) $db->value("SELECT COUNT(*) FROM {$invites} WHERE group_id = ? AND user_id = ?", [$doon, BEA]);
    // Not shown to players: no answer carries it.
    $out['beaAnswer'] = json_encode($mine(BEA)['body']);
    [$r, $g] = $as(BEA, Method::Get, "/groddle/v1/groups/{$doon}");
    $out['showAnswer'] = json_encode($answer(static fn (): Response => $g->show($r, (string) $doon))['body'] ?? null);
    // Joining again changes nothing (already in: group.js:154).
    $out['again'] = $join(BEA, $doon)['status'];
    $out['beaRowAgain'] = $row($doon, BEA);

    // == Di joins a public group with no invitation: nobody to keep ==
    $out['diJoin'] = $join(DI, $open)['status'];
    $out['diRow'] = $row($open, DI);
    // An invitation to a public group is kept too (Cy invites Ada, then Ada joins).
    [$r, $g] = $as(CY, Method::Post, "/groddle/v1/groups/{$open}/invites", ['id' => ADA]);
    $answer(static fn (): Response => $g->inviteSomeone($r, (string) $open));
    $out['adaJoin'] = $join(ADA, $open)['status'];
    $out['adaRow'] = $row($open, ADA);
    // The founder's own row (create) has nobody.
    $out['founderRow'] = $row($doon, ADA);
    // A private group with no invitation is still refused.
    $out['diPrivate'] = $join(DI, $doon);
    $out['diPrivateRow'] = $row($doon, DI);
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
}
echo json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n";
