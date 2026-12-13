/**
 * SKY ORB preview (lane skyorb, Austin 2026-12-12): a sun by day and a moon by night crossing an outdoor street's sky
 * with the clock, behind `?skyorb=1` only. Pins: the flag is off by default (no options, the feature asks for no
 * sky and draws nothing); it shows only outdoors under a clock-following sky (the snow's indoorReason, the sky
 * clock's ownSkyReason, a street's own painted sun or moon); its place follows the game hour (rises left at dawn,
 * highest near midday, sets right at dusk, the moon by night) and fades at the horizon; `skyorbtime` pins the hour.
 * Run: node --test tests/sky-orb.test.js
 */
import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
} from '../public/js/sky-orb.js?v=39cb2255';
import { indoorReason } from '../public/js/indoors.js?v=b1645f19';
import { skyFollowsClock } from '../public/js/sky-clock.js?v=98daf61b';
import { resetSkyOrbRun, skyOrbFeature, skyOrbRun } from '../public/js/features/sky-orb-feature.js?v=29d91462';

const root = join(import.meta.dirname, '..');
const street = (tsid) => JSON.parse(readFileSync(join(root, 'public/assets/streets', `${tsid}.json`), 'utf8'));
const params = (q) => {
  const p = new URLSearchParams(q);
  return (k) => p.get(k);
};
const sun = (h) => skyOrbsAt(h).find((b) => b.body === 'sun') || null;
const moon = (h) => skyOrbsAt(h).find((b) => b.body === 'moon') || null;

/** Where the preview stands on a street: the reason it is hidden, or null when it shows. */
const reasonOn = (s, q = 'skyorb=1') => skyOrbReason({
  options: skyOrbOptions(params(q)),
  followsClock: skyFollowsClock(s),
  indoor: indoorReason({ street: s }),
  ownOrb: streetOwnOrb(s),
  layer: true,
});

