/**
 * Home finishes look like their swatches (audit of every finish, 2026-12-13).
 *
 * - Marble Floor (55 credits) shipped near-black: its SWF puts a multiply layer of overlay-blended
 *   marble bitmaps over the white marble base. Flash blends a child against its layer's own
 *   pixels, and the layer is empty under each band, so the bands draw as they are and multiply
 *   down onto the marble; FFDec drew them black instead. tools/home-wallpaper/build.py
 *   (resolve_nested_blends) draws them as Flash did and refuses any nested blend it cannot.
 * - Unfinished Flooring's swatch (the default floor) shipped fully transparent: the published SWF
 *   lost its bitmap, Tiny Speck's CC0 FLA keeps it (build.py UNDERLAYS).
 *
 * Pixels come from `dwebp -pam` (libwebp's decoder); the pixel checks skip where it is not installed.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WALLPAPER_MAPS } from '../public/js/home-wallpaper-art.js?v=a8b5d165';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(root, 'public', 'assets', 'homes', 'wallpaper');

let dwebp = true;
try {
  execFileSync('dwebp', ['-version'], { stdio: 'ignore' });
} catch {
  dwebp = false;
}
const skip = dwebp ? false : 'no dwebp (libwebp)';

/** Share of opaque pixels (alpha over 128) and their mean colour, of a piece's 2x file. */
function look(piece) {
  const buf = execFileSync('dwebp', ['-quiet', '-pam', join(DIR, `${piece}@2x.webp`), '-o', '-'], { maxBuffer: 16 * 1024 * 1024 });
  const end = buf.indexOf('ENDHDR\n');
  const head = buf.subarray(0, end).toString('latin1');
  assert.match(head, /^DEPTH 4$/m, 'dwebp -pam writes RGBA');
  const px = buf.subarray(end + 7);
  const sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] <= 128) continue;
    n += 1;
    for (let c = 0; c < 3; c += 1) sum[c] += px[i + c];
  }
  return { opaque: n / (px.length / 4), mean: sum.map((v) => (n ? v / n : 0)) };
}

const pieceOf = (value) => String(value).split(',')[0];

// Largest channel gap between a floor piece's mean colour and its swatch's. Tiny Speck's own
// shading keeps every other floor within 28 (Hellish Floor's left end); Marble Floor, shaded by its
// multiply layer and gradient, sits near 31 and was 190 when it rendered black.
const FLOOR_TOLERANCE = 40;

describe('home finish art matches its swatch', () => {
  it('every swatch in the Decorate trays is drawn (over 90% opaque)', { skip }, () => {
    const blank = [];
    let checked = 0;
    for (const kind of ['walls', 'floors', 'ceilings']) {
      for (const [key, map] of Object.entries(WALLPAPER_MAPS[kind])) {
        if (!map.swatch) continue;
        const { opaque } = look(pieceOf(map.swatch));
        checked += 1;
        if (opaque <= 0.9) blank.push(`${kind} ${key}: ${map.swatch} ${(opaque * 100).toFixed(0)}% opaque`);
      }
    }
    assert.ok(checked >= 110, `${checked} swatches`);
    assert.deepEqual(blank, []);
  });

  it('every floor piece is close in colour to its swatch', { skip }, () => {
    const far = [];
    let checked = 0;
    for (const [key, map] of Object.entries(WALLPAPER_MAPS.floors)) {
      const swatch = look(pieceOf(map.swatch)).mean;
      for (const [field, value] of Object.entries(map)) {
        if (field !== 'left' && !field.startsWith('main')) continue;
        const { mean } = look(pieceOf(value));
        const gap = Math.max(...mean.map((v, c) => Math.abs(v - swatch[c])));
        checked += 1;
        if (gap > FLOOR_TOLERANCE) far.push(`${key} ${field} ${pieceOf(value)}: mean ${mean.map(Math.round)} vs swatch ${swatch.map(Math.round)}`);
      }
    }
    assert.ok(checked >= 70, `${checked} floor pieces`);
    assert.deepEqual(far, []);
  });

  it('Marble Floor is white marble, Unfinished Flooring has its concrete swatch', { skip }, () => {
    for (const piece of ['marble_floor', 'marble_floor_left']) {
      const { mean } = look(piece);
      assert.ok(Math.min(...mean) > 180, `${piece}: mean ${mean.map(Math.round)}`);
    }
    const swatch = look('starter_crappy_floor_swatch');
    assert.ok(swatch.opaque > 0.99, `starter_crappy_floor_swatch ${swatch.opaque}`);
    assert.ok(Math.min(...swatch.mean) > 150 && Math.max(...swatch.mean) < 230, `grey concrete: ${swatch.mean.map(Math.round)}`);
  });

  it('the build plan records how each was made', () => {
    const plan = JSON.parse(readFileSync(join(root, 'tools/home-wallpaper/plan.json'), 'utf8'));
    for (const piece of ['marble_floor', 'marble_floor_left']) {
      assert.match(String(plan.pieces[piece].blends), /\(multiply\): 3 overlay children over its empty layer drawn normal/, piece);
    }
    // Only Marble Floor nests a blend in home_wallpaper.swf.
    assert.deepEqual(Object.keys(plan.pieces).filter((p) => plan.pieces[p].blends).sort(), ['marble_floor', 'marble_floor_left']);
    assert.equal(plan.pieces.starter_crappy_floor_swatch.underlay, '84427c3b49751dd7');
  });
});
