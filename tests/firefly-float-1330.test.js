/**
 * #1330: firefly jar count numbers stay visible below the top HUD bar at the top of a street,
 * and replace in place like Glitch's announce_counter instead of stacking upward off-screen.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { clampFloatY } from '../public/js/gain-float.js?v=de17139d';

const root = join(import.meta.dirname, '..');

describe('#1330 firefly jar count clamping & in-place replacement', () => {
  it('clampFloatY keeps floats below the top HUD bar when near the top of a street', () => {
    // Player standing near top of street (p.y = 135 -> p.y - 125 = 10; camY = 0, desktop HUD ~66px).
    const clamped = clampFloatY(10, { camY: 0, hudCss: 56, stageScale: 1 });
    assert.equal(clamped, 90, 'clamped to min HUD height 66 + 24 pad');
    assert.equal(clampFloatY(-120, { camY: 0, hudCss: 56, stageScale: 1 }), 90);
    // Larger HUD or zoomed stage scales the safe band properly.
    assert.equal(clampFloatY(20, { camY: 0, hudCss: 100, stageScale: 0.5 }), 224);
    // Normal mid-street float is untouched.
    assert.equal(clampFloatY(420, { camY: 100, hudCss: 56, stageScale: 1 }), 420);
  });

  it('resource-nodes-feature passes Glitch announce_counter offset and replaceKey', () => {
    const src = readFileSync(join(root, 'public/js/features/resource-nodes-feature.js'), 'utf8');
    assert.match(src, /engine\.floatText\?\.\(p\.x \+ 85, p\.y - 125, String\(whistle\.session\.flies\), 0xfff4a8, \{ replaceKey: 'firefly-counter' \}\)/);
  });

  it('game.js floatText replaces keyed floats in place and clamps both spawn and drift y', () => {
    const src = readFileSync(join(root, 'public/game.js'), 'utf8');
    assert.match(src, /const replaceMatch = replaceKey && f\.replaceKey === replaceKey;/);
    assert.match(src, /const placed = floatTextMinY\(rawY\);/);
    assert.match(src, /t\.y = floatTextMinY\(g\.y \+ pose\.y\);/);
  });
});
