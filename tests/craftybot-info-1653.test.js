/**
 * #1653 (The Catface): a recipe's Info button in Craftybot's details, as the Make window has, so you can see
 * what you are about to make (its energy, its uses) before queueing it. game.js opens any [data-item-info-open].
 * Checked in Chrome (craftybotdemo=bot, autoplay into Apple's details): the button shows, and Get Info opens
 * over the Craftybot window.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'public/js/features/craftybot-feature.js'), 'utf8');
const game = readFileSync(join(root, 'public/game.js'), 'utf8');

describe('#1653 Craftybot recipe Info', () => {
  it('draws the shared Info button in the head, hidden until a recipe\'s details', () => {
    assert.match(src, /class="item-info-btn item-info-btn-icon cb-info" data-cb-info data-item-info-open=""/);
    assert.match(src, /info\.hidden = panelState\.view !== 'details' \|\| Boolean\(panelState\.confirm\) \|\| !panelState\.item;/);
    assert.match(src, /info\.dataset\.itemInfoOpen = info\.hidden \? '' : panelState\.item;/);
    assert.match(src, /\.cb-head \.cb-info\[hidden\]\{display:none\}/, 'the button\'s inline-flex never beats hidden');
  });
  it('game.js opens Get Info for it', () => {
    assert.match(game, /const btn = e\.target\?\.closest\?\.\('\[data-item-info-open\]'\);/);
  });
});
