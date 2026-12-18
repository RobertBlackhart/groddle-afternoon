/**
 * The signpost's Edit button (#1462) wears Tiny Speck's edit pencil (Austin 2026-12-18: "Instead of
 * Edit as a label can we use an icon?"), traced from glitch-client's edit_icon.png (js/edit-pencil.js).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { drawEditPencil, EDIT_PENCIL } from '../public/js/edit-pencil.js?v=a981c202';

const ROOT = join(import.meta.dirname, '..');

describe('edit pencil', () => {
  it('stays in the bitmap\'s 15 x 14 box, in its colours', () => {
    assert.equal(EDIT_PENCIL.w, 15);
    assert.equal(EDIT_PENCIL.h, 14);
    assert.equal(EDIT_PENCIL.colour, 0x025b74);
    assert.equal(EDIT_PENCIL.hover, 0xd67712);
    for (const [name, pts] of Object.entries(EDIT_PENCIL.parts)) {
      assert.equal(pts.length % 2, 0, name);
      pts.forEach((v, i) => assert.ok(v >= -0.25 && v <= (i % 2 ? 14 : 15), `${name} ${v}`));
    }
    const src = join(ROOT, '..', 'glitch-client', 'TSEngineAssets', 'src', 'assets', 'graphics', 'edit_icon.png');
    if (existsSync(src)) {
      const png = readFileSync(src);
      assert.equal(png.readUInt32BE(16), 15);
      assert.equal(png.readUInt32BE(20), 14);
    }
  });

  it('draws its three parts scaled into a box', () => {
    const polys = [];
    const g = { poly(p) { polys.push(p); return { fill: (f) => { polys[polys.length - 1].fill = f.color; } }; } };
    drawEditPencil(g, { x: 10, y: 20, size: 28, colour: 0xffffff });
    assert.equal(polys.length, 3);
    for (const p of polys) {
      assert.equal(p.fill, 0xffffff);
      p.forEach((v, i) => assert.ok(i % 2 ? v >= 19.4 && v <= 48.1 : v >= 9.9 && v <= 40.1, String(v)));
    }
  });

  it('is the signpost Edit button\'s face, with no word on it', () => {
    const src = readFileSync(join(ROOT, 'public/js/features/home-street-mp-feature.js'), 'utf8');
    const block = src.slice(src.indexOf("editArm.label = 'signpost-edit-button'"), src.indexOf("verbId: 'sign_edit'"));
    assert.match(block, /drawEditPencil\(/);
    assert.doesNotMatch(block, /'Edit'/);
  });
});
