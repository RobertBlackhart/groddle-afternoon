/**
 * Site security guards (Batch 1 + Batch 2):
 *  - H6: Central HTTP ban guard in Extension.php (403 groddle_banned on mutating Access::SignedIn
 *    /groddle/v1/ routes, exempting only logout and support tickets) and AdminConsole::banLogin()
 *    session token revocation across all sibling characters of a banned login.
 *  - M3: Silence and IM-restriction enforcement on LedgerMail (POST /groddle/v1/mail) and
 *    Community (postRefusal).
 *  - M2 (PHP side): Signed RealtimeCall notifications from Buddies::ignore() (buddy_block) and
 *    PlaceAccess::change() (home_access).
 *  - M7 (PHP side): Testers' Lab save sanitization in MultiplayerSave::write() clamping
 *    unlockedTier, clearing unearned flags, and stripping forged Lab keepsakes while preserving
 *    honest Tier 1-5 testers' earned keepsakes.
 *
 * Run: GRODDLE_SITE_DIR=../groddle-afternoon-site node --test tests/site-ban-silence-lab-guard.test.js
 */
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { SITE_DIR, skipWithoutSite } from '../tools/repos.mjs';
import { HAS_PHP, PHP, phpSkip } from './php.js';

const engineDir = process.env.MINN_ENGINE_DIR || join(homedir(), 'Cove/Sites/minn-engine.localhost/public/minn');
const phpArgs = HAS_PHP && spawnSync(PHP, ['-r', 'exit(class_exists("mysqli") ? 0 : 1);']).status !== 0 ? ['-d', 'extension=mysqli'] : [];

function mysql() {
  const env = String(process.env.GRODDLE_TEST_MYSQL || '').trim();
  if (env) {
    const [host, user, ...pass] = env.split(/\s+/);
    return { host, user, pass: pass.join(' ') };
  }
  const cfg = join(homedir(), 'Cove/Sites/groddle.localhost/public/wp-config.php');
  if (!existsSync(cfg)) return null;
  const text = readFileSync(cfg, 'utf8');
  const def = (k) => text.match(new RegExp(`define\\(\\s*'${k}',\\s*'([^']*)'`))?.[1];
  const host = def('DB_HOST');
  const user = def('DB_USER');
  return host && user ? { host, user, pass: def('DB_PASSWORD') || '' } : null;
}

const db = mysql();
const reachable = db && HAS_PHP && spawnSync(PHP, [...phpArgs, '-r', 'mysqli_report(MYSQLI_REPORT_OFF); $m = @new mysqli($argv[1], $argv[2], $argv[3]); exit($m->connect_errno ? 1 : 0);', db.host, db.user, db.pass]).status === 0;
const skipDb = skipWithoutSite
  || phpSkip('mysqli')
  || (!existsSync(join(engineDir, 'src/Minn/Autoloader.php')) && 'Minn Engine not found (set MINN_ENGINE_DIR)')
  || (!reachable && 'no MariaDB to make a throwaway database on (set GRODDLE_TEST_MYSQL)');

