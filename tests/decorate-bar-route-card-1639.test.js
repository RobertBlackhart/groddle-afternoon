/**
 * #1639 (flask): in Decoration Mode with the Social drawer open, the bar ran into the route card under the
 * minimap. The bar centres in the room both side sheets leave, and the route card ("Return to world for
 * directions" indoors) steps aside while the home builder is open. Checked in Chrome at 1440 x 680 with the
 * drawer open and a route set: the bar ends left of the drawer; the card is display none, and grid again with
 * the builder closed.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const style = readFileSync(join(root, 'public/style.css'), 'utf8');

describe('#1639 the Decoration Mode bar and the route card', () => {
  it('centres the bar between both side sheets, with a sheet open or not', () => {
    const both = 'left: calc(50% + (var(--inset-l, 0px) - var(--inset-r, 0px)) / 2); max-width: calc(100% - var(--inset-l, 0px) - var(--inset-r, 0px) - 16px);';
    assert.ok(style.includes(`#game-root[data-sheet] .hb-banner { ${both} }`), 'with a sheet open');
    assert.ok(style.includes(`#game-root .hb-banner { ${both} }`), 'with only the drawer open');
  });
  it('hides the route card while the home builder is open', () => {
    assert.match(style, /#game-root:has\(#homes-bar:not\(\[hidden\]\)\) #route-gps \{ display: none !important; \}/);
  });
});
