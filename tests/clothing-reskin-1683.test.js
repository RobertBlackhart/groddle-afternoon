/**
 * #1683 (Osprey; Austin's pick 1, 2026-12-21): the Clothing Sandbox starts from a real Glitch piece. A design
 * keeps the piece's shapes, sleeves, back view and hat rules and changes its colour groups (baked from the
 * piece's own grey tones, so the shading stays) or makes one group out of the player's picture. Checked in
 * Chrome 1440x1100: the three samples standing, walking and climbing (back view), a picture repeated and
 * whole on a dress, the pink highlight of a hovered colour, saved, reloaded, exported and imported.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { slotAssignments } from '../public/js/avatar-rig.js?fresh=reskin1683';
import {
  RESKIN_SAMPLES, RESKIN_SLOTS, buildPatternPrompt, buildReskinArticle, groupStats, normalizeReskinRecord, reskinSwatches, shadeRgb,
} from '../public/js/clothing-reskin.js?fresh=reskin1683';
import { SANDBOX_SLOTS, applyCustomArticlesToLook, buildAiDesignPrompt, parseDesignPack, serializeDesignPack } from '../public/js/clothing-sandbox.js?fresh=reskin1683';

const ROOT = join(import.meta.dirname, '..');
const article = (type, name) => JSON.parse(readFileSync(join(ROOT, 'public/assets/avatar/articles', type, `${name}.json`), 'utf8'));
const catalog = JSON.parse(readFileSync(join(ROOT, 'public/assets/avatar/catalog.json'), 'utf8'));
const colorway = (type, name) => {
  const packed = catalog.types[type].find((i) => i.name === name).variants[0].colors;
  const fields = ['tintColor', 'brightness', 'saturation', 'contrast', 'tintAmount', 'alpha'];
  return Object.fromEntries(Object.entries(packed).map(([k, v]) => [k, Object.fromEntries(fields.map((f, i) => [f, v.split(' ')[i]]))]));
};
const base = (type, name) => ({ type, name, data: article(type, name), bitmaps: new Map(), colorway: colorway(type, name) });
const fakeCanvas = (w = 64, h = 64) => ({ width: w, height: h });

function leaves(ops, out = []) {
  for (const op of ops || []) {
    if (op.ops) leaves(op.ops, out);
    if (op.s !== undefined && !op.clip) out.push(op);
  }
  return out;
}

describe('#1683 Clothing Sandbox: start from a real piece', () => {
  it('orders a piece\'s colour groups by the area they cover, the main colour first', () => {
    const stats = groupStats(article('hat', 'Women_Plain_Hat'));
    assert.equal(stats[0].group, 'color_1', 'the hat itself, not the many-pathed flower');
    assert.ok(stats.at(-1).paths > stats[0].paths);
    const rows = reskinSwatches(article('coat', 'plain_cardigan'), colorway('coat', 'plain_cardigan'));
    assert.equal(rows[0].label, 'Main colour');
    assert.match(rows[0].hex, /^[0-9a-f]{6}$/);
  });

  it('shades a colour by tone: darker below the main tone, toward white above it', () => {
    assert.deepEqual(shadeRgb([200, 100, 50], 1), [200, 100, 50]);
    assert.deepEqual(shadeRgb([200, 100, 50], 0.5), [100, 50, 25]);
    const up = shadeRgb([200, 100, 50], 1.1, 200);
    assert.ok(up[0] > 200 && up[2] > 50 && up[0] <= 255);
  });

  it('bakes a changed group into colours and leaves the rest on the colourway', () => {
    const art = buildReskinArticle({ base: base('coat', 'plain_cardigan'), colors: { color_1: 'c9643b' } });
    assert.equal(art.type, 'coat');
    assert.equal(art.outfitEntry.as, 'plain_cardigan');
    assert.equal(Object.keys(art.data.parts).length, 10, 'sleeves and back view come with the piece');
    const ops = Object.values(art.data.parts).flatMap((p) => p.variants.flatMap((v) => leaves(v)));
    assert.ok(!ops.some((o) => (o.g || []).includes('color_1')), 'the changed group is no longer tinted');
    assert.ok(ops.some((o) => (o.g || []).includes('color_2')), 'the others still are');
    const fills = ops.filter((o) => art.data.shapes[o.s]?.p?.some((p) => Array.isArray(p.f) && p.f[0] > p.f[2] + 40));
    assert.ok(fills.length > 0, 'terracotta fills');
    // Colours never change the name (paths are cached by it); a different set of changed groups does.
    assert.equal(buildReskinArticle({ base: base('coat', 'plain_cardigan'), colors: { color_1: '123456' } }).name, art.name);
    assert.notEqual(buildReskinArticle({ base: base('coat', 'plain_cardigan'), colors: { color_2: '123456' } }).name, art.name);
  });

  it('makes one group out of a picture, shaded per tone, and never touches a hat\'s hair mask', () => {
    const tones = [];
    const pic = { group: 'color_1', mode: 'repeat', scale: 1, rev: 1, canvas: fakeCanvas(), avg: [10, 20, 30], tones: (k, v0) => { tones.push([k, v0]); return fakeCanvas(); } };
    const art = buildReskinArticle({ base: base('hat', 'log'), pattern: pic });
    const bitmapFills = Object.values(art.data.shapes).flatMap((s) => s.p || []).filter((p) => p.f?.t === 'b' && p.f.id >= 1000);
    assert.ok(bitmapFills.length > 0);
    assert.ok(bitmapFills.every((p) => p.f.repeat === true && p.f.m.length === 6));
    assert.ok(tones.length > 0 && tones.length <= 20);
    const raw = article('hat', 'log');
    assert.deepEqual(art.data.parts.sideHatHairMask, raw.parts.sideHatHairMask);
    // Whole-picture mode covers a body part with the picture.
    const whole = buildReskinArticle({ base: base('dress', 'dinner_dress'), pattern: { ...pic, mode: 'stretch' } });
    assert.ok(Object.values(whole.data.shapes).some((s) => s.p?.some((p) => p.f?.t === 'b')));
  });

  it('follows the real piece\'s rules through `as` (hair under a hat, boots, sleeves)', () => {
    const hair = { name: 'Buzzcut' };
    const hat = { name: 'sandbox_hat_log_x', as: 'log' };
    const allows = (h, hr) => Boolean(catalog.hatHair?.[h.as || h.name]?.includes(hr.name));
    assert.equal(slotAssignments({ hat, hair }, { hatAllowsHair: allows }).hatAndHair, catalog.hatHair.log.includes('Buzzcut'));
    const boots = catalog.types.shoes.find((i) => /boot/i.test(i.name));
    assert.equal(slotAssignments({ shoes: { name: 'sandbox_shoes_x', as: boots.name } }).boots, true);
    assert.equal(slotAssignments({ coat: { name: 'sandbox_coat_x', as: 'Fisherman_vest' } }).hidden.size, 0);
  });

  it('wears a design over the base look and clears what the slot clears', () => {
    const art = buildReskinArticle({ base: base('dress', 'dinner_dress'), colors: { color_1: '2a2452' } });
    const { look, customArticles } = applyCustomArticlesToLook({ outfit: { pants: { name: 'jeans' }, shirt: { name: 'tee' } } }, [art]);
    assert.equal(look.outfit.dress.name, art.name);
    assert.equal(look.outfit.pants, undefined);
    assert.ok(customArticles.has(art.name));
  });

  it('saves, packs and reads back designs, refusing anything unsafe', () => {
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
    const rec = { kind: 'reskin', id: 'r1', name: 'Picnic', slot: 'dress', base: 'dinner_dress', colors: { color_1: '#2A2452', bad: 'ffffff', color_2: 'nope' }, pattern: { dataUrl: png, group: 'color_1', mode: 'stretch', scale: 99 }, worn: true };
    const clean = normalizeReskinRecord(rec);
    assert.deepEqual(clean.colors, { color_1: '2a2452' });
    assert.equal(clean.pattern.scale, 4);
    const back = parseDesignPack(JSON.stringify(serializeDesignPack([rec])));
    assert.equal(back.ok, true);
    assert.equal(back.items[0].kind, 'reskin');
    assert.equal(back.items[0].pattern.mode, 'stretch');
    assert.equal(normalizeReskinRecord({ ...rec, base: '../../etc' }), null);
    assert.equal(normalizeReskinRecord({ ...rec, slot: 'eyes' }), null);
    assert.equal(normalizeReskinRecord({ ...rec, pattern: { ...rec.pattern, dataUrl: 'data:image/svg+xml,<svg onload=alert(1)>' } }).pattern, null);
  });

  it('ships samples on real pieces, with dash-free words', () => {
    assert.equal(RESKIN_SAMPLES.length, 3);
    for (const s of RESKIN_SAMPLES) {
      assert.ok(RESKIN_SLOTS.some((x) => x.id === s.slot));
      assert.ok(catalog.types[s.slot].some((i) => i.name === s.base), `${s.base} is a real ${s.slot}`);
      assert.ok(normalizeReskinRecord(s), s.id);
      assert.ok(!/[—–]/.test(s.name));
    }
    assert.ok(!/[—–]/.test(buildPatternPrompt('plum velvet')));
    const panel = readFileSync(join(ROOT, 'public/clothing-sandbox/reskin-panel.js'), 'utf8');
    const quoted = panel.match(/'[^'\n]*'|`[^`\n]*`/g).join(' ');
    assert.ok(!/[—–]/.test(quoted));
  });
});

describe('#1683 follow-up: AI prompts say the angle, and big pictures fit', () => {
  it('spells out the side angle (front to the right) and a back view, slot by slot', () => {
    for (const slot of SANDBOX_SLOTS) {
      assert.ok(catalog.types[slot.id].some((i) => i.name === slot.example), `${slot.id} guide example ${slot.example} is real`);
      for (const mode of ['image', 'svg']) {
        const side = buildAiDesignPrompt({ slot: slot.id, idea: 'a mossy felt piece', mode });
        assert.match(side, /point to the RIGHT edge/);
        assert.ok(side.includes(slot.sideAngle));
        assert.match(side, /Not a sticker, icon or emoji/);
        assert.match(side, /original design/);
        const back = buildAiDesignPrompt({ slot: slot.id, mode, view: 'back' });
        assert.match(back, /BACK view/);
        assert.ok(back.includes(slot.backAngle));
        assert.ok(!/[\u2014\u2013]/.test(side + back), `${slot.id} ${mode} dash-free`);
      }
    }
    assert.match(buildAiDesignPrompt({ slot: 'hat' }), /face opening on the right/);
  });

  it('shrinks big pictures from AI tools before the 2.5 MB check, and offers the guide and both views', () => {
    const page = readFileSync(join(ROOT, 'public/clothing-sandbox/clothing-sandbox.js'), 'utf8');
    assert.match(page, /const url = await fitPictureDataUrl\(await readFileAsDataUrl\(file\)\);/);
    assert.match(page, /const PICTURE_KEEP_PX = 1024;/);
    assert.match(page, /it\.src === example/, 'the guide box is the real piece');
    const html = readFileSync(join(ROOT, 'public/clothing-sandbox/index.html'), 'utf8');
    assert.match(html, /data-prompt-view="back"/);
  });
});
