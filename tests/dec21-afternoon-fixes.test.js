import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { WATERING_CANS, isSoakCan } from '../public/js/player-verbs-mp.js?v=679277c4';
import { filterText, hasBadWord } from '../public/js/word-filter.js?v=bbb92ee0';

const ROOT = join(import.meta.dirname, '..');

describe('Dec 21 afternoon fixes: Irrigator 9000 soak (R5) & assess word-filter exception', () => {
  it('allows both watering_can and irrigator_9000 to soak players (Glitch irrigator_9000.js:18,274)', () => {
    assert.deepEqual([...WATERING_CANS], ['watering_can', 'irrigator_9000']);
    assert.equal(isSoakCan('watering_can'), true);
    assert.equal(isSoakCan('irrigator_9000'), true);
    assert.equal(isSoakCan('hoe'), false);

    const feat = readFileSync(join(ROOT, 'public/js/features/player-verbs-mp-feature.js'), 'utf8');
    assert.match(feat, /WATERING_CANS\.some\(\(c\) => countItem\(engine\.inv, c\) > 0\)/);
    assert.match(feat, /if \(isSoakCan\(c\)\)/);
  });

  it('does not censor "assess" or its inflections in chat while still catching real profanity', () => {
    const line = 'I love it in game night when I can assess my house lighting for appropriate coverage of living spaces.';
    assert.equal(hasBadWord(line), false);
    assert.equal(filterText(line), line);
    for (const ok of ['assess', 'assessed', 'assesses', 'assessing', 'assessment', 'assessments', 'assessor']) {
      assert.equal(hasBadWord(ok), false, `${ok} should pass word filter`);
    }
    assert.equal(hasBadWord('asses'), true, 'still catches profanity');
  });
});
