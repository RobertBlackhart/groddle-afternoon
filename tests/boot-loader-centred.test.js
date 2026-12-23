/**
 * The loading screen at any window size (Austin's iPhone, 2026-11-12: the old card's 92vw was wider than the
 * room it had and ran off the 402 px screen). Watch it grow (2026-12-23) fills the window: the words stand on
 * the near hill, centred, never wider than the window, and nothing is sized past it.
 * Run: node --test tests/boot-loader-centred.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(join(root, 'public/style.css'), 'utf8');
const rule = (sel) => {
  const at = css.indexOf(`\n${sel} {`);
  assert.ok(at >= 0, sel);
  return css.slice(at, css.indexOf('\n}', at));
};

describe('the loading screen on a phone', () => {
  it('fills the window and cuts off what is past its edges', () => {
    const loader = rule('.boot-loader');
    assert.match(loader, /position: fixed;\s*inset: 0;/);
    assert.match(loader, /overflow: hidden;/);
  });
  it('the words are centred on the hill, at most the window wide, never a share of it in vw', () => {
    const card = rule('.boot-loader-card');
    assert.match(card, /left: 50%;/);
    assert.match(card, /transform: translateX\(-50%\);/);
    assert.match(card, /width: min\(100%, 1600px\);/);
    assert.match(card, /box-sizing: border-box;/);
    assert.match(card, /height: var\(--boot-ground\);/);
    assert.doesNotMatch(card, /vw/);
  });
  it('one column on a phone', () => {
    assert.match(css, /@media \(max-width: 700px\) \{\s*\.boot-loader \{[^}]*\}[\s\S]{0,120}\.boot-loader-card \{ grid-template-columns: minmax\(0, 1fr\);/);
  });
});
