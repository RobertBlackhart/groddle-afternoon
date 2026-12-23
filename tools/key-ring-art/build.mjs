#!/usr/bin/env node
/**
 * The Key Ring's house and apartment keys (js/key-ring.js, a friend's key; ours, own work, CC0): Glitch's own
 * door-key steel, shaft and bits (tinyspeck/glitch-items keys/door_key_N, CC0) with a storybook cottage or
 * tower for the bow, in six colour pairs. Drawn as SVG, rendered to public/assets/sprites/key-ring/*.webp at 3x.
 *
 *   node tools/key-ring-art/build.mjs     (needs rsvg-convert and cwebp)
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const out = join(dirname(fileURLToPath(import.meta.url)), '../../public/assets/sprites/key-ring');
const work = mkdtempSync(join(tmpdir(), 'key-ring-'));
function render(name, svg) {
  writeFileSync(join(work, `${name}.svg`), svg);
  execFileSync('rsvg-convert', ['-h', '264', join(work, `${name}.svg`), '-o', join(work, `${name}.png`)]);
  execFileSync('cwebp', ['-quiet', '-q', '92', '-alpha_q', '100', join(work, `${name}.png`), '-o', join(out, `${name}.webp`)]);
}

// Glitch's own glass colours.
const C = { yellow: '#f1cf24', purple: '#4407eb', green: '#009c51', white: '#d3d2d5', orange: '#f07f16', blue: '#002bff', teal: '#00bfbf', red: '#db1616' };
// [roof and door, walls]
const PAIRS = [['red', 'white'], ['green', 'yellow'], ['purple', 'teal'], ['teal', 'orange'], ['yellow', 'red'], ['orange', 'blue']];

const n = (v) => String(Math.round(v * 100) / 100);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const overlay = (h, grey, a = 0.85) => '#' + hex(h).map((b) => {
  const o = b <= 0.5 ? 2 * b * grey : 1 - 2 * (1 - b) * (1 - grey);
  return Math.round((b + (o - b) * a) * 255).toString(16).padStart(2, '0');
}).join('');

// A silhouette is drawn once, by hand, as an ordinary path (M L Q C Z, clockwise). The bevel, glass and panel inside it are that line moved inwards.
const line = (d) => {
  const t = d.match(/[MLQCZ]|-?[\d.]+/g); const pts = []; let i = 0, p = [0, 0], c = 'M';
  const next = () => [Number(t[i++]), Number(t[i++])];
  const add = (q) => { const l = pts.at(-1); if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 1e-4) pts.push(q); };
  while (i < t.length) {
    if (/[A-Z]/.test(t[i])) c = t[i++];
    if (c === 'Z') break;
    const b = [p, ...Array.from({ length: { M: 1, L: 1, Q: 2, C: 3 }[c] }, next)];
    if (c === 'M') { p = b[1]; add(p); continue; }
    const steps = Math.ceil(b.slice(1).reduce((l, q, k) => l + Math.hypot(q[0] - b[k][0], q[1] - b[k][1]), 0) / 0.06);
    for (let k = 1; k <= steps; k++) {
      let q = b; while (q.length > 1) q = q.slice(1).map((e, j) => [q[j][0] + (e[0] - q[j][0]) * k / steps, q[j][1] + (e[1] - q[j][1]) * k / steps]);
      add(q[0]);
    }
    p = b.at(-1);
  }
  if (Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 1e-4) pts.pop();
  return pts;
};
const inset = (d, by) => {
  const pts = line(d), len = pts.length;
  const nrm = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(a[1] - b[1]) / l, (b[0] - a[0]) / l]; };
  const far = (q) => pts.every((a, i) => {                  // keep only what is still the full distance from every edge
    const b = pts[(i + 1) % len], dx = b[0] - a[0], dy = b[1] - a[1];
    const k = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(q[0] - a[0] - dx * k, q[1] - a[1] - dy * k) > by - 0.004;
  });
  const out = pts.map((p, i) => {
    const u = nrm(pts[(i + len - 1) % len], p), v = nrm(p, pts[(i + 1) % len]), k = by / (1 + u[0] * v[0] + u[1] * v[1]);
    return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k];
  }).filter(far);
  const thin = (a) => {                                     // drop points that say nothing
    if (a.length < 3) return a;
    const p = a[0], q = a.at(-1), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-9; let m = 0, at = 0;
    a.forEach((e, i) => { const h = Math.abs((q[0] - p[0]) * (p[1] - e[1]) - (p[0] - e[0]) * (q[1] - p[1])) / l; if (h > m) { m = h; at = i; } });
    return m < 0.008 ? [p, q] : [...thin(a.slice(0, at + 1)).slice(0, -1), ...thin(a.slice(at))];
  };
  const half = out.length >> 1;
  const slim = [...thin(out.slice(0, half + 1)).slice(0, -1), ...thin([...out.slice(half), out[0]]).slice(0, -1)];
  return 'M' + slim.map((p) => `${n(p[0])} ${n(p[1])}`).join('L') + 'Z';
};

const stops = (list) => list.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');
const RIM = [[0, '#919fad'], [0.29, '#d8e8f8'], [0.525, '#708293'], [0.808, '#deefff'], [1, '#bbc7d4']];
const BEVEL = [[0, '#e6f2fd'], [0.525, '#48617a'], [1, '#e8f4ff']];
const FRAME = [[0, '#708293'], [0.5, '#c4d3e1'], [0.85, '#deefff'], [1, '#bbc7d4']];   // the lower half of the rim, for a door or window
const SHAFT = [[0, '#a3bad1'], [0.071, '#a5bcd3'], [0.11, '#adc3d8'], [0.141, '#bbcee1'], [0.169, '#cfdfee'], [0.192, '#e8f4ff'], [0.275, '#c2d0dd'], [0.345, '#a9b7c6'],
  [0.388, '#9faebd'], [0.486, '#9babba'], [0.573, '#91a0af'], [0.655, '#7e8e9e'], [0.733, '#657586'], [0.753, '#5e6f80'], [1, '#a9bbcc']];
const BIT = [[0, '#97acc2'], [0.055, '#99aec3'], [0.09, '#a1b3c5'], [0.114, '#afbcca'], [0.137, '#c3c9d0'], [0.145, '#ced1d4'], [0.192, '#c2c8ce'], [0.314, '#a9b5c2'],
  [0.388, '#9faebd'], [0.486, '#9babba'], [0.573, '#91a0af'], [0.655, '#7e8e9e'], [0.733, '#657586'], [0.753, '#5e6f80'], [1, '#a9bbcc']];

// eaves: where the roof glass meets the wall, [left x, y, depth of the wave, right x, y]. The wave is the S-curve of Glitch's own keys, laid flat.
const HOUSE = {
  w: 17, h: 17.1, eaves: [3.1, 8.8, 0.9, 13.9, 8.6], glow: [8.6, 8.8, 8.4],
  body: 'M9.2 .35Q9.65 -.1 10.1 .4C11.6 2.7 14 5.3 16.6 7.2Q17 7.55 16.95 8L16.8 9.4Q16.7 9.9 16.2 9.9L15.2 9.9C15.15 12.2 15.3 14 15.5 15.7Q15.6 16.8 14.5 16.8L2.5 17.1Q1.4 17.1 1.5 16C1.7 14 1.8 12.5 1.7 10.1L.8 10.1Q.3 10.1 .25 9.6L.05 8.3Q0 7.85 .4 7.5C3.6 5.4 7 2.9 9.2 .35Z',
  openings: [{ x: 8.3, y: 15.8, w: 4, h: 5.1 }],
};
const APARTMENT = {
  w: 13, h: 20.6, eaves: [2.9, 6.6, 0.6, 10.4, 6.4], glow: [6.6, 10.3, 9.8],
  body: 'M4.2 .1L9 .1C10.9 .2 11.5 2.5 12.6 4.7Q13.05 5.5 12.95 6.1L12.8 7.2Q12.7 7.7 12.2 7.7L11.6 7.7C11.5 11 11.6 15 11.9 19.2Q12 20.3 10.9 20.3L2.1 20.6Q1 20.6 1.1 19.5C1.4 15 1.6 11 1.5 7.9L.8 7.9Q.3 7.9 .2 7.4L.05 6.3Q0 5.6 .35 4.9C1.5 2.7 2.2 .1 4.2 .1Z',
  openings: [{ x: 6.65, y: 12.1, w: 3.2, h: 3.6 }, { x: 6.5, y: 17.7, w: 3.2, h: 3.6 }],
};

// A round-topped opening standing on y.
const arch = ({ x, y, w, h }, g = 0) => {
  const r = w / 2 + g, l = x - r, rt = x + r, top = y - h - g, b = y + g;
  return `M${n(l)} ${n(b)}V${n(top + r)}Q${n(l + r * 0.08)} ${n(top + r * 0.1)} ${n(x)} ${n(top)}Q${n(rt - r * 0.08)} ${n(top + r * 0.1)} ${n(rt)} ${n(top + r)}V${n(b)}Z`;
};

function key(shape, id, roof, wall) {
  const { w, h, body, eaves, glow, openings } = shape;
  const H = 36.3, cx = w / 2, g = (k) => `${id}-${k}`;
  const lin = (k, y0, y1, s) => `<linearGradient id="${g(k)}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y0)}" x2="0" y2="${n(y1)}">${stops(s)}</linearGradient>`;
  const rad = (k, c) => `<radialGradient id="${g(k)}" gradientUnits="userSpaceOnUse" cx="${glow[0]}" cy="${glow[1]}" r="${glow[2]}">${stops([[0, overlay(c, 0.88)], [1, overlay(c, 0.39)]])}</radialGradient>`;
  const glass = inset(body, 1.3), panel = inset(body, 1.8);
  // The roof is the glass above a sagging eaves line; both panes are cut from the same two shapes.
  const [lx, ly, sag, rx, ry] = eaves;
  const under = `V${n(ry + 0.2)}L${rx} ${ry}C${n(rx - (rx - lx) * 0.3)} ${n(ry - sag * 0.5)} ${n(lx + (rx - lx) * 0.5)} ${n(ly + sag * 1.6)} ${lx} ${ly}L-1 ${n(ly + 0.2)}`;
  const roofCut = `M-1 -1H${n(w + 1)}${under}Z`, wallCut = `M-1 ${n(h + 1)}H${n(w + 1)}${under}Z`;
  const u = (k) => `url(#${g(k)})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${H}" width="${w}" height="${H}">
<defs>
${lin('rim', 0, h, RIM)}
${lin('bevel', 1, h - 1, BEVEL)}
<linearGradient id="${g('shaft')}" gradientUnits="userSpaceOnUse" x1="0" y1="7.36" x2="0" y2="10.14">${stops(SHAFT)}</linearGradient>
<linearGradient id="${g('bit')}" gradientUnits="userSpaceOnUse" x1="0" y1="14.72" x2="0" y2="8.98">${stops(BIT)}</linearGradient>
<linearGradient id="${g('frame')}" x1="0" y1="0" x2="0" y2="1">${stops(FRAME)}</linearGradient>
${rad('roof', C[roof])}
${rad('wall', C[wall])}
<clipPath id="${g('cut')}"><path d="${roofCut}"/></clipPath>
<clipPath id="${g('light')}"><path d="${roofCut}" transform="translate(0 -.5)"/><path d="${wallCut}"/></clipPath>
</defs>
<g transform="matrix(0 1 -1 0 ${n(cx + 8.75)} 0)">
<path d="M34.75 9.2L35 9.75V13.9L34.75 14.45 34.2 14.65H32.55Q32.25 14.65 32 14.45L31.75 13.9V9.75L32 9.2Q32.25 9 32.55 9H34.2Z" fill="${u('bit')}"/>
<path d="M30.75 9.75V13.9L30.55 14.45 30.1 14.65H28.9Q28.6 14.65 28.45 14.45L28.25 13.9V9.75Q28.25 9 28.9 9H30.1Q30.75 9 30.75 9.75" fill="${u('bit')}"/>
<path d="M13.85 10.15V7.35H35.15Q35.6 7.45 35.95 7.85L36.25 8.75 35.95 9.7Q35.6 10.1 35.15 10.15Z" fill="${u('shaft')}"/>
<path d="M0.85 1.75L0.6 0.55Q0.35 0.05 0 0H0.05Q0.7 0 1.1 0.5 1.55 1.05 1.55 1.75 1.55 2.5 1.1 3 0.7 3.5 0.05 3.5L0.6 3Z" transform="translate(35.05 7.35) scale(.8)" fill="#000" fill-opacity=".38"/>
<path d="M27.35 7.75Q35.1 7.75 35.1 7.9L27.35 8.1 19.65 7.9Q19.65 7.75 27.35 7.75" fill="#fff"/>
</g>
<path d="${body}" fill="${u('rim')}"/>
<path d="${inset(body, 0.75)}" fill="${u('bevel')}"/>
<path d="${glass}" fill="${u('wall')}"/>
<path d="${glass}" fill="${u('roof')}" clip-path="${u('cut')}"/>
<path d="${panel}" fill="#fff" fill-opacity=".2" clip-path="${u('light')}"/>
${openings.map((o) => `<path d="${arch(o, 0.45)}" fill="${u('frame')}"/>
<path d="${arch(o)}" fill="${u('roof')}"/>
<path d="${arch(o, -0.4)}" fill="#fff" fill-opacity=".2"/>`).join('\n')}
</svg>
`;
}

PAIRS.forEach(([roof, wall], i) => {
  render(`house-${i + 1}`, key(HOUSE, `h${i + 1}`, roof, wall));
  render(`apartment-${i + 1}`, key(APARTMENT, `a${i + 1}`, roof, wall));
});
rmSync(work, { recursive: true });
