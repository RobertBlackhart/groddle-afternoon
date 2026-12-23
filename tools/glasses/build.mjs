#!/usr/bin/env node
/**
 * The character builder's glasses (#1741, I738; Austin 2026-12-22, call 300 option A): four pairs drawn here in
 * code, in Tiny Speck's flat shaded style. Glitch had no eyewear of its own (a few hats and masks had goggles), so
 * the slot (public/js/avatar-rig.js GLASSES_ROWS), the pairs and their colours are ours: inventions entry
 * avatar-glasses.
 *
 * Drawn in the head's own space, where Glitch's eyes sit in every frame: the near eye at (4.8, -19.8), the far one
 * at (26.7, -19.3), the nose at (18.1, -11.5), the near ear at (-16.5, -14.8). The frame is light grey (color_1)
 * and the lens (color_2), so a colourway tints them the way Glitch's own colour filters do.
 *
 *   public/assets/avatar/articles/glasses/<name>.json (+ .idle.json)   the pairs
 *   public/assets/avatar/catalog.json                                  types.glasses
 *
 *   node tools/glasses/build.mjs [--check]
 *
 * tools/avatar-compositor/build.mjs data, which rebuilds that folder and the catalog from Tiny Speck's files, adds
 * them again through addGlasses().
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'assets', 'avatar');
const SOURCE = 'ours (tools/glasses/build.mjs)';

// —— Paths ——
const r2 = (v) => Math.round(v * 100) / 100;
const K = 0.5523;
const P = (...parts) => parts.map((p) => (typeof p === 'number' ? r2(p) : p)).join(' ');
/** An ellipse. */
const oval = (cx, cy, rx, ry) => P('M', cx + rx, cy, 'C', cx + rx, cy + ry * K, cx + rx * K, cy + ry, cx, cy + ry, 'C', cx - rx * K, cy + ry, cx - rx, cy + ry * K, cx - rx, cy,
  'C', cx - rx, cy - ry * K, cx - rx * K, cy - ry, cx, cy - ry, 'C', cx + rx * K, cy - ry, cx + rx, cy - ry * K, cx + rx, cy, 'Z');
/** A closed shape through corners [x, y, radius], each rounded. */
function corners(list) {
  const out = []; const n = list.length;
  list.forEach(([x, y, r], i) => {
    const [px, py] = list[(i + n - 1) % n]; const [qx, qy] = list[(i + 1) % n];
    const a = Math.hypot(px - x, py - y); const b = Math.hypot(qx - x, qy - y);
    const s = [x + ((px - x) / a) * r, y + ((py - y) / a) * r]; const e = [x + ((qx - x) / b) * r, y + ((qy - y) / b) * r];
    out.push(i ? 'L' : 'M', ...s, 'Q', x, y, ...e);
  });
  return P(...out, 'Z');
}

// —— Paint: a list of layers, each { d, fill | line, w, g } ——
const grey = (v, a = 1) => [v, v, v, a];
const FRAME = 'color_1'; const LENS = 'color_2';
const EDGE = grey(140); const BODY = grey(230); const LIGHT = grey(250);
const fill = (d, f, g = null) => ({ d, fill: f, g });
const line = (d, c, w, g = null, cap = 'round') => ({ d, line: c, w, g, cap });
/** A frame line: a darker edge, the frame's colour in it. */
const wire = (d, w) => [line(d, EDGE, w + 1.1, FRAME), line(d, BODY, w, FRAME)];
/** A shine along the top left of a wire. */
const shine = (d, w = 0.8) => line(d, LIGHT, w, FRAME);
/** Clear glass, with a slanted glint inside it (`at`: its middle, `h` its height). */
const glint = (x, y, h, w, a) => fill(P('M', x + h * 0.24, y - h / 2, 'L', x + h * 0.24 + w, y - h / 2, 'L', x - h * 0.24 + w, y + h / 2, 'L', x - h * 0.24, y + h / 2, 'Z'), grey(255, a));
const CLEAR = [236, 246, 250, 0.3];

