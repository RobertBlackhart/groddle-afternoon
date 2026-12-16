/**
 * #1291: Giant Icons placed side by side in a house swapped which was in front as they bobbed: the
 * bob (ours; Glitch's Icons stood still) moved the sprite's y, the key game.js's entityOrder sorts
 * the entity layer by after depth, and every Icon has the same depth. The bob now lifts the picture
 * by its pivot. Draws eleven Icons in a home room with the real feature (vendored Pixi in a vm, as
 * tests/giant-icons-home.test.js), runs the bob for 20 s and sorts the layer each frame with
 * game.js's own entityOrder (read from the source): the order never changes, the picture still
 * bobs 0-6 px over its rest and the hit box rides with it.
 * Run: node --test tests/giant-icons-bob-order-1291.test.js
 */
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const g = { console, setTimeout, clearTimeout, navigator: { userAgent: 'node' }, performance };
g.window = g; g.self = g; g.globalThis = g;
vm.createContext(g);
vm.runInContext(readFileSync(join(ROOT, 'public/vendor/pixi/pixi-8.23.0.min.js'), 'utf8'), g);
const PIXI = g.PIXI;
globalThis.PIXI = PIXI;
globalThis.Image = class { constructor() { this.naturalWidth = 40; this.naturalHeight = 30; this.width = 40; this.height = 30; } };
const { installPixiFixes } = await import('../public/js/pixi-fixes.js?v=61fd7b8a');
installPixiFixes(PIXI);
const { giantIconsFeature } = await import('../public/js/features/giant-icons-feature.js?v=18e41f3f');

// game.js's comparator, verbatim from the source.
const src = readFileSync(join(ROOT, 'public/game.js'), 'utf8');
const body = src.match(/function entityOrder\(a, b\) \{([\s\S]*?)\n\}/)[1];
const entityOrder = new Function('a', 'b', body);

const GIANTS = ['alph', 'cosma', 'friendly', 'grendaline', 'humbaba', 'lem', 'mab', 'pot', 'spriggan', 'ti', 'zille'];

it('#1291: placed Icons keep one draw order through the bob, which still lifts the picture', () => {
  let clock = 1_000_000;
  const targets = [];
  const engine = {
    PIXI, mode: 'solo', started: true, inv: {}, player: { x: 4000, y: 600, scale: { x: 1 } }, platforms: [], groundY: 600,
    pc: { level: 12, currants: 0, mood: 10, energy: 10, maxMood: 100, maxEnergy: 100, xp: 0, imagination: 0, imaginationUpgrades: [] },
    learnedSkills: [], streetTsid: 'RH_HOME_INT', entityLayer: new PIXI.Container(),
    setData() {}, pushActivity() {}, toast() {}, refreshPack() {}, updateHud() {}, save() {}, param: () => null,
    playSound() {}, achievement() {}, grantAchievement() {}, transientInstance: () => false,
    homeContext: () => ({ inHome: true, owned: true, room: 'interior' }),
    offerQuestDialogue() {}, query: () => null,
    register(t) { const x = { ...t }; targets.push(x); return x; },
    unregister(t) { const i = targets.indexOf(t); if (i >= 0) targets.splice(i, 1); t.sprite?.destroy?.(); },
  };
  giantIconsFeature._reset();
  giantIconsFeature.init(engine);
  // Two rows as in the report's picture: six on the back row, five in front, 45 px apart (overlapping).
  const rows = GIANTS.map((giant, i) => ({ id: `icon${i}`, giant, x: 300 + (i % 6) * 45, y: i < 6 ? 560 : 600, actions: 20 }));
  giantIconsFeature.restore({ version: 2, placed: { 'home:house': rows } });
  clock += 1000;
  giantIconsFeature.onTick(16, clock, engine);
  const icons = targets.filter((t) => /^icon_/.test(t.classId));
  assert.equal(icons.length, 11, 'all eleven drawn');
  const layer = engine.entityLayer.children;
  const order = () => [...layer].sort(entityOrder).filter((s) => icons.some((t) => t.sprite === s)).map((s) => icons.find((t) => t.sprite === s).classId).join(' ');
  const first = order();
  const seen = new Set([first]);
  const spr = icons[0].sprite;
  const rest = spr.y;
  let low = Infinity;
  let high = -Infinity;
  let keyMoved = 0;
  let boxOff = 0;
  for (let f = 0; f < 20 * 60; f += 1) {
    clock += 16;
    giantIconsFeature.onTick(16, clock, engine);
    seen.add(order());
    // The picture's foot as drawn (world y of its local origin) and the hand-set hit box's bottom.
    const foot = spr.y - spr.pivot.y * spr.scale.y;
    const box = spr.y + (Number(spr._worldHitBelow) || 0);
    if (spr.y !== rest) keyMoved += 1;
    if (Math.abs(foot - box) > 1e-9) boxOff += 1;
    low = Math.min(low, rest - foot);
    high = Math.max(high, rest - foot);
  }
  assert.equal(seen.size, 1, `the Icons' draw order changed ${seen.size - 1} times in 20 s:\n${[...seen].slice(0, 4).join('\n')}`);
  assert.equal(keyMoved, 0, 'the sort key stays at rest');
  assert.equal(boxOff, 0, 'the hit box rides with the picture');
  assert.ok(low < 0.1 && high > 5.9 && high <= 6, `the picture bobs 0-6 px over its rest (${low.toFixed(2)}-${high.toFixed(2)})`);
});
