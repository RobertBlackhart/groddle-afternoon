<?php
/**
 * #1374 Option C: Alt-character Testers' Lab access without merging leaderboard points.
 *
 * Verifies:
 * - Linking alt B -> main A via PUT /groddle/v1/admin/tester-lab/alt-link grants B Lab access at
 *   A's tier (TesterLab::access/status/tierOf, ReportCredits::testerLabEligible, Player::me,
 *   RealtimeTicket) while keeping B's own points and A's and B's ReportCredits leaderboard scores
 *   strictly separate.
 * - GET /groddle/v1/admin/tester-lab/alt-link lists active links; PUT with main_user_id = 0 clears.
 * - Self-links (400), mutual cycles (409), and missing players (404) are refused.
 *
 * Throwaway MariaDB database test_groddle_1374_<hex>, dropped at the end. Prints JSON.
 */

declare(strict_types=1);

[, $engine, $extension, $host, $user, $pass] = $argv;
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
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

use Groddle\Minn\Characters;
use Groddle\Minn\Player;
use Groddle\Minn\RealtimeTicket;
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
use Minn\RestError;

const PREFIX = 'wp_';
const ADMIN_ID = 1;
const MAIN_A = 10;
const ALT_B = 20;

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

function decodeTicketPayload(string $ticket): array
{
    [$body] = explode('.', $ticket, 2);
    $padded = strtr($body, '-_', '+/') . str_repeat('=', (4 - (strlen($body) % 4)) % 4);
    $decoded = json_decode((string) base64_decode($padded, true), true);
    return is_array($decoded) ? $decoded : [];
}

