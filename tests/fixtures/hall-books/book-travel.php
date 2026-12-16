<?php
/**
 * Austin 2026-12-12 ("expand books to work everywhere like normal items"): a Book travels as its site
 * key, its words kept by groddle-afternoon-site src/Books.php in the Bookcase's table. Run against a
 * throwaway MariaDB database (test_groddle_booktravel_<hex>, made here and dropped at the end) with
 * made-up players and a built hall; prints what each call answered as JSON (tests/books-travel.test.js):
 *
 *   - publishing: words kept once under a key, each page's writer found as a Bookcase finds it (yours,
 *     another's whose words reached you, the writer on the record a copy came from), the same op again;
 *   - reading by key: anyone signed in, not a removed one, not a made-up key;
 *   - every path's carried form: mail, a gift, a drop, a Butler parcel, a house floor, a visitor's view;
 *   - the ledger: a Book's value, the bind, copy and unbind transforms, the one-time seed;
 *   - a published Book shelved on a Bookcase is the same record, and a Book taken out keeps its key.
 *
 *   php tests/fixtures/hall-books/book-travel.php <engine public/minn> <groddle-afternoon-site> <host> <user> <pass>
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
use Groddle\Minn\ButlerParcels;
use Groddle\Minn\Characters;
use Groddle\Minn\CopyTags;
use Groddle\Minn\Economy;
use Groddle\Minn\Groups;
use Groddle\Minn\HallLibrary;
use Groddle\Minn\HouseFloors;
use Groddle\Minn\Ledger;
use Groddle\Minn\LedgerDrop;
use Groddle\Minn\LedgerGift;
use Groddle\Minn\LedgerHall;
use Groddle\Minn\LedgerMail;
use Groddle\Minn\LedgerMath;
use Groddle\Minn\Neighbours;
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
const ADA = 960;   // writes and publishes; in the Scholars, their administrator
const BEA = 961;   // gets Ada's Book, copies it
const CY = 962;    // in no group, reads by key

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

$name = 'test_groddle_booktravel_' . bin2hex(random_bytes(4));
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
    $shelve = static function (int $who, array $body) use ($request, $answer, $seams): array {
        $r = $request(Method::Post, '/groddle/v1/hall-library/692/shelve', $body);
        return $answer(static fn (): Response => (new HallLibrary($seams($who, $r)))->shelveRoute($r, '692'));
    };
    $take = static function (int $who, string $key) use ($request, $answer, $seams): array {
        $r = $request(Method::Post, '/groddle/v1/hall-library/692/take', ['key' => $key]);
        return $answer(static fn (): Response => (new HallLibrary($seams($who, $r)))->takeRoute($r, '692'));
    };
    $authors = static fn (array $a): array => array_map(static fn (array $p): int => (int) ($p['author']['id'] ?? 0), $a['body']['book']['pages'] ?? []);
    $books = $db->table(HallLibrary::BOOKS);

    // == Publishing ==
    $words = ['title' => 'Groddle Botany', 'cover' => 'plum', 'pages' => [
        ['title' => 'Roots', 'body' => 'Roots go down.', 'author' => 0],
        ['title' => 'Leaves', 'body' => 'Leaves go up.', 'author' => BEA],
        ['title' => '', 'body' => '', 'author' => 0],
    ]];
    $out['ada'] = $publish(ADA, ['op' => 'bk-00000000000000a1', 'book' => $words]);
    $adaKey = (string) ($out['ada']['body']['book']['key'] ?? '');
    $out['adaAuthors'] = $authors($out['ada']);
    $out['adaRow'] = $db->row("SELECT status, group_id, job_id, poster_id, taker_id, cover FROM {$books} WHERE book_key = ?", [$adaKey]);
    $out['adaAgain'] = $publish(ADA, ['op' => 'bk-00000000000000a1', 'book' => ['title' => 'Other', 'pages' => [['title' => 'X', 'body' => 'Y', 'author' => 0]]]]);
    $out['adaSameKey'] = $publish(ADA, ['op' => 'bk-00000000000000a2', 'book' => ['key' => $adaKey, 'title' => 'Other words', 'pages' => [['title' => 'X', 'body' => 'Y', 'author' => 0]]]]);
    $out['blank'] = $publish(ADA, ['op' => 'bk-00000000000000a3', 'book' => ['title' => 'Nothing', 'pages' => [['title' => '', 'body' => ' ']]]]);
    $out['badOp'] = $publish(ADA, ['op' => 'nope', 'book' => $words]);
    // Bea copies Ada's Book (the game's copyBook: `from` its key): Ada's page stays Ada's.
    $copy = ['from' => $adaKey, 'title' => 'Groddle Botany', 'pages' => [['title' => 'Roots', 'body' => 'Roots go down.', 'author' => ADA, 'copier' => 0]]];
    $out['beaCopy'] = $publish(BEA, ['op' => 'bk-00000000000000b1', 'book' => $copy]);
    $out['beaCopyAuthors'] = $authors($out['beaCopy']);
    // Without where it came from, a page claiming Ada wrote it is nobody's.
    $out['beaClaim'] = $publish(BEA, ['op' => 'bk-00000000000000b2', 'book' => ['title' => 'Claim', 'pages' => [['title' => 'Roots', 'body' => 'Roots go down.', 'author' => ADA]]]]);
    $out['beaClaimAuthors'] = $authors($out['beaClaim']);

    // == Reading by key ==
    $out['readCy'] = $read(CY, $adaKey);
    $out['readUnknown'] = $read(CY, 'ffffffffffffffff');
    $removedKey = (string) ($out['beaClaim']['body']['book']['key'] ?? '');
    $db->execute("UPDATE {$books} SET status = 'removed' WHERE book_key = ?", [$removedKey]);
    $out['readRemoved'] = $read(CY, $removedKey);

    // == Every path's carried form: the key alone (and its cover), never the words; no key, nothing ==
    $carried = ['key' => $adaKey, 'cover' => 'plum', 'title' => 'Groddle Botany', 'pages' => [['title' => 'Made up', 'body' => 'Not what Ada wrote.', 'by' => 'player']]];
    $keyless = ['title' => 'Groddle Botany', 'pages' => [['title' => 'Roots', 'body' => 'Roots go down.', 'by' => 'player']]];
    $economy = Economy::shared();
    $out['json'] = [CopyTags::json($economy, 'book', 1, $carried), CopyTags::json($economy, 'book', 1, $keyless), CopyTags::json($economy, 'book', 2, $carried)];
    $out['mail'] = LedgerMail::call(['id' => '00000000000000a1', 'to' => BEA, 'text' => 'For you', 'item' => ['c' => 'book', 'n' => 1, 't' => $carried], 'currants' => 0]);
    $out['mailKeyless'] = LedgerMail::call(['id' => '00000000000000a2', 'to' => BEA, 'text' => '', 'item' => ['c' => 'book', 'n' => 1, 't' => $keyless], 'currants' => 0]);
    $out['postage'] = LedgerMail::cost('book', 1, 0);
    $out['gift'] = LedgerGift::call(['op' => 'gift-00000000000000a1', 'from' => ADA, 'to' => BEA, 'gave' => ['items' => [['c' => 'book', 'n' => 1, 't' => $carried]], 'currants' => 0]]);
    $out['drop'] = LedgerDrop::call(['op' => 'drop-00000000000000a1', 'id' => ADA, 'street' => 'LA5101HF7F429V5', 'item' => ['c' => 'book', 'n' => 1, 't' => $carried], 'x' => 10, 'y' => -20]);
    $out['parcel'] = ButlerParcels::copyOf(['c' => 'book', 'n' => 1, 't' => $carried]);
    // A house floor: a published Book moves to the shared floor with its key; one with no key stays in the save.
    $row = ['id' => 'world-item-9', 'streetTsid' => 'RH_HOME_INT', 'classTsid' => 'book', 'count' => 1, 'x' => 900, 'y' => 620, 'droppedAt' => $now * 1000];
    $out['stays'] = [HouseFloors::stays($row + ['tags' => [$carried]], $economy), HouseFloors::stays($row + ['tags' => [$keyless]], $economy)];
    $plan = HouseFloors::plan(['droppedItems' => (string) json_encode(['version' => 1, 'nextId' => 10, 'streets' => ['RH_HOME_INT' => [$row + ['tags' => [$carried]], ['tags' => [$keyless], 'id' => 'world-item-8'] + $row]]])], ADA);
    $out['floorMoves'] = array_map(static fn (array $m): array => ['c' => $m['item']['c'] ?? ($m['c'] ?? ''), 't' => $m['item']['t'] ?? ($m['t'] ?? null)], $plan['moves']);
    $out['floorKept'] = $plan['kept'];
    // A shelf in Ada's house (on a piece of furniture: it stays in her save): a visitor sees its key.
    $dropped = json_decode((string) json_encode(['version' => 1, 'streets' => ['RH_HOME_INT' => [
        $row + ['on' => 4, 'tags' => [$carried]],
        ['id' => 'world-item-10', 'classTsid' => 'note', 'on' => 4, 'tags' => [['title' => 'Mine', 'body' => 'secret']]] + $row,
    ]]]));
    $out['visitor'] = Neighbours::stackRows($dropped, json_decode('{"houseX": 1650}'));

    // == The ledger ==
    $out['value'] = $economy->value('book');
    $table = json_decode((string) file_get_contents($extension . '/data/economy.json'), true);
    $out['transforms'] = array_values(array_filter($table['transforms'] ?? [], static fn ($t): bool => in_array($t['s'] ?? '', ['bind:book', 'copy:book', 'unbind:book'], true)));
    $holds = ['items' => ['book' => 55, 'apple' => 1], 'currants' => 0];
    $view = ['items' => ['apple' => 1], 'currants' => 0];
    $first = LedgerMath::earned($view, $holds, [], [], $economy);
    $again = LedgerMath::earned($view, $holds, [], [LedgerMath::MARK => [LedgerMath::BOOKS_MARK => 1]], $economy);
    $out['seed'] = ['first' => $first['goods']['items']['book'] ?? 0, 'mark' => in_array([LedgerMath::MARK, LedgerMath::BOOKS_MARK, 1], $first['rows'], true), 'again' => $again['goods']['items']['book'] ?? 0];

    // == The Bookcase: Ada shelves her published Book; it is the same record, and taken out it keeps its key ==
    $out['shelve'] = $shelve(ADA, ['op' => 'hb-00000000000000a9', 'book' => ['key' => $adaKey, 'title' => 'Changed', 'pages' => [['title' => 'X', 'body' => 'Y', 'author' => 0]], 'cover' => 'teal']]);
    $out['shelvedRow'] = $db->row("SELECT status, group_id, job_id, title FROM {$books} WHERE book_key = ?", [$adaKey]);
    $out['take'] = $take(BEA, $adaKey);
    $out['takenRow'] = $db->row("SELECT status, taker_id FROM {$books} WHERE book_key = ?", [$adaKey]);
    $out['readAfter'] = $read(CY, $adaKey);
    $out['books'] = (int) $db->value("SELECT COUNT(*) FROM {$books}");
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
}
echo json_encode($out, JSON_UNESCAPED_SLASHES);
