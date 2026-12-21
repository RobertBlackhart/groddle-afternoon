/**
 * I668 (Austin 2026-12-21): the crab's "Pick a tune" list marks each Musicblock this crab has heard
 * with "Heard". Not which came last, nor the best order: those stay the player's to work out.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../public/js/features/crabs-feature.js', import.meta.url), 'utf8');
const pick = src.slice(src.indexOf('function openPick('), src.indexOf('function answer('));

describe('I668 the tune list marks what this crab has heard', () => {
  it('reads this crab\'s own memory, as a plain yes or no', () => {
    assert.match(pick, /const heard = talk\.crab\.memory\?\.blocksPlayed \|\| \{\};/);
    assert.match(pick, /note: heard\[b\.classTsid\] \? CRAB_HEARD_LABEL : ''/);
  });
  it('the list keeps its pack order, so it gives nothing else away', () => {
    assert.match(pick, /const blocks = musicblocksInPack\(engine\.inv\);/);
    assert.doesNotMatch(pick, /sort\(/);
  });
  it('the mark is text, not markup', () => {
    assert.match(src, /note\.textContent = c\.note;/);
    assert.match(src, /const CRAB_HEARD_LABEL = 'Heard';/);
  });
});