const PURE_PHP = `<?php
declare(strict_types=1);
[, $engine, $extension] = $argv;
require $engine . '/src/Minn/Autoloader.php';
Minn\\Autoloader::register();
spl_autoload_register(static function (string $class) use ($extension): void {
    $prefix = 'Groddle\\\\Minn\\\\';
    if (str_starts_with($class, $prefix) && is_file($file = $extension . '/src/' . substr($class, strlen($prefix)) . '.php')) {
        require $file;
    }
});

use Groddle\\Minn\\Extension;
use Groddle\\Minn\\MultiplayerSave;

$out = [];

// H6: banExempt path checks
$paths = [
    '/groddle/v1/session',
    '/groddle/v1/session/',
    '/groddle/v1/players/logout',
    '/groddle/v1/tickets',
    '/groddle/v1/tickets/42/messages',
    '/groddle/v1/tickets/42/close',
    '/groddle/v1/feedback',
    '/groddle/v1/mail',
    '/groddle/v1/buddies',
    '/groddle/v1/buddies/ignores',
    '/groddle/v1/homes/access',
    '/groddle/v1/save',
    '/groddle/v1/community/boards/general/threads',
    '/groddle/v1/account/password',
    '/groddle/v1/events',
];
foreach ($paths as $p) {
    $out['exempt'][$p] = Extension::banExempt($p);
}

// M7: MultiplayerSave::sanitizeTesterLab across Tiers 0..5 + unicode-escaped JSON
$allKeepsakes = ['artifact_roll_of_blueprints', 'artifact_goggles', 'gameserver', 'depression_button'];
$forgedEntries = [
    'playerState' => json_encode([
        'player' => ['level' => 12],
        'inventory' => [
            'cherry' => 10,
            'artifact_roll_of_blueprints' => 1,
            'artifact_goggles' => 1,
            'gameserver' => 1,
            'depression_button' => 1,
        ],
        'systems' => [
            'features' => [
                'tester-lab' => [
                    'unlockedTier' => 5,
                    'stylesUnlocked' => true,
                    'wallJumpLab' => true,
                    'architectPlaque' => true,
                    'keepsakes' => $allKeepsakes,
                ],
            ],
        ],
    ], JSON_UNESCAPED_SLASHES),
];

for ($tier = 0; $tier <= 5; $tier++) {
    $clean = MultiplayerSave::sanitizeTesterLab($forgedEntries, $tier);
    $state = json_decode($clean['playerState'], true);
    $out['tiers'][(string) $tier] = [
        'lab' => $state['systems']['features']['tester-lab'],
        'inventory' => $state['inventory'],
    ];
}

// Unicode-escaped bypass attempt
$unicodeEntries = [
    'playerState' => '{"inventory":{"\\u0067ameserver":1,"cherry":2},"systems":{"features":{"tester\\u002dlab":{"unlockedTier":4,"stylesUnlocked":true,"wallJumpLab":true,"keepsakes":["\\u0067ameserver"]}}}}',
];
$out['unicodeHas'] = MultiplayerSave::hasTesterLabState($unicodeEntries);
$unicodeClean = MultiplayerSave::sanitizeTesterLab($unicodeEntries, 0);
$out['unicodeClean'] = json_decode($unicodeClean['playerState'], true);

// Clean save without any tester-lab data
$plainEntries = ['playerState' => '{"player":{"level":3},"inventory":{"cherry":5}}'];
$out['plainHas'] = MultiplayerSave::hasTesterLabState($plainEntries);

echo json_encode($out, JSON_UNESCAPED_SLASHES);
`;

