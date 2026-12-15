/**
 * SKY ORB (Austin 2026-12-12: "include ... the sun/moon in the next release"): a sun by day and a moon by night crossing
 * an outdoor street's sky with the clock, on for everyone, solo and online. Pins: on by default; Settings' "Sun and
 * moon in the sky" and, in solo only, `?skyorb=0` turn it off (no layer, nothing drawn); the QA flags are ignored
 * online; the home street, a house's back yard and a neighbour's street have it, a house's rooms do not; a frame between asks
 * makes no garbage; it shows only outdoors under a clock-following sky (the snow's indoorReason, the sky
 * clock's ownSkyReason, a street's own painted sun or moon); its place follows the game hour (rises left at dawn,
 * highest near midday, sets right at dusk, the moon by night) and fades at the horizon; `skyorbtime` pins the hour.
 * Run: node --test tests/sky-orb.test.js
 */
import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  MOON_HOURS,
  ORB_ARC,
  SUN_HOURS,
  moonPhaseForDay,
  orbArtFor,
  orbInSky,
  ORB_DEPTH,
  ORB_SPAN,
  orbDepthFor,
  skyOrbDepth,
  orbProgress,
  pinnedClock,
  skyOrbHour,
  skyOrbOptions,
  skyOrbReason,
  skyOrbsAt,
  streetOwnOrb,
  lookOwnOrb,
  OWN_ORB_DECOS,
  ORB_SKY_H,
  ORB_TOP,
} from '../public/js/sky-orb.js?v=8ebd3aff';
import { EXTERIOR_STYLES, INTERIOR_STYLES } from '../public/js/home-styles-data.js?v=04ec2420';
import { yardLook } from '../public/js/home-styles.js?v=c103372c';
import { SCENE_STYLES } from '../public/js/features/neighbour-scene.js?v=0ba59bd0';
import { indoorReason } from '../public/js/indoors.js?v=d4129a09';
import { skyFollowsClock } from '../public/js/sky-clock.js?v=71c400e9';
import { SKY_ORB_LABEL, createSkyOrbSetting, parseSkyOrb } from '../public/js/sky-orb-setting.js?v=8869fc68';
import { clockSkyView, farOrbLayer } from '../public/js/sky-clock-view.js?v=fa9dc2dd';
import { parallaxLayerOffset } from '../public/js/street-render.js?v=a269a04f';
import { resetSkyOrbRun, skyOrbFeature, skyOrbRun } from '../public/js/features/sky-orb-feature.js?v=8827bbd2';

const root = join(import.meta.dirname, '..');
const street = (tsid) => JSON.parse(readFileSync(join(root, 'public/assets/streets', `${tsid}.json`), 'utf8'));
const params = (q) => {
  const p = new URLSearchParams(q);
  return (k) => p.get(k);
};
const sun = (h) => skyOrbsAt(h).find((b) => b.body === 'sun') || null;
const moon = (h) => skyOrbsAt(h).find((b) => b.body === 'moon') || null;

/** Where the preview stands on a street: the reason it is hidden, or null when it shows. */
const reasonOn = (s, q = '') => skyOrbReason({
  options: skyOrbOptions(params(q)),
  followsClock: skyFollowsClock(s),
  indoor: indoorReason({ street: s }),
  ownOrb: streetOwnOrb(s),
  layer: true,
});

/** A fake engine for the feature: `q` the page's query, `mode` solo or multiplayer, `sky` what engine.skyOrbSky says. */
function fakeEngine({ q = '', mode = 'solo', sky = null, indoor = null } = {}) {
  const data = {};
  let asked = 0;
  const engine = {
    started: true,
    mode,
    param: params(q),
    skyOrbSky: () => { asked++; return sky || {}; },
    indoorReason: () => indoor,
    street: { tsid: 'X', layers: [] },
    setData: (k, v) => { data[k] = v; },
  };
  return { engine, data, asked: () => asked };
}

/** A stand-in for Pixi: containers, sprites and graphics that only hold what the feature sets. */
function fakePixi() {
  class Node {
    constructor() { this.children = []; this.scale = { set() {} }; this.anchor = { set() {} }; this.visible = true; this.alpha = 1; this.x = 0; this.y = 0; }
    addChild(...c) { this.children.push(...c); return c[0]; }
    destroy() { this.destroyed = true; }
  }
  class Graphics extends Node { circle() { return this; } fill() { return this; } rect() { return this; } poly() { return this; } }
  class Sprite extends Node { constructor(t) { super(); this.texture = t || { width: 100, height: 100 }; } }
  return { Container: Node, Sprite, Graphics, Texture: { from: () => ({ width: 100, height: 100 }) } };
}

