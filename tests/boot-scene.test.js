/**
 * The loading screen, Watch it grow (Austin 2026-12-23): the logo's scene in a light and a dark look, a
 * tree that grows with the start, and the game there the moment it is full grown (js/boot-scene.js).
 * Run: node --test tests/boot-scene.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { BOOT_SIZES, BOOT_TREES, endBootScene, GROWN_CAP_MS, GROWN_MS, nextSize, treeOfDay, treePicture, treeSizeFor } from '../public/js/boot-scene.js?v=c2c2bd0d';
import { BOOT_STEPS } from '../public/js/boot-progress.js?v=2dff5c94';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, 'public', rel), 'utf8');
const PAGES = ['play/index.html', 'play/online/index.html'];

describe('the loading screen, Watch it grow', () => {
  it('every tree has its ten pictures', () => {
    for (const t of BOOT_TREES) for (let i = 1; i <= BOOT_SIZES; i += 1) assert.ok(existsSync(join(root, 'public', treePicture(t, i))), `${t} ${i}`);
  });

  it('a different tree each day, all six in turn', () => {
    const days = Array.from({ length: 6 }, (_, i) => treeOfDay(new Date(2026, 11, 29 + i, 23, 30)));
    assert.deepEqual([...days].sort(), [...BOOT_TREES].sort());
    assert.equal(treeOfDay(new Date(2026, 11, 23, 0, 5)), treeOfDay(new Date(2026, 11, 23, 23, 55)));
  });

  it('grows with the steps, never back, full grown at the last', () => {
    const sizes = BOOT_STEPS.map((s) => treeSizeFor(s));
    assert.deepEqual(sizes, [...sizes].sort((a, b) => a - b));
    assert.equal(sizes[0], 1);
    assert.equal(sizes.at(-1), BOOT_SIZES);
    assert.ok(treeSizeFor('code', 5000) <= treeSizeFor('screen'), 'the code step never outgrows the next');
  });

  it('a size at a time, or straight there when the pictures are slow', () => {
    assert.equal(nextSize(0, 5), 1);
    assert.equal(nextSize(2, 9, 50), 4, 'two at a time when the start is well ahead');
    assert.equal(nextSize(3, 5, 200), 4);
    assert.equal(nextSize(3, 9, 2000), 9);
    assert.equal(nextSize(9, 9), 0);
  });

  it('both play pages pick the look from the site\'s choice before anything draws', () => {
    for (const page of PAGES) {
      const html = read(page);
      const at = html.indexOf('<script id="boot-look">');
      assert.ok(at > 0 && at < html.indexOf('rel="stylesheet"'), page);
      assert.match(html, /id="boot-tree"/);
      const code = html.slice(html.indexOf('>', at) + 1, html.indexOf('</script>', at));
      const look = (saved, systemDark) => {
        let got = '';
        const w = { localStorage: { getItem: (k) => { assert.equal(k, 'groddle-theme'); if (saved === 'blocked') throw new Error('no'); return saved; } }, matchMedia: () => ({ matches: systemDark }) };
        vm.runInNewContext(code, { window: w, document: { documentElement: { setAttribute: (k, v) => { assert.equal(k, 'data-boot-look'); got = v; } } } });
        return got;
      };
      assert.equal(look('dark', false), 'dark');
      assert.equal(look('light', true), 'light');
      assert.equal(look('system', true), 'dark');
      assert.equal(look(null, false), 'light');
      assert.equal(look('blocked', true), 'dark');
    }
    assert.match(read('site/theme.js'), /const KEY = 'groddle-theme';/);
  });

  it('ready: the tree finishes, then the game is there at once; a screen back up to leave stays', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const loader = () => { const set = new Set(); return { hidden: false, dataset: {}, classList: { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) } }; };
    const a = loader();
    endBootScene(a); // no tree on this page: nothing to wait for
    assert.ok(a.hidden && !a.classList.contains('is-leaving'));
    const b = loader();
    b.dataset.leaving = '1';
    endBootScene(b);
    t.mock.timers.tick(GROWN_CAP_MS);
    assert.equal(b.hidden, false);
    assert.ok(GROWN_MS < GROWN_CAP_MS && GROWN_CAP_MS <= 600, 'the game never waits long for the tree');
    // Austin 2026-12-23: no transition into the game.
    const css = read('style.css');
    assert.match(css, /\.boot-loader\.is-leaving \{ pointer-events: none; \}/);
    assert.doesNotMatch(css, /boot-open|\.boot-loader \{ transition/);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.boot-orb[\s\S]*?\.boot-fly, \.boot-firefly \{ display: none; \}/);
  });

  it('the pictures never compete with the game: one at a time, low priority', () => {
    assert.match(read('js/boot-scene.js'), /img\.fetchPriority = 'low';/);
  });
});