/**
 * The arm from the near lens back behind the ear, which hides its end. It stops there: a full mask covers the ear and
 * is little wider, so the hook the first pairs had behind it stuck out at the back of the head (#1750).
 */
const arm = (x, y) => P('M', x, y, 'C', x - 4, y - 0.2, -10.6, -20.8, -15, -19.4);

const NEAR = [5.2, -19]; const FAR = [25.7, -18.6];

function rectangular() {
  const near = corners([[-4.6, -25.6, 3], [14.8, -25.4, 3], [14, -12.8, 4], [-3.8, -12.8, 4]]);
  const far = corners([[19.4, -25.2, 2.6], [32, -24.8, 2.4], [31.2, -12.8, 3], [20.2, -12.8, 3.4]]);
  return [
    ...wire(arm(-4.6, -23), 1.9),
    fill(near, CLEAR), fill(far, CLEAR), glint(8.4, -19.1, 10, 3, 0.55), glint(12, -19.1, 10, 1.1, 0.45), glint(26.8, -18.9, 9.6, 2, 0.55),
    ...wire(P('M', 14.6, -21.4, 'C', 16, -23, 18.2, -23, 19.6, -21.2), 1.9),
    ...wire(far, 1.9), ...wire(near, 2.1),
    shine(P('M', -2, -25.7, 'L', 9, -25.6)), shine(P('M', 21.8, -25.2, 'L', 28, -25.05), 0.7),
  ];
}

function round() {
  const near = oval(NEAR[0], NEAR[1], 9.5, 9.3); const far = oval(FAR[0], FAR[1], 6.5, 9);
  return [
    ...wire(arm(-4, -21.6), 1.3),
    fill(near, CLEAR), fill(far, CLEAR), glint(6, -19, 13, 3.2, 0.55), glint(10, -18.8, 11.4, 1.1, 0.45), glint(25.6, -18.6, 12.4, 2, 0.55),
    ...wire(P('M', 14.4, -21, 'C', 15.8, -23.4, 18.2, -23.4, 19.5, -20.8), 1.3),
    ...wire(far, 1.4), ...wire(near, 1.5),
    shine(P('M', -2.9, -23.6, 'C', -1.2, -26.6, 2, -28.2, 5.2, -28.3), 0.7), shine(P('M', 20.7, -24, 'C', 22, -26.6, 24, -27.6, 25.8, -27.6), 0.6),
  ];
}

/** #1748: small ovals in thin wire, on wire arms. */
function wireRims() {
  const near = oval(NEAR[0], NEAR[1] + 0.4, 7.7, 6.5); const far = oval(FAR[0], FAR[1] + 0.4, 5.3, 6.3);
  return [
    ...wire(arm(-2.4, -20.2), 0.7),
    fill(near, CLEAR), fill(far, CLEAR), glint(6, -18.6, 9, 2.4, 0.5), glint(25.8, -18.2, 8.6, 1.6, 0.5),
    ...wire(P('M', 12.6, -20.2, 'C', 14.4, -22.4, 18.6, -22.4, 20.6, -20), 0.7),
    ...wire(far, 0.75), ...wire(near, 0.8),
  ];
}

function sunglasses() {
  const near = corners([[-5.6, -26.2, 2.4], [15.2, -25.6, 3], [13.4, -11.6, 7], [-3, -11.4, 6.6]]);
  const far = corners([[19, -25.4, 2.8], [33, -25.6, 2.2], [31, -11.6, 5], [20.6, -11.8, 5.6]]);
  const dark = grey(208, 0.93); const low = grey(255, 0.16);
  return [
    ...wire(arm(-5.2, -23.6), 2.5),
    fill(near, dark, LENS), fill(far, dark, LENS),
    // Lighter toward the bottom, as a gradient lens is.
    fill(corners([[-4, -16.6, 0.1], [14, -16.4, 0.1], [13.4, -11.6, 6], [-3, -11.4, 5.8]]), low), fill(corners([[20, -16.4, 0.1], [32, -16.4, 0.1], [31, -11.6, 4.4], [20.6, -11.8, 5]]), low),
    glint(2.4, -19.8, 9.6, 3.2, 0.42), glint(7, -19.8, 9.6, 1.1, 0.34), glint(25, -19.6, 9.2, 2, 0.42),
    ...wire(P('M', 14.8, -23.2, 'C', 16.2, -24.4, 18, -24.4, 19.4, -23), 2.5),
    ...wire(far, 2.1), ...wire(near, 2.3),
    shine(P('M', -3, -26.3, 'L', 9, -26), 0.9), shine(P('M', 21.4, -25.5, 'L', 28.6, -25.6), 0.8),
  ];
}