describe('sky orb: on by default, the setting and ?skyorb=0 turn it off', () => {
  afterEach(() => resetSkyOrbRun());

  it('no flag gives the look everyone sees; ?skyorb=0 (solo) or the setting off gives none', () => {
    const look = { style: 'classic', size: 'm', phase: null, hour: null, panel: false, depth: 'layer' };
    assert.deepEqual(skyOrbOptions(params('')), look);
    assert.deepEqual(skyOrbOptions(params('skyorb=')), look);
    assert.equal(skyOrbOptions(params('skyorb=0')), null);
    assert.equal(skyOrbOptions(params('skyorb=off')), null);
    assert.equal(skyOrbOptions(params(''), { setting: false }), null);
    // QA: ?skyorb=1 shows it in solo whatever the setting says.
    assert.deepEqual(skyOrbOptions(params('skyorb=1'), { setting: false }), look);
    assert.equal(reasonOn(street('GCR10NQRPKJ16H6'), 'skyorb=0'), 'off');
    assert.equal(reasonOn(street('GCR10NQRPKJ16H6')), null);
  });

  it('each QA variant reads in solo; online every flag is ignored', () => {
    const q = 'skyorb=1&skyorbstyle=minimal&skyorbsize=l&skyorbmoon=crescent&skyorbtime=19.5&skyorbpanel=1&skyorbdepth=layer';
    assert.deepEqual(skyOrbOptions(params(q)), { style: 'minimal', size: 'l', phase: 'crescent', hour: 19.5, panel: true, depth: 'layer' });
    assert.deepEqual(skyOrbOptions(params('skyorb=1&skyorbstyle=neon&skyorbsize=xl&skyorbmoon=gibbous&skyorbtime=noon')), { style: 'classic', size: 'm', phase: null, hour: null, panel: false, depth: 'layer' });
    // Online: the defaults, never a pinned hour; ?skyorb=0 does not turn it off there, the setting does.
    assert.deepEqual(skyOrbOptions(params(q), { qa: false }), { style: 'classic', size: 'm', phase: null, hour: null, panel: false, depth: 'layer' });
    assert.deepEqual(skyOrbOptions(params('skyorb=0'), { qa: false })?.style, 'classic');
    assert.equal(skyOrbOptions(params('skyorb=1'), { qa: false, setting: false }), null);
  });

  it('the setting: "Sun and moon in the sky", on unless stored off, on this device only', () => {
    assert.equal(SKY_ORB_LABEL, 'Sun and moon in the sky');
    assert.equal(parseSkyOrb(null), true);
    assert.equal(parseSkyOrb('off'), false);
    const mem = new Map();
    const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
    const a = createSkyOrbSetting({ win: null, storage });
    assert.equal(a.get(), true);
    let told = null;
    a.onChange((on) => { told = on; });
    a.set(false);
    assert.equal(told, false);
    assert.equal(mem.get('groddle.skyOrb'), 'off');
    assert.equal(createSkyOrbSetting({ win: null, storage }).get(), false);
  });

  it('Settings (Modern) and Preferences (Classic) both carry the switch', () => {
    const modern = readFileSync(join(root, 'public/js/ui/settings-window.js'), 'utf8');
    assert.match(modern, /switchInput\(doc, 'settings-sky-orb', SKY_ORB_LABEL, opts\.skyOrb \|\| skyOrbSetting\)/);
    assert.match(modern, /skyOrbControl: 'settings'/);
    const classic = readFileSync(join(root, 'public/js/classic/classic-prefs.js'), 'utf8');
    assert.match(classic, /'data-sky-orb-control': 'prefs'/);
    assert.match(classic, /setSkyOrb\(parts\.skyOrb\.checked\)/);
    assert.match(classic, /onSkyOrbChange\(sync\)/);
  });

  it('turned off, the feature asks for no sky, makes no layer and draws nothing', () => {
    const { engine, data, asked } = fakeEngine({ q: 'skyorb=0' });
    for (let i = 0; i < 5; i++) skyOrbFeature.onTick(16, 0, engine);
    assert.equal(asked(), 0);
    assert.equal(skyOrbRun().bodies, null);
    assert.equal(skyOrbRun().reason, 'off');
    assert.equal(data.skyOrb, 'off');
    assert.equal(data.skyOrbBodies, '');
  });

  it('on by default it draws the sun at noon; online the QA flags are ignored (no ?skyorb=0, no pinned hour)', () => {
    const layer = Object.assign(new (fakePixi().Container)(), { viewW: 1000, viewH: 600, camX: 0, streetW: 1000, layerW: 0, layerH: 0 });
    // The minimal look (discs of ours) keeps the textures module out of this test.
    const solo = fakeEngine({ q: 'skyorbstyle=minimal', sky: { hour: 13, followsClock: true, layer } });
    solo.engine.PIXI = fakePixi();
    skyOrbFeature.onTick(16, 0, solo.engine);
    assert.equal(solo.data.skyOrb, 'on');
    assert.match(solo.data.skyOrbBodies, /^sun@/);
    assert.equal(layer.children.length, 2, 'two bodies, built once');
    resetSkyOrbRun();
    // Online: a sky with its own light, so nothing is built; the options it read are the defaults.
    const online = fakeEngine({ mode: 'multiplayer', q: 'skyorb=0&skyorbtime=0&skyorbstyle=minimal', sky: { hour: 13, followsClock: false, layer } });
    skyOrbFeature.onTick(16, 0, online.engine);
    assert.equal(online.data.skyOrb, 'the sky keeps its own light');
    assert.deepEqual(skyOrbRun().options, { style: 'classic', size: 'm', phase: null, hour: null, panel: false, depth: 'layer' });
  });

  it('a frame between asks only moves the bodies with the camera, into kept objects (no garbage)', () => {
    const layer = Object.assign(new (fakePixi().Container)(), { viewW: 1000, viewH: 600, camX: 0, streetW: 3000, layerX: 0, layerW: 2600, layerH: 0 });
    const { engine } = fakeEngine({ q: 'skyorbstyle=minimal', sky: { hour: 13, followsClock: true, layer } });
    engine.PIXI = fakePixi();
    skyOrbFeature.onTick(16, 0, engine);
    const run = skyOrbRun();
    const shown = run.shown;
    const out = run.out.sun;
    const x0 = run.bodies.sun.x;
    layer.camX = 500;
    layer.layerX = -400; // the sky layer's slide for that walk: (2600 - 1000) / (3000 - 1000) of it
    skyOrbFeature.onTick(16, 0, engine);
    assert.equal(run.shown, shown, 'the QA list is not rebuilt each frame');
    assert.equal(run.out.sun, out);
    assert.equal(run.bodies.sun.x, x0 - 400, 'walking 500 px moves it with its sky layer');
  });

  it('the Settings switch turned off hides it on the next frame', () => {
    const src = readFileSync(join(root, 'public/js/features/sky-orb-feature.js'), 'utf8');
    assert.match(src, /onSkyOrbChange\(\(\) => \{ run\.askedAt = -Infinity; \}\)/);
    assert.match(src, /skyOrbOptions\(\(k\) => engine\.param\?\.\(k\) \?\? null, \{ setting: skyOrbOn\(\), qa: engine\.mode !== 'multiplayer' \}\)/);
  });

  it('the street view makes its layer only when asked (street-render.js skyOrbLayer)', () => {
    const src = readFileSync(join(root, 'public/js/street-render.js'), 'utf8');
    assert.match(src, /root\.skyOrbLayer = \(\) => \{/);
    assert.equal((src.match(/new PIXI\.Container\(\);\n\s+skyOrbs\.label/g) || []).length, 1, 'made in skyOrbLayer alone');
  });
});

describe('sky orb: only outdoors under a sky that follows the clock', () => {
  afterEach(() => resetSkyOrbRun());

  it('shows on open outdoor streets', () => {
    for (const tsid of ['GA512SK50J52F8M', 'GCR10NQRPKJ16H6', 'GDO2NCNJUR038S7', 'GCR10K3BPJK1U6F', 'GHF583RFVLD3IUE']) {
      assert.equal(reasonOn(street(tsid)), null, tsid);
    }
  });

  it('hides in a cave, a quest room, a dark painted sky, under water and in a house', () => {
    assert.match(reasonOn(street('GCR1664750O1D23')), /^indoors: a cave/); // Twickenrill Grotto: a bright sky, a cave's name
    assert.match(reasonOn(street('GIFH2AKJ5I735SV')), /^indoors: /); // Winter Walk: hub 61, quest rooms
    assert.notEqual(reasonOn(street('GHFHNQ3RFUC3JMI')), null); // Moonlit Grove: painted at night, its own moon
    assert.match(reasonOn({ tsid: 'X', hubId: '86', gradient: { top: 'a0d0ff', bottom: 'ffffff' }, isHouse: true }), /^indoors: a house/);
    assert.match(reasonOn({ tsid: 'X', hubId: '86', gradient: { top: 'a0d0ff', bottom: 'ffffff' }, physics: { setting: { jetpack: true } } }), /^indoors: under water/);
  });

  it('the home street, the back yard and a neighbour\'s street have it; a house\'s room, a treehouse room and an apartment do not', () => {
    const sky = { top: 'a0d0ff', bottom: 'ffffff' };
    assert.equal(reasonOn({ tsid: 'RH_HOME_EXT', hubId: 'home', homePlace: 'street', gradient: sky }), null);
    assert.equal(reasonOn({ tsid: 'RH_HOME_IN', hubId: 'home', homePlace: 'yard', gradient: sky }), null);
    for (const homePlace of ['room']) {
      assert.match(reasonOn({ tsid: 'RH_HOME_IN', hubId: 'home', homePlace, gradient: sky }), /^indoors: /, homePlace);
    }
    assert.match(skyOrbReason({ options: skyOrbOptions(params('')), followsClock: true, indoor: indoorReason({ street: { tsid: 'MPH_12_APT', hubId: 'home' } }), layer: true }), /^indoors: /);
    // Which home backgrounds offer a layer: the home street's root, the house scene's back yard (Austin 2026-12-13:
    // "back yards get the sun and moon too") and a neighbour's street; never a Tower floor, the apartment or the treehouse.
    const homes = readFileSync(join(root, 'public/js/features/homes-feature.js'), 'utf8');
    assert.equal((homes.match(/root\.skyOrbLayer = land\.skyOrbLayer;/g) || []).length, 2, 'the home street and the back yard');
    const streetRoot = homes.slice(homes.indexOf('function streetBackground('));
    assert.match(streetRoot.slice(0, streetRoot.indexOf('\n}\n')), /root\.skyOrbLayer = land\.skyOrbLayer;/);
    const houseRoot = homes.slice(homes.indexOf('function interiorBackground('));
    const yardPart = houseRoot.slice(houseRoot.indexOf('if (opts.yard) {'), houseRoot.indexOf("root.homePlace = opts.yard ? 'yard' : 'room';"));
    assert.match(yardPart, /root\.skyOrbLayer = land\.skyOrbLayer;/, 'only with the yard: a Tower floor has none');
    assert.equal((homes.match(/root\.skyOrbLayer = clockSky\.skyOrbLayer;/g) || []).length, 0, 'the apartment and the treehouse draw no parallax');
    const neighbour = readFileSync(join(root, 'public/js/features/neighbour-scene.js'), 'utf8');
    assert.match(neighbour, /root\.skyOrbLayer = clockSky\.skyOrbLayer;/);
    // clockSkyView's layer: over the stars, pinned to the view, with the location view's height and the street's width.
    const parent = new (fakePixi().Container)();
    const view = clockSkyView(fakePixi(), parent, { streetW: 2400, horizonY: 0 });
    const layer = view.skyOrbLayer();
    assert.equal(view.skyOrbLayer(), layer, 'made once');
    assert.equal(layer.zIndex, -99.4);
    view.place(300, 40, 1000, 700, 600);
    assert.deepEqual([layer.x, layer.y, layer.viewW, layer.viewH, layer.camX, layer.streetW, layer.layerW], [300, 40, 1000, 600, 300, 2400, 0]);
    const at = orbInSky({ x: 0.5, y: 0.3 }, { vpW: layer.viewW, vpH: layer.viewH, camX: layer.camX, streetW: layer.streetW });
    assert.ok(at.x > 0 && at.x < 1000 && Math.abs(at.y - 180) < 1e-9, JSON.stringify(at));
    // A home landscape: the arc spans the sky above its field (horizonY), not the soil the view shows under it.
    const home = clockSkyView(fakePixi(), new (fakePixi().Container)(), { streetW: 2400, horizonY: 700 });
    const hl = home.skyOrbLayer();
    home.place(0, 300, 1280, 800, 800);
    assert.equal(hl.viewH, 400);
    home.place(0, 600, 1280, 800, 800);
    assert.equal(hl.viewH, 800 * 0.35, 'never less than a third of the view or so');
  });

  it('a place with its own light keeps it (ownLight: quest rooms, Giants\' memories)', () => {
    assert.equal(reasonOn({ tsid: 'X', hubId: '86', gradient: { top: 'a0d0ff', bottom: 'ffffff' }, ownLight: true }), 'the sky keeps its own light');
  });

  it('a street that paints its own sun or moon keeps it, and no second one comes', () => {
    assert.equal(streetOwnOrb(street('GHF6E6PK0UC34J5')), 'moon'); // Sliding Skimmers (Drifa)
    assert.equal(streetOwnOrb(street('GA93VBH3H3D38HF')), 'sun_horizon_lines_01a_newxp'); // Gentle Island Exit
    assert.equal(streetOwnOrb(street('GCR10NQRPKJ16H6')), null);
    assert.match(skyOrbReason({ options: skyOrbOptions(params('skyorb=1')), followsClock: true, ownOrb: 'moon', layer: true }), /paints its own/);
  });

  it('every sun, moon or planet Tiny Speck painted on a street or a home landscape is one the rule knows (Austin 2026-12-13: a double moon)', () => {
    // Any deco named like a sky body, on any street file or home style, must be in OWN_ORB_DECOS: a new name here
    // would draw a second moon beside the painted one. The contact sheets of every back-layer deco on a clock-sky
    // street (lane doublemoon) found no sun or moon painted into a bigger picture, so the names are the whole list.
    const SKY_BODY = /moon|sun(?!flower)|planet|lunar|crescent/i;
    const dir = join(root, 'public/assets/streets');
    const painted = new Map();
    for (const f of readdirSync(dir).filter((n) => /^G\w+\.json$/.test(n))) {
      const s = JSON.parse(readFileSync(join(dir, f), 'utf8'));
      for (const layer of s.layers || []) for (const d of layer.decos || []) {
        if (SKY_BODY.test(d.sprite || '')) {
          assert.ok(OWN_ORB_DECOS.includes(d.sprite), `${f} ${d.sprite}`);
          painted.set(f.slice(0, -5), streetOwnOrb(s));
        }
      }
    }
    assert.equal(painted.size, 30, [...painted.keys()].join(' '));
    for (const [tsid, own] of painted) assert.ok(own, tsid);
    const styled = [];
    for (const style of [...EXTERIOR_STYLES, ...Object.values(SCENE_STYLES).map((look) => ({ key: 'scene', look }))]) {
      for (const layer of style.look?.layers || []) for (const item of layer.items || []) {
        for (const piece of [item, ...(item.alts || [])]) {
          const name = String(piece.s).replace(/\.svg$/, '');
          if (SKY_BODY.test(name)) assert.ok(OWN_ORB_DECOS.includes(name), `${style.key} ${name}`);
        }
      }
      if (lookOwnOrb(style.look)) styled.push(`${style.key}:${lookOwnOrb(style.look)}`);
    }
    // Takia Taken, Midnight Glow, Whimsical Way (the crescent `moon`) and Toxic Moon (moon_asset_plain.svg).
    assert.deepEqual(styled, ['uralia_2_high:moon', 'uralia_2a_high:moon', 'uralia_3_high:moon', '_moon_high:moon_asset_plain']);
  });

  it('a home street whose landscape paints a moon keeps it: no sun or moon of ours, day or night', () => {
    const takia = EXTERIOR_STYLES.find((s) => s.key === 'uralia_2_high');
    const homeStreet = { tsid: 'RH_HOME_EXT', hubId: 'home', homePlace: 'street', gradient: { top: '8cceb2', bottom: 'd6f0ee' }, ownOrb: lookOwnOrb(takia.look) };
    assert.equal(streetOwnOrb(homeStreet), 'moon');
    assert.match(reasonOn(homeStreet), /paints its own \(moon\)/);
    assert.equal(reasonOn({ ...homeStreet, ownOrb: null }), null, 'a landscape with none has ours');
    // game.js hands the landscape's ownOrb to the street the feature reads, and the home landscapes report it.
    const game = readFileSync(join(root, 'public/game.js'), 'utf8');
    assert.match(game, /ownStars: sky\?\.ownStars === true, ownOrb: sky\?\.ownOrb \|\| null \}/);
    const homes = readFileSync(join(root, 'public/js/features/homes-feature.js'), 'utf8');
    assert.match(homes, /ownStars: Boolean\(style\.stars\), ownOrb: lookOwnOrb\(style\) \}/);
    // The feature: a painted moon on the street, at noon and at midnight, draws neither body.
    for (const hour of [12, 0]) {
      const data = {};
      const PIXI = fakePixi();
      const layer = new PIXI.Container();
      Object.assign(layer, { viewW: 1352, viewH: 741, layerW: 5160, layerH: 1000 });
      const engine = {
        started: true,
        PIXI,
        param: params(''),
        skyOrbSky: () => ({ hour, followsClock: true, layer }),
        skyOrbLayer: () => layer,
        indoorReason: () => null,
        street: street('GUV174V0QUB3JT4'), // Ambu Jal (Firozi): the `moon` deco in its sky layer
        setData: (k, v) => { data[k] = v; },
      };
      skyOrbFeature.onTick(16, 0, engine);
      assert.equal(data.skyOrb, 'the street paints its own (moon)', `hour ${hour}`);
      assert.equal(data.skyOrbBodies, '');
      assert.ok(!skyOrbRun().bodies || (!skyOrbRun().bodies.sun.visible && !skyOrbRun().bodies.moon.visible));
      resetSkyOrbRun();
    }
  });

  it('the feature hides it where the place says indoors, before drawing anything', () => {
    const data = {};
    const engine = {
      started: true,
      param: params(''),
      skyOrbSky: () => ({ hour: 12, followsClock: true, layer: {} }),
      indoorReason: () => 'a cave',
      street: { tsid: 'X', layers: [] },
      setData: (k, v) => { data[k] = v; },
    };
    skyOrbFeature.onTick(16, 0, engine);
    assert.equal(skyOrbRun().bodies, null);
    assert.equal(data.skyOrb, 'indoors: a cave');
    assert.equal(data.skyOrbBodies, '');
  });
});

