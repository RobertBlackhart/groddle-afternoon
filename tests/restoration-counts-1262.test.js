// #1262: the counts players read were typed or took the wrong number. The home page's "skills to learn"
// showed counts.live (106, the skills whose every effect works) where the skills page lists every skill
// but the ones kept for later as learnable (111 of 112); the restoration checklist typed "All 105 skills",
// "Over 1,400" streets, "All 92" conversations and "All 27" Musicblock tunes. Each count now comes from its data.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { landingStats, landingBars, learnableSkills } from '../public/landing/stats.js?v=401edd86';
import { CHECKLIST, CHECKLIST_COUNTS } from '../tools/restoration/checklist.mjs';

const root = join(import.meta.dirname, '..');
const data = JSON.parse(readFileSync(join(root, 'public/restoration/data.json'), 'utf8'));

describe('#1262 the home page counts every skill a player can learn', () => {
  it('skills to learn = the total less those kept for later, and its bar is that share', () => {
    const { total, counts } = data.skills;
    const learnable = total - (counts.later || 0);
    assert.equal(learnableSkills(data.skills), learnable);
    assert.equal(landingStats(data).skills, learnable.toLocaleString('en-US'));
    assert.equal(landingBars(data).skills, `${Math.round((learnable / total) * 1000) / 10}%`);
    assert.notEqual(landingStats(data).skills, String(counts.live), 'not only the skills whose every effect works');
  });
  it('the same number as the checklist says', () => {
    assert.equal(learnableSkills(data.skills), CHECKLIST_COUNTS.skills);
  });
});

// Each count a blurb says that has a data source: the words it follows in a sentence.
const COUNTED = {
  streets: /\b\d[\d,]*\s+(archived\s+)?streets\b/i,
  skills: /\b\d[\d,]*\s+skills\b/i,
  conversations: /\b\d[\d,]*\s+(of\s+their\s+)?conversations\b/i,
  musicblocks: /\b\d[\d,]*\s+(recovered\s+)?Musicblock\s+tunes\b/i,
};

describe('#1262 the restoration checklist types no count that has a data source', () => {
  it('every count with a data source has its words here', () => {
    assert.deepEqual(Object.keys(COUNTED).sort(), Object.keys(CHECKLIST_COUNTS).sort());
  });
  it('no sentence in checklist.mjs types one of them', () => {
    const src = readFileSync(join(root, 'tools/restoration/checklist.mjs'), 'utf8');
    const body = src.slice(src.indexOf('export const CHECKLIST = '));
    const typed = [];
    for (const [key, re] of Object.entries(COUNTED)) {
      for (const [n, line] of body.split('\n').entries()) if (re.test(line)) typed.push(`${key}: ${line.match(re)[0]} (CHECKLIST line ${n + 1})`);
    }
    assert.deepEqual(typed, [], 'build the number from CHECKLIST_COUNTS');
  });
  it('the blurbs say the numbers the data has', () => {
    const blurb = (id) => CHECKLIST.find((c) => c.id === id).blurb;
    const fmt = (n) => n.toLocaleString('en-US');
    assert.match(blurb('streets'), new RegExp(`All ${fmt(CHECKLIST_COUNTS.streets)} archived streets`));
    assert.equal(CHECKLIST_COUNTS.streets, data.streets.imported);
    assert.match(blurb('skills'), new RegExp(`All ${CHECKLIST_COUNTS.skills} skills to learn`));
    assert.match(blurb('conversations'), new RegExp(`All ${CHECKLIST_COUNTS.conversations} of their conversations`));
    assert.match(blurb('collectibles'), new RegExp(`All ${CHECKLIST_COUNTS.musicblocks} recovered Musicblock tunes`));
  });
});
