/**
 * #1648 (The Catface): the Find results list, and its collapsed Results pill, stood over an open Shortcuts or
 * Places dropdown on the map and hid the home buttons. It steps aside while either is open and comes back when
 * it closes. Checked in Chrome by hand (Find "hardware", open Shortcuts: the list is display none; close: flex).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'public/js/features/finder-feature.js'), 'utf8');
const extras = readFileSync(join(root, 'public/js/map-extras.js'), 'utf8');

describe('#1648 Find steps aside for the map\'s dropdowns', () => {
  it('hides the list while Shortcuts or Places is open', () => {
    assert.match(src, /#map-panel \.map-card\.map-hub:has\(\.map-extras\[open\], \.map-places\[open\]\) > \.rf-list \{ display: none !important; \}/);
  });
  it('names the dropdowns the map really draws', () => {
    assert.match(extras, /details\.className = 'map-extras';/, 'Shortcuts');
    assert.match(readFileSync(join(root, 'public/style.css'), 'utf8'), /\.map-places\[open\] \{/, 'Places');
  });
});
