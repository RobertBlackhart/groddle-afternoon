// Lane sitecopy (2026-12-13, after #1262): the home page showed a count that was typed and went stale.
// Every number a reader sees on the home page comes from the game's data: the stat boxes and the counts
// in the copy are <span data-stat|data-count> stamped by tools/deploy/landing-stats.mjs, the home prices
// are <span data-price> checked against their street files (tests/landing.test.js). This test reads the
// page's visible words and fails on any other figure, digits or a number word from three up, unless it is
// listed below with the reason it cannot drift. A new figure in the copy has to be stamped from the data,
// or listed here with its check.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const home = readFileSync(join(import.meta.dirname, '..', 'public', 'index.html'), 'utf8');

/** Figures the page may type, each with why it cannot go stale. `re` matches the figure in its phrase. */
const TYPED = [
  { re: /2009 to 2012/, why: 'the years Glitch ran (the kicker)' },
  { re: /the 2011 to 2012 Glitch client/, why: 'the years of the client the Classic interface copies' },
  { re: /sells back for 80% of what you paid/, why: 'tests/landing.test.js matches it to js/quarter.js SELL_BACK' },
  { re: /The 2012 image, enlarged/, why: 'the year of the picture the art pair shows' },
  { re: /Children of Ur, Eleven and Odd Giants/, why: 'a project\'s name (Eleven Giants), not a count' },
  { re: /Nineteen pieces in Tiny Speck's wardrobe files/, why: 'tests/landing.test.js counts the catalog\'s reimagined pieces' },
  { re: /All nineteen are in the character builder/, why: 'tests/landing.test.js counts the catalog\'s reimagined pieces' },
];

const NUMBER_WORDS = 'three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|hundreds|thousand|thousands|dozen|dozens';
const FIGURE = new RegExp(`\\d[\\d,.]*%?|\\b(?:${NUMBER_WORDS})\\b`, 'gi');

/** The words a reader sees: no scripts or styles, no stamped spans, no tags or attributes. */
export function visibleText(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    // Stamped from the data (landing-stats.mjs) or checked against it (data-price).
    .replace(/<span\b[^>]*\bdata-(?:stat|count|price)="[a-z]+"[^>]*>[^<]*<\/span>/g, ' ')
    // The hero street's live pills: filled by landing/street.js as you play.
    .replace(/<span data-street-(?:img|clock)>[^<]*<\/span>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|’/g, "'")
    .replace(/\s+/g, ' ');
}

describe('the home page types no figure that comes from the data', () => {
  const text = visibleText(home);

  it('strips the stamped numbers and keeps the words', () => {
    assert.ok(!/data-stat|<span/.test(text));
    assert.match(text, /How much of Ur is back/);
    assert.match(text, /game systems playable/);
    assert.ok(!/\b111\b/.test(text), 'the stamped skills count is not part of the typed text');
  });

  it('every figure left in the words is a listed one', () => {
    let rest = text;
    for (const { re } of TYPED) rest = rest.replace(re, ' ');
    const typed = [...rest.matchAll(FIGURE)].map((m) => `"${m[0]}" in "…${rest.slice(Math.max(0, m.index - 40), m.index + 40).trim()}…"`);
    assert.deepEqual(typed, [], 'stamp it from restoration/data.json (data-count) or list it in TYPED with its check');
  });

  it('every listed figure is still on the page (the list stays honest)', () => {
    for (const { re, why } of TYPED) assert.match(text, re, `${re} (${why}) is gone: drop it from TYPED`);
  });

  it('would catch a typed count', () => {
    const typed = visibleText('<p>Learn 106 skills and twelve quests, <span data-count="skills">111</span>.</p>');
    assert.deepEqual([...typed.matchAll(FIGURE)].map((m) => m[0]), ['106', 'twelve']);
  });
});
