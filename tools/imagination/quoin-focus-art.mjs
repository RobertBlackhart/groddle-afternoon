/**
 * Quoin Focus's card art (#1710, Austin 2026-12-22): Tiny Speck's three smiling quoins (the client's
 * art_quoinmultiple, CC0) with the two behind in grey and the front one in its colours, as the card leaves
 * the street's quoins. The drawing is theirs, shape for shape; only the fills of the two behind change.
 *
 * Run from the game repo root:
 *   node tools/imagination/quoin-focus-art.mjs           writes assets/imagination/cards/art_quoinfocus.svg
 *   node tools/imagination/quoin-focus-art.mjs --check   exits 1 when it is stale
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const cards = join(import.meta.dirname, '../../public/assets/imagination/cards');
export const FROM = join(cards, 'art_quoinmultiple.svg');
export const OUT = join(cards, 'art_quoinfocus.svg');

/** A colour's own brightness as a grey (Rec. 601, as a page's grayscale). */
export function greyOf(hex) {
  const n = parseInt(hex.slice(1), 16);
  const v = Math.round(0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)).toString(16).padStart(2, '0');
  return `#${v}${v}${v}`;
}
const greyed = (s) => s.replace(/#[0-9a-f]{6}\b/gi, greyOf);
/** Is the outline starting at (x, y) the front quoin's? The two behind stand left and right of it, higher up. */
const isFront = (x, y) => y > 128 && x > 95 && x < 146;

/** The art with the two quoins behind in grey (`paint` keeps the colours, for the test that nothing else moved). */
export function quoinFocusArt(svg, paint = greyed) {
  const parts = new Map(); // seam id -> which of the two it has
  // Each path is cut into the outlines of the two behind and those of the front one, drawn in the same place.
  let out = svg.replace(/<path\b[^>]*\/>/g, (tag) => {
    const d = /\sd="([^"]*)"/.exec(tag)[1];
    const id = /\sid="([^"]*)"/.exec(tag)?.[1] || '';
    if (/^M227\.55 /.test(d)) return tag; // the card's clear stage
    const outlines = d.trim().split(/(?=M)/).filter(Boolean);
    const at = (o) => /^M\s*(-?[\d.]+)[ ,]*(-?[\d.]+)/.exec(o).slice(1).map(Number);
    const back = outlines.filter((o) => !isFront(...at(o)));
    const front = outlines.filter((o) => isFront(...at(o)));
    if (id) parts.set(id, { back: back.length > 0, front: front.length > 0 });
    const part = (list) => tag.replace(d, list.join('').trim());
    return [
      back.length ? paint(part(back)) : '',
      front.length ? part(front).replace(/\sid="([^"]*)"/, ' id="$1-front"') : '',
    ].filter(Boolean).join('\n      ');
  });
  out = out.replace(/<use xlink:href="#(seam\d+)"[^>]*\/>/g, (tag, id) => {
    const has = parts.get(id);
    return [has.back ? paint(tag) : '', has.front ? tag.replace(`#${id}"`, `#${id}-front"`) : ''].filter(Boolean).join('\n      ');
  });
  // A gradient lies where its quoin does: the front one's start right of 95 and below 128.
  return out.replace(/<linearGradient\b[\s\S]*?<\/linearGradient>/g, (g) => {
    const [x, y] = /matrix\([^)]*?([\d.]+), ([\d.]+)\)/.exec(g).slice(1).map(Number);
    return isFront(x, y) ? g : paint(g);
  });
}

if (process.argv[1] === import.meta.filename) {
  const next = quoinFocusArt(readFileSync(FROM, 'utf8'));
  if (process.argv.includes('--check')) {
    if (!existsSync(OUT) || readFileSync(OUT, 'utf8') !== next) {
      console.error('art_quoinfocus.svg is stale: run node tools/imagination/quoin-focus-art.mjs');
      process.exit(1);
    }
  } else {
    writeFileSync(OUT, next);
    console.log(`wrote ${OUT}`);
  }
}
