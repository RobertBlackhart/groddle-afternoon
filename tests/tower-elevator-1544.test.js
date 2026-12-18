/**
 * #1544: the Tower's elevator took three steps across the screen: a click on the column (bottom
 * left), its one-verb menu (Ride) at the column's top, then the floors in the middle of the view.
 *
 * - The floors now open beside the column that was clicked (home-tower-feature besideColumn,
 *   placeNearColumn), not in the middle.
 * - Glitch had no Ride step: the elevator was a signpost with quarter_info (GSJS locations/tower.js
 *   tower_build_elevator 584-680) and a click on it opened the floor chooser at once
 *   (TSFrontController.as startInteractionWith 3586-3592, LocationSelectorDialog). That part needs a
 *   one-click entry in js/world-context-menu.js (not this lane's file): the todo below passes once
 *   it is there.
 * Run: node --test tests/tower-elevator-1544.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { besideColumn, homeTowerFeature } from '../public/js/features/home-tower-feature.js?v=a76857c0';
import { oneClickChoice } from '../public/js/world-context-menu.js?v=4a9eaee0';

const ROOT = join(import.meta.dirname, '..');
const AREA = { left: 0, top: 0, width: 1280, height: 655 };
const CARD = { width: 440, height: 356 };

describe('#1544: the elevator\'s floors open beside the column', () => {
  it('right of the column, level with its door', () => {
    const at = besideColumn({ left: 0, right: 230, doorY: 300 }, CARD, AREA);
    assert.equal(at.left, 242);
    assert.equal(at.top, 300 - CARD.height / 2);
  });

  it('kept inside the panel: a door low on the screen lifts the card above the pack', () => {
    const at = besideColumn({ left: 0, right: 230, doorY: 640 }, CARD, AREA);
    assert.equal(at.top, AREA.height - CARD.height - 8);
  });

  it('left of the column when there is no room on its right', () => {
    const at = besideColumn({ left: 1000, right: 1230, doorY: 300 }, CARD, AREA);
    assert.equal(at.left, 1000 - 12 - CARD.width);
  });

  it('a panel narrower than the card: its left edge stays in view', () => {
    const at = besideColumn({ left: 0, right: 120, doorY: 200 }, CARD, { left: 0, top: 0, width: 390, height: 600 });
    assert.equal(at.left, 8);
  });

  it('Ride passes the clicked column to the panel', () => {
    const src = readFileSync(join(ROOT, 'public/js/features/home-tower-feature.js'), 'utf8');
    assert.match(src, /case 'tower_elevator':\s*openPanel\(engine, 'elevator', \{ near: target\.sprite \}\);/);
  });

  it('a click on the elevator opens the floors at once, as Glitch\'s did (no Ride menu)', () => {
    const target = { classId: 'tower_elevator', state: { floor: 1 } };
    const one = oneClickChoice(target, () => homeTowerFeature.verbsFor(target, {}));
    assert.equal(one?.kind, 'run');
    assert.equal(one.verb.id, 'ride');
  });
});
