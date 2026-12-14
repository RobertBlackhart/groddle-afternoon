/**
 * #1299 (I478): search and category filter on a player's earned badges page
 * (/players/<name>/achievements/, groddle-afternoon-site src/PlayerPages.php + players/badges.js + style.css).
 *
 * Verifies:
 * - Pure PHP category keys/labels, server-side GET ?q=&cat= filtering, escaping, and overview vs tab HTML
 * - Client-side progressive enhancement (players/badges.js) in live Chromium on desktop (1280x800) and phone (390x844)
 *
 * Run: node --test tests/profile-badges-filter-1299.test.js
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { SITE_DIR, skipWithoutSite } from '../tools/repos.mjs';
import { HAS_PHP, PHP } from './php.js';

const root = join(import.meta.dirname, '..');
const engineDir = join(root, '..', '..', '..', 'Cove', 'Sites', 'groddle.localhost', 'public', 'minn');
const hasEngine = existsSync(join(engineDir, 'src', 'Minn', 'Autoloader.php'));
const skipPhp = skipWithoutSite || (!HAS_PHP ? 'no php' : !hasEngine ? 'no Minn engine checkout' : false);

let chromium = null;
try { await import('../tools/qa/playwright-env.mjs'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

const SAMPLE_BADGES = [
  ['piggy_nibbler', 'Piggy Nibbler', 'Nibbled 11 piggies.', 'animals'],
  ['tree_hugger', 'Tree Hugger', 'Petted 23 trees.', 'trees'],
  ['groddle_explorer', 'Groddle Explorer', 'Visited every street in Groddle.', 'exploring'],
  ['first_eleven_skills', 'Better Learner', 'Learned 11 skills.', 'player ability'],
  ['mystery_ribbon', 'Mystery Ribbon', 'Found something strange.', ''],
];

function runPhp(code) {
  const bootstrap = `
    define('ABSPATH', sys_get_temp_dir() . '/');
    define('MINN_ENGINE_DIR', ${JSON.stringify(engineDir)});
    require MINN_ENGINE_DIR . '/src/Minn/Autoloader.php';
    Minn\\Autoloader::register();
    foreach (['WordFilter', 'SaveShape', 'Characters', 'MultiplayerSave', 'Profiles', 'Buddies', 'StaticRoot', 'SiteNav', 'AssetKeys', 'PlayerPages'] as $c) {
      require_once ${JSON.stringify(SITE_DIR)} . "/src/{$c}.php";
    }
    use Groddle\\Minn\\PlayerPages;
    ${code}
  `;
  return JSON.parse(execFileSync(PHP, ['-r', bootstrap]).toString());
}

describe('#1299 profile earned badges search & category filter (PHP)', { skip: skipPhp }, () => {
  it('filters badges by query and category, lists only earned categories sorted alphabetically, and escapes markup', () => {
    const out = runPhp(`
      $badges = ${JSON.stringify(SAMPLE_BADGES)};
      $who = ['base' => '/players/ada/', 'badges' => $badges];
      echo json_encode([
        'all' => PlayerPages::badgeFilter($badges, '', ''),
        'catAnimals' => PlayerPages::badgeFilter($badges, '', 'animals'),
        'catAbility' => PlayerPages::badgeFilter($badges, '', 'player ability'),
        'catOther' => PlayerPages::badgeFilter($badges, '', '__other'),
        'catUnknown' => PlayerPages::badgeFilter($badges, '', 'nonexistent'),
        'queryMulti' => PlayerPages::badgeFilter($badges, 'street groddle', ''),
        'queryCatWord' => PlayerPages::badgeFilter($badges, 'ability', ''),
        'queryMiss' => PlayerPages::badgeFilter($badges, 'dragonfruit', ''),
        'overviewHtml' => PlayerPages::badgesSection($who, 8),
        'tabHtml' => PlayerPages::badgesSection($who, null),
        'tabFilteredHtml' => PlayerPages::badgesSection($who, null, 'pig', 'animals'),
        'tabEmptyHtml' => PlayerPages::badgesSection($who, null, '<script>alert(1)</script>', ''),
      ]);
    `);

    assert.equal(out.all.count, 5);
    assert.deepEqual(
      out.all.categories.map((c) => `${c.key}:${c.label}:${c.count}`),
      [
        'animals:Animals:1',
        'exploring:Exploring:1',
        '__other:Other:1',
        'player ability:Player Ability:1',
        'trees:Trees:1',
      ],
    );
    assert.equal(out.catAnimals.count, 1);
    assert.deepEqual(out.catAnimals.matched, [true, false, false, false, false]);
    assert.equal(out.catAbility.count, 1);
    assert.deepEqual(out.catAbility.matched, [false, false, false, true, false]);
    assert.equal(out.catOther.count, 1);
    assert.deepEqual(out.catOther.matched, [false, false, false, false, true]);
    assert.equal(out.catUnknown.category, '');
    assert.equal(out.catUnknown.count, 5);
    assert.equal(out.queryMulti.count, 1);
    assert.deepEqual(out.queryMulti.matched, [false, false, true, false, false]);
    assert.equal(out.queryCatWord.count, 1);
    assert.deepEqual(out.queryCatWord.matched, [false, false, false, true, false]);
    assert.equal(out.queryMiss.count, 0);

    // Overview keeps the compact 8-badge grid with no filter toolbar.
    assert.doesNotMatch(out.overviewHtml, /data-profile-badges-tools/);
    assert.doesNotMatch(out.overviewHtml, /profile-badge-tag/);

    // Achievements tab renders toolbar, category pills, and server-side pre-filtering.
    assert.match(out.tabHtml, /data-profile-badges-tools/);
    assert.match(out.tabHtml, /All categories \(5\)/);
    assert.match(out.tabHtml, /value="player ability">Player Ability \(1\)/);
    assert.match(out.tabHtml, /value="__other">Other \(1\)/);
    assert.match(out.tabHtml, /<span class="profile-badge-tag">Animals<\/span>/);
    assert.match(out.tabHtml, /data-profile-badges-status="" aria-live="polite" hidden/);
    assert.match(out.tabHtml, /data-profile-badges-empty="" hidden/);

    assert.match(out.tabFilteredHtml, /Showing 1 of 5 badges/);
    assert.match(out.tabFilteredHtml, /value="animals" selected/);
    assert.match(out.tabFilteredHtml, /data-badge-cat="trees"[^>]* hidden>/);
    assert.doesNotMatch(out.tabFilteredHtml, /data-badge-cat="animals"[^>]* hidden>/);

    // XSS in query parameter is escaped and empty message is visible.
    assert.doesNotMatch(out.tabEmptyHtml, /<script>alert/);
    assert.match(out.tabEmptyHtml, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.match(out.tabEmptyHtml, /data-profile-badges-empty="">/);
  });

  it('PlayerPages.php wires BADGES_JS via AssetKeys::url and passes ?q= and ?cat=', () => {
    const php = readFileSync(join(SITE_DIR, 'src/PlayerPages.php'), 'utf8');
    assert.match(php, /public const BADGES_JS = '\/wp-content\/themes\/groddle\/players\/badges\.js';/);
    assert.match(php, /AssetKeys::url\(self::BADGES_JS, dirname\(__DIR__\), 'players\/badges\.js'\)/);
    assert.match(php, /\$request->query\('q'\)/);
    assert.match(php, /\$request->query\('cat'\)/);
  });
});

describe('#1299 live Chromium interaction (players/badges.js + style.css)', { skip: (skipPhp || !chromium) && 'needs php + playwright' }, () => {
  it('filters in place by search and category, syncs URL, resets cleanly, and fits desktop and phone', { timeout: 90_000 }, async () => {
    const htmlSection = runPhp(`
      $who = ['base' => '/players/ada/', 'badges' => ${JSON.stringify(SAMPLE_BADGES)}];
      echo json_encode(PlayerPages::badgesSection($who, null));
    `);
    const siteCss = readFileSync(join(SITE_DIR, 'style.css'), 'utf8');
    const restCss = readFileSync(join(root, 'public/restoration/restoration.css'), 'utf8');
    const badgesJs = readFileSync(join(SITE_DIR, 'players/badges.js'), 'utf8');
    const pageHtml = `<!DOCTYPE html><html lang="en-US"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><link rel="stylesheet" href="/restoration.css" /><link rel="stylesheet" href="/style.css" /></head><body class="notes players-page"><main class="band profile profile-page-achievements"><div class="wrap">${htmlSection}</div></main><script src="/badges.js" defer></script></body></html>`;

    const srv = createServer((req, res) => {
      const path = new URL(req.url, 'http://127.0.0.1').pathname;
      if (path === '/style.css') { res.writeHead(200, { 'Content-Type': 'text/css' }); res.end(siteCss); return; }
      if (path === '/restoration.css') { res.writeHead(200, { 'Content-Type': 'text/css' }); res.end(restCss); return; }
      if (path === '/badges.js') { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(badgesJs); return; }
      if (path.startsWith('/assets/badges/')) { res.writeHead(200, { 'Content-Type': 'image/svg+xml' }); res.end('<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72"></svg>'); return; }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(pageHtml);
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;

    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { browser, close } = await openBrowser({ label: 'profile-badges-1299', waitMs: 60_000 });
    try {
      for (const vp of [{ width: 1280, height: 800, name: 'desktop' }, { width: 390, height: 844, name: 'phone' }]) {
        const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(`http://127.0.0.1:${port}/players/ada/achievements/`, { waitUntil: 'networkidle' });

        const visibleCount = () => page.evaluate(() => [...document.querySelectorAll('[data-profile-badges-list] li')].filter((el) => getComputedStyle(el).display !== 'none').length);
        assert.equal(await page.evaluate(() => document.documentElement.classList.contains('profile-badges-js')), true, vp.name);
        assert.equal(await page.locator('.profile-badge-apply').isVisible(), false, `${vp.name}: Show button hidden with JS`);
        assert.equal(await visibleCount(), 5, vp.name);

        // Search by description word.
        await page.locator('input[name="q"]').fill('piggies');
        assert.equal(await visibleCount(), 1, `${vp.name}: search filters to 1`);
        assert.equal(await page.locator('[data-profile-badges-status]').textContent(), 'Showing 1 of 5 badges');
        assert.match(page.url(), /\?q=piggies$/);

        // Combine with a non-matching category -> 0 results + empty message.
        await page.locator('select[name="cat"]').selectOption('trees');
        assert.equal(await visibleCount(), 0, `${vp.name}: mismatched category yields 0`);
        assert.equal(await page.locator('[data-profile-badges-empty]').isVisible(), true);
        assert.match(page.url(), /\?q=piggies&cat=trees$/);

        // Reset restores all 5 badges and cleans URL.
        await page.locator('[data-profile-badges-reset]').click();
        assert.equal(await visibleCount(), 5, `${vp.name}: reset restores all 5`);
        assert.equal(await page.locator('[data-profile-badges-empty]').isVisible(), false);
        assert.equal(await page.locator('[data-profile-badges-status]').isVisible(), false);
        assert.doesNotMatch(page.url(), /\?/);

        // Filter by category only (including uncategorised __other).
        await page.locator('select[name="cat"]').selectOption('__other');
        assert.equal(await visibleCount(), 1, `${vp.name}: Other category shows 1`);
        assert.match(page.url(), /\?cat=__other$/);

        // No horizontal overflow on desktop or phone.
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(overflow <= 1, `${vp.name} overflow ${overflow}px`);
        assert.deepEqual(errors, []);
        await ctx.close();
      }
    } finally {
      await close();
      await new Promise((r) => srv.close(r));
    }
  });
});
