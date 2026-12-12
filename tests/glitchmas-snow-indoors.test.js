/**
 * Glitchmas snow stays out of the Enchanted Forest hollows (v0.106.0 gate, 2026-12-12). Glitchmas opened on
 * December 12 and its light snow fell inside Grimssea Hollow, the inside of a giant trunk: tests/edge-column.test.js
 * saw the flakes as a lit slit past the street's end. seasons-feature's outdoors() took every street off the cave
 * list (isBatterflyHabitat) for outdoors, and the hollows are kept off that list only for the Batterflies.
 * Run: node --test tests/glitchmas-snow-indoors.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { outdoors } from '../public/js/features/seasons-feature.js?v=0c97b5bf';
import { ENCHANTED_FORESTS } from '../public/js/enchanted-forests.js?v=f280df86';

const at = (tsid, street = {}) => ({ streetTsid: tsid, street: { tsid, ...street }, transientInstance: () => false });

describe('Glitchmas snow: where it falls', () => {
  it('no snow inside the three Enchanted Forest hollows (each the inside of a giant trunk)', () => {
    assert.equal(ENCHANTED_FORESTS.length, 3);
    for (const f of ENCHANTED_FORESTS) assert.equal(outdoors(at(f.tsid, { hubName: f.hubName })), false, f.label);
  });

  it('snow still falls on their outdoor parent streets, and on the home street', () => {
    for (const f of ENCHANTED_FORESTS) assert.equal(outdoors(at(f.parent)), true, `${f.label}'s parent ${f.parent}`);
    assert.equal(outdoors(at('RH_HOME_EXT')), true);
  });
});
