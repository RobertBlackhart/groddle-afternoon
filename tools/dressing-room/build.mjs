#!/usr/bin/env node
/**
 * What hangs in the dressing room's wardrobe (js/ui/dressing-room.js): garments cut from the game's own
 * avatar articles (Tiny Speck's vectors, CC0), each painted alone on the standing figure by the avatar
 * compositor and cropped to itself.
 *
 *   node tools/dressing-room/build.mjs           write public/assets/ui/dressing-room/<name>.webp
 *   node tools/dressing-room/build.mjs --list=coat   print an article type's names
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
/** [article type, article name, colourway, height in page pixels]; files are three times that. */
export const GARMENTS = [
  ['dress', 'polkadot_dress', 0, 62],
  ['coat', 'rain_coat', 0, 62],
  ['hat', 'top_hat', 0, 24],
  ['shoes', 'rain_boots', 0, 20],
];

const list = process.argv.find((a) => a.startsWith('--list='))?.slice(7);
if (list) {
  const types = JSON.parse(readFileSync(join(root, 'public/assets/avatar/catalog.json'), 'utf8')).types[list];
  console.log((Array.isArray(types) ? types : types.items).map((a) => a.name).join(' '));
} else {
  const { openBrowser } = await import('../qa/browser.mjs');
  const { startServer } = await import('../qa/serve.mjs');
  const server = await startServer({ root: join(root, 'public') });
  const chrome = await openBrowser({ label: 'dressing-room-art', waitMs: 30 * 60_000 });
  try {
    const page = await (await chrome.browser.newContext()).newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/avatar-lab.html`);
    const dir = join(root, 'public/assets/ui/dressing-room');
    mkdirSync(dir, { recursive: true });
    for (const [type, name, variant, h] of GARMENTS) {
      const url = await page.evaluate(async ([type, name, variant, px]) => {
        const comp = await import('/js/avatar-compositor.js');
        const looks = await import('/js/avatar-looks.js');
        const catalog = await comp.loadCatalog('/assets/avatar/');
        const look = looks.resolveLook({ outfit: { [type]: name }, variant: { [type]: variant } }, catalog);
        const prep = await comp.prepareLook(look, '/assets/avatar/');
        const only = (items) => items.map((it) => (it.src !== undefined ? (it.src === name ? it : null)
          : (() => { const key = ['items', 'list', 'draw'].find((k) => Array.isArray(it[k])); if (!key) return null; const kept = only(it[key]); return kept.length ? { ...it, [key]: kept } : null; })())).filter(Boolean);
        const items = only(comp.drawListFor(prep, 801));
        const big = document.createElement('canvas');
        big.width = 2400; big.height = 2400;
        const ctx = big.getContext('2d', { willReadFrequently: true });
        comp.paintItems(ctx, items, prep.sources, [9, 0, 0, 9, 1200, 1500]);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const d = ctx.getImageData(0, 0, 2400, 2400).data;
        let x0 = 2400; let y0 = 2400; let x1 = 0; let y1 = 0;
        for (let y = 0; y < 2400; y++) for (let x = 0; x < 2400; x++) if (d[(y * 2400 + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 <= x0) return null;
        const out = document.createElement('canvas');
        out.height = px * 3;
        out.width = Math.max(1, Math.round((x1 - x0 + 1) * (out.height / (y1 - y0 + 1))));
        const o = out.getContext('2d');
        o.imageSmoothingQuality = 'high';
        o.drawImage(big, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, out.width, out.height);
        return out.toDataURL('image/webp', 1);
      }, [type, name, variant, h]);
      if (!url) throw new Error(`${type}/${name}: nothing painted`);
      const file = join(dir, `${name.toLowerCase()}.webp`);
      writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
      console.log(`wrote ${file.slice(root.length + 1)}`);
    }
  } finally {
    await chrome.close();
    await server.stop();
  }
}