function safety() {
  // One wide clear shield over both eyes, notched for the nose, with a side guard and a thick arm.
  const shield = P('M', -5.4, -25.4, 'C', 4, -28.6, 24, -28.4, 32.4, -25, 'C', 34, -21, 33.6, -14.6, 31, -10.8, 'C', 27.6, -9, 23.2, -9.6, 21.2, -12.4,
    'C', 20, -14.6, 16.8, -14.6, 15.4, -12.2, 'C', 12.6, -8.6, 1.6, -8, -3.4, -10.6, 'C', -6.2, -14.6, -6.6, -20.6, -5.4, -25.4, 'Z');
  const guard = corners([[-14, -23.6, 1.6], [-5, -25.4, 1], [-4.4, -11.4, 1.2], [-11, -14.6, 3]]);
  const brow = P('M', -5.6, -25.4, 'C', 4, -28.6, 24, -28.4, 32.4, -25);
  const glass = [214, 238, 248, 0.42];
  return [
    ...wire(arm(-9, -22.4), 3),
    fill(guard, glass), line(guard, [120, 158, 176, 0.8], 0.8),
    fill(shield, glass), glint(3.6, -18.4, 13.4, 3.6, 0.6), glint(8.6, -18.4, 13.4, 1.3, 0.5), glint(27, -18.2, 12.6, 2.6, 0.6),
    line(shield, [120, 158, 176, 0.9], 1.1),
    ...wire(brow, 2.7), shine(P('M', -2, -27, 'C', 4, -28.3, 12, -28.7, 18, -28.5), 0.9),
  ];
}

// —— Colours: what the grey becomes, as Glitch's own packed filters (avatar-looks.js COLOR_FIELDS) ——
const tint = (hex, brightness = 0, contrast = 0) => `${hex} ${brightness} 0 ${contrast} 100 100`;
const BLACK = tint('4A4A54', -12); const TORTOISE = tint('9A5A2C', -2); const RED = tint('E0423C'); const NAVY = tint('3F63A8'); const TEAL = tint('2FA79A');
const GOLD = tint('F2BE48', 4); const SILVER = tint('D3DBE4', 4); const PINK = tint('F58BB4', 6); const PURPLE = tint('9A63C8'); const WHITE = tint('FFFFFF', 30); const GREEN = tint('5FA83E'); const ORANGE = tint('F48A2A');
const DARK = tint('46505E', -14); const BROWN = tint('7A4E30', -8); const BLUE = tint('4C86C4', 0); const ROSE = tint('E27A9C', 0); const AMBER = tint('E8A030', 0); const MOSS = tint('5B7D52', -4);

const plain = (...frames) => frames.map((c) => ({ colors: { [FRAME]: c } }));
const lensed = (...pairs) => pairs.map(([f, l]) => ({ colors: { [FRAME]: f, [LENS]: l } }));
/** The starter set: free, like everything in the wardrobe. */
export const GLASSES = Object.freeze([
  { name: 'glasses_rectangular', label: 'Rectangular glasses', draw: rectangular, variants: plain(BLACK, TORTOISE, RED, NAVY, TEAL, PURPLE, PINK, WHITE) },
  { name: 'glasses_round', label: 'Round glasses', draw: round, variants: plain(GOLD, SILVER, BLACK, TORTOISE, RED, NAVY, TEAL, PINK) },
  { name: 'glasses_wire', label: 'Wire-rimmed glasses', draw: wireRims, variants: plain(GOLD, SILVER, BLACK, TORTOISE, RED, NAVY, TEAL, PINK) },
  { name: 'glasses_sunglasses', label: 'Sunglasses', draw: sunglasses, variants: lensed([BLACK, DARK], [TORTOISE, BROWN], [WHITE, DARK], [RED, DARK], [GOLD, MOSS], [NAVY, BLUE], [PINK, ROSE], [ORANGE, AMBER]) },
  { name: 'glasses_safety', label: 'Safety glasses', draw: safety, variants: plain(ORANGE, GOLD, GREEN, NAVY, RED, BLACK) },
]);

