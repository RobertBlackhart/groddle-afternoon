/**
 * #1409: Glitchmas Tree keepsake placed in a Group Hall Room or Library renders its lights and
 * String of Lights for everyone, exposes Light up / Lights out / String the lights / Take the
 * lights down (enabled for decorators via PUT groddle/v1/halls/{gid}/decor, disabled with a
 * plain-English reason for non-decorators), consumes/returns string_of_lights only after the hall
 * save succeeds, and integrates with packStringPlan / packVerbs.
 *
 * Run: node --test tests/hall-glitchmas-tree-1409.test.js
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  CLASS_KEEPSAKE_TARGET,
  HALL_DECORATE_REASON,
  VERB_PACK_STRING,
  glitchmasKeepsakeFeature,
  packStringPlan,
} from '../public/js/features/glitchmas-keepsake-feature.js?fresh=1409';
import { groupHallSocialFeature } from '../public/js/features/group-hall-social-feature.js?fresh=1409';
import {
  KEEPSAKE_CLASS,
  KEEPSAKE_TEXT,
  STRING_CLASS,
  STRING_ITEM,
  STRING_TEXT,
  keepsakeLit,
  keepsakeStrung,
} from '../public/js/glitchmas-keepsake.js?fresh=1409';
import { countItem, ensureItem } from '../public/js/inventory.js?fresh=1409';

const root = join(import.meta.dirname, '..');

function makeNode(label = '') {
  const node = {
    label,
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    alpha: 1,
    rotation: 0,
    zIndex: 0,
    destroyed: false,
    parent: null,
    children: [],
    scale: { x: 1, y: 1, set(x, y = x) { this.x = x; this.y = y; } },
    anchor: { x: 0, y: 0, set(x, y = x) { this.x = x; this.y = y; } },
    addChild(...kids) {
      for (const k of kids) {
        if (!k) continue;
        k.parent = this;
        this.children.push(k);
      }
      return kids[0];
    },
    destroy() {
      this.destroyed = true;
      if (this.parent) {
        this.parent.children = this.parent.children.filter((c) => c !== this);
        this.parent = null;
      }
      for (const c of [...this.children]) c.destroy?.();
      this.children = [];
    },
  };
  return node;
}

function makePixi() {
  class Container {
    constructor() { Object.assign(this, makeNode()); }
  }
  class Sprite {
    constructor(tex) { Object.assign(this, makeNode()); this.texture = tex || {}; }
  }
  class Graphics {
    constructor() { Object.assign(this, makeNode()); }
    rect() { return this; }
    fill() { return this; }
  }
  class ImageSource {
    constructor(opts = {}) { Object.assign(this, opts); this.destroyed = false; }
  }
  class Texture {
    constructor(opts = {}) { this.source = opts.source || new ImageSource(); this.label = opts.label || ''; this.destroyed = false; }
  }
  return { Container, Sprite, Graphics, ImageSource, Texture };
}

function makeHallHarness({
  tsid = 'HALLCLUB_692',
  trees = [{ id: 10, x: 500, y: 620, lit: false, strung: false }],
  decorate = true,
  decorating = false,
  strings = 1,
  px = 480,
  editResult = { ok: true },
} = {}) {
  ensureItem(STRING_CLASS, { ...STRING_ITEM, tags: [...STRING_ITEM.tags] });
  const prevPixi = globalThis.PIXI;
  const prevDoc = globalThis.document;
  const PIXI = makePixi();
  globalThis.PIXI = PIXI;
  if (!globalThis.document) {
    globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => null }) };
  }
  const entityLayer = new PIXI.Container();
  const placed = trees.map((t) => ({
    id: t.id,
    classTsid: KEEPSAKE_CLASS,
    slot: 'floor',
    x: t.x,
    y: t.y ?? 620,
    facingRight: t.facingRight ?? true,
    ...(t.lit ? { lit: true } : {}),
    ...(t.strung ? { strung: true } : {}),
  }));
  let decor = { placed };
  let isDecorating = decorating;
  const makePieces = () => decor.placed.map((item) => {
    const box = new PIXI.Container();
    box.x = item.x;
    box.y = item.y;
    box.art = new PIXI.Sprite();
    return { item, box };
  });
  let pieces = makePieces();
  const targets = [];
  const log = [];
  const edits = [];
  const data = {};

  const engine = {
    PIXI,
    entityLayer,
    streetTsid: tsid,
    mode: 'multiplayer',
    inv: strings ? { [STRING_CLASS]: strings } : {},
    player: { x: px, y: 620 },
    homeContext: () => ({ inHome: false }),
    register(t) { targets.push(t); return t; },
    unregister(t) {
      const i = targets.indexOf(t);
      if (i >= 0) targets.splice(i, 1);
    },
    setData(k, v) { data[k] = v; },
    playSound(s) { log.push(`sound:${s}`); },
    pushActivity(line) { log.push(`activity:${line}`); },
    toast(msg) { log.push(`toast:${msg}`); },
    updateHud() { log.push('hud'); },
    refreshPack() { log.push('pack'); },
    save(opts) { log.push(opts?.flush ? 'save:flush' : 'save'); },
    query(name, ...args) {
      if (name === 'hallDecorateEdit') {
        const fn = typeof args[0] === 'function' ? args[0] : args[1];
        const copy = JSON.parse(JSON.stringify(decor));
        const mutated = fn(copy);
        edits.push({ mutated, copy });
        if (!mutated?.ok) return Promise.resolve({ ok: false, reason: mutated?.msg || '' });
        const result = typeof editResult === 'function' ? editResult(copy) : editResult;
        return Promise.resolve(result).then((res) => {
          if (res?.ok) {
            decor = copy;
            pieces = makePieces();
            glitchmasKeepsakeFeature.hallRoomShown({
              job: '692',
              group: 1,
              name: 'Zebra Club',
              decor,
              pieces,
              decorate,
              decorating: () => isDecorating,
            }, engine);
          }
          return res;
        });
      }
      return null;
    },
  };

  const show = () => glitchmasKeepsakeFeature.hallRoomShown({
    job: '692',
    group: 1,
    name: 'Zebra Club',
    decor,
    pieces,
    decorate,
    decorating: () => isDecorating,
  }, engine);

  show();

  return {
    engine,
    targets,
    log,
    edits,
    data,
    get decor() { return decor; },
    get pieces() { return pieces; },
    setDecorating(v) { isDecorating = Boolean(v); glitchmasKeepsakeFeature.onTick(16, 1000, engine); },
    cleanup() {
      glitchmasKeepsakeFeature.onStreetClear(engine);
      globalThis.PIXI = prevPixi;
      globalThis.document = prevDoc;
    },
  };
}

describe('#1409 Group Hall Glitchmas Tree', () => {
  it('group-hall-social-feature emits decorate on hallRoomShown (Hall Room + Library) and exposes hallDecorateEdit', async () => {
    const src = readFileSync(join(root, 'public/js/features/group-hall-social-feature.js'), 'utf8');
    const shownCalls = src.match(/engine\.query\?\.\('hallRoomShown', \{[^}]+\}/g) || [];
    assert.equal(shownCalls.length, 2, 'Hall Room and Library both emit hallRoomShown');
    for (const call of shownCalls) assert.match(call, /decorate: Boolean\(room\.decorate\)/, call);
    assert.equal(typeof groupHallSocialFeature.hallDecorateEdit, 'function');
    const noRoom = await groupHallSocialFeature.hallDecorateEdit(() => ({ ok: true }), {});
    assert.equal(noRoom.ok, false);
    assert.doesNotMatch(HALL_DECORATE_REASON, /[—–]/, 'plain English, no em-dashes');
  });

  it('renders lights and String of Lights for everyone in the hall, and hides only the world target during Decorate', () => {
    const h = makeHallHarness({
      trees: [{ id: 10, x: 500, lit: true, strung: true }],
      decorate: false,
    });
    try {
      const view = h.pieces[0].box;
      assert.ok(view.children.some((c) => c.label === 'keepsake-lights'), 'lights drawn for non-decorators too');
      assert.ok(view.children.some((c) => c.label === 'keepsake-string'), 'string bulbs drawn for non-decorators too');
      assert.equal(h.targets.length, 1);
      assert.equal(h.targets[0].classId, CLASS_KEEPSAKE_TARGET);
      assert.equal(h.targets[0].state.hall, true);

      // Opening Decorate mode removes the interactive target while keeping the lights & string visible.
      h.setDecorating(true);
      assert.equal(h.targets.length, 0, 'no keepsake target while decorating');
      assert.ok(view.children.some((c) => c.label === 'keepsake-lights'), 'lights stay drawn while decorating');
      assert.ok(view.children.some((c) => c.label === 'keepsake-string'), 'string stays drawn while decorating');

      // Closing Decorate mode brings the target back.
      h.setDecorating(false);
      assert.equal(h.targets.length, 1, 'target restored after closing Decorate');

      // Leaving the hall clears targets and drawn state.
      glitchmasKeepsakeFeature.hallRoomLeft(h.engine);
      assert.equal(h.targets.length, 0);
    } finally { h.cleanup(); }
  });

  it('decorators can toggle lights on and off through hallDecorateEdit', async () => {
    const h = makeHallHarness({
      trees: [{ id: 10, x: 500, lit: false, strung: false }],
      decorate: true,
      strings: 0,
    });
    try {
      const verbsOff = glitchmasKeepsakeFeature.verbsFor(h.targets[0], h.engine);
      assert.equal(verbsOff.length, 1);
      assert.equal(verbsOff[0].id, 'keepsake_light_up');
      assert.equal(verbsOff[0].label, KEEPSAKE_TEXT.lightUp);
      assert.equal(verbsOff[0].enabled, true);

      assert.equal(glitchmasKeepsakeFeature.runVerb(h.targets[0], 'keepsake_light_up', h.engine), true);
      await new Promise((r) => setTimeout(r, 0));
      assert.equal(keepsakeLit(h.decor.placed[0]), true);
      assert.ok(h.pieces[0].box.children.some((c) => c.label === 'keepsake-lights'));
      assert.ok(h.log.includes(`activity:${KEEPSAKE_TEXT.litLine}`));

      const verbsOn = glitchmasKeepsakeFeature.verbsFor(h.targets[0], h.engine);
      assert.equal(verbsOn[0].id, 'keepsake_lights_out');
      assert.equal(verbsOn[0].label, KEEPSAKE_TEXT.lightsOut);
      assert.equal(verbsOn[0].enabled, true);

      glitchmasKeepsakeFeature.runVerb(h.targets[0], 'keepsake_lights_out', h.engine);
      await new Promise((r) => setTimeout(r, 0));
      assert.equal(keepsakeLit(h.decor.placed[0]), false);
      assert.ok(!h.pieces[0].box.children.some((c) => c.label === 'keepsake-lights'));
      assert.ok(h.log.includes(`activity:${KEEPSAKE_TEXT.outLine}`));
    } finally { h.cleanup(); }
  });

  it('strings lights through hallDecorateEdit, flushes save, and never offers Take the lights down in Group Halls (TEXT_HALLS_OWN)', async () => {
    const h = makeHallHarness({
      trees: [{ id: 10, x: 500, lit: false, strung: false }],
      decorate: true,
      strings: 1,
    });
    try {
      const verbs = glitchmasKeepsakeFeature.verbsFor(h.targets[0], h.engine);
      assert.ok(verbs.some((v) => v.id === 'keepsake_string_on' && v.enabled === true));

      glitchmasKeepsakeFeature.runVerb(h.targets[0], 'keepsake_string_on', h.engine);
      await new Promise((r) => setTimeout(r, 0));
      assert.equal(keepsakeStrung(h.decor.placed[0]), true);
      assert.equal(countItem(h.engine.inv, STRING_CLASS), 0, 'String of Lights consumed after hall save');
      assert.ok(h.pieces[0].box.children.some((c) => c.label === 'keepsake-string'));
      assert.ok(h.log.includes('save:flush'), 'stringing a hall tree immediately flushes player save');

      const verbsStrung = glitchmasKeepsakeFeature.verbsFor(h.targets[0], h.engine);
      assert.equal(verbsStrung.some((v) => v.id === 'keepsake_string_off'), false, 'Take the lights down is NOT offered in Group Halls');
      assert.ok(verbsStrung.some((v) => v.id === 'keepsake_light_up' && v.enabled === true), 'Light up remains offered');

      // Direct runVerb(keepsake_string_off) is refused in Group Halls too (prevents no_trade transfer/minting)
      const unstrung = glitchmasKeepsakeFeature.runVerb(h.targets[0], 'keepsake_string_off', h.engine);
      assert.equal(unstrung, false);
      await new Promise((r) => setTimeout(r, 0));
      assert.equal(keepsakeStrung(h.decor.placed[0]), true, 'hall tree stays strung');
      assert.equal(countItem(h.engine.inv, STRING_CLASS), 0, 'no String of Lights returned from Group Hall');

      const featSrc = readFileSync(join(root, 'public/js/features/glitchmas-keepsake-feature.js'), 'utf8');
      assert.match(featSrc, /saveStore\?\.flush\?\.\(\)/, 'flushes multiplayer saveStore after stringing hall tree');
    } finally { h.cleanup(); }
  });

  it('does NOT consume String of Lights when hallDecorateEdit fails', async () => {
    const hFailOn = makeHallHarness({
      trees: [{ id: 10, x: 500, lit: false, strung: false }],
      decorate: true,
      strings: 1,
      editResult: { ok: false, reason: 'Offline' },
    });
    try {
      glitchmasKeepsakeFeature.runVerb(hFailOn.targets[0], 'keepsake_string_on', hFailOn.engine);
      await new Promise((r) => setTimeout(r, 0));
      assert.equal(keepsakeStrung(hFailOn.decor.placed[0]), false);
      assert.equal(countItem(hFailOn.engine.inv, STRING_CLASS), 1, 'pack unchanged on failed string');
      assert.equal(hFailOn.log.length, 0, 'no success sound/activity on failure');
    } finally { hFailOn.cleanup(); }
  });

  it('non-decorators see disabled verbs with a clear reason and cannot mutate the hall tree', async () => {
    const h = makeHallHarness({
      trees: [{ id: 10, x: 500, lit: false, strung: false }],
      decorate: false,
      strings: 1,
    });
    try {
      const verbs = glitchmasKeepsakeFeature.verbsFor(h.targets[0], h.engine);
      assert.equal(verbs.length, 2);
      for (const v of verbs) {
        assert.equal(v.enabled, false, v.id);
        assert.equal(v.reason, HALL_DECORATE_REASON, v.id);
      }
      glitchmasKeepsakeFeature.runVerb(h.targets[0], 'keepsake_light_up', h.engine);
      glitchmasKeepsakeFeature.runVerb(h.targets[0], 'keepsake_string_on', h.engine);
      await new Promise((r) => setTimeout(r, 0));
      assert.equal(h.edits.length, 0, 'no hall edit dispatched');
      assert.equal(countItem(h.engine.inv, STRING_CLASS), 1, 'pack untouched');
      assert.ok(h.log.includes(`toast:${HALL_DECORATE_REASON}`));
    } finally { h.cleanup(); }
  });

  it('packStringPlan and packVerbs recognize hall trees for decorators, non-decorators, decorating, and all-strung states', async () => {
    // Decorator with two trees (one already strung, one free): picks the free hall tree and strings it.
    const hDec = makeHallHarness({
      trees: [{ id: 1, x: 200, strung: true }, { id: 2, x: 700, strung: false }],
      decorate: true,
      strings: 1,
      px: 250,
    });
    try {
      const plan = packStringPlan(hDec.engine);
      assert.equal(plan.hall, true);
      assert.equal(plan.tree.row.id, 2);
      const [verb] = glitchmasKeepsakeFeature.packVerbs(STRING_CLASS, hDec.engine);
      assert.equal(verb.id, VERB_PACK_STRING);
      assert.equal(verb.enabled, true);

      // While Decorate is open: disabled with packDecorating.
      hDec.setDecorating(true);
      const [decoVerb] = glitchmasKeepsakeFeature.packVerbs(STRING_CLASS, hDec.engine);
      assert.equal(decoVerb.enabled, false);
      assert.equal(decoVerb.reason, STRING_TEXT.packDecorating);
      hDec.setDecorating(false);

      // Run pack verb: strings hall tree 2 and consumes 1 String of Lights.
      assert.equal(glitchmasKeepsakeFeature.runPackVerb(STRING_CLASS, VERB_PACK_STRING, hDec.engine), true);
      await new Promise((r) => setTimeout(r, 0));
      assert.equal(keepsakeStrung(hDec.decor.placed[1]), true);
      assert.equal(countItem(hDec.engine.inv, STRING_CLASS), 0);

      // All trees strung now: disabled with packAllStrung.
      hDec.engine.inv[STRING_CLASS] = 1;
      const [strungVerb] = glitchmasKeepsakeFeature.packVerbs(STRING_CLASS, hDec.engine);
      assert.equal(strungVerb.enabled, false);
      assert.equal(strungVerb.reason, STRING_TEXT.packAllStrung);
    } finally { hDec.cleanup(); }

    // Non-decorator standing in a hall with a tree: disabled with HALL_DECORATE_REASON.
    const hNon = makeHallHarness({
      trees: [{ id: 5, x: 500, strung: false }],
      decorate: false,
      strings: 1,
    });
    try {
      assert.deepEqual(packStringPlan(hNon.engine), { why: 'hall_decorate' });
      const [v] = glitchmasKeepsakeFeature.packVerbs(STRING_CLASS, hNon.engine);
      assert.equal(v.enabled, false);
      assert.equal(v.reason, HALL_DECORATE_REASON);
      glitchmasKeepsakeFeature.runPackVerb(STRING_CLASS, VERB_PACK_STRING, hNon.engine);
      assert.ok(hNon.log.includes(`toast:${HALL_DECORATE_REASON}`));
      assert.equal(countItem(hNon.engine.inv, STRING_CLASS), 1);
    } finally { hNon.cleanup(); }

    // Empty hall (no tree): notree.
    const hEmpty = makeHallHarness({ trees: [], decorate: true, strings: 1 });
    try {
      assert.deepEqual(packStringPlan(hEmpty.engine), { why: 'notree' });
    } finally { hEmpty.cleanup(); }
  });
});
