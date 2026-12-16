/**
 * #1388 & #1389: Firebog and Andra cross-section house frame WebPs must be exported with
 * FFDec -ignorebackground so their transparent margins have alpha=0 (never baked #FFFFFF white).
 *
 * Run: node --test tests/frame-alpha-1388.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const pub = join(root, 'public');

const FRAME_FILES = [
  'assets/homes/frames/andra/crosssection_bottom_horizontal_150px_andra1@2x.webp',
  'assets/homes/frames/andra/crosssection_bottom_horizontal_500px_andra1@2x.webp',
  'assets/homes/frames/andra/crosssection_divider_andra1@2x.webp',
  'assets/homes/frames/andra/crosssection_divider_end_andra1@2x.webp',
  'assets/homes/frames/andra/crosssection_endwall_andra1@2x.webp',
  'assets/homes/frames/andra/crosssection_top_horizontal_150px_andra1@2x.webp',
  'assets/homes/frames/andra/crosssection_top_horizontal_500px_andra1@2x.webp',
  'assets/homes/frames/firebog/crosssection_bottom_horizontal_500px_firebog1@2x.webp',
  'assets/homes/frames/firebog/crosssection_divider_end_firebog1@2x.webp',
  'assets/homes/frames/firebog/crosssection_divider_firebog1@2x.webp',
  'assets/homes/frames/firebog/crosssection_endwall_firebog1@2x.webp',
  'assets/homes/frames/firebog/crosssection_top_horizontal_500px_firebog1@2x.webp',
];

const TRANSPARENT_MARGIN_FRAMES = FRAME_FILES.filter((f) => /_(?:endwall|divider|divider_end)_/.test(f));

describe('#1388 & #1389: Firebog and Andra house frame WebP transparency', () => {
  it('build-frames.py passes -ignorebackground to FFDec', () => {
    const py = readFileSync(join(root, 'tools/tester-lab-art/build-frames.py'), 'utf8');
    assert.match(py, /'-ignorebackground'/);
  });

  it('all 12 frame WebPs exist with matching hashes in public/js/data-versions.js', () => {
    const dv = readFileSync(join(pub, 'js/data-versions.js'), 'utf8');
    for (const rel of FRAME_FILES) {
      const abs = join(pub, rel);
      assert.ok(existsSync(abs), `missing frame WebP: ${rel}`);
      const hash = createHash('sha256').update(readFileSync(abs)).digest('hex').slice(0, 8);
      assert.ok(
        dv.includes(`"${rel}": "${hash}"`),
        `data-versions.js hash mismatch for ${rel} (expected ${hash})`,
      );
    }
  });

  it('endwall, divider, and divider_end WebPs have transparent margins (alpha=0) and no baked opaque white', () => {
    const pyCode = [
      'import json, sys',
      'from PIL import Image',
      'out = {}',
      'for p in sys.argv[1:]:',
      '  im = Image.open(p).convert("RGBA")',
      '  px = list(im.get_flattened_data())',
      '  n = len(px)',
      '  trans = sum(1 for r,g,b,a in px if a == 0)',
      '  white = sum(1 for r,g,b,a in px if r >= 250 and g >= 250 and b >= 250 and a == 255)',
      '  out[p] = {"trans": trans / n, "white": white / n}',
      'print(json.dumps(out))',
    ].join('\n');
    const paths = FRAME_FILES.map((rel) => join(pub, rel));
    const raw = execFileSync('python3', ['-c', pyCode, ...paths], { encoding: 'utf8' });
    const stats = JSON.parse(raw);

    for (const rel of FRAME_FILES) {
      const s = stats[join(pub, rel)];
      assert.ok(s.white < 0.01, `${rel} has baked opaque white pixels (${(s.white * 100).toFixed(2)}%)`);
    }
    for (const rel of TRANSPARENT_MARGIN_FRAMES) {
      const s = stats[join(pub, rel)];
      assert.ok(s.trans > 0.5, `${rel} should have >50% transparent margin (got ${(s.trans * 100).toFixed(1)}%)`);
    }
  });
});
