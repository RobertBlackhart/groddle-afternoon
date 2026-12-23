<?php
/**
 * #1551 Lab tested: a credited report that tested a Testers' Lab feature is worth
 * ReportCredits::LAB_BONUS more (groddle-afternoon-site src/ReportCredits.php, src/TesterLab.php).
 *
 *   php report-credits-lab-tested-1551.php <engine public/minn> <groddle-afternoon-site> pure
 *   php report-credits-lab-tested-1551.php <engine public/minn> <groddle-afternoon-site> db <host> <user> <pass>
 *
 * pure: the rules (labTested, worth, input), no database. db: a throwaway MariaDB database
 * test_groddle_1551_<hex> built from minn.json (lab_tested added when minn.json does not have it
 * yet), dropped at the end. Prints JSON.
 */

declare(strict_types=1);

[, $engine, $extension, $mode] = $argv;
define('ABSPATH', sys_get_temp_dir() . '/');
define('MINN_ENGINE_DIR', $engine);
define('GRODDLE_REALTIME_SECRET', str_repeat('a', 32));
require $engine . '/src/Minn/Autoloader.php';
Minn\Autoloader::register();
spl_autoload_register(static function (string $class) use ($extension): void {
    $prefix = 'Groddle\\Minn\\';
    if (str_starts_with($class, $prefix) && is_file($file = $extension . '/src/' . substr($class, strlen($prefix)) . '.php')) {
        require $file;
    }
});

use Groddle\Minn\AdminReportCredits;
use Groddle\Minn\Characters;
use Groddle\Minn\ReportCredits;
use Groddle\Minn\TesterLab;
use Groddle\Minn\TicketStore;
use Minn\Auth\Capabilities;
use Minn\Auth\Roles;
use Minn\Content\Reader;
use Minn\Content\Site;
use Minn\Content\Users;
use Minn\Db;
use Minn\Extension\Seams;
use Minn\Http\Method;
use Minn\Http\Request;

$try = static function (callable $fn): array {
    try {
        return ['ok' => $fn()];
    } catch (Minn\RestError $e) {
        return ['code' => $e->errorCode, 'status' => $e->status];
    }
};

/** Contexts as the game sends them (bug-report-feature.js reportContext), trimmed to the keys the rule reads. */
const CONTEXTS = [
    'labSolo' => ['street' => 'GIFTESTERSLAB01', 'page' => '/play/online/', 'panels' => 'rt LAB_TESTERS, upd abc current'],
    'labRealtimeOnly' => ['street' => 'GXYZ', 'page' => '/play/online/', 'panels' => 'rt LAB_TESTERS, upd abc current'],
    'labMp' => ['street' => 'LAB_TESTERS', 'page' => '/play/online/', 'panels' => ''],
    'climbLab' => ['street' => 'LCLIMBLAB000001', 'page' => '/play/', 'panels' => 'upd abc current, climblab:novice/walk/wall (as Ada)'],
    'climbPanels' => ['street' => 'LZZZ', 'page' => '/play/', 'panels' => 'climblab:expert/walk/wall'],
    'showroom' => ['street' => 'RH_HOME_INT', 'page' => '/play/', 'panels' => 'upd abc current, showroom:bog/door (as Ada)'],
    'visitShowroom' => ['street' => 'RH_HOME_INT', 'page' => '/play/', 'panels' => 'visit:showroom:treehouse (as Ada)'],
    'mapDraft' => ['street' => 'GABC', 'page' => '/play/', 'panels' => 'rt none, visit:mapdraft:my-map (as Ada)'],
    'mapPlay' => ['street' => 'GABC', 'page' => '/play/', 'panels' => 'visit:map:moss-run (as Ada)'],
    'mapMaker' => ['street' => '', 'page' => '/maps/make/', 'panels' => ''],
    'plainStreet' => ['street' => 'GLI3272LOTD1B1F', 'page' => '/play/online/', 'panels' => 'rt GLI3272LOTD1B1F, upd abc current, vine-radio'],
    'home' => ['street' => 'RH_HOME_INT', 'page' => '/play/online/', 'panels' => 'rt HOME_520'],
    'wordShowroomNoColon' => ['street' => 'GABC', 'page' => '/play/online/', 'panels' => 'showroom-panel, mapdraft'],
    'keyRing' => ['street' => 'GABC', 'page' => '/play/online/', 'panels' => 'rt GABC, upd abc current, keyring'],
    'oldKeyring' => ['street' => 'GABC', 'page' => '/play/online/', 'panels' => 'rt GABC, keys-shade'],
    'hallLibrary' => ['street' => 'HALLLIB_697', 'page' => '/play/online/', 'panels' => 'card-catalog'],
    'supportPage' => ['street' => '', 'page' => '/chat/support/new/', 'panels' => ''],
    'otherLabLookalike' => ['street' => 'GIFTESTERSLAB01X', 'page' => '/play/online/', 'panels' => 'rt LAB_TESTERS2'],
    'notStrings' => ['street' => ['GIFTESTERSLAB01'], 'page' => null, 'panels' => 7],
    'empty' => [],
];