const DB_PHP = `<?php
declare(strict_types=1);
[, $engine, $extension, $host, $user, $pass] = $argv;
define('ABSPATH', sys_get_temp_dir() . '/groddle-guard-none/');
define('MINN_ENGINE_DIR', $engine);
require $engine . '/src/Minn/Autoloader.php';
Minn\\Autoloader::register();
spl_autoload_register(static function (string $class) use ($extension): void {
    $prefix = 'Groddle\\\\Minn\\\\';
    if (str_starts_with($class, $prefix) && is_file($file = $extension . '/src/' . substr($class, strlen($prefix)) . '.php')) {
        require $file;
    }
});
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

use Groddle\\Minn\\AdminConsole;
use Groddle\\Minn\\Buddies;
use Groddle\\Minn\\Characters;
use Groddle\\Minn\\Community;
use Groddle\\Minn\\Extension;
use Groddle\\Minn\\LedgerMail;
use Groddle\\Minn\\Logins;
use Groddle\\Minn\\Moderation;
use Groddle\\Minn\\MultiplayerSave;
use Groddle\\Minn\\PlaceAccess;
use Groddle\\Minn\\RealtimeTicket;
use Groddle\\Minn\\ReportCredits;
use Groddle\\Minn\\ServiceCall;
use Minn\\Auth\\Capabilities;
use Minn\\Auth\\Sessions;
use Minn\\Content\\Reader;
use Minn\\Content\\Site;
use Minn\\Content\\Users;
use Minn\\Db;
use Minn\\Extension\\Seams;
use Minn\\Http\\Access;
use Minn\\Http\\Fake;
use Minn\\Http\\Method;
use Minn\\Http\\Policy;
use Minn\\Http\\Request;
use Minn\\Http\\Response;
use Minn\\Http\\Router;
use Minn\\RestError;

const PREFIX = 'wp_';

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

$dbName = 'test_groddle_guard_' . bin2hex(random_bytes(4));
$adminConn = connect($host, $user, $pass);
$adminConn->query("CREATE DATABASE \`{$dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
$out = ['db' => $dbName, 'dropped' => false];

try {
    $conn = connect($host, $user, $pass, $dbName);
    $conn->query("CREATE TABLE wp_users (ID bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_login varchar(60) NOT NULL DEFAULT '', user_pass varchar(255) NOT NULL DEFAULT '', user_nicename varchar(50) NOT NULL DEFAULT '', user_email varchar(100) NOT NULL DEFAULT '', user_url varchar(100) NOT NULL DEFAULT '', user_registered datetime NOT NULL DEFAULT '2026-01-01 00:00:00', user_activation_key varchar(255) NOT NULL DEFAULT '', user_status int(11) NOT NULL DEFAULT 0, display_name varchar(250) NOT NULL DEFAULT '', PRIMARY KEY (ID))");
    $conn->query("CREATE TABLE wp_usermeta (umeta_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_id bigint(20) unsigned NOT NULL DEFAULT 0, meta_key varchar(255) DEFAULT NULL, meta_value longtext, PRIMARY KEY (umeta_id), KEY user_id (user_id), KEY meta_key (meta_key(191)))");
    $conn->query("CREATE TABLE wp_options (option_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, option_name varchar(191) NOT NULL DEFAULT '', option_value longtext NOT NULL, autoload varchar(20) NOT NULL DEFAULT 'yes', PRIMARY KEY (option_id), UNIQUE KEY option_name (option_name))");
    $manifest = json_decode((string) file_get_contents($extension . '/minn.json'), true);
    foreach (($manifest['tables'] ?? []) as $t => $cols) {
        $conn->query('CREATE TABLE ' . PREFIX . $t . ' (' . implode(', ', $cols) . ')');
    }

    $db = new Db($conn, PREFIX);
    $site = new Site($db);
    $secret = str_repeat('ab', 32);
    define('GRODDLE_REALTIME_SECRET', $secret);
    $site->setOption('home', 'https://groddle.localhost');
    $site->setOption('siteurl', 'https://groddle.localhost');
    $site->setOption('groddle_realtime_service_url', 'http://127.0.0.1:8793/ws');

    $now = gmdate('Y-m-d H:i:s');
    // Users: 1 = admin, 10 = Ada (login 10), 11 = AdaAlt (sibling of 10), 20 = Bo (buddy of 10), 30 = Cy (stranger), 40 = Di (Tier 3 tester)
    foreach ([
        [1, 'admin', 'admin@example.test', 'Admin'],
        [10, 'ada', 'ada@example.test', 'Ada'],
        [11, 'adaalt', 'adaalt@example.test', 'AdaAlt'],
        [20, 'bo', 'bo@example.test', 'Bo'],
        [30, 'cy', 'cy@example.test', 'Cy'],
        [40, 'di', 'di@example.test', 'Di'],
    ] as [$uid, $login, $email, $name]) {
        $db->execute("INSERT INTO wp_users (ID, user_login, user_nicename, user_email, user_registered, display_name) VALUES (?, ?, ?, ?, '2026-01-01 00:00:00', ?)", [$uid, $login, $login, $email, $name]);
        $db->execute('INSERT INTO ' . $db->table(Characters::TABLE) . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$uid, $name, strtolower($name), '2026-01-01 00:00:00']);
    }
    // Admin capability on user 1
    $db->execute("INSERT INTO wp_usermeta (user_id, meta_key, meta_value) VALUES (1, 'wp_capabilities', ?)", [serialize(['administrator' => true])]);
    // Sibling link: user 11 belongs to login 10
    $db->execute('INSERT INTO ' . $db->table(Logins::TABLE) . ' (user_id, login_id, created_at) VALUES (11, 10, ?)', [$now]);
    // Buddy link: 10 <-> 20
    $db->execute('INSERT INTO ' . $db->table(Buddies::TABLE) . ' (user_id, buddy_id, group_name, added_at, noticed) VALUES (10, 20, ?, ?, 1)', [Buddies::GROUP, $now]);
    // Give Ada (10) a house save so PlaceAccess::holds($db, 10, 'house') is true
    $homeState = json_encode(['player' => ['level' => 5], 'systems' => ['home' => ['owned' => true]]], JSON_UNESCAPED_SLASHES);
    $homeSave = json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => $homeState]], JSON_UNESCAPED_SLASHES);
    $db->execute('INSERT INTO ' . $db->table(MultiplayerSave::TABLE) . ' (user_id, data, level, version, updated_at, writer, seq) VALUES (10, ?, 5, 1, ?, ?, 0)', [$homeSave, $now, '']);
    // Give Ada (10), AdaAlt (11), Bo (20) ledger currants for postage
    $ts = time();
    $db->execute('INSERT INTO ' . $db->table('groddle_ledger') . " (user_id, currants, budget, budget_at, seeded, updated_at) VALUES (10, 500, 500, ?, '', ?), (11, 500, 500, ?, '', ?), (20, 500, 500, ?, '', ?)", [$ts, $now, $ts, $now, $ts, $now]);
    // Give Di (40) 260 report points (Tier 3)
    $db->execute('INSERT INTO ' . $db->table(ReportCredits::TABLE) . " (ticket_id, player_user_id, points, kind, reason, refs, scored_by, scored_at) VALUES (101, 40, 260, 'bug', 'great report', '[]', 'admin', ?)", [$now]);

    $caps = Capabilities::fromDb($db);
    $makeSeams = static function (int $uid, Request $req, ?\\Minn\\Http $http = null) use ($db, $site, $caps, $extension): Seams {
        $reader = $uid > 0 ? Reader::forUser($uid, $caps, '', 'tok-' . $uid) : Reader::anonymous();
        $seams = new Seams($db, $site, $req, $reader, $http);
        (new ReflectionProperty(Seams::class, 'dir'))->setValue($seams, $extension);
        (new ReflectionProperty(Seams::class, 'slug'))->setValue($seams, 'groddle');
        return $seams;
    };
    $dispatch = static function (int $uid, Method $method, string $path, array $body = [], ?\\Minn\\Http $http = null) use ($makeSeams): array {
        $raw = $body === [] ? '' : json_encode($body, JSON_UNESCAPED_SLASHES);
        $req = new Request($method, $path, [], ['content-type' => 'application/json'], [], $raw, true, 'groddle.localhost', [], [], '127.0.0.1');
        $seams = $makeSeams($uid, $req, $http);
        (new Extension())->register($seams);
        $gate = static function (Policy $policy, Request $r, array $captures) use ($uid): void {
            if ($policy->access === Access::SignedIn && $uid <= 0) {
                throw new RestError('rest_not_logged_in', 'You are not currently logged in.', 401);
            }
        };
        $router = new Router($gate);
        $router->register(...$seams->registrations()->rest);
        try {
            $resp = $router->dispatch($req);
            if ($resp === null) {
                return ['status' => 404, 'body' => null];
            }
            return ['status' => $resp->status, 'body' => json_decode($resp->body, true)];
        } catch (RestError $e) {
            return ['status' => $e->status, 'body' => $e->payload()];
        }
    };

    // === 1. M2: Signed RealtimeCall from Buddies::ignore() and PlaceAccess::change() ===
    $fake = new Fake(['127.0.0.1:8793/*' => ['status' => 'ok']]);
    $http = $fake->http(['http://127.0.0.1:8793/']);

    $blockResp = $dispatch(10, Method::Post, '/groddle/v1/buddies/ignores', ['id' => 30], $http);
    $accessResp = $dispatch(10, Method::Put, '/groddle/v1/homes/access', ['at' => 'house', 'access' => 'locked'], $http);
    $sentCalls = [];
    foreach ($fake->sent('*') as $reqOut) {
        parse_str((string) parse_url($reqOut->url, PHP_URL_QUERY), $q);
        $callName = (string) ($q['call'] ?? '');
        $sig = (string) ($reqOut->headers['X-Groddle-Service'] ?? '');
        $verified = ServiceCall::verify($sig, 'POST', '/realtime/v1/' . $callName, $reqOut->body, $secret, time());
        $sentCalls[] = [
            'call' => $callName,
            'body' => json_decode($reqOut->body, true),
            'verified' => $verified !== null,
        ];
    }
    $out['m2'] = [
        'blockStatus' => $blockResp['status'],
        'accessStatus' => $accessResp['status'],
        'accessTold' => is_string($accessResp['body']['told'] ?? null),
        'calls' => $sentCalls,
    ];
    // Clean up ignore + access
    $db->execute('DELETE FROM ' . $db->table(Buddies::IGNORES) . ' WHERE user_id = 10 AND ignored_id = 30');
    PlaceAccess::set($db, 10, 'house', 'knock');

    // === 2. M3: Silence & IM-restriction checks on LedgerMail and Community ===
    $sendMail = static function (int $from, int $to, string $id) use ($dispatch): array {
        return $dispatch($from, Method::Post, '/groddle/v1/mail', ['id' => $id, 'to' => $to, 'text' => 'hello there', 'item' => null, 'currants' => 0]);
    };
    $communityPostRefusal = static function (int $uid) use ($makeSeams): ?string {
        $req = new Request(Method::Post, '/groddle/v1/community/boards/general/threads', [], [], [], '', true, 'groddle.localhost', [], [], '127.0.0.1');
        $c = new Community($makeSeams($uid, $req));
        return $c->postRefusal(['id' => $uid, 'player' => true, 'admin' => false], false);
    };

    // Baseline: unrestricted Ada (10) can mail Cy (30) and post in Community
    $out['m3']['baselineMail'] = $sendMail(10, 30, '1000000000000001');
    $out['m3']['baselineCommunity'] = $communityPostRefusal(10);

    // IM restriction: scope = 'all' on user 10 -> refuses mail from 10 and sibling 11
    $db->execute('INSERT INTO ' . $db->table(Moderation::RESTRICTIONS) . " (user_id, kind, scope, reason, created_at, expires_at) VALUES (10, 'im', 'all', 'im spam', ?, NULL)", [$now]);
    $out['m3']['imAllMail'] = $sendMail(10, 20, '1000000000000002');
    $out['m3']['imAllSiblingMail'] = $sendMail(11, 20, '1000000000000003');
    $db->execute('DELETE FROM ' . $db->table(Moderation::RESTRICTIONS) . ' WHERE user_id = 10');

    // IM restriction: scope = 'buddies' on user 10 -> refuses stranger (30), allows buddy (20)
    $db->execute('INSERT INTO ' . $db->table(Moderation::RESTRICTIONS) . " (user_id, kind, scope, reason, created_at, expires_at) VALUES (10, 'im', 'buddies', 'buddies only', ?, NULL)", [$now]);
    $out['m3']['imBuddiesStranger'] = $sendMail(10, 30, '1000000000000004');
    $out['m3']['imBuddiesFriend'] = $sendMail(10, 20, '1000000000000005');
    $db->execute('DELETE FROM ' . $db->table(Moderation::RESTRICTIONS) . ' WHERE user_id = 10');

    // Silence: scope = 'help' only -> still allowed in mail and Community
    $db->execute('INSERT INTO ' . $db->table(Moderation::RESTRICTIONS) . " (user_id, kind, scope, reason, created_at, expires_at) VALUES (10, 'silence', 'help', 'help off-topic', ?, NULL)", [$now]);
    $out['m3']['helpOnlyMail'] = $sendMail(10, 30, '1000000000000006');
    $out['m3']['helpOnlyCommunity'] = $communityPostRefusal(10);
    $db->execute('DELETE FROM ' . $db->table(Moderation::RESTRICTIONS) . ' WHERE user_id = 10');

    // Silence: scope = 'chat' -> refused in mail AND Community (both user 10 and sibling 11)
    $db->execute('INSERT INTO ' . $db->table(Moderation::RESTRICTIONS) . " (user_id, kind, scope, reason, created_at, expires_at) VALUES (10, 'silence', 'chat', 'chat spam', ?, NULL)", [$now]);
    $out['m3']['chatSilenceMail'] = $sendMail(10, 20, '1000000000000007');
    $out['m3']['chatSilenceCommunity'] = $communityPostRefusal(10);
    $out['m3']['chatSilenceSiblingCommunity'] = $communityPostRefusal(11);
    $db->execute('DELETE FROM ' . $db->table(Moderation::RESTRICTIONS) . ' WHERE user_id = 10');

    // === 3. M7: MultiplayerSave::write() sanitizes Testers' Lab state against TesterLab::tierOf() ===
    $forgedLabPlayerState = json_encode([
        'player' => ['level' => 6, 'currants' => 0],
        'inventory' => [
            'cherry' => 2,
            'artifact_roll_of_blueprints' => 1,
            'artifact_goggles' => 1,
            'gameserver' => 1,
            'depression_button' => 1,
        ],
        'systems' => [
            'features' => [
                'tester-lab' => [
                    'unlockedTier' => 5,
                    'stylesUnlocked' => true,
                    'wallJumpLab' => true,
                    'architectPlaque' => true,
                    'keepsakes' => ['artifact_roll_of_blueprints', 'artifact_goggles', 'gameserver', 'depression_button'],
                ],
            ],
        ],
    ], JSON_UNESCAPED_SLASHES);

    // Tier 0 player (Cy, 30) writes forged Lab state
    $saveTier0 = $dispatch(30, Method::Put, '/groddle/v1/save', [
        'version' => 0,
        'data' => ['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => $forgedLabPlayerState]],
    ]);
    $stored30 = json_decode((string) $db->value('SELECT data FROM ' . $db->table(MultiplayerSave::TABLE) . ' WHERE user_id = 30'), true);
    $state30 = json_decode((string) $stored30['entries']['playerState'], true);

    // Tier 3 player (Di, 40) writes Lab state with Tier 1-3 earned keepsakes + forged Tier 4 depression_button
    $saveTier3 = $dispatch(40, Method::Put, '/groddle/v1/save', [
        'version' => 0,
        'data' => ['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => $forgedLabPlayerState]],
    ]);
    $stored40 = json_decode((string) $db->value('SELECT data FROM ' . $db->table(MultiplayerSave::TABLE) . ' WHERE user_id = 40'), true);
    $state40 = json_decode((string) $stored40['entries']['playerState'], true);

    $out['m7'] = [
        'tier0Status' => $saveTier0['status'],
        'tier0Lab' => $state30['systems']['features']['tester-lab'],
        'tier0Inv' => $state30['inventory'],
        'tier3Status' => $saveTier3['status'],
        'tier3Lab' => $state40['systems']['features']['tester-lab'],
        'tier3Inv' => $state40['inventory'],
    ];

    // === 4. H6: Session token revocation in AdminConsole::banLogin() + Central HTTP ban guard ===
    $users = new Users($db);
    $sessions = new Sessions($users);
    $tok10 = $sessions->create(10, time() + 3600, '127.0.0.1', 'UA');
    $tok11 = $sessions->create(11, time() + 3600, '127.0.0.1', 'UA');
    $tok20 = $sessions->create(20, time() + 3600, '127.0.0.1', 'UA');
    $beforeLive = ['u10' => $sessions->isLive(10, $tok10), 'u11' => $sessions->isLive(11, $tok11), 'u20' => $sessions->isLive(20, $tok20)];

    // Ban via sibling alt character (11) -> must ban login 10 and revoke sessions of BOTH 10 and 11, leaving 20 intact
    $bannedLogin = AdminConsole::banLogin($db, 11, 'griefing', 1);
    $afterLive = ['u10' => $sessions->isLive(10, $tok10), 'u11' => $sessions->isLive(11, $tok11), 'u20' => $sessions->isLive(20, $tok20)];

    // Central ban guard via Router + Extension::register()
    $out['h6'] = [
        'beforeLive' => $beforeLive,
        'bannedLogin' => $bannedLogin,
        'afterLive' => $afterLive,
        // Banned player (10) & sibling (11) hit mutating Access::SignedIn routes -> 403 groddle_banned
        'bannedPostBuddy' => $dispatch(10, Method::Post, '/groddle/v1/buddies', ['id' => 30]),
        'bannedSiblingPutAccess' => $dispatch(11, Method::Put, '/groddle/v1/homes/access', ['at' => 'house', 'access' => 'open']),
        'bannedPostMail' => $dispatch(10, Method::Post, '/groddle/v1/mail', ['id' => '1000000000000099', 'to' => 20, 'text' => 'hi', 'item' => null, 'currants' => 0]),
        'bannedDeleteBuddy' => $dispatch(10, Method::Delete, '/groddle/v1/buddies/20'),
        'bannedPostCommunity' => $dispatch(10, Method::Post, '/groddle/v1/community/boards/general/threads', ['title' => 'Hello', 'body' => 'World']),
        // Banned player GET routes are NOT blocked by the mutating ban guard
        'bannedGetBuddies' => $dispatch(10, Method::Get, '/groddle/v1/buddies')['status'],
        // Banned player exempt routes: logout (DELETE /groddle/v1/session) and tickets (POST /groddle/v1/tickets, /feedback)
        'bannedLogout' => $dispatch(10, Method::Delete, '/groddle/v1/session'),
        'bannedTicket' => $dispatch(10, Method::Post, '/groddle/v1/tickets', ['message' => 'Appeal my ban please', 'context' => []]),
        'bannedFeedback' => $dispatch(10, Method::Post, '/groddle/v1/feedback', ['message' => 'Appeal via legacy feedback', 'context' => []]),
        // Unbanned player (20) still works on mutating Access::SignedIn route
        'unbannedPostBuddy' => $dispatch(20, Method::Post, '/groddle/v1/buddies', ['id' => 30])['status'],
        // Anonymous caller (0) on SignedIn route still gets 401 rest_not_logged_in (not 403 groddle_banned)
        'anonPostBuddy' => $dispatch(0, Method::Post, '/groddle/v1/buddies', ['id' => 30]),
        // Anonymous caller on public POST /groddle/v1/session reaches PlayerAccount::signIn (400 groddle_invalid, not 403/401)
        'anonPostSession' => $dispatch(0, Method::Post, '/groddle/v1/session', ['email' => '', 'password' => '']),
    ];

    // Verify REST index and Allow header are not polluted by the ban guard
    $probeReq = new Request(Method::Get, '/groddle/v1/tickets/123', [], [], [], '', true, 'groddle.localhost', [], [], '127.0.0.1');
    $probeSeams = $makeSeams(20, $probeReq);
    (new Extension())->register($probeSeams);
    $probeRouter = new Router(static function (Policy $policy, Request $r, array $captures): void {});
    $probeRouter->register(...$probeSeams->registrations()->rest);
    $out['h6']['guardInIndex'] = isset($probeRouter->routes()['/groddle/v1/{path*}']);
    $out['h6']['ticketItemAllowed'] = $probeRouter->allowed($probeReq);
} catch (Throwable $e) {
    $out['error'] = get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine();
} finally {
    $adminConn->query("DROP DATABASE IF EXISTS \`{$dbName}\`");
    $out['dropped'] = true;
}

echo json_encode($out, JSON_UNESCAPED_SLASHES);
`;

