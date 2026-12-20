<?php
/**
 * Moderation Phase 1 behavioral safety audit & temp bans (tests/moderation-audit.test.js):
 * exercises PlayerNet (salted /24 subnet hashing, no raw IP), ChatHistory::store('knock'),
 * ChatHistory::imPairCounts / imPlayerPairCounts (content-free metadata only), PlayerAudit
 * (overview, scoreSignals, detail, saveReview), and AdminConsole temporary bans (expires_at)
 * against a throwaway MariaDB database built from groddle-afternoon-site/minn.json.
 *
 *   php tests/fixtures/moderation-audit/moderation-audit.php <engine public/minn> <groddle-afternoon-site> <host> <user> <pass>
 */

declare(strict_types=1);

[, $engine, $extension, $host, $user, $pass] = $argv;
define('ABSPATH', sys_get_temp_dir() . '/');
define('MINN_ENGINE_DIR', $engine);
define('GRODDLE_REALTIME_SECRET', str_repeat('k', 48));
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
use Groddle\Minn\Buddies;
use Groddle\Minn\Characters;
use Groddle\Minn\ChatHistory;
use Groddle\Minn\ModReports;
use Groddle\Minn\Moderation;
use Groddle\Minn\MultiplayerSave;
use Groddle\Minn\Neighbours;
use Groddle\Minn\PlayTime;
use Groddle\Minn\PlayerAudit;
use Groddle\Minn\PlayerNet;
use Minn\Auth\Capabilities;
use Minn\Content\Reader;
use Minn\Content\Site;
use Minn\Db;
use Minn\Extension\Seams;
use Minn\Http\Method;
use Minn\Http\Request;
use Minn\Runtime\DbDelta;

const PREFIX = 'wp_';

function connect(string $host, string $user, string $pass, ?string $db = null): mysqli
{
    $m = new mysqli($host, $user, $pass, $db ?? '');
    $m->set_charset('utf8mb4');
    return $m;
}

$name = 'test_groddle_modaudit_' . bin2hex(random_bytes(4));
$root = connect($host, $user, $pass);
$root->query("CREATE DATABASE `{$name}`");
$out = ['db' => $name];

