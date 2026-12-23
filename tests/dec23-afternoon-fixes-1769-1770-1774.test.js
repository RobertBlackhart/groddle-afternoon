import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { avatarHeadReach, headCeiling, isSolidFromBelow } from '../public/js/street-model.js?v=4ded635c';
import {
  BOG_APARTMENT_STYLES,
  bogApartmentCeilingLines,
  bogApartmentFloorLines,
  bogStyleSpec,
  bogUpperEarthMaskPoints,
} from '../public/js/bog-apartment.js?v=f754b407';

describe('#1769: Firebog apartment ceiling collision and upper earth mask', () => {
  it('isSolidFromBelow falls back to pc_perm and every Bog apartment ceiling is solid from below', () => {
    assert.equal(isSolidFromBelow({ pc_perm: 1 }), true);
    assert.equal(isSolidFromBelow({ pc_perm: null }), true);
    assert.equal(isSolidFromBelow({ pc_perm: -1 }), false);
    assert.equal(isSolidFromBelow({ pc_perm: 0 }), false);

    for (const style of BOG_APARTMENT_STYLES) {
      const ceilings = bogApartmentCeilingLines(style);
      assert.ok(ceilings.length > 0, `${style} should have ceilings`);
      for (const c of ceilings) {
        assert.equal(isSolidFromBelow(c), true, `${style} ceiling ${c.id} must stop a rising head`);
        assert.equal(c.pcPerm, 1, `${style} ceiling ${c.id} should populate pcPerm`);
      }
    }
  });

  it('headCeiling stops a rising jump in stacked upper pod (x=616, y=294) below inner ceiling y=54', () => {
    const plats = [...bogApartmentFloorLines('stacked'), ...bogApartmentCeilingLines('stacked')];
    const head = avatarHeadReach(1);
    const stopY = headCeiling(plats, 616, 294, 616, 100, head);
    assert.equal(stopY, 54 + head.reach, 'jump must stop at stacked upper ceiling + head reach (165)');
  });

  it('bogUpperEarthMaskPoints covers above every upper pod without intruding into pod interiors or cellar', () => {
    for (const style of BOG_APARTMENT_STYLES) {
      const spec = bogStyleSpec(style);
      const pts = bogUpperEarthMaskPoints(spec);
      assert.ok(pts.length >= 12, `${style} should build an upper earth mask polygon`);
      const cellarY = spec.cellarMask?.y ?? 400;
      for (let i = 4; i < pts.length; i += 2) {
        const x = pts[i];
        const y = pts[i + 1];
        assert.ok(y < cellarY, `${style} mask point y=${y} must stay above cellarMask.y=${cellarY}`);
        for (const pod of spec.pods) {
          const { x: ix, y: iy, w: iw, r } = pod.inner;
          if (x > ix + r && x < ix + iw - r && pod.inner.y < cellarY - 60) {
            assert.ok(y <= iy + 0.1, `${style} mask at x=${x} must not dip into ${pod.id} inner top ${iy} (got ${y})`);
          }
        }
      }
    }
  });
});
