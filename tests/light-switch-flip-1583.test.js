/**
 * #1583 (Austin 2026-12-19, Explainer dec-19-evening-check call 10 A): the Light Switch can be flipped in Decorate.
 * Its art is the apartment's angled plate (apartment_room.swf, CC0), so Flip mirrors it; a front-facing plate is
 * queued art (research/art-briefs/light-switch-front-2026-12-19).
 *
 * Run: node --test tests/light-switch-flip-1583.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LIGHT_SWITCH_CLASS, LIGHT_SWITCH_DECOR } from '../public/js/home-light-switch.js?v=48fd658e';
import { flipFurniture, furnitureDef, normalizeHomeDecorState, placeFurniture } from '../public/js/home-decor.js?v=b8540764';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('#1583 Light Switch Flip', () => {
  it('can flip, and the flip is kept on a reload', () => {
    assert.equal(LIGHT_SWITCH_DECOR.canFlip, true);
    assert.equal(furnitureDef(LIGHT_SWITCH_CLASS).canFlip, true);
    const decor = normalizeHomeDecorState({ layout: 'house' });
    const placed = placeFurniture(decor, {}, LIGHT_SWITCH_CLASS, { x: 400, y: 420 });
    assert.equal(placed.ok, true, placed.msg);
    assert.equal(placed.item.facingRight, true, 'placed as drawn');
    const res = flipFurniture(decor, placed.item.id);
    assert.equal(res.ok, true, res.msg);
    assert.equal(res.item.facingRight, false);
    const again = normalizeHomeDecorState(JSON.parse(JSON.stringify(decor)));
    assert.equal(again.placed.find((r) => r.classTsid === LIGHT_SWITCH_CLASS).facingRight, false);
  });

  it('no stale "drawn straight on" note', () => {
    assert.doesNotMatch(readFileSync(join(root, 'public/js/home-light-switch.js'), 'utf8'), /drawn straight on/);
  });
});
