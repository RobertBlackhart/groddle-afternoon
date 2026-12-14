/**
 * Report #1317 (G174): the 10 Encyclopedia world-node icons whose SWFs stack all
 * maturity/variant/care clips on root frame 1 without ActionScript (6 living trants,
 * wood_tree, wood_tree_enchanted, paper_tree, dirt_pile) must each render a single
 * full-grown / fruited / blooming / full-mound stage instead of raw root frame 1.
 * Run: node --test tests/encyclopedia-trant-icons-1317.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageSize } from '../tools/image-size.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUB = join(ROOT, 'public');
const ICONS = join(PUB, 'assets/sprites/icons');
const PAGE_ART_ICONS = join(PUB, 'assets/page-art/sprites/icons');

const TRANTS = {
  trant_bean: { sprite: 29, frame: 10, still: 'public/assets/sprites/trants/frames/trant_bean_m10@3x.webp' },
  trant_bubble: { sprite: 190, frame: 10, still: 'public/assets/sprites/trants/frames/trant_bubble_m10@3x.webp' },
  trant_egg: { sprite: 22, frame: 10, still: 'public/assets/sprites/trants/frames/trant_egg_m10@3x.webp' },
  trant_fruit: { sprite: 71, frame: 1, still: 'public/assets/sprites/trants/frames/trant_fruit_m10@3x.webp' },
  trant_gas: { sprite: 377, frame: 1, still: 'public/assets/sprites/trants/frames/trant_gas_m10@3x.webp' },
  trant_spice: { sprite: 185, frame: 1, still: 'public/assets/sprites/trants/frames/trant_spice_m10@3x.webp' },
};

const SPRITE_NODES = {
  wood_tree: { sprite: 14, frame: 6 },
  wood_tree_enchanted: { sprite: 26, frame: 6 },
  paper_tree: { sprite: 101, frame: 22 },
  dirt_pile: { sprite: 23, frame: 11 },
};

const ALL_TEN = [...Object.keys(TRANTS), ...Object.keys(SPRITE_NODES)];
const LIVE_PAGES = ALL_TEN.filter((id) => id !== 'wood_tree_enchanted');

const iconPlan = JSON.parse(readFileSync(join(ROOT, 'tools/icon-hires/plan.json'), 'utf8'));
const pageArtPlan = JSON.parse(readFileSync(join(ROOT, 'tools/page-art/plan.json'), 'utf8'));

function webpSize(file) {
  const s = imageSize(readFileSync(file));
  assert.equal(s?.format, 'webp', `${file} must be a valid WebP`);
  return { w: s.w, h: s.h };
}

describe('Report #1317: Encyclopedia world-node icons render clean single stages', () => {
  it('tools/icon-hires/plan.json no longer exports raw root frame 1 for any of the 10 items', () => {
    for (const [id, want] of Object.entries(TRANTS)) {
      const entry = iconPlan[id];
      assert.ok(entry, `${id} missing from tools/icon-hires/plan.json`);
      assert.equal(entry.sprite, want.sprite, `${id} sprite`);
      assert.equal(entry.frame, want.frame, `${id} frame`);
      assert.equal(entry.still, want.still, `${id} still`);
      assert.ok(existsSync(join(ROOT, entry.still)), `${id} still file exists: ${entry.still}`);
      assert.equal(entry.seed, true, `${id} seed`);
    }
    for (const [id, want] of Object.entries(SPRITE_NODES)) {
      const entry = iconPlan[id];
      assert.ok(entry, `${id} missing from tools/icon-hires/plan.json`);
      assert.equal(entry.sprite, want.sprite, `${id} sprite`);
      assert.equal(entry.frame, want.frame, `${id} frame`);
      assert.ok(entry.frame > 1, `${id} must target a non-frame-1 grown/full stage`);
      assert.equal(entry.seed, true, `${id} seed`);
    }
  });

  it('tools/page-art/plan.json targets full-grown wood_tree and wood_tree_enchanted sprites (not root frame 1)', () => {
    for (const [id, want] of [['wood_tree', SPRITE_NODES.wood_tree], ['wood_tree_enchanted', SPRITE_NODES.wood_tree_enchanted]]) {
      const key = `assets/sprites/icons/${id}.webp`;
      const row = pageArtPlan[key];
      assert.ok(row, `${key} in tools/page-art/plan.json`);
      assert.equal(row.sprite, want.sprite, `${id} page-art sprite`);
      assert.equal(row.frame, want.frame, `${id} page-art frame`);
      assert.ok(!existsSync(join(PAGE_ART_ICONS, `${id}@6x.webp`)), `stale stump ${id}@6x.webp removed`);
      const art4 = join(PAGE_ART_ICONS, `${id}@4x.webp`);
      assert.ok(existsSync(art4), `${id}@4x.webp exists`);
      const one = webpSize(join(ICONS, `${id}.webp`));
      const four = webpSize(art4);
      assert.deepEqual(four, { w: one.w * 4, h: one.h * 4 }, `${id}@4x matches 4x of 1x`);
    }
  });

  it('all 10 icons exist as valid 1x and exact-3x WebPs with non-stump / non-empty-ring proportions', () => {
    for (const id of ALL_TEN) {
      const one = webpSize(join(ICONS, `${id}.webp`));
      const three = webpSize(join(ICONS, `${id}@3x.webp`));
      assert.ok(one.w > 0 && one.h > 0, `${id} 1x non-empty`);
      assert.ok(Math.max(one.w, one.h) <= 160, `${id} 1x within SEED_MAX`);
      assert.deepEqual(three, { w: one.w * 3, h: one.h * 3 }, `${id} @3x is 3x of 1x`);
    }
    // Regression guards against the old stacked/stump/empty-ring dimensions:
    assert.ok(webpSize(join(ICONS, 'dirt_pile.webp')).h >= 50, 'dirt_pile is full mound (not 31px empty ring)');
    assert.ok(webpSize(join(ICONS, 'wood_tree.webp')).h >= 120, 'wood_tree is full-grown tree (not 70px stump)');
    assert.ok(webpSize(join(ICONS, 'wood_tree_enchanted.webp')).h >= 120, 'wood_tree_enchanted is full-grown tree (not 70px stump)');
    assert.ok(webpSize(join(ICONS, 'paper_tree.webp')).w >= 150, 'paper_tree is full blooming canopy');
    assert.ok(webpSize(join(ICONS, 'trant_egg.webp')).w >= 150, 'trant_egg is wide mature egg plant (not 90px stacked stalk)');
  });

  it('all 9 live Encyclopedia item pages reference the rebuilt icons with matching srcset widths', () => {
    for (const id of LIVE_PAGES) {
      const html = readFileSync(join(PUB, 'encyclopedia/items', id, 'index.html'), 'utf8');
      const one = webpSize(join(ICONS, `${id}.webp`));
      assert.match(html, new RegExp(`assets/sprites/icons/${id}\\.webp\\?v=[0-9a-f]{8} ${one.w}w`), `${id} 1x srcset width`);
      assert.match(html, new RegExp(`assets/sprites/icons/${id}@3x\\.webp\\?v=[0-9a-f]{8} ${one.w * 3}w`), `${id} 3x srcset width`);
    }
    const woodHtml = readFileSync(join(PUB, 'encyclopedia/items/wood_tree/index.html'), 'utf8');
    assert.match(woodHtml, /assets\/page-art\/sprites\/icons\/wood_tree@4x\.webp\?v=[0-9a-f]{8} 348w/);
    assert.doesNotMatch(woodHtml, /wood_tree@6x\.webp/);
  });
});
