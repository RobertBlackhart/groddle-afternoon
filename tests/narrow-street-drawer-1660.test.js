/**
 * #1660 (Amythien, Grimssea Hollow at Wide zoom, 1386x832): a narrow street the stage magnifies to fill the window
 * (04ec4a6c0993, narrow rooms zoom in as in Glitch) never moved for the Social drawer, so with the drawer open its
 * right side, a Wood Tree and the player standing by it, stayed behind the drawer. Now a filled street slides into the
 * drawer's reserve as every other street does, with the scene's edge mirror past its end; one narrower than the view
 * (the 408 px floor) still sits centred.
 * Checked in Chrome at 1386x832, Wide zoom, drawer open: before camX 0 (tree and player under the drawer), after camX 262
 * (the hollow's right end meets the drawer).
 */
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const game = readFileSync(join(import.meta.dirname, '..', 'public/game.js'), 'utf8');

it('a filled narrow street follows the player beside an open drawer; a narrower one stays centred', () => {
  const fn = game.slice(game.indexOf('function cameraTargetForPlayer('), game.indexOf('function horizontalLocationViewWidth('));
  assert.match(fn, /const filled = spare > -1 && spare < 1;/);
  // #1689: one narrower than the part the drawer leaves free centres in that part; with no drawer, in the view.
  assert.match(fn, /if \(spare > -1 && room >= 1\) return left - Math\.round\(room \/ 2\);/);
  assert.match(fn, /if \(spare > -1 && !\(reserve > 0\)\) return left - Math\.round\(Math\.max\(0, spare\) \/ 2\);/);
  assert.match(fn, /return left \+ cameraTargetX\(playerX - left, velocityX, WORLD_W - left, VIEW_W, 4\.4, cameraRightInset\);/);
});

it('the edge mirror is drawn past a filled street\'s end too', () => {
  assert.match(game, /if \(!\(cameraRightInset > 0\) \|\| VIEW_W - WORLD_W >= 1\) return;/);
});
