// #1607: leaving a quest room loaded the street twice. leaveInstance cleared `run` before the trip out,
// and for the trip's few seconds the avatar still stood in the exit box, so the stray check (strayRoom)
// took the player for a stray and loaded the street again. A browser repro of the EZ Cookin' exit
// (one street load out, one completion) ran on the fix; this pins the guard in the source.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../public/js/features/quest-instances-feature.js', import.meta.url), 'utf8');

test('the stray check stands down while a run is being left', () => {
  assert.match(src, /let leavingRun = false;/);
  const stray = src.slice(src.indexOf('function strayRoom'), src.indexOf('function strayRoom') + 400);
  assert.match(stray, /if \(run \|\| entering \|\| leavingRun \|\|/);
});

test('leaveInstance holds the flag for the whole trip, and clears it even if the trip throws', () => {
  assert.match(src, /leavingRun = true;\s*try \{\s*await \(heldStreet && engine\.holdInstanceUntilHome \? engine\.holdInstanceUntilHome\(trip\) : trip\(\)\);\s*\} finally \{\s*leavingRun = false;\s*\}/);
});
