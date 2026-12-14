/**
 * #1232 (live v0.105.0): a house's decorations vanished near its door. 39215a863e6 culls each of
 * entityLayer's children by its own x (game.js cullEntities). A room's two furniture holders
 * (homes-feature addFurnitureLayers) stand at the room's left wall (the yard's width in a house) and
 * every piece is drawn inside them, so once the view's left edge passed about 700 px from that wall
 * every piece was culled at once: houses, apartments, Tower floors and visited houses.
 * The fix: a holder sets `cullPieces`; it is never culled by its own x, and its pieces are culled one
 * by one by where they stand in the world (the speed-up kept: a long room's far pieces still skip).
 *
 * Run: node --test tests/home-furniture-cull-1232.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const game = readFileSync(join(root, 'public/game.js'), 'utf8');
const homes = readFileSync(join(root, 'public/js/features/homes-feature.js'), 'utf8');

/** One top-level function out of a source by name. */
function fnSource(src, name) {
  const at = src.indexOf(`function ${name}(`);
  assert.ok(at >= 0, `${name}`);
  let depth = 0;
  for (let i = src.indexOf('{', at); i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return src.slice(at, i + 1);
  }
  throw new Error(`unclosed ${name}`);
}

class Container {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
    this.visible = true;
    this.culled = false;
    this.destroyed = false;
    this.children = [];
    this.parent = null;
  }
  addChild(...kids) {
    for (const k of kids) {
      k.parent = this;
      this.children.push(k);
    }
    return kids[0];
  }
}
class Sprite extends Container {}
class AnimatedSprite extends Sprite {}

function makeCull() {
  const body = `
    let entityLayer = null, bgLayer = null, player = null;
    ${fnSource(game, 'setCulledAnimSleep')}
    ${fnSource(game, 'cullEntities')}
    return { set(s) { entityLayer = s.entityLayer; player = s.player; }, cullEntities };`;
  return new Function('PIXI', body)({ Sprite, Container, AnimatedSprite });
}

/** homes-feature addFurnitureLayers, its engine stood in. */
function makeLayers(x0) {
  const entityLayer = new Container();
  const addFurnitureLayers = new Function('FURNITURE_Z', 'FURNITURE_FRONT_Z', `${fnSource(homes, 'addFurnitureLayers')}; return addFurnitureLayers;`)(10, 20);
  const layers = addFurnitureLayers({ PIXI: { Container }, entityLayer }, x0);
  return { entityLayer, layers };
}

// The repro: a house whose room starts at the yard's width (750), 1109 px of view.
const X0 = 750;
const VIEW_W = 1109;
const VIEW_H = 935;

describe('#1232: a room\'s furniture holders and the entity cull', () => {
  it('addFurnitureLayers marks both holders as holders of pieces, at the room\'s x', () => {
    const { layers } = makeLayers(X0);
    for (const l of [layers.back, layers.front]) {
      assert.equal(l.x, X0);
      assert.equal(l.cullPieces, true);
    }
  });

  it('near the door, the pieces in view are drawn: the holder is never culled by the room\'s left wall', () => {
    const { set, cullEntities } = makeCull();
    const { entityLayer, layers } = makeLayers(X0);
    const sofa = layers.back.addChild(new Container(1200, 500));
    const lamp = layers.back.addChild(new Container(1800, 500));
    const ceiling = layers.front.addChild(new Container(1300, 0));
    set({ entityLayer, player: null });
    for (const camX of [1540, 1930]) {
      cullEntities(camX, 0, VIEW_W, VIEW_H);
      assert.equal(layers.back.culled, false, `back holder at camera ${camX}`);
      assert.equal(layers.front.culled, false, `front holder at camera ${camX}`);
      assert.equal(sofa.culled, false, `sofa (world ${X0 + 1200}) at camera ${camX}`);
      assert.equal(lamp.culled, false, `floor lamp at camera ${camX}`);
      assert.equal(ceiling.culled, false, `ceiling lamp at camera ${camX}`);
    }
  });

  it('the speed-up stays: a piece far outside a long room\'s view is culled, and drawn again in view', () => {
    const { set, cullEntities } = makeCull();
    const { entityLayer, layers } = makeLayers(X0);
    const nearWall = layers.back.addChild(new Container(60, 500));
    const farEnd = layers.back.addChild(new Container(4200, 500));
    set({ entityLayer, player: null });
    cullEntities(3600, 0, VIEW_W, VIEW_H);
    assert.equal(nearWall.culled, true, 'the piece by the left wall, 2,800 px behind the view');
    assert.equal(farEnd.culled, false);
    cullEntities(0, 0, VIEW_W, VIEW_H);
    assert.equal(nearWall.culled, false);
    assert.equal(farEnd.culled, true, 'the far end, 3,000 px past the view');
  });

  it('an outline drawn in the holder\'s own coords (a selection, a guide) stays with the holder', () => {
    const { set, cullEntities } = makeCull();
    const { entityLayer, layers } = makeLayers(X0);
    const outline = layers.back.addChild(new Container(0, 0));
    outline.culled = true;
    set({ entityLayer, player: null });
    cullEntities(9000, 0, VIEW_W, VIEW_H);
    assert.equal(outline.culled, false);
  });

  it('an entity without the flag is still culled by its own position', () => {
    const { set, cullEntities } = makeCull();
    const entityLayer = new Container();
    const npc = entityLayer.addChild(new Container(X0, 500));
    set({ entityLayer, player: null });
    cullEntities(1930, 0, VIEW_W, VIEW_H);
    assert.equal(npc.culled, true);
  });
});

