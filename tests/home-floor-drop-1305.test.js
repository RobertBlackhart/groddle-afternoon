import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const root = join(import.meta.dirname, '..');

describe('Report #1305 (I482): plain Drop on bare floor stays unlocked off low furniture behind ankles', () => {
  it('packDropPoint guards floor drops outside Decorate from snapping up onto furniture above player feet', () => {
    const game = readFileSync(join(root, 'public/game.js'), 'utf8');
    const fn = game.slice(game.indexOf('function packDropPoint('), game.indexOf('function ownHomeRoom('));
    assert.match(fn, /const floorDrop = ownHomeRoom\(\) && player\.onGround && !features\.query\('homeDecorating'\);/);
    assert.match(fn, /if \(floorDrop && top && top\.y < Math\.round\(player\.y\) - 4\) top = null;/);
    assert.match(fn, /floorDrop && hit\?\.line\?\.furnitureId != null && hit\.y < Math\.round\(player\.y\) - 4/);

    const homes = readFileSync(join(root, 'public/js/features/homes-feature.js'), 'utf8');
    assert.match(homes, /homeDecorating\(\)\s*\{\s*return mode === 'decorate';\s*\}/);
  });
});