if ($mode === 'pure') {
    $labTested = [];
    foreach (CONTEXTS as $k => $ctx) {
        $labTested[$k] = ReportCredits::labTested($ctx);
    }
    echo json_encode([
        'bonus' => ReportCredits::LAB_BONUS,
        'cap' => ReportCredits::CAP,
        'labTested' => $labTested,
        'worth' => [
            'bug3Lab' => ReportCredits::worth(3, true),
            'bug3' => ReportCredits::worth(3, false),
            'none0Lab' => ReportCredits::worth(0, true),
            'cap8Lab' => ReportCredits::worth(8, true),
            'clue1Lab' => ReportCredits::worth(1, true),
        ],
        'worthSql' => ReportCredits::worthSql('c'),
        'inputs' => [
            'labTrue' => $try(fn () => ReportCredits::input(['kind' => 'bug_fixed', 'reason' => 'x', 'lab_tested' => true])),
            'labFalse' => $try(fn () => ReportCredits::input(['kind' => 'bug_fixed', 'reason' => 'x', 'lab_tested' => false])),
            'labAbsent' => $try(fn () => ReportCredits::input(['kind' => 'bug_fixed', 'reason' => 'x'])),
            'labNull' => $try(fn () => ReportCredits::input(['kind' => 'bug_fixed', 'reason' => 'x', 'lab_tested' => null])),
            'labString' => $try(fn () => ReportCredits::input(['kind' => 'bug_fixed', 'reason' => 'x', 'lab_tested' => 'yes'])),
            'labInt' => $try(fn () => ReportCredits::input(['kind' => 'bug_fixed', 'reason' => 'x', 'lab_tested' => 1])),
            // The cap still bounds what Austin types: the bonus is never typed into points.
            'overCap' => $try(fn () => ReportCredits::input(['kind' => 'safety_fix', 'points' => 12, 'reason' => 'x', 'lab_tested' => true])),
        ],
        'out' => [
            'lab' => ReportCredits::out(['ticket_id' => '12', 'points' => '3', 'kind' => 'bug_fixed', 'reason' => 'r', 'refs' => '[]', 'scored_by' => 'admin', 'scored_at' => '2026-12-18 10:00:00', 'lab_tested' => '1']),
            'labNone' => ReportCredits::out(['ticket_id' => '13', 'points' => '0', 'kind' => 'none', 'reason' => 'r', 'refs' => '[]', 'scored_by' => 'admin', 'scored_at' => '2026-12-18 10:00:00', 'lab_tested' => '1']),
            'noColumn' => ReportCredits::out(['ticket_id' => '14', 'points' => '2', 'kind' => 'improvement_shipped', 'reason' => 'r', 'refs' => '[]', 'scored_by' => 'admin', 'scored_at' => '2026-12-18 10:00:00']),
        ],
    ], JSON_UNESCAPED_SLASHES);
    exit(0);
}

