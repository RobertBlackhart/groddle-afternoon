/**
 * #1674 (The Catface; Austin 2026-12-21, Explainer dec-21-morning-calls call 3): Tiny Speck's log-slice steps
 * up to pod 201 in Froughtful Villa Apartments (js/bog-apartments.js VILLA_STEPS).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FROUGHTFUL_VILLA_SPOTS, VILLA_STEPS } from '../public/js/bog-apartments.js?v=e7c58904';
import { JUMP_SPEED, GRAVITY } from '../public/js/avatar-step.js?v=b61c9a54';

const root = join(import.meta.dirname, '..');
const street = JSON.parse(readFileSync(join(root, 'public/assets/streets/GQF0100000001.json'), 'utf8'));
const apex = (JUMP_SPEED * JUMP_SPEED) / (2 * GRAVITY);
const yAt = (p, x) => p.y1 + ((p.y2 - p.y1) * (x - p.x1)) / (p.x2 - p.x1);

test('the built villa carries the steps: Tiny Speck art, its tier platforms, the lip wall swapped', () => {
  const mg = street.layers.find((l) => l.name === 'middleground');
  const deco = mg.decos.find((d) => d.id === VILLA_STEPS.deco.id);
  assert.equal(deco?.sprite, 'wood_steps_1');
  assert.ok(existsSync(join(root, 'public/assets/decos/groddle/wood_steps_1.webp')));
  for (const p of VILLA_STEPS.platforms) assert.ok(street.platforms.some((q) => q.id === p.id && q.pc_perm === -1), p.id);
  assert.ok(!street.barriers.some((b) => b.id === 'wall_1297896859095'));
  assert.ok(street.barriers.some((b) => b.id === 'wall_villa_steps_201'));
});

test('every hop on the way up is well under a plain jump (the basket was at the limit)', () => {
  const lobby = street.platforms.find((p) => p.id === 'plat_1297896859064');
  const basket = street.platforms.find((p) => p.id === 'plat_1299267037063');
  const [high, , low] = VILLA_STEPS.platforms;
  const pod = street.platforms.find((p) => p.id === 'plat_1297896859092'); // the pod floor's last run, 430..504
  const lobbyY = yAt(lobby, 640); // the floor under the basket's top
  assert.ok(lobbyY - basket.y1 > apex - 5, 'the basket was a full-height jump');
  assert.ok(lobbyY - Math.min(low.y1, low.y2) < apex * 0.6);
  assert.ok(Math.max(low.y1, low.y2) - Math.min(high.y1, high.y2) < apex * 0.6);
  assert.ok(high.y1 - yAt(pod, 490) < apex * 0.75, 'up through the pod floor from the high tier');
  assert.ok(high.x1 <= 500, 'the high tier reaches under the pod\'s edge');
});

test('the wall stops a walk off the steps but not a walk off the pod', () => {
  const wall = street.barriers.find((b) => b.id === 'wall_villa_steps_201');
  const pod = street.platforms.find((p) => p.id === 'plat_1297896859092'); // the pod floor's last run, 430..504
  assert.ok(wall.y > yAt(pod, wall.x), 'starts under the pod floor');
  assert.equal(wall.y + wall.h, VILLA_STEPS.platforms[0].y1);
  assert.equal(FROUGHTFUL_VILLA_SPOTS.find((s) => s.lot === 201).ground, 651);
});
