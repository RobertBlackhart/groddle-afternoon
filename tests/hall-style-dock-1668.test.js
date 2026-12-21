/**
 * #1668 (The Catface): in a group hall the Change Style picker sat over the piece and the player, and the
 * style showed on the piece only after paying. Now it stands beside the piece, as at home (ticket 52), and
 * the chosen style shows on the piece in the room first (FurnUpgradeController.setChosenUpgrade).
 * Checked in Chrome on halldemo=mansion (docked left of a Chair, Steel Metal Chair drawn in the room,
 * Save keeps it, Cancel puts the Chair back).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(import.meta.dirname, '..', 'public/js/features/group-hall-social-feature.js'), 'utf8');
const fnBody = (name) => {
  const at = src.indexOf(`function ${name}(`);
  assert.ok(at >= 0, name);
  return src.slice(at, src.indexOf('\n}\n', at));
};

test('a hall piece\'s picker previews in the room and docks beside the piece', () => {
  const open = fnBody('openHallPieceStyle');
  assert.match(open, /onPreview: \(upgradeId\) => previewHallPieceStyle\(row\.id, upgradeId\)/);
  assert.match(open, /onClose: \(\) => previewHallPieceStyle\(row\.id, null\)/);
  assert.match(open, /anchor: \(\) => hallObjectClientRect\(engine, hallPieceEntry\(row\.id\)\?\.box\)/);
  assert.match(open, /area: \(\) => hallPickerArea\(\)/);
});

test('the hall cabinet\'s picker docks beside the cabinet too', () => {
  const open = fnBody('openHallCabinetStyle');
  assert.match(open, /anchor: \(\) => hallObjectClientRect\(engine, room\?\.targets\?\.cabinet\?\.sprite\)/);
});

test('the preview draws the chosen style and puts the piece\'s own back on null', () => {
  const body = fnBody('previewHallPieceStyle');
  assert.match(body, /upgradeId == null \? \(entry\.item\.upgradeId \|\| ''\)/);
  assert.match(body, /pieceArt\(entry\.item\.classTsid, up\)/);
  assert.match(src, /if \(room && upgradePickerOpen\(\)\) placeUpgradePicker\(\);/);
});
