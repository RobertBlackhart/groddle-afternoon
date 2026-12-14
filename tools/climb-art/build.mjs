#!/usr/bin/env node
/**
 * The climb lab's art pack (lane climblab, Austin 2026-12-12: "Feel free to create an artwork pack for
 * anything you might need"). Ours: drawn here as code (SVG), in the look of Tiny Speck's alpine set
 * (the al1 cliff faces and ledges: flat warm greys, light and dark streaks, no outlines on rock; items
 * with soft dark outlines and a highlight), rasterised by rsvg-convert at 3x and written as lossless
 * WebP (tools/webp-lossless.mjs) into public/assets/sprites/made/climb-lab/. No Tiny Speck picture is
 * traced or copied: Glitch never drew a rope, harness, carabiner, piton or chalk bag (GSJS has no such
 * item), so there is no original to compare with. CC0 (own-work-CC0), listed in
 * tools/provenance/made-sprites.json as an experiment (off the Made for Groddle page).
 *
 *   node tools/climb-art/build.mjs            draw every piece, write built.json and the contact sheet
 *   node tools/climb-art/build.mjs --check    the pieces' drawings and files are the ones built.json names
 *   node tools/climb-art/build.mjs --sheet=<png>  also write the contact sheet there
 *
 * built.json: per piece its 1x size, file, sha256 of the file and of its drawing (the SVG text), and
 * for a sheet its cell grid. The game reads the sizes from js/climb-lab-art.js (kept in step by a test).
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeLosslessWebp } from '../webp-lossless.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const OUT_DIR = join(root, 'public/assets/sprites/made/climb-lab');
const BUILT = join(here, 'built.json');
const SCALE = 3;

const sha = (b) => createHash('sha256').update(b).digest('hex');

/** A small seeded random (mulberry32), so every drawing is the same each build. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n) => Number(n.toFixed(2));

// The alpine rock's greys (matched by eye to Tiny Speck's al1 cliff faces).
const ROCK = { base: '#9d9384', light: '#b7ad9f', pale: '#c9c0b2', dark: '#7c7368', deep: '#635c53', under: '#4f4943' };
const LINE = '#3f2f24';
const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

/** Vertical streaks (the al1 look) over a w x h box, wrapped so the tile repeats both ways. */
function streaks(w, h, seed, { n = 18, wrap = true, y0 = 0 } = {}) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i += 1) {
    const x = r() * w;
    const sw = 3 + r() * 7;
    const len = h * (0.35 + r() * 0.6);
    const y = y0 + r() * h;
    const col = r() < 0.5 ? ROCK.light : r() < 0.6 ? ROCK.dark : ROCK.pale;
    const op = f(0.55 + r() * 0.4);
    const pieces = wrap ? [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h], [w, h], [-w, -h], [w, -h], [-w, h]] : [[0, 0]];
    for (const [dx, dy] of pieces) {
      out += `<rect x="${f(x + dx)}" y="${f(y + dy)}" width="${f(sw)}" height="${f(len)}" rx="${f(sw / 2)}" fill="${col}" opacity="${op}"/>`;
    }
  }
  // A few cross cracks, as the al1 faces have.
  for (let i = 0; i < 4; i += 1) {
    const x = r() * w;
    const y = y0 + r() * h;
    const cw = 10 + r() * 16;
    const pieces = wrap ? [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]] : [[0, 0]];
    for (const [dx, dy] of pieces) out += `<rect x="${f(x + dx)}" y="${f(y + dy)}" width="${f(cw)}" height="2.2" rx="1.1" fill="${ROCK.deep}" opacity="0.7"/>`;
  }
  return out;
}

/** An edge outline along the top of a strip: small bumps either side of y = edge. */
function bumpyEdge(w, edge, seed, amp = 3, step = 8) {
  const r = rng(seed);
  const pts = [];
  for (let x = 0; x <= w; x += step) pts.push([x, edge + (x === 0 || x === w ? 0 : (r() - 0.5) * 2 * amp)]);
  return pts;
}
const path = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join(' ');