describe('pure site guard rules (Extension::banExempt, MultiplayerSave::sanitizeTesterLab)', { skip: skipWithoutSite || phpSkip() || (!existsSync(join(engineDir, 'src/Minn/Autoloader.php')) && 'Minn Engine not found') }, () => {
  let r;
  before(() => {
    r = JSON.parse(execFileSync(PHP, [...phpArgs, '--', engineDir, SITE_DIR], { input: PURE_PHP, timeout: 30000 }).toString());
  });

  it('exempts only logout and support tickets from the central ban guard', () => {
    assert.equal(r.exempt['/groddle/v1/session'], true);
    assert.equal(r.exempt['/groddle/v1/session/'], true);
    assert.equal(r.exempt['/groddle/v1/players/logout'], true);
    assert.equal(r.exempt['/groddle/v1/tickets'], true);
    assert.equal(r.exempt['/groddle/v1/tickets/42/messages'], true);
    assert.equal(r.exempt['/groddle/v1/tickets/42/close'], true);
    assert.equal(r.exempt['/groddle/v1/feedback'], true);

    for (const blocked of [
      '/groddle/v1/mail',
      '/groddle/v1/buddies',
      '/groddle/v1/buddies/ignores',
      '/groddle/v1/homes/access',
      '/groddle/v1/save',
      '/groddle/v1/community/boards/general/threads',
      '/groddle/v1/account/password',
      '/groddle/v1/events',
    ]) {
      assert.equal(r.exempt[blocked], false, `${blocked} must not be ban-exempt`);
    }
  });

  it('sanitizes Testers Lab state per tier (0..5) without stripping earned keepsakes', () => {
    // Tier 0: everything stripped/cleared, ordinary inventory intact
    assert.deepEqual(r.tiers['0'].lab, { unlockedTier: 0, stylesUnlocked: false, wallJumpLab: false, keepsakes: [] });
    assert.deepEqual(r.tiers['0'].inventory, { cherry: 10 });

    // Tier 1: keeps blueprints only
    assert.deepEqual(r.tiers['1'].lab, { unlockedTier: 1, stylesUnlocked: true, wallJumpLab: false, keepsakes: ['artifact_roll_of_blueprints'] });
    assert.deepEqual(r.tiers['1'].inventory, { cherry: 10, artifact_roll_of_blueprints: 1 });

    // Tier 2: keeps blueprints + goggles
    assert.deepEqual(r.tiers['2'].lab, { unlockedTier: 2, stylesUnlocked: true, wallJumpLab: false, keepsakes: ['artifact_roll_of_blueprints', 'artifact_goggles'] });
    assert.deepEqual(r.tiers['2'].inventory, { cherry: 10, artifact_roll_of_blueprints: 1, artifact_goggles: 1 });

    // Tier 3: keeps blueprints + goggles + gameserver
    assert.deepEqual(r.tiers['3'].lab, { unlockedTier: 3, stylesUnlocked: true, wallJumpLab: false, keepsakes: ['artifact_roll_of_blueprints', 'artifact_goggles', 'gameserver'] });
    assert.deepEqual(r.tiers['3'].inventory, { cherry: 10, artifact_roll_of_blueprints: 1, artifact_goggles: 1, gameserver: 1 });

    // Tier 4: keeps all 4 keepsakes, still clamps unlockedTier <= 4 and clears wallJumpLab / architectPlaque
    assert.deepEqual(r.tiers['4'].lab, { unlockedTier: 4, stylesUnlocked: true, wallJumpLab: false, keepsakes: ['artifact_roll_of_blueprints', 'artifact_goggles', 'gameserver', 'depression_button'] });
    assert.deepEqual(r.tiers['4'].inventory, { cherry: 10, artifact_roll_of_blueprints: 1, artifact_goggles: 1, gameserver: 1, depression_button: 1 });

    // Tier 5: keeps everything including wallJumpLab and architectPlaque
    assert.deepEqual(r.tiers['5'].lab, { unlockedTier: 5, stylesUnlocked: true, wallJumpLab: true, architectPlaque: true, keepsakes: ['artifact_roll_of_blueprints', 'artifact_goggles', 'gameserver', 'depression_button'] });
    assert.deepEqual(r.tiers['5'].inventory, { cherry: 10, artifact_roll_of_blueprints: 1, artifact_goggles: 1, gameserver: 1, depression_button: 1 });
  });

  it('catches unicode-escaped JSON keys and skips plain saves without Lab data', () => {
    assert.equal(r.unicodeHas, true);
    assert.deepEqual(r.unicodeClean.inventory, { cherry: 2 });
    assert.deepEqual(r.unicodeClean.systems.features['tester-lab'], { unlockedTier: 0, stylesUnlocked: false, wallJumpLab: false, keepsakes: [] });
    assert.equal(r.plainHas, false);
  });
});

