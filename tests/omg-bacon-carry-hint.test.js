/**
 * 2026-12-18 (live chat): OMG, Bacon! counts a Hog-tied Piggy only when it is carried in the pack
 * and your own avatar is in the Snap (js/snap-subjects.js, R64: a Hog-tied Piggy cannot be dropped,
 * as hogtied_piggy.js hid Drop), but the quest step and the greyed Drop said nothing of it.
 * Glitch's omg_bacon.js had no requirements, so the carry rule is ours, and the words now say it.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { analyzeSnapSubjects } from '../public/js/snap-subjects.js?v=e4cc9d06';
import { HERDKEEPING } from '../public/js/animal-husbandry.js?v=f21759ef';

const quests = JSON.parse(readFileSync(new URL('../public/assets/content/quests.json', import.meta.url), 'utf8'));
const CAM = { x: 0, y: 0, w: 1000, h: 600 };
const ent = (classId, x, extra = {}) => ({ classId, x, y: 500, w: 60, h: 60, ...extra });
const scene = (player) => analyzeSnapSubjects({
  cam: CAM,
  player,
  interactables: [ent('npc_piggy', 300), ent('dropped_item', 400, { state: { classTsid: 'piglet' } })],
  inv: { hogtied_piggy: 1 },
});

describe('OMG, Bacon! carry rule', () => {
  it('a carried Hog-tied Piggy counts with you in the Snap beside a Piggy and a dropped Piglet', () => {
    assert.ok(scene({ x: 500, y: 500 }).events.includes('snap:omg_bacon'));
  });

  it('it does not count with you out of the Snap', () => {
    assert.ok(!scene({ x: 5000, y: 500 }).events.includes('snap:omg_bacon'));
  });

  const step = quests.omg_bacon.requirements.map((r) => r.desc).join(' ');

  it('the quest step says you can carry it and be in the photo yourself', () => {
    assert.match(step, /Snap a Piggy, a Hog-Tied Piggy, and a Piglet in one photo/);
    assert.match(step, /carry the Hog-Tied Piggy/i);
    assert.match(step, /you are in the photo/i);
  });

  it('the greyed Drop names the quest and the carry rule', () => {
    assert.match(HERDKEEPING.useRelease, /^Use Release to set the Piggy down\./);
    assert.match(HERDKEEPING.useRelease, /OMG, Bacon!/);
    assert.match(HERDKEEPING.useRelease, /carry it and be in the photo yourself/);
  });

  it('plain words: no em or en dashes, and no Storage Display Box promise', () => {
    for (const said of [step, HERDKEEPING.useRelease]) {
      assert.doesNotMatch(said, /[–—]/);
      assert.doesNotMatch(said, /Display Box|Storage/i);
    }
  });
});