function tuft(x, y, s = 1, col = '#7c9a3c') {
  return `<path d="M${f(x - 5 * s)} ${f(y)} Q${f(x - 4 * s)} ${f(y - 7 * s)} ${f(x - 1 * s)} ${f(y - 9 * s)} Q${f(x)} ${f(y - 4 * s)} ${f(x + 1 * s)} ${f(y - 10 * s)} Q${f(x + 2 * s)} ${f(y - 4 * s)} ${f(x + 5 * s)} ${f(y - 7 * s)} Q${f(x + 4 * s)} ${f(y - 2 * s)} ${f(x + 5 * s)} ${f(y)} Z" fill="${col}"/>` +
    `<path d="M${f(x - 2 * s)} ${f(y)} Q${f(x - 1 * s)} ${f(y - 5 * s)} ${f(x)} ${f(y - 7 * s)}" stroke="#a8c45a" stroke-width="${f(1.1 * s)}" fill="none" stroke-linecap="round"/>`;
}
function pebble(x, y, rx, ry, seed) {
  const r = rng(seed);
  const c = r() < 0.5 ? ROCK.light : ROCK.pale;
  return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${ROCK.dark}"/><ellipse cx="${f(x - rx * 0.15)}" cy="${f(y - ry * 0.2)}" rx="${f(rx * 0.85)}" ry="${f(ry * 0.75)}" fill="${c}"/>`;
}

// ---------------------------------------------------------------- the pieces

const PIECES = [];
const piece = (id, w, h, body, extra = {}) => PIECES.push({ id, w, h, svg: svg(w, h, body), ...extra });

// Rock fill: a 128 x 128 tile that repeats both ways (the rock mass behind the climbing edge).
piece('rock_fill', 128, 128, `<rect width="128" height="128" fill="${ROCK.base}"/>${streaks(128, 128, 11, { n: 22 })}`, { use: 'tiled fill of the rock mass behind the profile' });

// Edge strips, 64 long, tiled along the profile: the edge line is at y = 10, rock below it, extras above.
const EDGE_W = 64;
const EDGE_H = 46;
const EDGE_Y = 10;
function edgeStrip(kind, seed) {
  const pts = bumpyEdge(EDGE_W, EDGE_Y, seed, kind === 'slab' ? 1.5 : kind === 'ledge' ? 1 : 3, 8);
  const body = `${path(pts)} L${EDGE_W} ${EDGE_H} L0 ${EDGE_H} Z`;
  const clip = `<clipPath id="c${seed}"><path d="${body}"/></clipPath>`;
  let inner = `<path d="${body}" fill="${ROCK.base}"/>`;
  inner += `<g clip-path="url(#c${seed})">${streaks(EDGE_W, EDGE_H, seed + 1, { n: 10, wrap: false })}`;
  // The lit rim along the edge.
  const rim = kind === 'overhang' ? ROCK.dark : ROCK.pale;
  inner += `<path d="${path(pts.map(([x, y]) => [x, y + 1.5]))}" stroke="${rim}" stroke-width="${kind === 'ledge' ? 6 : 4}" fill="none" stroke-linecap="round"/>`;
  if (kind === 'ledge') inner += `<rect x="0" y="${EDGE_Y + 4}" width="${EDGE_W}" height="5" fill="${ROCK.light}" opacity="0.8"/>`;
  if (kind === 'overhang') inner += `<rect x="0" y="${EDGE_Y}" width="${EDGE_W}" height="16" fill="${ROCK.under}" opacity="0.45"/>`;
  // The soft fade into the fill below, so the strip sits on the mass with no seam.
  inner += `</g>`;
  const r = rng(seed + 7);
  if (kind === 'slab') {
    inner += tuft(14 + r() * 8, EDGE_Y + 1, 0.8) + pebble(40 + r() * 8, EDGE_Y - 1, 3.2, 2.2, seed + 3);
  } else if (kind === 'ledge') {
    inner += tuft(10, EDGE_Y + 1, 1) + tuft(46 + r() * 6, EDGE_Y + 1, 0.8, '#6f8c33') + pebble(30, EDGE_Y - 1.5, 4, 2.6, seed + 5) + pebble(56, EDGE_Y - 1, 2.5, 1.8, seed + 6);
  } else if (kind === 'overhang') {
    // Drips and nubs on the lip's outward side.
    for (const x of [12, 33, 51]) {
      const len = 4 + r() * 5;
      inner += `<path d="M${x - 3} ${EDGE_Y + 1} Q${x} ${EDGE_Y - len} ${x + 3} ${EDGE_Y + 1} Z" fill="${ROCK.dark}"/>`;
    }
  } else {
    inner += pebble(22 + r() * 18, EDGE_Y + 4, 3, 2, seed + 9);
  }
  return clip + inner;
}
for (const [kind, seed] of [['face', 21], ['slab', 31], ['ledge', 41], ['overhang', 51]]) {
  piece(`rock_edge_${kind}`, EDGE_W, EDGE_H, edgeStrip(kind, seed), { edgeY: EDGE_Y, use: `the climbing edge on a ${kind}, tiled along the profile (edge line at y ${EDGE_Y})` });
}

