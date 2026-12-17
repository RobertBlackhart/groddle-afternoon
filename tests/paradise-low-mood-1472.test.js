/**
 * #1472: Ticket to Paradise low-mood UX trap (+0 iMG).
 *
 * When mood is below 10% (moodXpMultiplierFor(pc) === 0):
 *  1. confirmParadiseTicketActivation appends a clear low-mood warning to the confirmation text.
 *  2. applyParadiseReward (and Beam Me Down iMG quoins in puzzle-scenes-feature.js) format a
 *     zeroed positive iMG reward as "+0 iMG (low mood)" for floating text and activity notices.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  PARADISE_LOW_MOOD_WARNING,
  formatMoodXpReward,
  grantMoodXp,
  moodXpMultiplierFor,
  setMoodXpEnv,
} from '../public/js/mood-xp.js?v=ef83f02b';

const root = join(import.meta.dirname, '..');

beforeEach(() => {
  setMoodXpEnv({});
});

describe('#1472: Paradise low-mood warning and +0 iMG (low mood) formatting', () => {
  it('exposes the exact low-mood warning without em-dashes or en-dashes', () => {
    assert.equal(
      PARADISE_LOW_MOOD_WARNING,
      'Your mood is below 10%, so iMG quoins will give 0 iMG until you raise your mood.',
    );
    assert.doesNotMatch(PARADISE_LOW_MOOD_WARNING, /[—–]/);
  });

  it('formats +0 iMG (low mood) when mood < 10% zeroes a positive iMG reward', () => {
    const lowPc = { mood: 5, energyMax: 100, imagination: 100, xp: 100 };
    assert.equal(moodXpMultiplierFor(lowPc), 0);
    const actual = grantMoodXp(lowPc, 25);
    assert.equal(actual, 0);
    assert.equal(formatMoodXpReward(lowPc, 25, actual), '+0 iMG (low mood)');
    assert.equal(formatMoodXpReward(lowPc, 100, actual, { prefix: 'Qurazy! ' }), 'Qurazy! +0 iMG (low mood)');
  });

  it('does not add (low mood) when mood >= 10%, when Pleasant Equilibrium applies, or when base amount is 0', () => {
    const okPc = { mood: 50, energyMax: 100, imagination: 0, xp: 0 };
    assert.equal(moodXpMultiplierFor(okPc), 0.9);
    const actual = grantMoodXp(okPc, 20);
    assert.equal(actual, 18);
    assert.equal(formatMoodXpReward(okPc, 20, actual), '+18 iMG');

    const eqPc = { mood: 5, energyMax: 100, activeBuffs: ['pleasant_equilibrium'], imagination: 0, xp: 0 };
    assert.equal(moodXpMultiplierFor(eqPc), 0.75);
    const eqActual = grantMoodXp(eqPc, 20);
    assert.equal(eqActual, 15);
    assert.equal(formatMoodXpReward(eqPc, 20, eqActual), '+15 iMG');

    const zeroBasePc = { mood: 5, energyMax: 100 };
    assert.equal(formatMoodXpReward(zeroBasePc, 0, 0), '+0 iMG');
  });

  it('game.js wires low-mood warning into confirmParadiseTicketActivation and +0 iMG (low mood) into applyParadiseReward', () => {
    const gameSrc = readFileSync(join(root, 'public/game.js'), 'utf8');

    const confirmAt = gameSrc.indexOf('function confirmParadiseTicketActivation');
    const confirmEnd = gameSrc.indexOf('function collectParadiseEntry', confirmAt);
    assert.ok(confirmAt > 0 && confirmEnd > confirmAt);
    const confirmBody = gameSrc.slice(confirmAt, confirmEnd);
    assert.match(confirmBody, /moodXpMultiplierFor\(pc\) === 0/);
    assert.match(confirmBody, /PARADISE_LOW_MOOD_WARNING/);

    const rewardAt = gameSrc.indexOf('function applyParadiseReward');
    const rewardEnd = gameSrc.indexOf('function paradiseStarPickup', rewardAt);
    assert.ok(rewardAt > 0 && rewardEnd > rewardAt);
    const rewardBody = gameSrc.slice(rewardAt, rewardEnd);
    assert.match(rewardBody, /formatMoodXpReward\(pc, amount, actual/);
  });

  it('puzzle-scenes-feature.js wires +0 iMG (low mood) into Beam Me Down iMG quoins', () => {
    const src = readFileSync(join(root, 'public/js/features/puzzle-scenes-feature.js'), 'utf8');
    const at = src.indexOf('function stepBeam(');
    const end = src.indexOf('function publish(', at);
    assert.ok(at > 0 && end > at);
    const body = src.slice(at, end);
    assert.match(body, /formatMoodXpReward\(pc, pay, amount\)/);
    assert.match(body, /moodXpMultiplierFor\(pc\) === 0/);
    assert.match(body, /pushActivity\?\.\(`Beam Me Down: \$\{floatCopy\}\.`\)/);
  });
});