const boundsOf = (d, w) => {
  const v = d.match(/-?\d+(\.\d+)?/g).map(Number); const x = v.filter((_, i) => i % 2 === 0); const y = v.filter((_, i) => i % 2);
  return [Math.min(...x) - w, Math.min(...y) - w, Math.max(...x) + w, Math.max(...y) + w].map(r2);
};

/** PURE: a pair as an article file (js/avatar-compositor.js loadArticles). */
export function glassesArticle(g) {
  const shapes = {}; const ops = [];
  g.draw().forEach((l, i) => {
    shapes[i + 1] = { b: boundsOf(l.d, l.line ? l.w / 2 : 0), p: [l.line ? { d: l.d, s: { w: l.w, c: l.line, cap: l.cap, join: 'round' } } : { d: l.d, f: l.fill }] };
    ops.push({ s: i + 1, m: [1, 0, 0, 1, 0, 0], ...(l.g ? { g: [l.g] } : {}) });
  });
  const groups = [...new Set(ops.flatMap((o) => o.g || []))].sort();
  return { name: g.name, type: 'glasses', source: SOURCE, parts: { sideGlasses: { frames: 0, variants: [ops] } }, groups, shapes, bitmaps: {} };
}

/** The pairs' rows in the catalog. `swfOnly`: a random or seeded look (js/avatar-looks.js, the street's Glitches) never picks one. */
export const glassesRows = () => GLASSES.map((g) => ({ name: g.name, label: g.label, parts: ['sideGlasses'], groups: glassesArticle(g).groups, variants: g.variants, swfOnly: true, ours: true }));

/** PURE: the catalog with the glasses in it. */
export const withGlasses = (catalog) => ({ ...catalog, types: { ...catalog.types, glasses: glassesRows() } });

const IDLE = { parts: {}, shapes: {}, bitmaps: {} };
/** path under assets/avatar/ -> text, for every pair. */
export const glassesFiles = () => Object.fromEntries(GLASSES.flatMap((g) => [[`articles/glasses/${g.name}.json`, `${JSON.stringify(glassesArticle(g))}\n`], [`articles/glasses/${g.name}.idle.json`, `${JSON.stringify(IDLE)}\n`]]));

/** Writes the pairs and answers the catalog with them (tools/avatar-compositor/build.mjs). */
export function addGlasses(catalog, out = OUT) {
  for (const [f, text] of Object.entries(glassesFiles())) { mkdirSync(dirname(join(out, f)), { recursive: true }); writeFileSync(join(out, f), text); }
  return withGlasses(catalog);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = join(OUT, 'catalog.json');
  const catalog = JSON.parse(readFileSync(file, 'utf8'));
  if (process.argv.includes('--check')) {
    const files = { ...glassesFiles(), 'catalog.json': `${JSON.stringify(withGlasses(catalog))}\n` };
    const stale = Object.entries(files).filter(([f, text]) => !existsSync(join(OUT, f)) || readFileSync(join(OUT, f), 'utf8') !== text).map(([f]) => f);
    if (stale.length) { console.error(`Glasses are stale (${stale.join(', ')}): run node tools/glasses/build.mjs`); process.exit(1); }
    console.log(`Glasses are current (${GLASSES.length} pairs)`);
  } else {
    writeFileSync(file, `${JSON.stringify(addGlasses(catalog))}\n`);
    console.log(`${GLASSES.length} pairs of glasses -> public/assets/avatar/articles/glasses/, catalog.json`);
  }
}