[, , , , $host, $user, $pass] = $argv;
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
const PREFIX = 'wp_';
const ADMIN_ID = 1;
const ADA = 10;    // 22 points before the bonus: one Lab-tested 3 lifts her to 26, Tier 1.
const BO = 20;     // 98 points, one Lab-tested 0 (none): no bonus, stays Tier 1.
const CY = 30;     // 996 points with one Lab-tested 2: 1,000, Architect of Ur.
const DEE = 40;    // Not Lab: 5 points.
const EVE = 50;    // Writes a Lab context into her own reports: the bonus still needs Austin's tick.

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

$name = 'test_groddle_1551_' . bin2hex(random_bytes(4));
$root = connect($host, $user, $pass);
$root->query("CREATE DATABASE `{$name}`");
$out = ['db' => $name];
try {
    $conn = connect($host, $user, $pass, $name);
    $manifest = json_decode((string) file_get_contents($extension . '/minn.json'), true);
    foreach ($manifest['tables'] as $t => $cols) {
        $conn->query('CREATE TABLE ' . PREFIX . $t . ' (' . implode(', ', $cols) . ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    }
    $hasColumn = (bool) array_filter($manifest['tables'][ReportCredits::TABLE], static fn (string $c): bool => str_starts_with($c, 'lab_tested '));
    $out['manifestHasColumn'] = $hasColumn;
    if (!$hasColumn) {
        $conn->query('ALTER TABLE ' . PREFIX . ReportCredits::TABLE . ' ADD COLUMN lab_tested tinyint(1) NOT NULL DEFAULT 0');
    }
    $conn->query('CREATE TABLE ' . PREFIX . "options (option_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, option_name varchar(191) NOT NULL DEFAULT '', option_value longtext NOT NULL, autoload varchar(20) NOT NULL DEFAULT 'yes', PRIMARY KEY (option_id), UNIQUE KEY option_name (option_name)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $conn->query('CREATE TABLE ' . PREFIX . 'usermeta (umeta_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_id bigint(20) unsigned NOT NULL DEFAULT 0, meta_key varchar(255) DEFAULT NULL, meta_value longtext, PRIMARY KEY (umeta_id), KEY user_id (user_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    $conn->query('CREATE TABLE ' . PREFIX . "users (ID bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_login varchar(60) NOT NULL DEFAULT '', user_pass varchar(255) NOT NULL DEFAULT '', user_nicename varchar(50) NOT NULL DEFAULT '', user_email varchar(100) NOT NULL DEFAULT '', user_url varchar(100) NOT NULL DEFAULT '', user_registered datetime NOT NULL, user_activation_key varchar(255) NOT NULL DEFAULT '', user_status int(11) NOT NULL DEFAULT 0, display_name varchar(250) NOT NULL DEFAULT '', PRIMARY KEY (ID)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    $db = new Db($conn, PREFIX);
    $site = new Site($db);
    $site->setOption('home', 'https://groddle.test');
    $stamp = gmdate('Y-m-d H:i:s');
    $users = new Users($db);
    foreach ([ADMIN_ID => ['Admin', 'administrator'], ADA => ['Ada', 'subscriber'], BO => ['Bo', 'subscriber'], CY => ['Cy', 'subscriber'], DEE => ['Dee', 'subscriber'], EVE => ['Eve', 'subscriber']] as $id => [$who, $role]) {
        $db->execute('INSERT INTO ' . $db->table('users') . " (ID, user_login, user_email, user_registered, display_name) VALUES (?, ?, ?, '2026-01-01 00:00:00', ?)", [$id, strtolower($who), strtolower($who) . '@groddle.test', $who]);
        $db->execute('INSERT INTO ' . $db->table(Characters::TABLE) . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, $who, strtolower($who), $stamp]);
        $users->setMeta($id, PREFIX . 'capabilities', Roles::serializeSingle($role));
    }
    $tickets = $db->table(TicketStore::TABLE);
    $ticket = static function (int $id, int $player, array $context) use ($db, $tickets): void {
        $at = '2026-12-01 10:00:00';
        $db->execute("INSERT INTO {$tickets} (id, player_user_id, status, subject, created_at, updated_at, last_message_at, context) VALUES (?, ?, 'closed', ?, ?, ?, ?, ?)", [$id, $player, "Ticket {$id}", $at, $at, $at, (string) json_encode($context)]);
    };
    $credits = new ReportCredits($db);
    $score = static function (int $id, int $player, array $body) use ($credits): void {
        $credits->put($id, $player, ReportCredits::input($body + ['reason' => 'Fixed']), strtotime('2026-12-02 10:00:00'));
    };
    $flag = static fn (int $id): int => (int) $db->value('SELECT lab_tested FROM ' . $db->table(ReportCredits::TABLE) . ' WHERE ticket_id = ?', [$id]);

    // Ada: 22 points from the street, then a bug fixed found in the Lab (first score: Austin ticks Lab tested).
    $ticket(101, ADA, CONTEXTS['plainStreet']);
    $score(101, ADA, ['kind' => 'safety_fix', 'points' => 8]);
    $ticket(102, ADA, CONTEXTS['home']);
    $score(102, ADA, ['kind' => 'safety_fix', 'points' => 8]);
    $ticket(103, ADA, CONTEXTS['plainStreet']);
    $score(103, ADA, ['kind' => 'bug_fixed', 'points' => 6]);
    $out['ada'] = ['before' => TesterLab::access($db, ADA)];
    $ticket(104, ADA, CONTEXTS['labSolo']);
    $score(104, ADA, ['kind' => 'bug_fixed', 'lab_tested' => true]);
    $out['ada']['flag104'] = $flag(104);
    $out['ada']['after'] = TesterLab::access($db, ADA);
    $out['ada']['loginPoints'] = $credits->loginPoints(ADA);
    $out['ada']['credit104'] = ReportCredits::out((array) $credits->find(104));
    // Re-scoring without saying keeps the flag.
    $score(104, ADA, ['kind' => 'bug_fixed', 'points' => 4]);
    $out['ada']['rescoreKeeps'] = [$flag(104), $credits->loginPoints(ADA)];

    // Bo: 98 points and a Lab report that changed nothing: no bonus.
    foreach (range(1, 14) as $i) {
        $ticket(200 + $i, BO, CONTEXTS['plainStreet']);
        $score(200 + $i, BO, ['kind' => 'safety_fix', 'points' => 7]);
    }
    $ticket(220, BO, CONTEXTS['climbLab']);
    $score(220, BO, ['kind' => 'none', 'lab_tested' => true]);
    $out['bo'] = ['flag220' => $flag(220), 'access' => TesterLab::access($db, BO)];

    // Cy: 996 points from the street (scored before the column existed: inserted unmarked), and two Lab reports
    // that only the backfill marks.
    foreach (range(1, 124) as $i) {
        $ticket(300 + $i, CY, CONTEXTS['plainStreet']);
        $score(300 + $i, CY, ['kind' => 'safety_fix', 'points' => 8]);
    }
    $ticket(430, CY, CONTEXTS['showroom']);
    $score(430, CY, ['kind' => 'improvement_shipped', 'lab_tested' => false]);
    $ticket(431, CY, CONTEXTS['mapDraft']);
    $score(431, CY, ['kind' => 'none', 'lab_tested' => false]);
    $ticket(432, CY, CONTEXTS['plainStreet']);
    $score(432, CY, ['kind' => 'partial_or_clue', 'points' => 2]);
    $out['cy'] = ['before' => TesterLab::access($db, CY), 'architectsBefore' => $credits->architects()];

    // Dee: an ordinary report.
    $ticket(501, DEE, CONTEXTS['plainStreet']);
    $score(501, DEE, ['kind' => 'safety_fix']);

    // The backfill: preview through the admin GET, apply through the POST, then nothing left.
    $caps = Capabilities::fromDb($db);
    $seams = static function (Method $method) use ($db, $site, $caps): Seams {
        return new Seams($db, $site, new Request($method, TesterLab::LAB_TESTED_ROUTE, [], [], [], '', true, 'groddle.test'), Reader::forUser(ADMIN_ID, $caps, '', 'token'));
    };
    $get = $seams(Method::Get);
    $out['preview'] = json_decode((new TesterLab($get))->labTestedPreview($get->request)->body, true);
    $out['previewWrites'] = (int) $db->value('SELECT COUNT(*) FROM ' . $db->table(ReportCredits::TABLE) . ' WHERE ticket_id IN (430, 431) AND lab_tested = 1');
    $post = $seams(Method::Post);
    $out['applied'] = json_decode((new TesterLab($post))->labTestedBackfill($post->request)->body, true);
    $out['again'] = $credits->labTestedBackfill(false);
    $out['againPost'] = $try(fn () => (new TesterLab($seams(Method::Post)))->labTestedBackfill($post->request));
    $out['appliedAtAfter'] = json_decode((new TesterLab($get))->labTestedPreview($get->request)->body, true)['appliedAt'] !== null;

    // After the backfill: Austin clearing a flag sticks, and re-scoring without saying keeps it cleared.
    $score(104, ADA, ['kind' => 'bug_fixed', 'lab_tested' => false]);
    $out['ada']['cleared'] = [$flag(104), $credits->loginPoints(ADA)];
    $score(104, ADA, ['kind' => 'bug_fixed']);
    $out['ada']['clearedStays'] = $flag(104);
    // A report about a Lab feature filed elsewhere: Austin ticks it.
    $ticket(105, ADA, CONTEXTS['hallLibrary']);
    $score(105, ADA, ['kind' => 'partial_or_clue', 'lab_tested' => true]);
    $out['ada']['ticked'] = [$flag(105), $credits->loginPoints(ADA)];

    // Eve writes the context herself (the game sends it): a Lab street and a Lab panel. The credit GET only
    // suggests the tick; a first score that leaves lab_tested out (an older console, the scoring agent, a
    // save without the box) or sends null earns no bonus. Only Austin's explicit true does.
    $forged = ['street' => 'LAB_TESTERS', 'page' => '/play/online/', 'panels' => 'climblab:x'];
    $ticket(601, EVE, $forged);
    $ticket(602, EVE, ['street' => 'GABC', 'page' => '/play/online/', 'panels' => 'climblab:x']);
    $ticket(603, EVE, CONTEXTS['plainStreet']);
    $out['forged'] = ['suggested' => [$credits->labSuggested(601), $credits->labSuggested(602), $credits->labSuggested(603), $credits->labSuggested(999)]];
    $show = static function (int $id) use ($db, $site, $caps): ?array {
        $req = new Request(Method::Get, "/groddle/v1/admin/tickets/{$id}/credit", [], [], [], '', true, 'groddle.test');
        $seams = new Seams($db, $site, $req, Reader::forUser(ADMIN_ID, $caps, '', 'token'));
        $body = json_decode((new AdminReportCredits($seams))->show($req, (string) $id)->body, true);
        return ['labSuggested' => $body['labSuggested'] ?? 'missing', 'credit' => $body['credit']];
    };
    $out['forged']['get601'] = $show(601);
    $out['forged']['get603'] = $show(603);
    $score(601, EVE, ['kind' => 'bug_fixed']);
    $score(602, EVE, ['kind' => 'bug_fixed', 'lab_tested' => null]);
    $out['forged']['firstScores'] = [$flag(601), $flag(602), $credits->loginPoints(EVE)];
    $out['forged']['access'] = TesterLab::access($db, EVE);
    $score(601, EVE, ['kind' => 'bug_fixed']);
    $out['forged']['rescore'] = $flag(601);
    $out['forged']['get601After'] = $show(601)['credit']['labTested'] ?? null;
    // Austin sees the suggested tick and saves it.
    $score(601, EVE, ['kind' => 'bug_fixed', 'lab_tested' => true]);
    $out['forged']['ticked'] = [$flag(601), $credits->loginPoints(EVE)];
    $out['cy']['after'] = TesterLab::access($db, CY);
    $out['cy']['architectsAfter'] = $credits->architects();
    $out['totals'] = array_map(static fn (array $t): array => ['id' => $t['id'], 'points' => $t['points'], 'reports' => $t['reports']], $credits->totals());
    usort($out['totals'], static fn (array $a, array $b): int => $a['id'] <=> $b['id']);
    $out['logged'] = $db->value("SELECT detail FROM {$db->table('groddle_admin_actions')} WHERE kind = 'lab_tested'");
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
}
echo json_encode($out, JSON_UNESCAPED_SLASHES);
