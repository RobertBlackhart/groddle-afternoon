#!/usr/bin/env node
/**
 * Looks at a Groddle outfit drawing before anyone wears it (claude.md beside this file says how to draw one).
 *
 *   node check.mjs outfit.svg [--site=https://groddleafternoon.com] [--out=preview] [--send=CODE]
 *
 * Says what to fix, and draws the outfit worn in six poses: <out>.svg, and <out>.png when this machine has a
 * tool that turns SVG into PNG (rsvg-convert, ImageMagick, Inkscape or Chrome). --send puts it straight into the
 * Clothing Sandbox that shows that code. Needs Node 20 or later and nothing else. It reads the game's own avatar
 * files from the site (or from this checkout, when it is run inside one) and sends nothing unless --send is given.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (k, d = '') => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const file = args.find((a) => !a.startsWith('--'));
if (!file) { console.log('node check.mjs outfit.svg [--site=https://groddleafternoon.com] [--out=preview] [--send=CODE]'); process.exit(2); }
const site = opt('site', 'https://groddleafternoon.com').replace(/\/+$/, '');
const out = resolve(opt('out', 'preview').replace(/\.(svg|png)$/, ''));
const here = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const local = existsSync(join(here, 'js/outfit-svg.js')) && existsSync(join(here, 'assets/avatar/base.json'));

const get = async (path) => { const r = await fetch(`${site}/${path}`); if (!r.ok) throw new Error(`${site}/${path} answered ${r.status}`); return r.text(); };
let root = here;
if (!local) {
  // The game's own modules, with whatever they import, into a folder of this run's own.
  root = mkdtempSync(join(tmpdir(), 'groddle-outfit-'));
  const seen = new Set();
  const pull = async (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    const text = await get(path);
    const to = join(root, path); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, text);
    for (const m of text.matchAll(/(?:from|import)\s*['"](\.{1,2}\/[^'"]+?)(?:\?[^'"]*)?['"]/g)) await pull(new URL(m[1], `http://x/${path}`).pathname.slice(1));
  };
  writeFileSync(join(root, 'package.json'), '{"type":"module"}');
  for (const f of ['js/outfit-svg.js', 'js/outfit-preview.js', 'js/avatar-looks.js']) await pull(f);
}
const load = (path) => import(pathToFileURL(join(root, path)).href);
const data = async (path) => JSON.parse(local ? readFileSync(join(root, path), 'utf8') : await get(path));

const { readOutfit } = await load('js/outfit-svg.js');
const text = readFileSync(file, 'utf8');
const got = readOutfit(text);
console.log(got.ok ? `${got.name}: ${got.pieces.map((p) => `${p.name} (${p.slot})`).join(', ')}` : 'Nothing to wear yet.');
for (const p of got.problems) console.log(`  FIX   ${p}`);
for (const p of got.notes) console.log(`  note  ${p}`);
for (const p of got.pieces) if (p.made.length) console.log(`  made  ${p.name}: ${p.made.join(', ')} (from the parts you drew; draw one yourself to change it)`);

if (got.ok) {
  const { outfitSvg } = await load('js/outfit-preview.js');
  const { defaultVectorFields, resolveLook } = await load('js/avatar-looks.js');
  const [base, catalog] = [await data('assets/avatar/base.json'), await data('assets/avatar/catalog.json')];
  const look = resolveLook(defaultVectorFields(catalog), catalog);
  const articles = {};
  for (const [type, a] of Object.entries(look.outfit)) if (a?.name && a.name !== 'none') articles[a.name] = await data(`assets/avatar/articles/${type}/${a.name}.json`);
  const { svg } = outfitSvg({ base, articles, look, pieces: got.pieces });
  writeFileSync(`${out}.svg`, svg);
  console.log(`  drew  ${out}.svg`);
  const tools = [['rsvg-convert', ['--unlimited', '-o', `${out}.png`, `${out}.svg`]], ['magick', [`${out}.svg`, `${out}.png`]], ['inkscape', [`${out}.svg`, '-o', `${out}.png`]], ...['google-chrome', 'chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].map((c) => [c, ['--headless', '--disable-gpu', `--screenshot=${out}.png`, '--window-size=1440,1200', pathToFileURL(`${out}.svg`).href]])];
  for (const [cmd, a] of tools) { try { execFileSync(cmd, a, { stdio: 'ignore', timeout: 60_000 }); console.log(`  drew  ${out}.png (look at it)`); break; } catch { /* the next one */ } }
}

const code = opt('send');
if (code && got.ok) {
  const r = await fetch(`${site}/wp-json/groddle/v1/clothing/inbox/${encodeURIComponent(code)}`, { method: 'POST', headers: { 'Content-Type': 'image/svg+xml' }, body: text });
  const j = await r.json().catch(() => ({}));
  console.log(r.ok ? '  sent  It is on in the Clothing Sandbox now.' : `  FIX   Not sent: ${j.message || r.status}`);
  if (!r.ok) process.exitCode = 1;
}
if (!got.ok || got.problems.length) process.exitCode = 1;