describe('site security guards end-to-end on throwaway MariaDB (H6, M3, M2, M7)', { skip: skipDb }, () => {
  let r;
  before(() => {
    r = JSON.parse(execFileSync(PHP, [...phpArgs, '--', engineDir, SITE_DIR, db.host, db.user, db.pass], { input: DB_PHP, timeout: 90000 }).toString());
  });

  it('ran cleanly on a throwaway database and dropped it', () => {
    assert.equal(r.error, undefined, r.error);
    assert.match(r.db, /^test_groddle_guard_[0-9a-f]{8}$/);
    assert.equal(r.dropped, true);
  });

  it('M2: pushes signed RealtimeCall notifications on Buddies::ignore and PlaceAccess::change', () => {
    assert.equal(r.m2.blockStatus, 200);
    assert.equal(r.m2.accessStatus, 200);
    assert.equal(r.m2.accessTold, true);
    assert.deepEqual(r.m2.calls, [
      { call: 'buddy_block', body: { owner: 10, visitor: 30 }, verified: true },
      { call: 'home_access', body: { owner: 10, at: 'house', access: 'locked' }, verified: true },
    ]);
  });

  it('M3: enforces IM restrictions and chat silence on LedgerMail and Community', () => {
    assert.equal(r.m3.baselineMail.status, 200);
    assert.equal(r.m3.baselineMail.body.status, 'sent');
    assert.equal(r.m3.baselineCommunity, null);

    // IM restriction: all
    assert.equal(r.m3.imAllMail.status, 409);
    assert.equal(r.m3.imAllMail.body.why, 'restricted');
    assert.equal(r.m3.imAllSiblingMail.status, 409);
    assert.equal(r.m3.imAllSiblingMail.body.why, 'restricted');

    // IM restriction: buddies only
    assert.equal(r.m3.imBuddiesStranger.status, 409);
    assert.equal(r.m3.imBuddiesStranger.body.why, 'restricted');
    assert.equal(r.m3.imBuddiesFriend.status, 200);
    assert.equal(r.m3.imBuddiesFriend.body.status, 'sent');

    // Live Help-only silence does not block mail or Community boards
    assert.equal(r.m3.helpOnlyMail.status, 200);
    assert.equal(r.m3.helpOnlyCommunity, null);

    // Chat silence blocks both mail and Community boards (including sibling alt characters)
    assert.equal(r.m3.chatSilenceMail.status, 409);
    assert.equal(r.m3.chatSilenceMail.body.why, 'silenced');
    assert.equal(r.m3.chatSilenceCommunity, 'groddle_community_banned');
    assert.equal(r.m3.chatSilenceSiblingCommunity, 'groddle_community_banned');
  });

  it('M7: MultiplayerSave::write sanitizes forged Testers Lab state per TesterLab::tierOf', () => {
    assert.equal(r.m7.tier0Status, 200);
    assert.deepEqual(r.m7.tier0Lab, { unlockedTier: 0, stylesUnlocked: false, wallJumpLab: false, keepsakes: [] });
    assert.deepEqual(r.m7.tier0Inv, { cherry: 2 });

    assert.equal(r.m7.tier3Status, 200);
    assert.deepEqual(r.m7.tier3Lab, { unlockedTier: 3, stylesUnlocked: true, wallJumpLab: false, keepsakes: ['artifact_roll_of_blueprints', 'artifact_goggles', 'gameserver'] });
    assert.deepEqual(r.m7.tier3Inv, { cherry: 2, artifact_roll_of_blueprints: 1, artifact_goggles: 1, gameserver: 1 });
  });

  it('H6: AdminConsole::banLogin revokes all sibling session tokens while leaving other users live', () => {
    assert.deepEqual(r.h6.beforeLive, { u10: true, u11: true, u20: true });
    assert.equal(r.h6.bannedLogin, 10);
    assert.deepEqual(r.h6.afterLive, { u10: false, u11: false, u20: true });
  });

  it('H6: central ban guard blocks mutating SignedIn routes with 403 groddle_banned and exempts logout and tickets', () => {
    for (const key of ['bannedPostBuddy', 'bannedSiblingPutAccess', 'bannedPostMail', 'bannedDeleteBuddy', 'bannedPostCommunity']) {
      assert.equal(r.h6[key].status, 403, `${key} must return 403`);
      assert.equal(r.h6[key].body.code, 'groddle_banned', `${key} must return groddle_banned`);
    }

    assert.equal(r.h6.bannedGetBuddies, 200);
    assert.equal(r.h6.bannedLogout.status, 200);
    assert.equal(r.h6.bannedLogout.body.signedIn, false);
    assert.equal(r.h6.bannedTicket.status, 201);
    assert.equal(r.h6.bannedFeedback.status, 201);
    assert.equal(r.h6.unbannedPostBuddy, 201);

    assert.equal(r.h6.anonPostBuddy.status, 401);
    assert.equal(r.h6.anonPostBuddy.body.code, 'rest_not_logged_in');
    assert.equal(r.h6.anonPostSession.status, 400);
    assert.equal(r.h6.anonPostSession.body.code, 'groddle_invalid');

    assert.equal(r.h6.guardInIndex, false, 'ban guard must not appear in REST index');
    assert.deepEqual(r.h6.ticketItemAllowed, ['GET'], 'ban guard must not widen Allow header');
  });
});
