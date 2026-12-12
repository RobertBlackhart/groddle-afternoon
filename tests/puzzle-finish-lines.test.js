/**
 * #1251: a colour level ends at its exit door, as in Glitch (Color Unblocking's one goal was "Find
 * the Exit", quests/puzzle_level_color_blockage.js 28-33), and the first finish still pays. Nothing
 * counts boards, switches or lights on the way, so a finish line must not claim they were all done:
 * Piryan's "Not a single board left standing" showed for a player who left boards standing.
 * Rules: js/puzzle-triggers.js exitOnlyFinish / finishCardBody; data: assets/content/puzzle-triggers.json.
 * Run: node --test tests/puzzle-finish-lines.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COLOUR_LEVEL_STREETS,
  completionReward,
  exitOnlyFinish,
  finishCardBody,
  normalizePuzzleData,
} from '../public/js/puzzle-triggers.js?v=d15870cd';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const defs = normalizePuzzleData(JSON.parse(readFileSync(join(root, 'public/assets/content/puzzle-triggers.json'), 'utf8')));
const PIRYAN = 'GHVP6H0KT403N8A';

// Words that claim the whole level was cleared, which an exit-only finish never checks.
const CLAIMS = [/\bevery\b/i, /\ball\b/i, /\bnot a single\b/i, /\beach\b/i, /\bwhole\b/i, /\bnone\b/i, /\bno \w+ left\b/i, /\bleft standing\b/i];

describe('#1251 puzzle finish lines', () => {
  it('Piryan finishes at the door with boards still standing, and its card does not say they are gone', () => {
    const def = defs[PIRYAN];
    assert.equal(def.name, 'Piryan');
    assert.ok(exitOnlyFinish(def), 'the exit door alone ends Piryan');
    assert.ok(def.triggers.length > 0, 'Piryan has boards to bring down');
    // A first finish with no trigger fired: every board is still up, and the reward still pays.
    const reward = completionReward(def, { completed: {} }, PIRYAN);
    assert.ok(reward, 'the first finish keeps its reward');
    const body = finishCardBody(def, reward, '0/' + def.quoins.length + ' quoins');
    assert.equal(body, def.completion);
    assert.doesNotMatch(body, /board/i);
    for (const re of CLAIMS) assert.doesNotMatch(body, re);
  });

  it('every exit-only level (the seven colour levels) has a line that claims only the way out', () => {
    const exitOnly = Object.entries(defs).filter(([, d]) => d.completion && exitOnlyFinish(d)).map(([k]) => k);
    assert.deepEqual([...exitOnly].sort(), [...COLOUR_LEVEL_STREETS].sort());
    for (const k of exitOnly) {
      const line = defs[k].completion;
      for (const re of CLAIMS) assert.doesNotMatch(line, re, `${defs[k].name}: "${line}"`);
      assert.doesNotMatch(line, /—/, `${defs[k].name}: no em-dashes`);
    }
  });

  it('a level finished by its own script flag may say what the flag means', () => {
    const flagged = Object.values(defs).filter((d) => d.completion && !exitOnlyFinish(d));
    assert.deepEqual(flagged.map((d) => d.name), ['Piano Party']);
    assert.equal(flagged[0].exit.flag, 'moon_done');
  });

  it('a repeat run shows the quoin count, as before', () => {
    assert.equal(finishCardBody(defs[PIRYAN], null, '3/9 quoins'), 'Another clean run: 3/9 quoins.');
  });
});
