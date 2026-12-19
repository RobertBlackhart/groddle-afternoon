/**
 * #1546 (failed on main and v0.114.0, fixed by game.js placeOnPiece): a stack set on a coffee table that is in the foreground
 * (Foreground: On, or the front plat) draws BEHIND its own table. The table is in
 * `home-furniture-front` (zIndex 90, over avatars); the stack (game.js addDroppedStackSprite) goes
 * straight into entityLayer at itemZ (20..35), because only floor-band bags get a slot in a furniture
 * holder. Glitch put a stack on a piece just above that piece (LocationRenderer.as 1478-1497,
 * MiddleGroundRenderer.addItemJustAboveOtherItem 303-305).
 *
 * Run (from anywhere):
 *   GRODDLE_BROWSER_LOCK=$HOME/.cache/groddle/locks/browser node ~/Documents/glitch-audit/spike/tools/qa/browser-lock.mjs run -- \
 *     node --test <this file>
 */
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, it } from 'node:test';

const SPIKE = join(dirname(fileURLToPath(import.meta.url)), '..');
await import(join(SPIKE, 'tools/qa/playwright-env.mjs'));
const { launchBrowser } = await import(join(SPIKE, 'tools/qa/browser.mjs'));
const { startServer } = await import(join(SPIKE, 'tools/qa/serve.mjs'));

const h = {};
before(async () => {
  h.server = await startServer({ root: join(SPIKE, 'public') });
  h.browser = await launchBrowser();
  h.kill = setTimeout(() => h.browser.close(), 55_000);
  h.ctx = await h.browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await h.ctx.addInitScript(() => { try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* */ } });
  h.page = await h.ctx.newPage();
  h.page.setDefaultTimeout(20_000);
});
after(async () => {
  clearTimeout(h.kill);
  await h.browser?.close().catch(() => {});
  await h.server?.stop();
});

it('a stack on a foreground coffee table draws over the table, in its holder', { timeout: 50_000 }, async () => {
  const port = h.server.address().port;
  await h.page.goto(`http://127.0.0.1:${port}/play/?autostart=1&questoffer=off&hstip=0&prompt=off&awardautoclose=1&homedemo=decorate&timedemo=day&resetgame=1&fresh=1`);
  await h.page.waitForFunction(() => globalThis.groddleHomePieces?.list, null, { timeout: 30_000 });
  await h.page.waitForTimeout(1200);
  const out = await h.page.evaluate(async () => {
    const idx = await (await fetch('/js/features/index.js')).text();
    const homesUrl = idx.match(/homes-feature\.js\?v=[0-9a-f]+/)[0];
    const homesSrc = await (await fetch(`/js/features/${homesUrl}`)).text();
    const decorUrl = homesSrc.match(/home-decor\.js\?v=[0-9a-f]+/)[0];
    const homes = (await import(`/js/features/${homesUrl}`)).homesFeature;
    const decorMod = await import(`/js/${decorUrl}`);
    const st = homes._state();
    const P = globalThis.groddleHomePieces;
    for (const p of st.decor.placed) if (p.x >= 300 && p.x <= 700 && p.slot !== 'rug' && p.slot !== 'ceiling' && p.slot !== 'wall') p.x = 1100;
    const tableId = P.place('furniture_coffeetable', 500);
    const fg = decorMod.toggleForegroundFurniture(st.decor, tableId, true);
    P.style(tableId, '');
    await new Promise((r) => setTimeout(r, 400));
    const table = st.decor.placed.find((r) => r.id === tableId);
    const top = decorMod.stackSurfaceAt(st.decor, table.x, table.y - 60);
    const down = P.setDown('essence_of_purple', table.x, top.y);
    await new Promise((r) => setTimeout(r, 900));
    // Draw order: walk the stage as Pixi sorts it.
    const order = [];
    const walk = (o) => {
      if (!o || o.visible === false) return;
      order.push(o);
      const kids = o.sortableChildren ? o.children.map((c, i) => [c, i]).sort((a, b) => (a[0].zIndex || 0) - (b[0].zIndex || 0) || a[1] - b[1]).map(([c]) => c) : o.children;
      for (const c of kids) walk(c);
    };
    const look = () => {
      const s = homes._state();
      const v = s.scene.furnitureViews.get(tableId);
      let r = v;
      while (r?.parent) r = r.parent;
      order.length = 0;
      walk(r);
      const spr = order.find((o) => o.label === 'world-item-stack' && o.worldItemId != null && Math.abs(o.x - (s.scene.furnitureLayer.x + table.x)) < 2);
      return {
        tableLayer: v?.parent?.label, stackParent: spr?.parent?.label || null, stackHolder: spr?.parent?.parent?.label || null,
        stackZ: spr?.zIndex ?? null, tableOrder: order.indexOf(v), stackOrder: spr ? order.indexOf(spr) : -1,
      };
    };
    const first = look();
    // A furniture redraw (a restyle) makes new views: the stack stays over its table.
    P.style(tableId, '');
    await new Promise((r) => setTimeout(r, 400));
    const redrawn = look();
    // Foreground off: the table goes back under the avatars, and what is on it with it.
    decorMod.toggleForegroundFurniture(st.decor, tableId, false);
    P.style(tableId, '');
    await new Promise((r) => setTimeout(r, 400));
    const back = look();
    return { fgOk: fg.ok, tableFg: true, down, ...first, redrawn, back };
  });
  console.log(JSON.stringify(out));
  assert.equal(out.fgOk, true);
  assert.equal(out.tableLayer, 'home-furniture-front', 'the foreground table draws in the front holder');
  assert.equal(out.down?.on != null, true, 'the stack rests on the table (on = table id)');
  assert.ok(out.stackOrder >= 0, 'stack sprite found');
  assert.ok(out.stackOrder > out.tableOrder, `stack (${out.stackOrder}, parent ${out.stackParent}, z ${out.stackZ}) draws after its table (${out.tableOrder})`);
  assert.equal(out.stackHolder, 'home-furniture-front', 'the stack is in its table\'s holder');
  assert.equal(out.redrawn.stackHolder, 'home-furniture-front', 'still there after a redraw');
  assert.ok(out.redrawn.stackOrder > out.redrawn.tableOrder, 'still over its table after a redraw');
  assert.equal(out.back.tableLayer, 'home-furniture', 'Foreground off: the table is back in the back holder');
  assert.equal(out.back.stackHolder, 'home-furniture', 'and its stack with it');
  assert.ok(out.back.stackOrder > out.back.tableOrder, 'over its table there too');
});