describe('sky orb: its place follows the clock', () => {
  it('the sun is up by day and down at midnight; the moon the other way', () => {
    assert.ok(sun(12));
    assert.equal(moon(12), null);
    assert.equal(sun(0), null);
    assert.ok(moon(0));
    assert.equal(orbProgress(SUN_HOURS.rise, SUN_HOURS), 0);
    assert.equal(orbProgress(SUN_HOURS.set, SUN_HOURS), 1);
    assert.equal(orbProgress(MOON_HOURS.set, MOON_HOURS), 1);
    // The twilight overlap: both low and faint.
    const both = skyOrbsAt(20);
    assert.deepEqual(both.map((b) => b.body).sort(), ['moon', 'sun']);
    for (const b of both) assert.ok(b.alpha < 0.6, `${b.body} faint in the overlap`);
  });

  it('it rises on the left, crosses, and sets on the right, highest near the middle of its time', () => {
    const hours = [6, 8, 10, 13, 16, 18, 20];
    const xs = hours.map((h) => sun(h).x);
    for (let i = 1; i < xs.length; i++) assert.ok(xs[i] > xs[i - 1], `x grows from ${hours[i - 1]} to ${hours[i]}`);
    const mid = (SUN_HOURS.rise + SUN_HOURS.set) / 2;
    assert.ok(Math.abs(sun(mid).y - ORB_ARC.peak) < 1e-9, 'highest (smallest y) at the middle');
    assert.ok(sun(7).y > sun(10).y && sun(19).y > sun(16).y, 'lower near dawn and dusk');
    assert.ok(moon(1).x > moon(22).x, 'the moon crosses the same way');
  });

  it('it fades at the horizon and is whole high up; the low sun is warm', () => {
    assert.equal(sun(SUN_HOURS.rise + 0.01).alpha < 0.05, true);
    assert.equal(sun(12).alpha, 1);
    assert.ok(sun(6).warm > 0.5);
    assert.equal(sun(12).warm, 0);
    assert.equal(moon(1).warm, 0);
  });

  it('skyorbtime pins the hour the sky shows in solo only (game.js dametimeDisplayNow)', () => {
    assert.equal(skyOrbHour('6.5'), 6.5);
    assert.equal(skyOrbHour('24'), 0);
    assert.equal(skyOrbHour('25'), null);
    assert.equal(skyOrbHour('-1'), null);
    assert.deepEqual(pinnedClock(19.75), { hour: 19, minute: 45 });
    const game = readFileSync(join(root, 'public/game.js'), 'utf8');
    assert.match(game, /const orbHour = GAME_MODE === 'multiplayer' \? null : skyOrbHour\(searchParams\(\)\.get\('skyorbtime'\)\);\n\s+if \(orbHour !== null\)/);
  });

  it('rides the farthest painted layer: it scrolls as that layer does, both ways (Austin 2026-12-12)', () => {
    // Yokel Yarn 4: a 6000 x 1000 street, its sky layer 5160 x 1000, seen through a 1000 x 600 view.
    const layer = { w: 5160, h: 1000 };
    const street = { w: 6000, h: 1000 };
    const vp = { w: 1000, h: 600 };
    // The layer's slide (street-render.js parallaxLayerOffset): its left edge in view px for a camera at camX, camY.
    const layerAt = (camX, camY) => ({
      layerX: -(camX / (street.w - vp.w)) * (layer.w - vp.w),
      layerY: (camY / (street.h - vp.h)) * (vp.h - layer.h) - 0,
    });
    const noon = sun((SUN_HOURS.rise + SUN_HOURS.set) / 2);
    const place = (camX, camY) => orbInSky(noon, { ...layerAt(camX, camY), layerW: layer.w, layerH: layer.h, vpW: vp.w, vpH: vp.h, depth: 'layer' });
    // Walking 500 px right moves it left by the layer's own parallax, (5160 - 1000) / (6000 - 1000) of the walk.
    const k = (layer.w - vp.w) / (street.w - vp.w);
    const a = place(2000, 400);
    const b = place(2500, 400);
    assert.ok(Math.abs(b.x - a.x + 500 * k) < 1e-9, `${a.x} -> ${b.x}`);
    assert.ok(k > 0.5, 'far more than the old fiftieth');
    // The camera going up 100 px moves it down with the layer (a body low enough to stay clear of the top bar).
    const low = sun(8.5);
    const placeLow = (camX, camY) => orbInSky(low, { ...layerAt(camX, camY), layerW: layer.w, layerH: layer.h, vpW: vp.w, vpH: vp.h, depth: 'layer' });
    const c = placeLow(2000, 300);
    assert.ok(Math.abs(c.y - placeLow(2000, 400).y - 100 * ((layer.h - vp.h) / (street.h - vp.h))) < 1e-9);
    // With the camera on the ground (the street's bottom) the arc stands up from the view's bottom by ORB_SKY_H.
    assert.ok(Math.abs(placeLow(2000, street.h - vp.h).y - (vp.h - (1 - low.y) * ORB_SKY_H)) < 1e-9);
    // Over its day it crosses the layer from the east end to the west end, so it is off view from parts of a long street.
    const morning = orbInSky(sun(7), { ...layerAt(0, 400), layerW: layer.w, layerH: layer.h, vpW: vp.w, vpH: vp.h, depth: 'layer' });
    const evening = orbInSky(sun(19.5), { ...layerAt(0, 400), layerW: layer.w, layerH: layer.h, vpW: vp.w, vpH: vp.h, depth: 'layer' });
    assert.ok(morning.x > 0 && morning.x < vp.w, 'the morning sun over the street\'s east (left) end');
    assert.ok(evening.x > vp.w, 'the evening sun out of view from the east end');
    // No layer: the view itself.
    assert.deepEqual(orbInSky({ x: 0.5, y: 0.25 }, { vpW: 800, vpH: 400 }), { x: 400, y: 100 });
    // Never up under the top bar: a body high on a tall view stops at ORB_TOP of it.
    assert.equal(orbInSky({ x: 0.5, y: 0.22 }, { layerY: -900, layerH: 1000, layerW: 1000, vpW: 400, vpH: 900, depth: 'layer' }).y, 0.17 * 900);
  });

  it('?skyorbdepth=auto keeps v0.107.0\'s slow depth of its own: in view mid-street, drifting a fifth of a walk the other way', () => {
    const street = { w: 6000 };
    const vp = { w: 400, h: 700 };
    const opts = (camX) => ({ vpW: vp.w, vpH: vp.h, camX, streetW: street.w, depth: ORB_DEPTH });
    const at = { x: 0.3, y: 0.4 };
    const mid = (street.w - vp.w) / 2;
    assert.equal(orbInSky(at, opts(mid)).x, 0.3 * vp.w);
    const walked = orbInSky(at, opts(mid + 500)).x - orbInSky(at, opts(mid)).x;
    assert.ok(Math.abs(walked + 500 * ORB_DEPTH) < 1e-9, `walk 500 moved it ${walked}`);
    assert.equal(ORB_DEPTH, 0.2);
    assert.equal(skyOrbDepth('layer'), 'layer');
    assert.equal(skyOrbDepth('0.35'), 0.35);
    assert.equal(skyOrbDepth('auto'), 'auto');
    assert.equal(skyOrbDepth('far'), 'layer');
    assert.equal(skyOrbDepth(''), 'layer', 'the default rides the far layer');
  });

  it('on a long street through a narrow view the depth shrinks so it stays near the screen (Northwest Passage on a phone)', () => {
    const vpW = 560;
    const streetW = 6000;
    const k = orbDepthFor('auto', streetW, vpW);
    assert.ok(k < ORB_DEPTH && k > 0.04, `depth ${k}`);
    const at = { x: 0.242, y: 0.4 };
    const ends = [0, streetW - vpW].map((camX) => orbInSky(at, { vpW, vpH: 1079, camX, streetW, depth: 'auto' }).x);
    assert.ok(Math.abs(ends[0] - ends[1]) <= ORB_SPAN * vpW + 1e-9, `drift ${ends}`);
    for (const x of ends) assert.ok(x > 0 && x < vpW, `in view at both ends: ${ends}`);
    // A desktop view on the same street keeps close to the full depth; a short street keeps it all.
    assert.ok(orbDepthFor('auto', streetW, 1440) > 0.12);
    assert.equal(orbDepthFor('auto', 2000, 1440), ORB_DEPTH);
    assert.equal(orbDepthFor(0.35, streetW, vpW), 0.35);
  });

  it('it does not follow you: walking 1000 px moves it by the sky layer\'s parallax, and everyone sees it over the same part of the street (Austin 2026-12-13)', () => {
    // "Many folks are noticing the moon seems to follow them around": v0.107.0's default depth moved it a tenth of a walk.
    assert.equal(skyOrbOptions(params('')).depth, 'layer');
    assert.equal(skyOrbOptions(params('skyorbdepth=auto'), { qa: false }).depth, 'layer', 'online ignores the flag');
    // Yokel Yarn 4, its real sky layer, through two windows: a laptop (1352 x 741 world px) and a phone at another zoom.
    const s = street('GA512SK50J52F8M');
    const sky = [...s.layers].sort((a, b) => a.z - b.z)[0];
    const W = s.bounds.r - s.bounds.l;
    const H = s.bounds.b - s.bounds.t;
    const midnight = moon(0);
    const seen = (camX, vpW, vpH, reach = 0) => {
      const camY = H - vpH;
      const lay = parallaxLayerOffset({ w: sky.w, h: sky.h }, camX, camY, vpW, vpH, W, H, NaN, reach);
      const layerX = lay.x - camX;
      const layerY = lay.y - camY;
      const at = orbInSky(midnight, { layerX, layerY, layerW: sky.w, layerH: sky.h, vpW, vpH, camX, streetW: W });
      return { x: at.x, y: at.y, inLayer: { x: at.x - layerX, y: at.y - layerY } };
    };
    const a = seen(1000, 1352, 741);
    const b = seen(2000, 1352, 741);
    const k = (sky.w - 1352) / (W - 1352);
    assert.ok(Math.abs((a.x - b.x) - 1000 * k) < 1e-6, `moved ${a.x - b.x}, the layer ${1000 * k}`);
    assert.ok(a.x - b.x > 700, 'far from following: most of the walk');
    // Two players at the same hour: the same place on the street's sky layer, whatever their window or zoom.
    const phone = seen(1500, 560, 900);
    assert.deepEqual(phone.inLayer, a.inLayer);
    assert.equal(a.inLayer.x, midnight.x * sky.w);
    assert.ok(a.inLayer.y > 0 && a.inLayer.y < sky.h, 'inside the layer, under the street\'s top');
    // The Social drawer's reach moves the layer; the body stays on it (no jump against the painted sky).
    const drawer = seen(4000, 1352, 741, 340);
    assert.deepEqual(drawer.inLayer, seen(4000, 1352, 741).inLayer);
    // A tall street: the band sits on the layer's bottom, never above the layer's top (Ambu Jal, 1800 tall).
    const tall = street('GUV174V0QUB3JT4');
    const tallSky = [...tall.layers].sort((l, m) => l.z - m.z)[0];
    const up = orbInSky(sun(13), { layerX: 0, layerY: 0, layerW: tallSky.w, layerH: tallSky.h, vpW: 1352, vpH: 741 });
    assert.ok(up.y > tallSky.h - ORB_SKY_H && up.y < tallSky.h, `${up.y}`);
    // A short layer keeps the band inside it.
    assert.ok(orbInSky({ x: 0.5, y: 0.22 }, { layerX: 0, layerY: 300, layerW: 1000, layerH: 400, vpW: 1000, vpH: 700 }).y >= Math.max(300, ORB_TOP * 700));
  });

  it('a home street rides its landscape\'s farthest layer too, not the view', () => {
    assert.deepEqual(farOrbLayer([{ f: 0.2 }, { f: 0.03 }, { f: 0.5 }]), { f: 0.03 });
    assert.equal(farOrbLayer([]), null);
    const view = clockSkyView(fakePixi(), new (fakePixi().Container)(), { streetW: 3000, horizonY: 700, far: { f: 0.1 } });
    const layer = view.skyOrbLayer();
    const at = { x: 0.5, y: 0.3 };
    view.place(0, 300, 1352, 802, 741);
    const x0 = orbInSky(at, { layerX: layer.layerX, layerW: layer.layerW, vpW: layer.viewW, vpH: layer.viewH, camX: layer.camX, streetW: layer.streetW }).x;
    view.place(1000, 300, 1352, 802, 741);
    const x1 = orbInSky(at, { layerX: layer.layerX, layerW: layer.layerW, vpW: layer.viewW, vpH: layer.viewH, camX: layer.camX, streetW: layer.streetW }).x;
    assert.ok(Math.abs(x0 - x1 - 100) < 1e-9, `walk 1000 moved it ${x0 - x1}`);
    assert.equal(layer.layerW, 3000 * 0.1 + 1352 * 0.9);
    const homes = readFileSync(join(root, 'public/js/features/homes-feature.js'), 'utf8');
    assert.match(homes, /far: farOrbLayer\(style\.layers\),/);
    const neighbour = readFileSync(join(root, 'public/js/features/neighbour-scene.js'), 'utf8');
    assert.match(neighbour, /far: farOrbLayer\(style\.layers\),/);
  });

  it('a back yard has it, riding its style\'s farthest layer; a yard that paints its own moon keeps it (Austin 2026-12-13)', () => {
    // Every yard style (houses_style_set inside the house): where ours shows, and why not where it does not.
    const hex6 = (n) => n.toString(16).padStart(6, '0');
    const outcome = {};
    for (const row of INTERIOR_STYLES.filter((r) => r.built)) {
      const look = yardLook(row.key);
      const yard = { tsid: 'RH_HOME_IN', hubId: 'home', homePlace: 'yard', gradient: { top: hex6(look.sky[0]), bottom: hex6(look.sky[look.sky.length - 1]) }, ownStars: Boolean(look.stars), ownOrb: lookOwnOrb(look) };
      const why = reasonOn(yard);
      const kind = why === null ? 'ours' : /paints its own/.test(why) ? 'painted' : /keeps its own light/.test(why) && !skyFollowsClock(yard) ? 'own sky' : why;
      (outcome[kind] ||= []).push(row.key);
      if (why !== null) continue;
      // It rides the yard's farthest layer: a walk moves it on screen exactly as that layer's pieces move
      // (drawLandscape: a layer at camX * (1 - f) in the world), never with the avatar.
      const far = farOrbLayer(look.layers);
      assert.ok(far && far.f === Math.min(...look.layers.map((l) => l.f)), row.key);
      const view = clockSkyView(fakePixi(), new (fakePixi().Container)(), { streetW: 2200, horizonY: 600, far });
      const layer = view.skyOrbLayer();
      const at = { x: 0.4, y: 0.3 };
      const seen = (camX) => {
        view.place(camX, 200, 1352, 802, 741);
        return orbInSky(at, { layerX: layer.layerX, layerW: layer.layerW, vpW: layer.viewW, vpH: layer.viewH, camX: layer.camX, streetW: layer.streetW }).x;
      };
      const pieceOnScreen = (camX) => camX * (1 - far.f) - camX;
      const moved = seen(0) - seen(600);
      assert.ok(Math.abs(moved - (pieceOnScreen(0) - pieceOnScreen(600))) < 1e-9, `${row.key}: a 600 px walk moved it ${moved}`);
      assert.ok(moved > 0 && moved < 600 * 0.11, `${row.key}: far off, it barely drifts (${moved})`);
    }
    assert.deepEqual(outcome.painted, ['uralia_int_2_hor_high'], 'Uralia\'s yard paints the crescent `moon`');
    assert.equal(outcome.ours.length, 25, outcome.ours.join(' '));
    assert.equal(outcome['own sky'].length, 10, outcome['own sky'].join(' '));
    assert.deepEqual(Object.keys(outcome).sort(), ['ours', 'own sky', 'painted']);
    // Both moon-painting yards are known: the second (uralia_int_3) has its own night sky as well.
    assert.deepEqual(INTERIOR_STYLES.filter((r) => lookOwnOrb(yardLook(r.key))).map((r) => r.key), ['uralia_int_2_hor_high', 'uralia_int_3__high']);
    // The yard's sky hands its painted moon on (game.js homeSkyFields reads skyGradient.ownOrb), and its arc spans the
    // sky over its field with the location view's height, as on the home street.
    const homes = readFileSync(join(root, 'public/js/features/homes-feature.js'), 'utf8');
    const houseRoot = homes.slice(homes.indexOf('function interiorBackground('));
    const yardPart = houseRoot.slice(0, houseRoot.indexOf("root.homePlace = opts.yard ? 'yard' : 'room';"));
    assert.match(yardPart, /root\.skyGradient = land\.skyGradient;/);
    assert.match(yardPart, /land\.update\(camX, camY, vpW, skyH, vpH\)/);
    // Standing in the house's room the avatar is indoors (the snow and the weather ask that), out in the yard it is not;
    // the sun and moon ask the scene instead (the next test).
    assert.match(indoorReason({ street: { tsid: 'RH_HOME_IN', hubId: 'home', homePlace: 'yard' }, place: 'room' }) || '', /room/);
    assert.equal(indoorReason({ street: { tsid: 'RH_HOME_IN', hubId: 'home', homePlace: 'yard' }, place: 'yard' }), null);
  });

  it('lane yardsky: from the house\'s room the yard\'s moon shows over the yard\'s sky, no pop at the door (Austin 2026-12-13)', () => {
    // rel108 hid it while the avatar stood in the room (engine.indoorReason, the avatar's side of the door) though
    // the yard and its night sky were on screen, then it popped in at the door. The view now answers for the scene:
    // game.js skyOrbSky's `indoor` is indoorReason for the street on screen, never homePlaceAt's 'room'.
    const game = readFileSync(join(root, 'public/game.js'), 'utf8');
    const ask = game.slice(game.indexOf('  skyOrbSky: () => ({'), game.indexOf('  refreshDametime: () =>'));
    assert.match(ask, /indoor: indoorReason\(\{ street: currentStreet, interior: [^}]*\}\),/);
    assert.doesNotMatch(ask, /homePlaceAt|player\?\.x|skyClock\.place/, 'not where the avatar stands');
    // The scene's answer: the house with its yard is open sky; a house with no yard, its upper floors and a Tower
    // floor are a room (homes-feature interiorBackground homePlace 'room', and no sky orb layer either); a visit's
    // house scene carries the same homePlace (neighbour-scene.js), so a visitor sees what the owner sees.
    assert.equal(indoorReason({ street: { tsid: 'RH_HOME_IN', hubId: 'home', homePlace: 'yard' } }), null);
    assert.equal(indoorReason({ street: { tsid: 'MPH_12_IN', hubId: 'home', homePlace: 'yard' } }), null);
    assert.match(indoorReason({ street: { tsid: 'RH_HOME_IN', hubId: 'home', homePlace: 'room' } }) || '', /room/);
    assert.match(indoorReason({ street: { tsid: 'MPH_12_T2', hubId: 'home', homePlace: 'room' } }) || '', /room/);
    // The feature takes the view's answer over the avatar's: in the room at 22:00 the moon is drawn on the yard's layer.
    const data = {};
    const PIXI = fakePixi();
    const layer = new PIXI.Container();
    Object.assign(layer, { viewW: 1000, viewH: 528, camX: 432, streetW: 2600, layerX: -35, layerW: 1128 });
    const engine = {
      started: true,
      PIXI,
      param: params('skyorbstyle=minimal'),
      skyOrbSky: () => ({ hour: 22, followsClock: true, indoor: null, layer }),
      indoorReason: () => 'a home\'s room',
      street: { tsid: 'RH_HOME_IN', hubId: 'home', homePlace: 'yard', layers: [] },
      setData: (k, v) => { data[k] = v; },
    };
    skyOrbFeature.onTick(16, 0, engine);
    assert.equal(data.skyOrb, 'on');
    assert.match(data.skyOrbBodies, /^moon@/);
    assert.equal(skyOrbRun().bodies.moon.visible, true);
    assert.ok(layer.children.includes(skyOrbRun().bodies.moon), 'on the yard\'s layer, behind the house (zIndex 0 over -99.4)');
    resetSkyOrbRun();
    // A view that says indoors (a Tower floor) still hides it, whatever the avatar's place says.
    const tower = { ...engine, skyOrbSky: () => ({ hour: 22, followsClock: true, indoor: 'a home\'s room', layer }), indoorReason: () => null };
    skyOrbFeature.onTick(16, 0, tower);
    assert.match(data.skyOrb, /^indoors: /);
  });

  it('the moon\'s phase, and each style\'s art (Tiny Speck decos where a look has one)', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8].map(moonPhaseForDay), ['full', 'full', 'half', 'crescent', 'crescent', 'crescent', 'half', 'full', 'full']);
    assert.equal(orbArtFor('classic', 'sun').art, 'sun_asset_plain');
    assert.equal(orbArtFor('classic', 'moon', { phase: 'crescent' }).masked, true);
    assert.equal(orbArtFor('soft', 'moon', { phase: 'crescent' }).art, 'moon');
    assert.equal(orbArtFor('soft', 'moon', { phase: 'crescent' }).masked, false);
    assert.equal(orbArtFor('minimal', 'sun').art, null);
    assert.equal(orbArtFor('classic', 'sun', { size: 'l' }).px > orbArtFor('classic', 'sun', { size: 's' }).px, true);
    for (const name of ['sun_01a_newxp', 'sun_asset_plain', 'moon', 'moon_asset_plain']) {
      assert.ok(readFileSync(join(root, 'public/assets/decos/groddle', `${name}.webp`)).length > 1000, name);
    }
  });
});