describe('sky orb: off by default', () => {
  afterEach(() => resetSkyOrbRun());

  it('no flag, or a flag that is not on, gives no options', () => {
    assert.equal(skyOrbOptions(params('')), null);
    assert.equal(skyOrbOptions(params('skyorbstyle=classic&skyorbtime=12')), null);
    assert.equal(skyOrbOptions(params('skyorb=0')), null);
    assert.equal(skyOrbOptions(params('skyorb=')), null);
    assert.equal(reasonOn(street('GCR10NQRPKJ16H6'), ''), 'off');
  });

  it('the flag on gives the defaults, and each variant reads', () => {
    assert.deepEqual(skyOrbOptions(params('skyorb=1')), { style: 'classic', size: 'm', phase: null, hour: null, panel: false, depth: 'auto' });
    assert.deepEqual(
      skyOrbOptions(params('skyorb=1&skyorbstyle=classic&skyorbsize=l&skyorbmoon=crescent&skyorbtime=19.5&skyorbpanel=1')),
      { style: 'classic', size: 'l', phase: 'crescent', hour: 19.5, panel: true, depth: 'auto' },
    );
    assert.deepEqual(skyOrbOptions(params('skyorb=1&skyorbstyle=neon&skyorbsize=xl&skyorbmoon=gibbous&skyorbtime=noon')), { style: 'classic', size: 'm', phase: null, hour: null, panel: false, depth: 'auto' });
  });

  it('without the flag the feature asks for no sky, makes no layer and draws nothing', () => {
    let asked = 0;
    const data = {};
    const engine = { started: true, param: () => null, skyOrbSky: () => { asked++; return {}; }, indoorReason: () => { asked++; return null; }, setData: (k, v) => { data[k] = v; } };
    for (let i = 0; i < 5; i++) skyOrbFeature.onTick(16, 0, engine);
    assert.equal(asked, 0);
    assert.equal(skyOrbRun().bodies, null);
    assert.equal(skyOrbRun().reason, 'off');
    assert.deepEqual(data, {});
  });

  it('the street view makes its layer only when asked (street-render.js skyOrbLayer)', () => {
    const src = readFileSync(join(root, 'public/js/street-render.js'), 'utf8');
    assert.match(src, /root\.skyOrbLayer = \(\) => \{/);
    assert.equal((src.match(/new PIXI\.Container\(\);\n\s+skyOrbs\.label/g) || []).length, 1, 'made in skyOrbLayer alone');
  });
});

describe('sky orb: only outdoors under a sky that follows the clock', () => {
  afterEach(() => resetSkyOrbRun());

  it('shows on open outdoor streets of the preview list', () => {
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

  it('a place with its own light keeps it (ownLight: quest rooms, Giants\' memories)', () => {
    assert.equal(reasonOn({ tsid: 'X', hubId: '86', gradient: { top: 'a0d0ff', bottom: 'ffffff' }, ownLight: true }), 'the sky keeps its own light');
  });

  it('a street that paints its own sun or moon keeps it, and no second one comes', () => {
    assert.equal(streetOwnOrb(street('GHF6E6PK0UC34J5')), 'moon'); // Sliding Skimmers (Drifa)
    assert.equal(streetOwnOrb(street('GA93VBH3H3D38HF')), 'sun_horizon_lines_01a_newxp'); // Gentle Island Exit
    assert.equal(streetOwnOrb(street('GCR10NQRPKJ16H6')), null);
    assert.match(skyOrbReason({ options: skyOrbOptions(params('skyorb=1')), followsClock: true, ownOrb: 'moon', layer: true }), /paints its own/);
  });

  it('the feature hides it where the place says indoors, before drawing anything', () => {
    const data = {};
    const engine = {
      started: true,
      param: params('skyorb=1'),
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

  it('skyorbtime pins the hour the sky shows (game.js dametimeDisplayNow)', () => {
    assert.equal(skyOrbHour('6.5'), 6.5);
    assert.equal(skyOrbHour('24'), 0);
    assert.equal(skyOrbHour('25'), null);
    assert.equal(skyOrbHour('-1'), null);
    assert.deepEqual(pinnedClock(19.75), { hour: 19, minute: 45 });
    const game = readFileSync(join(root, 'public/game.js'), 'utf8');
    assert.match(game, /const orb = skyOrbOptions\(\(k\) => searchParams\(\)\.get\(k\)\);\n\s+if \(orb && orb\.hour !== null\)/);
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
    // The camera going up 100 px moves it down with the layer.
    const c = place(2000, 300);
    assert.ok(Math.abs(c.y - a.y - 100 * ((layer.h - vp.h) / (street.h - vp.h))) < 1e-9);
    // With the camera on the ground (the street's bottom) the arc stands where the view's arc did.
    assert.ok(Math.abs(place(2000, street.h - vp.h).y - noon.y * vp.h) < 1e-9);
    // Over its day it crosses the layer from the east end to the west end, so it is off view from parts of a long street.
    const morning = orbInSky(sun(7), { ...layerAt(0, 400), layerW: layer.w, layerH: layer.h, vpW: vp.w, vpH: vp.h, depth: 'layer' });
    const evening = orbInSky(sun(19.5), { ...layerAt(0, 400), layerW: layer.w, layerH: layer.h, vpW: vp.w, vpH: vp.h, depth: 'layer' });
    assert.ok(morning.x > 0 && morning.x < vp.w, 'the morning sun over the street\'s east (left) end');
    assert.ok(evening.x > vp.w, 'the evening sun out of view from the east end');
    // No layer: the view itself.
    assert.deepEqual(orbInSky({ x: 0.5, y: 0.25 }, { vpW: 800, vpH: 400 }), { x: 400, y: 100 });
  });

  it('by default sits at its own slow depth: in view mid-street, drifting a fifth of a walk the other way (Austin 2026-12-12)', () => {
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
    assert.equal(skyOrbDepth('far'), 'auto');
  });

  it('on a long street through a narrow view the depth shrinks so it stays near the screen (Northwest Passage on a phone)', () => {
    const vpW = 560;
    const streetW = 6000;
    const k = orbDepthFor('auto', streetW, vpW);
    assert.ok(k < ORB_DEPTH && k > 0.04, `depth ${k}`);
    const at = { x: 0.242, y: 0.4 };
    const ends = [0, streetW - vpW].map((camX) => orbInSky(at, { vpW, vpH: 1079, camX, streetW }).x);
    assert.ok(Math.abs(ends[0] - ends[1]) <= ORB_SPAN * vpW + 1e-9, `drift ${ends}`);
    for (const x of ends) assert.ok(x > 0 && x < vpW, `in view at both ends: ${ends}`);
    // A desktop view on the same street keeps close to the full depth; a short street keeps it all.
    assert.ok(orbDepthFor('auto', streetW, 1440) > 0.12);
    assert.equal(orbDepthFor('auto', 2000, 1440), ORB_DEPTH);
    assert.equal(orbDepthFor(0.35, streetW, vpW), 0.35);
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
