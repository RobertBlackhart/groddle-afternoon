<?php
/**
 * #1545 (Austin 2026-12-18, pick A): a Book's page edited in place by its writer, and its binder's Lock,
 * refused server-side (groddle-afternoon-site src/Books.php lock / editPage, src/HallLibrary.php unbound,
 * binderOf). Run against a throwaway MariaDB database (test_groddle_booklock_<hex>, made here and dropped
 * at the end) with made-up players and a built hall; prints what each call answered as JSON
 * (tests/book-edit-lock-1545.test.js):
 *
 *   - who may lock: the binder only (and a record from before binder_id: its first publish in the log);
 *   - locked: page edits and unbinding refused to everyone but the binder, wherever the Book goes
 *     (published, shelved and taken out by another, published again with its key);
 *   - a page edit: its writer only, cleaned as publishing cleans, the Book keeping its pages (no page
 *     added or dropped), not on a shelf, not out with someone else.
 *
 *   php tests/fixtures/hall-books/book-lock-1545.php <engine public/minn> <groddle-afternoon-site> <host> <user> <pass>
 */

declare(strict_types=1);

[, $engine, $extension, $host, $user, $pass] = $argv;
define('ABSPATH', sys_get_temp_dir() . '/');
define('MINN_ENGINE_DIR', $engine);
define('GRODDLE_HALL_FEATURES', true);
require $engine . '/src/Minn/Autoloader.php';
Minn\Autoloader::register();
spl_autoload_register(static function (string $class) use ($extension): void {
    $prefix = 'Groddle\\Minn\\';
    if (str_starts_with($class, $prefix) && is_file($file = $extension . '/src/' . substr($class, strlen($prefix)) . '.php')) {
        require $file;
    }
});
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

use Groddle\Minn\Books;
use Groddle\Minn\Characters;
use Groddle\Minn\Groups;
use Groddle\Minn\HallLibrary;
use Groddle\Minn\Ledger;
use Groddle\Minn\LedgerHall;
use Minn\Auth\Capabilities;
use Minn\Content\Reader;
use Minn\Content\Site;
use Minn\Db;
use Minn\Extension\Seams;
use Minn\Http\Method;
use Minn\Http\Request;
use Minn\Http\Response;
use Minn\RestError;

const PREFIX = 'wp_';
const ADA = 960;   // binds and publishes the Book, locks it; in the Scholars, their administrator
const BEA = 961;   // wrote its second page; holds it after Ada; a member of the Scholars
const CY = 962;    // in no group, knows the key

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

