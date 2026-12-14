/**
 * Penumbra's right end (lane penumbraext, v0.108.0): fix1213b (d17d4348d04) moved two of Penumbra's
 * steps for a new character's jump, so the street file changed and the gate stopped shipping its hand
 * end ("changed since its sweep"): wide screens drew the edge mirror there. Swept again before and
 * after at the six gate screens (research/edge-sweep/regate108, regate108b): the hand end carried the
 * floor and the ledge but not the upper black bars, so at the rail screens the bar with the drips
 * stopped at the end over white, where the mirror had carried it on (bare, new). The hand end now
 * carries every black bar that reaches the end, and ships again.
 * Run: node --test tests/street-ext-penumbra-ceiling.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { extensionFile, fileHash, readGate, readVetoed, shipsExtension } from '../tools/street-ext/build.mjs';

const root = join(import.meta.dirname, '..');
const json = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const PENUMBRA = 'GIFM2QAIQ1C31JV';
const street = json(`public/assets/streets/${PENUMBRA}.json`);
const hand = json(`tools/street-ext/hand/${PENUMBRA}.json`);
const layer = street.layers.find((l) => l.id === 'T_penumbra_black');

describe('Penumbra carries its black bars on past its right end', () => {
  it('the hand end carries every black bar that reaches the end, the floor, the ledge and the two upper bars', () => {
    const end = layer.w;
    const atEnd = layer.decos.filter((d) => d.x + d.w / 2 >= end - 0.5);
    assert.equal(atEnd.length, 4);
    const carried = hand.right.layers.T_penumbra_black;
    for (const bar of atEnd) {
      const copy = carried.find((c) => c.sprite === bar.sprite && c.y === bar.y && c.h === bar.h);
      assert.ok(copy, `the bar at y ${bar.y} carries on`);
      // From the end (its left edge a few px inside, so no gap) to the extension's far side.
      assert.ok(copy.x - copy.w / 2 <= end && copy.x + copy.w / 2 >= end + hand.right.w, `bar at y ${bar.y} spans the extension`);
    }
    assert.deepEqual(carried.map((c) => c.y).sort((a, b) => a - b), [526, 990, 1318, 1700]);
  });

  it('passed the edge sweep for the file it ships, at all six gate screens', () => {
    const gate = readGate();
    const text = extensionFile(PENUMBRA);
    const g = gate.streets[PENUMBRA];
    assert.equal(g.pass, true, JSON.stringify(g.fails));
    assert.equal(g.file, fileHash(text));
    assert.deepEqual(Object.keys(g.screens).sort(), ['austin', 'fhd-wide', 'phone', 'qhd-original', 'rail', 'rail-1440']);
    assert.ok(shipsExtension(gate, PENUMBRA, text, readVetoed()));
    assert.equal(json('public/assets/street-ext/index.json').streets[PENUMBRA], 1);
    assert.equal(readFileSync(join(root, `public/assets/street-ext/${PENUMBRA}.json`), 'utf8'), text);
    assert.equal(json('public/assets/edge-review.json').held[PENUMBRA], undefined);
  });
});