let chromium = null;
try { await import('../tools/qa/playwright-env.mjs'); chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

describe('#1232 in the game: a 14-segment house at 1920 x 935, its pieces seen from the door', { skip: !chromium && 'no Playwright' }, () => {
  const h = {};
  before(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    h.server = await startServer({ root: join(root, 'public') });
    h.chrome = await openBrowser({ label: 'home-furniture-cull-1232', waitMs: 30 * 60_000 });
    h.ctx = await h.chrome.browser.newContext({ viewport: { width: 1920, height: 935 }, deviceScaleFactor: 1 });
    await h.ctx.addInitScript(() => { try { localStorage.setItem('groddle-play-device', 'qa-game'); } catch { /* no storage */ } });
    h.page = await h.ctx.newPage();
    h.page.setDefaultTimeout(20000);
  });
  after(async () => {
    await h.ctx?.close().catch(() => {});
    await h.chrome?.close();
    await h.server?.stop();
  });

  it('the sofa, the floor lamp and the painting are drawn mid-room, near the door and at it', { timeout: 120_000 }, async () => {
    const { page } = h;
    await page.goto(`http://127.0.0.1:${h.server.address().port}/play/?autostart=1&questoffer=off&hstip=0&fresh=1&resetgame=1&homedemo=decorate&homesegments=14&awardautoclose=1`);
    await page.waitForFunction(() => globalThis.groddleHomePieces?.list?.().length, null, { timeout: 40_000 });
    await page.waitForTimeout(1200);
    for (let k = 0; k < 3 && await page.evaluate(() => globalThis.groddleHomePieces.mode?.()); k++) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
    }
    const ids = await page.evaluate(() => [
      globalThis.groddleHomePieces.place('furniture_sofa', 1200),
      globalThis.groddleHomePieces.place('furniture_floorlamp', 1800),
      globalThis.groddleHomePieces.place('furniture_painting', 1700),
    ]);
    assert.ok(ids.every((id) => Number(id) > 0), `placed ${ids}`);
    await page.waitForTimeout(800);
    for (const [where, x] of [['mid-room', 1050], ['near the door', 1250], ['at the door', 2000]]) {
      await page.evaluate((x) => globalThis.groddleHomeFloor(0, x), x);
      await page.waitForTimeout(1500);
      const cam = await page.evaluate(() => globalThis.groddleQA.cameraFrame());
      const seen = await page.evaluate((ids) => ids.map((id) => globalThis.groddleHomePiece(id)), ids);
      let shown = 0;
      for (const p of seen) {
        assert.ok(p, `piece ${where}`);
        const onScreen = p.right > 0 && p.left < 1920;
        shown += onScreen ? 1 : 0;
        if (onScreen) assert.equal(p.drawn, true, `${where} (camera x ${Math.round(cam.camX)}): piece ${p.id} at room x ${p.x} is on screen and drawn`);
      }
      assert.ok(shown > 0, `a placed piece on screen ${where}`);
      if (where === 'at the door') assert.ok(Math.round(cam.camX) > X0 + 700, `the camera is past the old cull line (${Math.round(cam.camX)})`);
    }
  });
});