$name = 'test_groddle_booklock_' . bin2hex(random_bytes(4));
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
    foreach ([ADA => 'Zz Ada', BEA => 'Zz Bea', CY => 'Zz Cy'] as $id => $character) {
        $db->execute('INSERT INTO ' . $db->table('users') . ' (ID, user_login, user_pass, user_email, user_registered, display_name) VALUES (?, ?, ?, ?, ?, ?)', [$id, "player-{$id}", '$P$none', "p{$id}@groddle.test", $at($now - 86400), "player-{$id}"]);
        $db->execute('INSERT INTO ' . $db->table('usermeta') . ' (user_id, meta_key, meta_value) VALUES (?, ?, ?)', [$id, PREFIX . 'capabilities', serialize(['subscriber' => true])]);
        $db->execute('INSERT INTO ' . $db->table(Characters::TABLE) . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, $character, strtolower($character), $at($now - 86400)]);
        $db->execute('INSERT INTO ' . $db->table(Ledger::TABLE) . " (user_id, currants, budget, budget_at, seeded, updated_at) VALUES (?, 0, 0, ?, 'migrated', ?)", [$id, $now, $at($now)]);
        $db->execute('INSERT INTO ' . $db->table(Ledger::ITEMS) . " (user_id, class_tsid, count) VALUES (?, 'book', 10)", [$id]);
    }
    // The Scholars (Ada and Bea) and their hall on Archimedes Acres (job 692).
    $db->execute('INSERT INTO ' . $db->table(Groups::TABLE) . " (name, name_key, description, mode, created_by, created_at) VALUES ('Zz Scholars', 'zz scholars', 'A university.', 'public', ?, ?)", [ADA, '2026-11-20 10:00:00']);
    $gid = $db->insertId();
    $members = $db->table(Groups::MEMBERS);
    $db->execute("INSERT INTO {$members} (group_id, user_id, role, joined_at) VALUES (?, ?, 'admin', ?)", [$gid, ADA, '2026-11-20 10:00:00']);
    $db->execute("INSERT INTO {$members} (group_id, user_id, role, joined_at) VALUES (?, ?, 'member', ?)", [$gid, BEA, '2026-11-21 10:00:00']);
    $db->execute('INSERT INTO ' . $db->table(LedgerHall::TABLE) . " (claim_id, job_id, group_id, claimer_id, currants, status, claimed_at, built_at) VALUES ('job-g-1', '692', ?, ?, 200, 'built', ?, ?)", [$gid, ADA, '2026-11-25 09:00:00', '2026-11-26 12:30:00']);

    $caps = Capabilities::fromDb($db);
    $request = static fn (Method $method, string $path, array $body = []): Request => new Request($method, $path, [], [], [], $body === [] ? '' : (string) json_encode($body), true, 'groddle.test');
    $answer = static function (Closure $call): array {
        try {
            $r = $call();
            return ['status' => $r->status, 'body' => json_decode($r->body, true)];
        } catch (RestError $e) {
            return ['status' => $e->status, 'code' => $e->errorCode, 'message' => $e->getMessage()];
        }
    };
    $seams = static fn (int $who, Request $r): Seams => new Seams($db, $site, $r, Reader::forUser($who, $caps, '', 'token-' . $who));

    $publish = static function (int $who, array $body) use ($request, $answer, $seams): array {
        $r = $request(Method::Post, '/groddle/v1/books', $body);
        return $answer(static fn (): Response => (new Books($seams($who, $r)))->publishRoute($r));
    };
    $read = static function (int $who, string $key) use ($request, $answer, $seams): array {
        $r = $request(Method::Get, "/groddle/v1/books/{$key}");
        return $answer(static fn (): Response => (new Books($seams($who, $r)))->bookRoute($r, $key));
    };
    $lock = static function (int $who, string $key, mixed $locked) use ($request, $answer, $seams): array {
        $r = $request(Method::Post, "/groddle/v1/books/{$key}/lock", ['locked' => $locked]);
        return $answer(static fn (): Response => (new Books($seams($who, $r)))->lockRoute($r, $key));
    };
    $edit = static function (int $who, string $key, int $n, array $words) use ($request, $answer, $seams): array {
        $r = $request(Method::Post, "/groddle/v1/books/{$key}/pages/{$n}", $words);
        return $answer(static fn (): Response => (new Books($seams($who, $r)))->pageRoute($r, $key, (string) $n));
    };
    $unbind = static function (int $who, string $key) use ($request, $answer, $seams): array {
        $r = $request(Method::Post, "/groddle/v1/hall-library/books/{$key}/unbind");
        return $answer(static fn (): Response => (new HallLibrary($seams($who, $r)))->unbindRoute($r, $key));
    };
    $shelve = static function (int $who, array $body) use ($request, $answer, $seams): array {
        $r = $request(Method::Post, '/groddle/v1/hall-library/692/shelve', $body);
        return $answer(static fn (): Response => (new HallLibrary($seams($who, $r)))->shelveRoute($r, '692'));
    };
    $take = static function (int $who, string $key) use ($request, $answer, $seams): array {
        $r = $request(Method::Post, '/groddle/v1/hall-library/692/take', ['key' => $key]);
        return $answer(static fn (): Response => (new HallLibrary($seams($who, $r)))->takeRoute($r, '692'));
    };
    $books = $db->table(HallLibrary::BOOKS);
    $row = static fn (string $key): ?array => $db->row("SELECT status, binder_id, locked, page_count, taker_id FROM {$books} WHERE book_key = ?", [$key]);
    $pages = static fn (string $key): array => json_decode((string) $db->value("SELECT pages FROM {$books} WHERE book_key = ?", [$key]), true);
    $short = static fn (array $a): array => ['status' => $a['status'], 'said' => $a['body']['status'] ?? null, 'why' => $a['body']['why'] ?? ($a['code'] ?? null), 'locked' => $a['body']['book']['locked'] ?? null];

    // == Ada binds and publishes; Bea wrote its second page (her note reached Ada: set here directly) ==
    $made = $publish(ADA, ['op' => 'bk-00000000000000c1', 'book' => ['title' => 'Groddle Botany', 'pages' => [
        ['title' => 'Roots', 'body' => 'Roots go down.', 'author' => 0],
        ['title' => 'Leaves', 'body' => 'Leaves go up.', 'author' => 0],
    ]]]);
    $key = (string) ($made['body']['book']['key'] ?? '');
    $p = $pages($key);
    $p[1]['author'] = BEA;
    $db->execute("UPDATE {$books} SET pages = ?, authors = ? WHERE book_key = ?", [json_encode($p), ADA . ',' . BEA, $key]);
    $out['made'] = ['boundBy' => $made['body']['book']['boundBy']['id'] ?? null, 'locked' => $made['body']['book']['locked'] ?? null, 'row' => $row($key)];

    // == Who may lock ==
    $out['lockBea'] = $short($lock(BEA, $key, true));
    $out['lockCy'] = $short($lock(CY, $key, true));
    $out['lockBad'] = $short($lock(ADA, $key, 'yes'));
    $out['lockAda'] = $short($lock(ADA, $key, true));
    $out['readLocked'] = ['locked' => $read(CY, $key)['body']['locked'] ?? null, 'boundBy' => $read(CY, $key)['body']['boundBy']['id'] ?? null];

    // == Locked: Bea may not change her own page, nor unbind it; Ada may change hers ==
    $out['editBeaLocked'] = $short($edit(BEA, $key, 2, ['title' => 'Leaves', 'body' => 'Changed by Bea.']));
    $out['unbindBeaLocked'] = $short($unbind(BEA, $key));
    $out['editAda'] = $short($edit(ADA, $key, 1, ['title' => '<b>Roots</b>', 'body' => str_repeat('r', 1200)]));
    $out['afterAda'] = ['titles' => array_column($pages($key), 'title'), 'authors' => array_column($pages($key), 'author'), 'len' => mb_strlen($pages($key)[0]['body']), 'row' => $row($key)];
    $out['editAdaSame'] = $short($edit(ADA, $key, 1, ['title' => '<b>Roots</b>', 'body' => str_repeat('r', 1200)]));
    $out['editAdaOthers'] = $short($edit(ADA, $key, 2, ['title' => 'Mine now', 'body' => 'Not hers.']));
    $out['editBlank'] = $short($edit(ADA, $key, 1, ['title' => ' ', 'body' => '']));
    $out['editNoPage'] = [$edit(ADA, $key, 0, ['title' => 'X'])['status'], $edit(ADA, $key, 3, ['title' => 'X'])['status'], $edit(ADA, $key, 11, ['title' => 'X'])['status']];
    $out['editMissing'] = $edit(ADA, 'ffffffffffffffff', 1, ['title' => 'X'])['status'];

    // == Moving the Book keeps its lock: published again with its key, shelved, taken out by Bea ==
    $out['republish'] = $short($publish(BEA, ['op' => 'bk-00000000000000c2', 'book' => ['key' => $key, 'title' => 'Other', 'pages' => [['title' => 'X', 'body' => 'Y', 'author' => 0]]]]));
    $out['shelve'] = $shelve(BEA, ['op' => 'hb-00000000000000c3', 'book' => ['key' => $key, 'title' => 'Other', 'pages' => [['title' => 'X', 'body' => 'Y', 'author' => 0]]]])['body']['status'] ?? null;
    $out['afterShelve'] = $row($key);
    $out['editShelved'] = $short($edit(ADA, $key, 1, ['title' => 'Roots', 'body' => 'On the shelf.']));
    $out['take'] = $take(BEA, $key)['body']['status'] ?? null;
    $out['editBeaTaken'] = $short($edit(BEA, $key, 2, ['title' => 'Leaves', 'body' => 'Taken out now.']));
    $out['editAdaTaken'] = $short($edit(ADA, $key, 1, ['title' => 'Roots', 'body' => 'Out with Bea.']));
    $out['unbindBeaTaken'] = $short($unbind(BEA, $key));
    $out['stillThere'] = $row($key);

    // == Unlocked: Bea may change her page and unbind it (the record ends, as before) ==
    $out['unlockBea'] = $short($lock(BEA, $key, false));
    $out['unlockAda'] = $short($lock(ADA, $key, false));
    $out['editBeaOpen'] = $short($edit(BEA, $key, 2, ['title' => 'Leaves', 'body' => 'Leaves go up, mostly.']));
    $out['afterBea'] = ['bodies' => array_column($pages($key), 'body'), 'authors' => array_column($pages($key), 'author'), 'row' => $row($key)];
    $out['unbindBeaOpen'] = $short($unbind(BEA, $key));
    $out['gone'] = $row($key);

    // == A record from before binder_id: its first publish in the log names its binder ==
    $old = $publish(BEA, ['op' => 'bk-00000000000000c4', 'book' => ['title' => 'Old', 'pages' => [['title' => 'Old', 'body' => 'Before.', 'author' => 0]]]]);
    $oldKey = (string) ($old['body']['book']['key'] ?? '');
    $db->execute("UPDATE {$books} SET binder_id = 0 WHERE book_key = ?", [$oldKey]);
    $out['legacy'] = ['boundBy' => $read(CY, $oldKey)['body']['boundBy']['id'] ?? null, 'lockAda' => $short($lock(ADA, $oldKey, true)), 'lockBea' => $short($lock(BEA, $oldKey, true)), 'row' => $row($oldKey)];

    // == A copy is a new Book: its copier bound it (it is not the locked original) ==
    $orig = $publish(ADA, ['op' => 'bk-00000000000000c5', 'book' => ['title' => 'Locked', 'pages' => [['title' => 'One', 'body' => 'Ada wrote.', 'author' => 0]]]]);
    $origKey = (string) ($orig['body']['book']['key'] ?? '');
    $lock(ADA, $origKey, true);
    $copy = $publish(BEA, ['op' => 'bk-00000000000000c6', 'book' => ['from' => $origKey, 'title' => 'Locked', 'pages' => [['title' => 'One', 'body' => 'Ada wrote.', 'author' => ADA, 'copier' => 0]]]]);
    $out['copy'] = ['boundBy' => $copy['body']['book']['boundBy']['id'] ?? null, 'locked' => $copy['body']['book']['locked'] ?? null, 'author' => $copy['body']['book']['pages'][0]['author']['id'] ?? null, 'editBea' => $short($edit(BEA, (string) $copy['body']['book']['key'], 1, ['title' => 'One', 'body' => 'Changed.']))];
    $db->execute("UPDATE {$books} SET status = 'removed' WHERE book_key = ?", [$origKey]);
    $out['removed'] = [$lock(ADA, $origKey, false)['status'], $edit(ADA, $origKey, 1, ['title' => 'X'])['status']];
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
}
echo json_encode($out, JSON_UNESCAPED_SLASHES);