try {
    $conn = connect($host, $user, $pass, $name);
    $conn->query('CREATE TABLE ' . PREFIX . "options (option_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, option_name varchar(191) NOT NULL DEFAULT '', option_value longtext NOT NULL, autoload varchar(20) NOT NULL DEFAULT 'yes', PRIMARY KEY (option_id), UNIQUE KEY option_name (option_name)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $conn->query('CREATE TABLE ' . PREFIX . 'usermeta (umeta_id bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_id bigint(20) unsigned NOT NULL DEFAULT 0, meta_key varchar(255) DEFAULT NULL, meta_value longtext, PRIMARY KEY (umeta_id), KEY user_id (user_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    $conn->query('CREATE TABLE ' . PREFIX . "users (ID bigint(20) unsigned NOT NULL AUTO_INCREMENT, user_login varchar(60) NOT NULL DEFAULT '', user_pass varchar(255) NOT NULL DEFAULT '', user_nicename varchar(50) NOT NULL DEFAULT '', user_email varchar(100) NOT NULL DEFAULT '', user_url varchar(100) NOT NULL DEFAULT '', user_registered datetime NOT NULL, user_activation_key varchar(255) NOT NULL DEFAULT '', user_status int(11) NOT NULL DEFAULT 0, display_name varchar(250) NOT NULL DEFAULT '', PRIMARY KEY (ID)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    $db = new Db($conn, PREFIX);
    $site = new Site($db);
    $site->setOption('home', 'https://groddle.test');

    $statements = [];
    foreach (json_decode((string) file_get_contents($extension . '/minn.json'), true)['tables'] as $tn => $lines) {
        $statements[PREFIX . $tn] = 'CREATE TABLE IF NOT EXISTS ' . PREFIX . $tn . " (\n" . implode(",\n", array_map(static fn (string $l): string => '  ' . trim($l), $lines)) . "\n) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_520_ci";
    }
    (new DbDelta($db))->apply($statements, true);

    $now = time();
    $nowMs = $now * 1000;
    $at = static fn (int $t): string => gmdate('Y-m-d H:i:s', $t);
    $save = static fn (int $lvl): string => (string) json_encode(['kind' => 'groddle-multiplayer', 'format' => 1, 'entries' => ['playerState' => json_encode(['level' => $lvl])]]);

    // Players:
    // 10 = Ada (established clean player, level 15, 20h played, household IP 203.0.113.10)
    // 11 = Bo  (same household as Ada: 203.0.113.55, holds Ada's house key — must NOT count as stranger key)
    // 12 = Cy  (external player: 198.51.100.77, new account, low playtime, pushes past door limits, one-sided IMs, holds external stranger key, blocked by Ada)
    // 13 = Di  (external player: 192.0.2.20, target of Cy's IMs & knocks)
    $players = [
        10 => ['name' => 'Zz Ada', 'ageDays' => 60, 'level' => 15, 'playSec' => 72000],
        11 => ['name' => 'Zz Bo', 'ageDays' => 50, 'level' => 12, 'playSec' => 40000],
        12 => ['name' => 'Zz Cy', 'ageDays' => 2, 'level' => 2, 'playSec' => 600],
        13 => ['name' => 'Zz Di', 'ageDays' => 40, 'level' => 10, 'playSec' => 30000],
    ];
    foreach ($players as $id => $p) {
        $db->execute('INSERT INTO ' . $db->table('users') . ' (ID, user_login, user_pass, user_email, user_registered, display_name) VALUES (?, ?, ?, ?, ?, ?)', [$id, "player-{$id}", '$P$none', "p{$id}@groddle.test", $at($now - $p['ageDays'] * 86400), $p['name']]);
        $db->execute('INSERT INTO ' . $db->table(Characters::TABLE) . ' (user_id, name, name_key, created_at) VALUES (?, ?, ?, ?)', [$id, $p['name'], strtolower($p['name']), $at($now - $p['ageDays'] * 86400)]);
        $db->execute('INSERT INTO ' . $db->table(MultiplayerSave::TABLE) . ' (user_id, data, version, updated_at, level) VALUES (?, ?, 10, ?, ?)', [$id, $save($p['level']), $at($now), $p['level']]);
        $db->execute('INSERT INTO ' . $db->table('usermeta') . ' (user_id, meta_key, meta_value) VALUES (?, ?, ?)', [$id, PlayTime::META, (string) $p['playSec']]);
    }

    // 1. Record network fingerprints (raw IPs must never appear in table)
    $caps = Capabilities::fromDb($db);
    $recNet = static function (int $uid, string $ip, string $region) use ($db, $site, $caps): void {
        $req = new Request(Method::Post, '/groddle/v1/realtime/ticket', [], ['cf-connecting-ip' => $ip, 'cf-ipcountry' => $region], [], '', true, 'groddle.test');
        $seams = new Seams($db, $site, $req, Reader::forUser($uid, $caps, '', 'tok-' . $uid));
        PlayerNet::record($seams, $uid, $uid, $req);
    };
    $recNet(10, '203.0.113.10', 'US');
    $recNet(11, '203.0.113.55', 'US');
    $recNet(12, '198.51.100.77', 'DE');
    $recNet(13, '192.0.2.20', 'CA');

    $netRows = $db->rows('SELECT user_id, subnet_hash, ip_hash, region FROM ' . $db->table(PlayerNet::TABLE) . ' ORDER BY user_id');
    $out['net'] = [
        'rows' => $netRows,
        'adaPeers' => PlayerNet::peersOf($db, 10, 10),
        'cyPeers' => PlayerNet::peersOf($db, 12, 12),
    ];

    // 2. Keys: Ada -> Bo (same household, should NOT flag stranger_keys) and Di -> Cy (external stranger!)
    Neighbours::grantKey($db, 10, 11, Neighbours::PLACE_HOUSE, true, $at($now - 3600));
    Neighbours::grantKey($db, 13, 12, Neighbours::PLACE_HOUSE, true, $at($now - 1800));

    // 3. IMs: Cy sends 18 IMs to Ada & Di with secret text that MUST NEVER leak into audit output
    $secretText = 'SECRET_IM_WORDS_MUST_NEVER_APPEAR_IN_AUDIT';
    $imLine = 1;
    for ($i = 0; $i < 10; $i++) {
        ChatHistory::store($db, ['k' => 'im', 'a' => 10, 'b' => 12, 'line' => $imLine++, 'from' => 12, 'text' => $secretText, 'at' => $nowMs - 60000 + $i * 1000]);
    }
    for ($i = 0; $i < 8; $i++) {
        ChatHistory::store($db, ['k' => 'im', 'a' => 12, 'b' => 13, 'line' => $imLine++, 'from' => 12, 'text' => $secretText, 'at' => $nowMs - 50000 + $i * 1000]);
    }
    // Ada chats in public global channel
    for ($i = 0; $i < 10; $i++) {
        ChatHistory::store($db, ['k' => 'line', 'lid' => 100 + $i, 'id' => 10, 'name' => 'Zz Ada', 'room' => 'global', 'text' => 'hello world', 'at' => $nowMs - 40000 + $i * 1000]);
    }

    // 4. Door knocks via ChatHistory::store('knock'): Cy knocks 7 times (3 hitting cooldown/locked/blocked)
    $knockEvents = [
        ['id' => 12, 'owner' => 10, 'place' => 'house', 'outcome' => 'sent'],
        ['id' => 12, 'owner' => 10, 'place' => 'house', 'outcome' => 'deny'],
        ['id' => 12, 'owner' => 10, 'place' => 'house', 'outcome' => 'cooldown'],
        ['id' => 12, 'owner' => 10, 'place' => 'house', 'outcome' => 'locked'],
        ['id' => 12, 'owner' => 10, 'place' => 'house', 'outcome' => 'blocked'],
        ['id' => 12, 'owner' => 13, 'place' => 'apartment', 'outcome' => 'sent'],
        ['id' => 12, 'owner' => 13, 'place' => 'apartment', 'outcome' => 'timeout'],
    ];
    $knocksStored = 0;
    foreach ($knockEvents as $idx => $ev) {
        $knocksStored += ChatHistory::store($db, ['k' => 'knock', 'at' => $nowMs - 30000 + $idx * 1000] + $ev);
    }
    $out['knocksStored'] = $knocksStored;

    // 5. Ada blocks Cy, and a knock_spam flag is open on Cy
    $db->execute('INSERT INTO ' . $db->table(Buddies::IGNORES) . ' (user_id, ignored_id, added_at) VALUES (?, ?, ?)', [10, 12, $at($now - 600)]);
    ModReports::flag($db, 12, 'knock_spam', 7, 3600);

    // 6. Run PlayerAudit::overview & PlayerAudit::detail
    $overview = PlayerAudit::overview($db, 14, 'all', '', 50);
    $cyDetail = PlayerAudit::detail($db, 12, 14);
    $adaDetail = PlayerAudit::detail($db, 10, 14);
    $out['overview'] = $overview;
    $out['cyDetail'] = $cyDetail;
    $out['adaDetail'] = $adaDetail;

    // 7. Save review (trusted / snooze / watch)
    $revWatch = PlayerAudit::saveReview($db, 12, 'watch', 'Keeping an eye on door knocking', 'austin', 0);
    $watchOnly = PlayerAudit::overview($db, 14, 'watch', '', 50);
    $revTrusted = PlayerAudit::saveReview($db, 12, 'trusted', 'Verified family member', 'austin', 0);
    $afterTrusted = PlayerAudit::overview($db, 14, 'unreviewed', '', 50);
    $out['review'] = [
        'watchSaved' => $revWatch,
        'watchCount' => count($watchOnly['players']),
        'trustedSaved' => $revTrusted,
        'unreviewedIdsAfterTrusted' => array_map(static fn (array $p): int => (int) $p['player']['id'], $afterTrusted['players']),
    ];

    // 8. Temp ban + expiry
    AdminConsole::banLogin($db, 12, 'Cooling off for 24h', 1, 24);
    $activeTempBan = AdminConsole::banned($db, 12);
    $activeLogins = AdminConsole::bannedLogins($db);
    $activeSqlMatch = (int) $db->value('SELECT COUNT(*) FROM ' . $db->table('users') . ' u WHERE u.ID = 12 AND ' . AdminConsole::bannedSql($db, 'u.ID'));
    // Backdate expires_at to 1 hour ago to verify auto-expiry
    $db->execute('UPDATE ' . $db->table(AdminConsole::BANS) . ' SET expires_at = ? WHERE user_id = ?', [$at($now - 3600), 12]);
    $expiredTempBan = AdminConsole::banned($db, 12);
    $expiredSqlMatch = (int) $db->value('SELECT COUNT(*) FROM ' . $db->table('users') . ' u WHERE u.ID = 12 AND ' . AdminConsole::bannedSql($db, 'u.ID'));
    $bannedLoginsAfterExpiry = AdminConsole::bannedLogins($db);

    // Permanent ban (hours = 0)
    AdminConsole::banLogin($db, 12, 'Permanent ban test', 1, 0);
    $permBan = AdminConsole::banned($db, 12);

    $out['bans'] = [
        'activeTemp' => $activeTempBan,
        'activeLogins' => $activeLogins,
        'activeSqlMatch' => $activeSqlMatch,
        'expired' => $expiredTempBan,
        'expiredSqlMatch' => $expiredSqlMatch,
        'loginsAfterExpiry' => $bannedLoginsAfterExpiry,
        'perm' => $permBan,
    ];

    // 9. Safety & Moderation Policy upgrades: IM/Group report snapshots with edit revisions,
    //    2-blocker threshold, and Safety Hold preservation against clearDeletedText()
    ChatHistory::store($db, ['k' => 'im_edit', 'a' => 10, 'b' => 12, 'line' => 1, 'prev' => $secretText, 'text' => 'edited innocent text', 'at' => $nowMs - 55000]);

    // Group chat line + edit revision for group 55
    ChatHistory::store($db, ['k' => 'line', 'lid' => 5501, 'id' => 12, 'name' => 'Zz Cy', 'room' => 'group:55', 'text' => 'original group threat', 'at' => $nowMs - 20000]);
    ChatHistory::store($db, ['k' => 'edit', 'lid' => 5501, 'prev' => 'original group threat', 'text' => 'edited group message', 'at' => $nowMs - 15000]);

    // Deleted public chat lines >30 days old: Cy (held) must be preserved, Bo (not held) must be cleared
    ChatHistory::store($db, ['k' => 'line', 'lid' => 5502, 'id' => 12, 'name' => 'Zz Cy', 'room' => 'global', 'text' => 'deleted bad chat evidence', 'at' => $nowMs - 40 * 86400 * 1000]);
    ChatHistory::markDeleted($db, 5502, 1, $nowMs - 35 * 86400 * 1000);
    ChatHistory::store($db, ['k' => 'line', 'lid' => 5503, 'id' => 11, 'name' => 'Zz Bo', 'room' => 'global', 'text' => 'deleted normal chat', 'at' => $nowMs - 40 * 86400 * 1000]);
    ChatHistory::markDeleted($db, 5503, 1, $nowMs - 35 * 86400 * 1000);

    $imSnap = ChatHistory::imReportSnapshot($db, 10, 12, 30);
    $grpSnap = ChatHistory::groupReportSnapshot($db, 55, 12, 30);
    $imEditedRow = null;
    foreach ($imSnap as $row) {
        if (($row['text'] ?? '') === 'edited innocent text') {
            $imEditedRow = $row;
            break;
        }
    }

    // Place Safety Hold on Cy (12) and verify clearDeletedText preserves Cy's deleted chat text while clearing Bo's when called with an explicit retention window
    $db->execute(
        'INSERT INTO ' . $db->table(Moderation::HOLDS) . ' (login_id, user_id, reason, placed_by, placed_at, released_by, released_at) VALUES (?, ?, ?, ?, ?, NULL, NULL)',
        [12, 12, 'Urgent safety preservation', 1, $at($now)]
    );
    $holdActive = Moderation::activeHold($db, 12);
    $heldIds = Moderation::heldUserIds($db);
    ChatHistory::clearDeletedText($db, $nowMs, 30);
    $cyDeletedText = (string) $db->value('SELECT text FROM ' . $db->table(ChatHistory::LINES) . ' WHERE lid = 5502');
    $boDeletedText = (string) $db->value('SELECT text FROM ' . $db->table(ChatHistory::LINES) . ' WHERE lid = 5503');

    // Second unique blocker (Di blocks Cy) -> triggers blocked_by_many at 2 blocks in 7 days
    $db->execute('INSERT INTO ' . $db->table(Buddies::IGNORES) . ' (user_id, ignored_id, added_at) VALUES (?, ?, ?)', [13, 12, $at($now - 300)]);
    ModReports::afterBlock($db, 12);
    $blockFlagCount = (int) $db->value('SELECT COUNT(*) FROM ' . $db->table(ModReports::TABLE) . " WHERE reported_id = 12 AND signal_name = 'blocked'");

    $out['safety'] = [
        'imSnapCount' => count($imSnap),
        'imLine1Revs' => $imEditedRow['revisions'] ?? [],
        'grpSnapCount' => count($grpSnap),
        'grpLineRevs' => $grpSnap[0]['revisions'] ?? [],
        'holdActive' => $holdActive,
        'heldIds' => $heldIds,
        'cyDeletedTextAfterClear' => $cyDeletedText,
        'boDeletedTextAfterClear' => $boDeletedText,
        'blockFlagCount' => $blockFlagCount,
    ];
} catch (Throwable $e) {
    $out['error'] = $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine();
} finally {
    $root->query("DROP DATABASE IF EXISTS `{$name}`");
    $out['dropped'] = true;
}

echo json_encode($out, JSON_UNESCAPED_SLASHES);