// Holds: a sheet, five shapes across (jug, crimp, sloper, pinch, pocket), four colours down.
const HOLD_W = 28;
const HOLD_H = 24;
const HOLD_SHAPES = ['jug', 'crimp', 'sloper', 'pinch', 'pocket'];
const HOLD_COLOURS = [
  ['#f08a24', '#ffc27a', '#a8510b'],
  ['#2bb3a3', '#8de6da', '#14695f'],
  ['#9b5fc0', '#d2a9ea', '#5c2f7a'],
  ['#f2c230', '#fff0a0', '#a37a0c'],
];
function hold(shape, [c, hi, lo], ox, oy) {
  const cx = ox + HOLD_W / 2;
  const cy = oy + HOLD_H / 2 + 1;
  const o = `stroke="${LINE}" stroke-width="0.9"`;
  let s = '';
  if (shape === 'jug') {
    s += `<path d="M${cx - 11} ${cy - 2} Q${cx - 10} ${cy + 9} ${cx} ${cy + 9} Q${cx + 10} ${cy + 9} ${cx + 11} ${cy - 2} Q${cx} ${cy - 9} ${cx - 11} ${cy - 2} Z" fill="${c}" ${o}/>`;
    s += `<path d="M${cx - 7} ${cy - 1} Q${cx} ${cy - 5} ${cx + 7} ${cy - 1} Q${cx} ${cy + 3} ${cx - 7} ${cy - 1} Z" fill="${lo}"/>`;
    s += `<path d="M${cx - 8} ${cy + 4} Q${cx - 3} ${cy + 7} ${cx + 2} ${cy + 6}" stroke="${hi}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  } else if (shape === 'crimp') {
    s += `<path d="M${cx - 12} ${cy + 1} Q${cx - 11} ${cy - 4} ${cx} ${cy - 4} Q${cx + 11} ${cy - 4} ${cx + 12} ${cy + 1} Q${cx} ${cy + 6} ${cx - 12} ${cy + 1} Z" fill="${c}" ${o}/>`;
    s += `<path d="M${cx - 9} ${cy - 2} L${cx + 9} ${cy - 2}" stroke="${hi}" stroke-width="1.5" stroke-linecap="round"/>`;
  } else if (shape === 'sloper') {
    s += `<ellipse cx="${cx}" cy="${cy + 1}" rx="11" ry="8" fill="${c}" ${o}/>`;
    s += `<ellipse cx="${cx - 3}" cy="${cy - 2}" rx="5" ry="3" fill="${hi}" opacity="0.85"/>`;
    s += `<path d="M${cx - 8} ${cy + 5} Q${cx} ${cy + 9} ${cx + 8} ${cy + 5}" stroke="${lo}" stroke-width="1.4" fill="none"/>`;
  } else if (shape === 'pinch') {
    s += `<path d="M${cx - 5} ${cy - 10} Q${cx + 6} ${cy - 10} ${cx + 6} ${cy} Q${cx + 6} ${cy + 10} ${cx - 2} ${cy + 10} Q${cx - 8} ${cy + 6} ${cx - 6} ${cy - 2} Q${cx - 8} ${cy - 9} ${cx - 5} ${cy - 10} Z" fill="${c}" ${o}/>`;
    s += `<path d="M${cx - 3} ${cy - 7} Q${cx + 2} ${cy - 3} ${cx + 1} ${cy + 5}" stroke="${hi}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  } else {
    s += `<ellipse cx="${cx}" cy="${cy}" rx="11" ry="9" fill="${c}" ${o}/>`;
    s += `<ellipse cx="${cx + 1}" cy="${cy + 1}" rx="5" ry="3.6" fill="${lo}"/>`;
    s += `<path d="M${cx - 8} ${cy - 3} Q${cx - 4} ${cy - 7} ${cx + 2} ${cy - 7}" stroke="${hi}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  }
  // The bolt, and last session's chalk.
  s += `<circle cx="${cx + (shape === 'pocket' ? -6 : 0)}" cy="${cy + (shape === 'pocket' ? 4 : shape === 'pinch' ? 2 : 2)}" r="1.4" fill="#3b3b44"/>`;
  s += `<ellipse cx="${cx - 2}" cy="${cy - 5}" rx="5" ry="1.6" fill="#ffffff" opacity="0.45"/>`;
  return s;
}
{
  let body = '';
  HOLD_COLOURS.forEach((col, row) => HOLD_SHAPES.forEach((shape, i) => { body += hold(shape, col, i * HOLD_W, row * HOLD_H); }));
  piece('climb_holds', HOLD_W * HOLD_SHAPES.length, HOLD_H * HOLD_COLOURS.length, body, {
    cell: [HOLD_W, HOLD_H], shapes: HOLD_SHAPES, colours: HOLD_COLOURS.map((c) => c[0]),
    use: 'the free climber\'s holds on the rock (one cell each: shapes across, colours down)',
  });
}

// Rope: the coil (the pack item) and the in-world segment the rope is drawn with (a strip that tiles along its length).
{
  const red = '#d8572a';
  const pale = '#f6a95e';
  const dark = '#8e3519';
  let body = '';
  for (const [rx, ry, dy] of [[15, 9, 4], [13, 8, 2], [11, 7, 0], [9, 6, -2]]) {
    body += `<ellipse cx="20" cy="${21 + dy}" rx="${rx}" ry="${ry}" fill="none" stroke="${LINE}" stroke-width="5.2"/>`;
    body += `<ellipse cx="20" cy="${21 + dy}" rx="${rx}" ry="${ry}" fill="none" stroke="${red}" stroke-width="3.6"/>`;
    body += `<ellipse cx="20" cy="${21 + dy}" rx="${rx}" ry="${ry}" fill="none" stroke="${pale}" stroke-width="1.2" stroke-dasharray="2.2 3"/>`;
  }
  // The tie around the coil and a tail.
  body += `<rect x="16.5" y="9" width="7" height="22" rx="2.5" fill="#3a6fb5" stroke="${LINE}" stroke-width="1"/><rect x="18" y="11" width="1.5" height="18" fill="#8fb7ea"/>`;
  body += `<path d="M30 30 Q36 34 34 38" stroke="${LINE}" stroke-width="4.4" fill="none" stroke-linecap="round"/><path d="M30 30 Q36 34 34 38" stroke="${red}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
  piece('climb_rope', 40, 40, body, { use: 'the Climbing Rope item (pack icon)' });
  let seg = `<rect y="1" width="32" height="6" rx="0" fill="${red}"/>`;
  for (let x = -8; x < 40; x += 8) seg += `<path d="M${x} 7 L${x + 6} 1" stroke="${pale}" stroke-width="2" /><path d="M${x + 3} 7 L${x + 9} 1" stroke="${dark}" stroke-width="1" opacity="0.6"/>`;
  seg += `<rect y="0.4" width="32" height="1" fill="${dark}" opacity="0.8"/><rect y="6.6" width="32" height="1" fill="${dark}" opacity="0.8"/>`;
  piece('climb_rope_segment', 32, 8, seg, { use: 'the rope between harness and anchor, tiled and stretched along it' });
}

// Harness (pack icon): waist belt, leg loops, buckle, belay loop.
piece('climb_harness', 40, 40,
  `<path d="M6 12 Q20 6 34 12 L34 18 Q20 13 6 18 Z" fill="#3a6fb5" stroke="${LINE}" stroke-width="1.2"/>` +
  `<path d="M8 13 Q20 8 32 13" stroke="#8fb7ea" stroke-width="1.2" fill="none"/>` +
  `<ellipse cx="12" cy="27" rx="6.5" ry="8" fill="none" stroke="${LINE}" stroke-width="4.6"/><ellipse cx="12" cy="27" rx="6.5" ry="8" fill="none" stroke="#e5a72d" stroke-width="3"/>` +
  `<ellipse cx="28" cy="27" rx="6.5" ry="8" fill="none" stroke="${LINE}" stroke-width="4.6"/><ellipse cx="28" cy="27" rx="6.5" ry="8" fill="none" stroke="#e5a72d" stroke-width="3"/>` +
  `<path d="M17 17 Q20 26 23 17" fill="none" stroke="${LINE}" stroke-width="4.2"/><path d="M17 17 Q20 26 23 17" fill="none" stroke="#e5502d" stroke-width="2.6"/>` +
  `<rect x="16" y="10.5" width="8" height="7" rx="1.5" fill="#c9d2da" stroke="${LINE}" stroke-width="1"/><rect x="18" y="12.5" width="4" height="3" fill="#7d8790"/>`,
  { use: 'the Climbing Harness item (pack icon)' });

// Carabiner: an orange D with a silver gate (pack icon, and drawn small at each anchor).
const carabiner = (s = 1, ox = 0, oy = 0) =>
  `<g transform="translate(${ox} ${oy}) scale(${s})"><path d="M14 4 Q26 4 27 16 Q28 30 18 35 Q10 37 9 28 L9 10 Q9 4 14 4 Z" fill="none" stroke="${LINE}" stroke-width="6"/>` +
  `<path d="M14 4 Q26 4 27 16 Q28 30 18 35 Q10 37 9 28 L9 10 Q9 4 14 4 Z" fill="none" stroke="#f08a24" stroke-width="4"/>` +
  `<path d="M16 6 Q24 7 25 16" fill="none" stroke="#ffc27a" stroke-width="1.4" stroke-linecap="round"/>` +
  `<path d="M9 11 L9 27" stroke="${LINE}" stroke-width="3.6"/><path d="M9 11 L9 27" stroke="#d6dde3" stroke-width="2"/></g>`;
piece('climb_carabiner', 40, 40, carabiner(1, 2, 0), { use: 'a carabiner (pack icon; drawn small at each anchor)' });

// Piton: a steel spike with an eye (pack icon).
piece('climb_piton', 40, 40,
  `<path d="M6 30 L30 12 L33 15 L10 33 Z" fill="#aab4bd" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"/>` +
  `<path d="M8 30 L30 13.5" stroke="#e3e9ee" stroke-width="1.2"/>` +
  `<circle cx="31" cy="12" r="6.5" fill="none" stroke="${LINE}" stroke-width="4.4"/><circle cx="31" cy="12" r="6.5" fill="none" stroke="#c4ccd3" stroke-width="2.8"/>` +
  `<path d="M27 8 Q31 5.5 35 8" stroke="#f4f7f9" stroke-width="1" fill="none"/>`,
  { use: 'the Piton item (pack icon)' });

// Bolt anchor (in the world): a hanger plate, its bolt and a carabiner hanging from it.
piece('climb_anchor', 24, 34,
  `<path d="M6 3 L18 3 Q21 3 21 7 L21 12 Q21 18 12 18 Q3 18 3 12 L3 7 Q3 3 6 3 Z" fill="#b8c2cc" stroke="${LINE}" stroke-width="1.1"/>` +
  `<circle cx="12" cy="7.5" r="2.6" fill="#6d7780" stroke="${LINE}" stroke-width="0.8"/><circle cx="12" cy="14" r="2.4" fill="#4b5258"/>` +
  carabiner(0.5, 7.5, 14.5),
  { use: 'an anchor on the rock where the rope runs (bolt hanger with a carabiner)', pivot: [12, 32] });

// Chalk bag (pack icon) and chalk puff (in the world).
piece('climb_chalk', 40, 40,
  `<path d="M9 14 L31 14 L29 34 Q20 38 11 34 Z" fill="#8e3fb0" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"/>` +
  `<path d="M12 18 L13 32" stroke="#c48ae0" stroke-width="1.6" stroke-linecap="round"/>` +
  `<ellipse cx="20" cy="14" rx="11.5" ry="4.5" fill="#f4efe6" stroke="${LINE}" stroke-width="1.1"/>` +
  `<ellipse cx="20" cy="13.4" rx="8" ry="2.4" fill="#ffffff"/>` +
  `<circle cx="13" cy="8" r="3" fill="#ffffff" opacity="0.8"/><circle cx="18" cy="5.5" r="2.2" fill="#ffffff" opacity="0.65"/><circle cx="24" cy="7.5" r="2.6" fill="#ffffff" opacity="0.7"/>` +
  `<path d="M29 18 Q35 20 33 26" stroke="${LINE}" stroke-width="1" fill="none"/>`,
  { use: 'the Chalk Bag item (pack icon)' });
{
  const r = rng(71);
  let body = '';
  for (let i = 0; i < 9; i += 1) {
    const x = 10 + r() * 28;
    const y = 10 + r() * 20;
    const rad = 5 + r() * 7;
    body += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="#ffffff" opacity="${f(0.35 + r() * 0.35)}"/>`;
  }
  for (let i = 0; i < 8; i += 1) body += `<circle cx="${f(4 + r() * 40)}" cy="${f(4 + r() * 32)}" r="${f(0.8 + r() * 1.4)}" fill="#ffffff" opacity="0.8"/>`;
  piece('chalk_puff', 48, 40, body, { use: 'the puff of chalk at each grab' });
}

// The summit: a cairn and a flag on a pole.
{
  let body = '';
  const stones = [[35, 74, 26, 10], [33, 60, 21, 9], [37, 47, 17, 8], [34, 35, 13, 7], [36, 25, 9, 6]];
  stones.forEach(([x, y, rx, ry], i) => { body += pebble(x, y, rx, ry, 80 + i); });
  body += `<rect x="12" y="76" width="48" height="6" rx="3" fill="${ROCK.deep}" opacity="0.5"/>`;
  piece('summit_cairn', 70, 84, body, { use: 'the cairn on the summit ledge', pivot: [35, 82] });
  let flag = `<rect x="7" y="8" width="3.4" height="108" rx="1.7" fill="#8a5a2b" stroke="${LINE}" stroke-width="0.9"/>`;
  flag += `<circle cx="8.7" cy="7" r="3.2" fill="#f2c230" stroke="${LINE}" stroke-width="0.9"/>`;
  flag += `<path d="M10 12 Q30 8 52 16 Q38 24 50 34 Q28 28 10 36 Z" fill="#e5502d" stroke="${LINE}" stroke-width="1.1" stroke-linejoin="round"/>`;
  flag += `<path d="M16 30 L24 19 L29 25 L33 21 L40 30 Z" fill="#ffffff" opacity="0.92"/>`;
  flag += `<path d="M12 14 Q28 11 44 16" stroke="#ff9a73" stroke-width="1.4" fill="none"/>`;
  piece('summit_flag', 56, 120, flag, { use: 'the flag on the summit', pivot: [8, 118] });
}

// Avatar overlays: the harness worn at the waist (side on, for the wall-walk), the chalk bag on the back (free climb).
piece('harness_worn', 40, 22,
  `<path d="M3 4 Q20 1 37 4 L37 10 Q20 7 3 10 Z" fill="#3a6fb5" stroke="${LINE}" stroke-width="1"/>` +
  `<path d="M5 5 Q20 2.5 35 5" stroke="#8fb7ea" stroke-width="1" fill="none"/>` +
  `<path d="M8 9 Q11 18 17 19" stroke="${LINE}" stroke-width="3.6" fill="none"/><path d="M8 9 Q11 18 17 19" stroke="#e5a72d" stroke-width="2.2" fill="none"/>` +
  `<path d="M32 9 Q29 18 23 19" stroke="${LINE}" stroke-width="3.6" fill="none"/><path d="M32 9 Q29 18 23 19" stroke="#e5a72d" stroke-width="2.2" fill="none"/>` +
  `<rect x="16" y="2.5" width="8" height="7" rx="1.5" fill="#c9d2da" stroke="${LINE}" stroke-width="0.9"/>` +
  carabiner(0.32, 16.5, 9),
  { use: 'the harness a roped climber wears (drawn over the avatar at the waist)', pivot: [20, 6] });
piece('chalkbag_worn', 18, 22,
  `<path d="M1 3 L17 3" stroke="${LINE}" stroke-width="2.4"/><path d="M1 3 L17 3" stroke="#3a3a3a" stroke-width="1.2"/>` +
  `<path d="M3 5 L15 5 L14 19 Q9 21.5 4 19 Z" fill="#8e3fb0" stroke="${LINE}" stroke-width="1" stroke-linejoin="round"/>` +
  `<ellipse cx="9" cy="5" rx="6.5" ry="2.4" fill="#f4efe6" stroke="${LINE}" stroke-width="0.8"/><path d="M5 8 L5.5 17" stroke="#c48ae0" stroke-width="1.2"/>`,
  { use: 'the chalk bag on a free climber\'s back (drawn over the avatar at the waist)', pivot: [9, 3] });

export const CLIMB_ART_PIECES = PIECES;

// ---------------------------------------------------------------- build / check

const fileOf = (p) => `public/assets/sprites/made/climb-lab/${p.id}@3x.webp`;

function render(p, dir) {
  const svgPath = join(dir, `${p.id}.svg`);
  const png = join(dir, `${p.id}.png`);
  writeFileSync(svgPath, p.svg);
  execFileSync('rsvg-convert', ['-w', String(p.w * SCALE), '-h', String(p.h * SCALE), '-o', png, svgPath]);
  return png;
}

function meta(p) {
  const { svg: text, ...rest } = p;
  return { ...rest, file: fileOf(p), svgSha256: sha(text) };
}

/** The contact sheet's label font (a system font; the sheet is a scratch picture, never shipped). */
const SHEET_FONT = ['/usr/share/fonts/noto/NotoSans-Regular.ttf', '/usr/share/fonts/TTF/DejaVuSans.ttf'].find((p) => existsSync(p)) || 'Helvetica';

function contactSheet(dir, out) {
  const tiles = [];
  for (const p of PIECES) {
    const png = join(dir, `${p.id}.png`);
    // Each piece over a sky tile, labelled, at 3x (shrunk to fit a tile where bigger).
    const lab = join(dir, `${p.id}-tile.png`);
    execFileSync('magick', ['-background', '#9cc7e4', png, '-resize', '240x240>', '-gravity', 'center', '-extent', '260x260', '-background', '#f6f1e7', '-fill', '#3f2f24', '-font', SHEET_FONT, '-pointsize', '15', `label:${p.id}`, '-append', lab]);
    tiles.push(lab);
  }
  execFileSync('magick', ['montage', ...tiles, '-tile', '6x', '-geometry', '+8+8', '-background', '#f6f1e7', out]);
}

const LEDGER = join(root, 'tools/provenance/made-sprites.json');
const MADE_ON = '2026-12-12';

/** Each piece's row in the made-sprite ledger (tools/provenance/made-sprites.json), as an experiment. */
export function provenanceRow(p) {
  return {
    file: p.file,
    sha256: p.sha256,
    licence: 'own-work-CC0',
    author: 'Austin Ginder (directed), Claude (drew it as code)',
    tool: 'Claude, drawing it in code (SVG in tools/climb-art/build.mjs, rsvg-convert at 3x, lossless WebP)',
    made: MADE_ON,
    experiment: true,
    uses: [`the climb lab (lane climblab, ?climblab=): ${p.use}`],
    prompt: 'Austin 2026-12-12: "Feel free to create an artwork pack for anything you might need" for the climb lab: rope (coil and an in-world segment), harness, carabiner, piton and bolt anchor, chalk bag and puff, holds in several shapes and colours, rock-face pieces for slabs, faces, ledges and overhang lips, a summit cairn and flag, and the avatar overlays for the harness and the free-climb pose, in Glitch\'s style.',
    inputs: [`own:${p.id} drawn as code in tools/climb-art/build.mjs; no picture went into it (the rock's greys matched by eye to Tiny Speck's al1 cliff faces)`],
    source: { tool: 'tools/climb-art/build.mjs', files: 'every piece hashed with its drawing in tools/climb-art/built.json' },
  };
}

function writeProvenance(pieces) {
  const ledger = JSON.parse(readFileSync(LEDGER, 'utf8'));
  for (const p of pieces) ledger.sprites[`climb_lab_${p.id}`] = provenanceRow(p);
  writeFileSync(LEDGER, `${JSON.stringify(ledger, null, 2)}\n`);
}

function main() {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const sheetArg = args.find((a) => a.startsWith('--sheet='))?.slice(8);
  if (check) {
    const built = JSON.parse(readFileSync(BUILT, 'utf8'));
    const problems = [];
    const want = PIECES.map(meta);
    if (built.pieces.length !== want.length) problems.push(`built.json has ${built.pieces.length} pieces, the drawings ${want.length}`);
    for (const m of want) {
      const b = built.pieces.find((x) => x.id === m.id);
      if (!b) { problems.push(`${m.id}: not in built.json`); continue; }
      if (b.svgSha256 !== m.svgSha256) problems.push(`${m.id}: its drawing changed since the last build`);
      const abs = join(root, b.file);
      if (!existsSync(abs)) problems.push(`${b.file}: missing`);
      else if (sha(readFileSync(abs)) !== b.sha256) problems.push(`${b.file}: not the bytes built.json names`);
    }
    if (problems.length) {
      console.error(problems.join('\n'));
      console.error('Rerun: node tools/climb-art/build.mjs');
      process.exit(1);
    }
    console.log(`climb-art: ${want.length} pieces match built.json`);
    return;
  }
  mkdirSync(OUT_DIR, { recursive: true });
  const dir = mkdtempSync(join(process.env.GRODDLE_TMP || join(process.env.HOME, '.cache/groddle/tmp'), 'climb-art-'));
  try {
    const pieces = [];
    for (const p of PIECES) {
      const png = render(p, dir);
      const out = join(root, fileOf(p));
      encodeLosslessWebp(png, out);
      pieces.push({ ...meta(p), sha256: sha(readFileSync(out)) });
    }
    const built = {
      about: 'Written by tools/climb-art/build.mjs. Do not edit: rerun it. The climb lab\'s own art (ours, own-work-CC0, drawn as code, no input picture): per piece its 1x size, file (3x lossless WebP), the sha256 of the file and of its drawing, and what it is for.',
      tool: `rsvg-convert at ${SCALE}x, then cwebp lossless (tools/webp-lossless.mjs)`,
      pieces,
    };
    writeFileSync(BUILT, `${JSON.stringify(built, null, 2)}\n`);
    writeProvenance(pieces);
    if (sheetArg) contactSheet(dir, sheetArg);
    console.log(`climb-art: wrote ${pieces.length} pieces to ${relative(root, OUT_DIR)}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
