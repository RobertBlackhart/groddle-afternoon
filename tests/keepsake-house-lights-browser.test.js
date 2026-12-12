/**
 * homelights (Austin 2026-12-12: "Home tree lights: draw them with the tree"): a house Glitchmas Tree's lights
 * (its garland groups, the star and a strung String of Lights) draw in the tree's own furniture layer, directly
 * above the tree, so the avatar stands in front of a tree on the back strips and behind one on the front strip.
 * Before, Light up's glow went on the fx layer, over every avatar (a tree behind the player had its lights drawn
 * across the player, seen live 12-12), and an unlit String of Lights went under a front strip tree.
 *
 * In Chrome at 1895x837 (the report's size), a 20 segment demo house at night, a lit and strung tree:
 * - on the bookshelf strip: the lights right after the tree in draw order, the avatar after them;
 * - moved to the front strip: the lights right after the tree, the avatar before them;
 * - at night the lights keep their brightness (the lit tree is a light in the room's night map, as a lamp is:
 *   at least 80% of the day's, the map's soft ceiling; the darkening alone is logged beside it);
 * - the furniture cull (#1232, game.js cullEntities) hides the lights with their tree and shows them again.
 * Draw order is read from the scene (each parent's children by zIndex when it sorts them), the art from pixels.
 * HOMELIGHTS_SHOTS=<dir> saves a screenshot of each strip.
 * Run: node --test tests/keepsake-house-lights-browser.test.js (holds the browser lock about 40 s).
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const shots = process.env.HOMELIGHTS_SHOTS || '';
let chromium = null;
try { await import('../tools/qa/playwright-env.mjs?v=00000000'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

/** In the page: the homes feature's own state (its module by the key the game loads it with). */
const HOMES = async () => {
  const idx = await (await fetch('/js/features/index.js')).text();
  return (await import(`/js/features/${idx.match(/homes-feature\.js\?v=[0-9a-f]+/)[0]}`)).homesFeature;
};

