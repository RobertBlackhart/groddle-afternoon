/**
 * makeWorldLabel (js/world-text.js) takes one options object, `{ text, style }`, as PIXI.Text does.
 * The #1462 signpost Edit button and the #1465 hall vote flag called it as (PIXI, words, style): the
 * words spread into the options as single letters and both drew with no label at all.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { makeWorldLabel } from '../public/js/world-text.js?v=965e337a';

const ROOT = join(import.meta.dirname, '..', 'public', 'js');

function jsFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) jsFiles(p, out);
    else if (name.endsWith('.js')) out.push(p);
  }
  return out;
}

describe('makeWorldLabel calls', () => {
  it('every call passes one options object after PIXI', () => {
    const bad = [];
    for (const file of jsFiles(ROOT)) {
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/makeWorldLabel\(\s*PIXI\s*,\s*([^\s{])/g)) {
        const rest = src.slice(m.index + m[0].length - 1, m.index + m[0].length + 40);
        if (/^(options|opts)\b/.test(rest)) continue;
        bad.push(`${file.slice(ROOT.length + 1)}: makeWorldLabel(PIXI, ${rest.split('\n')[0]}`);
      }
    }
    assert.deepEqual(bad, []);
  });

  it('draws the words it is given', () => {
    class Text { constructor(o) { this.text = o.text; this.style = o.style; } }
    const label = makeWorldLabel({ Text }, { text: 'Edit', style: { fontSize: 13 } });
    assert.equal(label.text, 'Edit');
  });
});