$name = 'test_groddle_1374_' . bin2hex(random_bytes(4));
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

    $users = new Users($db);
    foreach ([ADMIN_ID => ['Admin', 'administrator'], MAIN_A => ['MainAda', 'subscriber'], ALT_B => ['AltBo', 'subscriber']] as $id => [$who, $role]) {
        $db->execute('INSERT INTO ' . $db->table('users') . " (ID, user_login, user_email, user_registered, display_name) VALUES (?, ?, ?, '2026-01-01 00:00:00', ?)", [$id, strtolower($who), strtolower($who) . '@groddle.test', $who]);
        $db->execute('INSERT INTO ' . $db->table(Characters::TABLE) . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, $who, strtolower($who), $stamp]);
        $users->setMeta($id, PREFIX . 'capabilities', Roles::serializeSingle($role));
    }

    // Seed report tickets and credits: Main A earns 300 pts (Tier 3), Alt B earns 10 pts (Tier 0).
    $ticketsTbl = $db->table(TicketStore::TABLE);
    $creditsTbl = $db->table(ReportCredits::TABLE);
    $seedCredit = static function (int $ticketId, int $playerId, int $points, string $createdAt) use ($db, $ticketsTbl, $creditsTbl): void {
        $db->execute(
            "INSERT INTO {$ticketsTbl} (id, player_user_id, status, subject, created_at, updated_at, last_message_at, context) VALUES (?, ?, 'closed', ?, ?, ?, ?, '{}')",
            [$ticketId, $playerId, "Ticket {$ticketId}", $createdAt, $createdAt, $createdAt]
        );
        $db->execute(
            "INSERT INTO {$creditsTbl} (ticket_id, player_user_id, points, kind, reason, refs, scored_by, scored_at) VALUES (?, ?, ?, 'bug_fixed', 'Fixed', '[]', 'admin', ?)",
            [$ticketId, $playerId, $points, $createdAt]
        );
    };
    $seedCredit(101, MAIN_A, 300, '2026-11-01 10:00:00');
    $seedCredit(102, ALT_B, 10, '2026-11-02 10:00:00');

    $caps = Capabilities::fromDb($db);
    $credits = new ReportCredits($db);

    $seamsAs = static function (int $uid, Method $method, string $path, string $body = '') use ($db, $site, $caps): Seams {
        $req = new Request($method, $path, [], [], [], $body, true, 'groddle.test');
        return new Seams($db, $site, $req, Reader::forUser($uid, $caps, '', 'token'));
    };

    $callPutLink = static function (array $payload) use ($seamsAs): array {
        $body = (string) json_encode($payload);
        $seams = $seamsAs(ADMIN_ID, Method::Put, TesterLab::ALT_LINK_ROUTE, $body);
        $lab = new TesterLab($seams);
        return json_decode($lab->altLink($seams->request)->body, true);
    };
    $callGetLinks = static function () use ($seamsAs): array {
        $seams = $seamsAs(ADMIN_ID, Method::Get, TesterLab::ALT_LINK_ROUTE);
        $lab = new TesterLab($seams);
        return json_decode($lab->altLinks($seams->request)->body, true);
    };
    $callMe = static function (int $uid) use ($seamsAs): array {
        $seams = $seamsAs($uid, Method::Get, '/groddle/v1/me');
        return json_decode((new Player($seams))->me($seams->request)->body, true);
    };
    $callTicket = static function (int $uid) use ($seamsAs): array {
        $seams = $seamsAs($uid, Method::Post, '/groddle/v1/realtime');
        $ans = json_decode((new RealtimeTicket($seams))->ticket($seams->request)->body, true);
        return decodeTicketPayload((string) ($ans['ticket'] ?? ''));
    };

    // 1. Before linking: Alt B has 10 points, Tier 0, ineligible.
    $out['before'] = [
        'accessA' => TesterLab::access($db, MAIN_A),
        'accessB' => TesterLab::access($db, ALT_B),
        'tierB' => TesterLab::tierOf($db, ALT_B),
        'eligibleB' => ReportCredits::testerLabEligible($db, ALT_B),
        'meB' => $callMe(ALT_B),
        'ticketB' => $callTicket(ALT_B),
        'rank' => ReportCredits::rank($credits->totals()),
        'links' => $callGetLinks(),
    ];

    // 2. Link Alt B -> Main A via admin REST route.
    $out['linked'] = $callPutLink(['user_id' => ALT_B, 'main_user_id' => MAIN_A]);
    $out['afterLink'] = [
        'links' => $callGetLinks(),
        'accessA' => TesterLab::access($db, MAIN_A),
        'accessB' => TesterLab::status($db, ALT_B),
        'tierB' => TesterLab::tierOf($db, ALT_B),
        'eligibleB' => ReportCredits::testerLabEligible($db, ALT_B),
        'loginPointsA' => $credits->loginPoints(MAIN_A),
        'loginPointsB' => $credits->loginPoints(ALT_B),
        'meB' => $callMe(ALT_B),
        'ticketB' => $callTicket(ALT_B),
        'rank' => ReportCredits::rank($credits->totals()),
    ];

    // 3. Refusals: self-link, mutual cycle, missing user.
    $tryError = static function (callable $fn): array {
        try {
            $fn();
            return ['ok' => true];
        } catch (RestError $e) {
            return ['code' => $e->errorCode, 'status' => $e->status];
        }
    };
    $out['errors'] = [
        'self' => $tryError(fn () => $callPutLink(['user_id' => ALT_B, 'main_user_id' => ALT_B])),
        'cycle' => $tryError(fn () => $callPutLink(['user_id' => MAIN_A, 'main_user_id' => ALT_B])),
        'missingUser' => $tryError(fn () => $callPutLink(['user_id' => 9999, 'main_user_id' => MAIN_A])),
        'missingMain' => $tryError(fn () => $callPutLink(['user_id' => ALT_B, 'main_user_id' => 9999])),
    ];

    // 4. Clear link with main_user_id = 0.
    $out['cleared'] = $callPutLink(['user_id' => ALT_B, 'main_user_id' => 0]);
    $out['afterClear'] = [
        'links' => $callGetLinks(),
        'accessB' => TesterLab::access($db, ALT_B),
        'tierB' => TesterLab::tierOf($db, ALT_B),
        'eligibleB' => ReportCredits::testerLabEligible($db, ALT_B),
        'meB' => $callMe(ALT_B),
        'ticketB' => $callTicket(ALT_B),
    ];
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = $root->query("SHOW DATABASES LIKE '{$name}'")->num_rows === 0;
}
echo json_encode($out, JSON_UNESCAPED_SLASHES);