describe('a house Glitchmas Tree draws its lights with the tree', { skip: !chromium && 'no Playwright' }, () => {
  const h = {};
  before(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs?v=00000000');
    const { startServer } = await import('../tools/qa/serve.mjs?v=00000000');
    h.server = await startServer({ root: join(root, 'public') });
    h.chrome = await openBrowser({ label: 'keepsake-house-lights', waitMs: 30 * 60_000 });
    h.kill = setTimeout(() => h.chrome.close(), 170_000);
    // Reduced motion: the lights hold still (keepsakeTwinkle), so two pictures compare.
    h.ctx = await h.chrome.browser.newContext({ viewport: { width: 1895, height: 837 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await h.ctx.addInitScript(() => { try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* no storage */ } });
    h.page = await h.ctx.newPage();
    h.page.setDefaultTimeout(20000);
    h.url = (q) => `http://127.0.0.1:${h.server.address().port}/play/?resetgame=1&fresh=1&autostart=1&questoffer=off&hstip=0&prompt=off&awardautoclose=1&homedemo=decorate&homesegments=20&${q}`;
  });
  after(async () => {
    clearTimeout(h.kill);
    await h.ctx?.close().catch(() => {});
    await h.chrome?.close();
    await h.server?.stop();
  });

  /** The demo house at `when` (night or day), out of Decorate, with a lit, strung tree at room x 150. */
  const open = async (when) => {
    await h.page.goto(h.url(`timedemo=${when}`));
    await h.page.waitForFunction(() => globalThis.groddleHomePieces?.list?.().length, null, { timeout: 40_000 });
    await h.page.waitForTimeout(1200);
    for (let k = 0; k < 3 && await h.page.evaluate(() => globalThis.groddleHomePieces.mode?.()); k++) {
      await h.page.keyboard.press('Escape');
      await h.page.waitForTimeout(300);
    }
    const id = await h.page.evaluate(() => globalThis.groddleKeepsake.place(150, true));
    assert.ok(Number(id) > 0, `a tree placed (${id})`);
    h.id = id;
    h.floorY = (await h.page.evaluate(() => globalThis.groddleHomePieces.list())).find((r) => r.id === id).y;
    await strip('bookshelf');
    return id;
  };

  /** Stand the tree on a strip (bookshelf: behind the walk line; front: before it), strung, and draw the room again. */
  const strip = async (plat) => {
    await h.page.evaluate(async ({ id, plat, floorY, src }) => {
      // eslint-disable-next-line no-eval
      const homes = await (0, eval)(src)();
      const row = homes._state().decor.placed.find((r) => r.id === id);
      row.plat = plat;
      row.y = floorY + (plat === 'front' ? 20 : -65);
      row.strung = true;
      globalThis.groddleHomePieces.style(id, '');
    }, { id: h.id, plat, floorY: h.floorY, src: `(${HOMES})` });
    await h.page.waitForTimeout(900);
  };

  const stand = async (x) => {
    await h.page.evaluate((x) => globalThis.groddleHomeFloor(0, x), x);
    await h.page.waitForTimeout(1300);
  };

  /**
   * The scene as drawn now: where the tree's art, its lights, its String and the avatar fall in draw order
   * (every node, each parent's children by zIndex when it sorts them), what draws between the tree and its
   * lights that is not the tree's own, and whether each is drawn (it and every holder above it shown, not culled).
   */
  const probe = () => h.page.evaluate(async ({ id, src }) => {
    // eslint-disable-next-line no-eval
    const homes = await (0, eval)(src)();
    const view = homes._state().scene.furnitureViews.get(id);
    let top = view;
    while (top.parent) top = top.parent;
    const order = [];
    const all = [];
    const walk = (o) => {
      all.push(o);
      if (o.visible === false) return;
      order.push(o);
      const kids = o.sortableChildren ? o.children.map((c, i) => [c, i]).sort((a, b) => (a[0].zIndex || 0) - (b[0].zIndex || 0) || a[1] - b[1]).map(([c]) => c) : o.children;
      for (const c of kids) walk(c);
    };
    walk(top);
    const find = (label) => all.filter((o) => o.label === label && !o.destroyed);
    const lights = find('keepsake-lights');
    const string = find('keepsake-string');
    const entityLayer = view.parent?.parent;
    const player = entityLayer?.children.find((c) => c.zIndex === 50 && 'walkPhase' in c) || null;
    const within = (o, box) => { for (let n = o; n; n = n.parent) if (n === box) return true; return false; };
    const drawn = (o) => { for (let n = o; n; n = n.parent) if (n.destroyed || n.visible === false || n.culled || n.renderable === false) return false; return true; };
    const at = (o) => (o ? order.indexOf(o) : -1);
    const iArt = at(view.art);
    const iLights = at(lights[0]);
    // Between the tree's art and its lights: anything drawn that is not the tree's own (its view's children).
    const between = iArt >= 0 && iLights > iArt ? order.slice(iArt + 1, iLights).filter((o) => !within(o, view) && (o.texture || o.context || o.text)).map((o) => o.label || o.constructor?.name || '?') : null;
    const layerOf = (o) => { for (let n = o; n; n = n.parent) if (n.parent === entityLayer) return n.label || `z${n.zIndex}`; return 'not in the entity layer'; };
    return {
      lights: lights.length,
      string: string.length,
      art: iArt,
      lightsAt: iLights,
      stringAt: at(string[0]),
      player: at(player),
      between,
      treeLayer: layerOf(view),
      lightsLayer: layerOf(lights[0]),
      stringLayer: layerOf(string[0]),
      drawn: { tree: drawn(view.art), lights: lights.length ? drawn(lights[0]) : null, string: string.length ? drawn(string[0]) : null },
    };
  }, { id: h.id, src: `(${HOMES})` });

  /** Mean luma of the brightest tenth of the tree's pixels (its lights), read from a screenshot. */
  const treeGlow = async () => {
    const r = await h.page.evaluate((id) => globalThis.groddleHomePiece(id), h.id);
    const png = await h.page.screenshot();
    return h.page.evaluate(async ({ b64, r }) => {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
      const c = new OffscreenCanvas(img.width, img.height);
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const x = Math.max(0, Math.round(r.left));
      const y = Math.max(0, Math.round(r.top));
      const px = g.getImageData(x, y, Math.min(img.width - x, Math.round(r.right - r.left)), Math.min(img.height - y, Math.round(r.bottom - r.top))).data;
      const l = [];
      for (let i = 0; i < px.length; i += 4) l.push(0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]);
      l.sort((a, b) => b - a);
      const top = l.slice(0, Math.max(1, Math.round(l.length / 10)));
      return top.reduce((s, v) => s + v, 0) / top.length;
    }, { b64: png.toString('base64'), r });
  };

  const shot = async (name) => {
    if (shots) await h.page.screenshot({ path: join(shots, `${name}.png`) });
  };

  it('on the bookshelf strip, at night: the lights just above the tree, the avatar in front of them', { timeout: 90_000 }, async () => {
    await open('night');
    await h.page.waitForFunction(() => /^on /.test(document.querySelector('canvas')?.dataset.homeNight || ''), null, { timeout: 10_000 });
    await stand(150);
    const p = await probe();
    await shot('back-strip-night');
    assert.equal(p.lights, 1, 'one lit tree, one set of lights');
    assert.equal(p.string, 1, 'and its String of Lights');
    assert.equal(p.lightsLayer, p.treeLayer, `the lights in the tree's own layer (${p.lightsLayer}, the tree in ${p.treeLayer})`);
    assert.ok(p.lightsAt > p.art, 'the lights over the tree');
    assert.deepEqual(p.between, [], 'nothing else drawn between the tree and its lights');
    assert.ok(p.stringAt > p.lightsAt, 'the String over the garland lights');
    assert.ok(p.player > p.lightsAt && p.player > p.stringAt, `the avatar in front of a tree behind it (avatar ${p.player}, lights ${p.lightsAt}, String ${p.stringAt})`);
  });

  it('moved to the front strip: the lights still just above the tree, the avatar behind them', { timeout: 30_000 }, async () => {
    await strip('front');
    await stand(205);
    const p = await probe();
    await shot('front-strip-night');
    assert.equal(p.treeLayer, 'home-furniture-front', 'the tree in the front layer');
    assert.equal(p.lightsLayer, 'home-furniture-front', 'its lights went with it');
    assert.equal(p.stringLayer, 'home-furniture-front', 'and its String');
    assert.deepEqual(p.between, [], 'nothing else drawn between the tree and its lights');
    assert.ok(p.stringAt > p.art, 'the String shows over a front tree, not under it');
    assert.ok(p.player < p.lightsAt && p.player < p.stringAt, `the avatar behind a tree in front of it (avatar ${p.player}, lights ${p.lightsAt})`);
    // Lights out: the String's glass still shows on a front tree (it was under it, z14 in the entity layer).
    await h.page.evaluate((id) => globalThis.groddleKeepsake.lit(id, false), h.id);
    await h.page.waitForTimeout(300);
    const out = await probe();
    await shot('front-strip-night-lights-out');
    assert.equal(out.lights, 0, 'no lights while out');
    assert.equal(out.stringLayer, 'home-furniture-front', 'the String still with its tree');
    assert.ok(out.stringAt > out.art && out.drawn.string, 'and drawn over it');
    await h.page.evaluate((id) => globalThis.groddleKeepsake.lit(id, true), h.id);
    await strip('bookshelf');
  });

  it('the furniture cull hides the lights with their tree and shows them again', { timeout: 30_000 }, async () => {
    await stand(150);
    const near = await probe();
    assert.deepEqual(near.drawn, { tree: true, lights: true, string: true }, 'all drawn beside the tree');
    await stand(2000);
    const far = await probe();
    assert.equal(far.drawn.tree, false, 'the tree culled at the far end of the house');
    assert.deepEqual(far.drawn, { tree: false, lights: false, string: false }, 'its lights and String with it, never alone');
    await stand(150);
    assert.deepEqual((await probe()).drawn, { tree: true, lights: true, string: true }, 'all back together');
  });

  it('the lights keep their brightness at night', { timeout: 90_000 }, async (t) => {
    await stand(450);
    const night = await treeGlow();
    // The darkening alone (&homenightlights=0: the room's night map with no light in it), for the log.
    await open('night&homenightlights=0');
    await stand(450);
    const dark = await treeGlow();
    await open('day');
    await stand(450);
    const day = await treeGlow();
    t.diagnostic(`brightest tenth of the tree: night ${night.toFixed(1)}, the darkening alone ${dark.toFixed(1)}, day ${day.toFixed(1)}`);
    // A room's light reaches the night map's soft ceiling (home-night NIGHT_LIGHT_CAP 212 of 255) at full night, as a lamp's does.
    assert.ok(night >= day * 0.8, `the lights at night (${night.toFixed(1)}) near their day brightness (${day.toFixed(1)})`);
  });
});
