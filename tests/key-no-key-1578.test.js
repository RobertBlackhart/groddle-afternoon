/**
 * #1578: a browser's autofill (a password manager filling a field) fires keyup and keydown Events with
 * no `key`; homes-feature's window keyup listener read `e.key.length` and threw on every one. Guarded
 * as game.js's own key listener is (`e.key?.length`), and the same read in builder/walk-mode.js and
 * combobox.js. Browser part: solo, homedemo=decorate, under 55 s. Run: node --test tests/key-no-key-1578.test.js
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');

let chromium = null;
try {
  ({ chromium } = await import('playwright'));
} catch {
  chromium = null;
}

describe('#1578: a key event with no key', () => {
  it('no listener reads e.key.length unguarded', () => {
    for (const f of ['public/js/features/homes-feature.js', 'public/js/builder/walk-mode.js', 'public/js/combobox.js']) {
      const src = readFileSync(join(root, f), 'utf8');
      assert.doesNotMatch(src, /\be\.key\.length\b/, f);
    }
  });

  it('a keyup and keydown with no key throw nothing in a home (Chrome)', { skip: !chromium && 'no playwright', timeout: 120_000 }, async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    const server = await startServer({ root: join(root, 'public') });
    const chrome = await openBrowser({ label: 'key-no-key-1578', waitMs: 60_000 });
    let errors = [];
    let hard;
    try {
      const ctx = await chrome.browser.newContext({ viewport: { width: 1280, height: 800 } });
      const run = (async () => {
        const page = await ctx.newPage();
        page.on('pageerror', (e) => errors.push(String(e.stack || e).split('\n').slice(0, 2).join(' | ')));
        await page.goto(`http://127.0.0.1:${server.address().port}/play/?autostart=1&questoffer=off&hstip=0&fresh=1&resetgame=1&homedemo=decorate&awardautoclose=1`);
        await page.waitForFunction(() => globalThis.groddleHomePieces?.mode() === 'decorate', null, { timeout: 40_000 });
        await page.waitForTimeout(500);
        errors = [];
        await page.evaluate(() => {
          for (const type of ['keydown', 'keyup']) {
            window.dispatchEvent(new Event(type));
            document.dispatchEvent(new Event(type));
          }
        });
        // Out of Decoration Mode too (the pan keys are held only there, the keyup listener runs always).
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        await page.evaluate(() => {
          window.dispatchEvent(new Event('keyup'));
          document.dispatchEvent(new Event('keyup'));
        });
        await page.waitForTimeout(300);
      })();
      await Promise.race([run, new Promise((_, no) => { hard = setTimeout(() => no(new Error('over 55 s')), 55_000); })]);
      await ctx.close().catch(() => {});
    } finally {
      clearTimeout(hard);
      await chrome.close();
      await server.stop?.();
    }
    assert.deepEqual(errors, []);
  });
});
