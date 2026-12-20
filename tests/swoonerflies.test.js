/**
 * Swoonerflies (register G121): quest-only prop NPC dropped by Zzybzfrx in
 * Gwendolyn's Task (Area 42, js/quest-rooms/gwendolyn.js swoonerfly()).
 *
 * Sources: glitch-GameServerJS items/npc_swoonerfly.js (onCreate 66-69
 * 'fly-rooked', fall 37-43, land 45-62, verbs 35, not_selectable 104),
 * items/npc_squid.js:311-317 createSwoonerfly (the only fall() caller), and the
 * archived location objects in streets/mnt/stos/location_data. The three stray
 * world objrefs (LA51450HIC42Q4I, LIF5UU8FO3029OK, LUVNIF7Q9KR2382) are
 * intentionally omitted from public streets: without Zzybzfrx calling fall(),
 * they have no verbs and only look like stuck rooked butterflies.
 */
import { describe, it } from 'node:test';
import { imageSize } from '../tools/image-size.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
const gsjs = join(root, '..', 'glitch-GameServerJS');
const locations = join(root, '..', 'streets', 'mnt', 'stos', 'location_data');
const hasGsjs = existsSync(gsjs);
const hasLocations = existsSync(locations);
const ecology = JSON.parse(readFileSync(join(pub, 'assets/content/street-ecology.json'), 'utf8'));

const SWOONERFLY_SHEET = {
  path: 'assets/sprites/quest-rooms/gwendolyn/swoonerfly_fall.webp',
  fw: 70,
  fh: 65,
  frames: 14,
};

describe('source', { skip: !hasGsjs && 'GSJS checkout not beside this worktree' }, () => {
  const s = () => readFileSync(join(gsjs, 'items/npc_swoonerfly.js'), 'utf8');

  it('starts fly-rooked, has no verbs and cannot be selected', () => {
    const text = s();
    assert.match(text, /^var label = "Swoonerfly";/m);
    assert.match(text, /function onCreate\(\)\{[^}]*this\.setAndBroadcastState\('fly-rooked'\);/);
    assert.match(text, /^var verbs = \{\};$/m);
    assert.match(text, /not_selectable\s*: true/);
    assert.match(text, /obey_physics\s*: false/);
    assert.equal((text.match(/setAndBroadcastState\(/g) || []).length, 1, 'land() sends an overlay, never a state');
  });

  it('only the squid makes one fall, in its own quest instance', () => {
    const callers = [];
    for (const dir of ['items', 'items/include', 'locations', 'players', 'quests']) {
      const abs = join(gsjs, dir);
      if (!existsSync(abs)) continue;
      for (const name of readdirSync(abs)) {
        if (!name.endsWith('.js')) continue;
        const text = readFileSync(join(abs, name), 'utf8');
        if (/npc_swoonerfly/.test(text) && /\.fall\(\)/.test(text)) callers.push(`${dir}/${name}`);
      }
    }
    assert.deepEqual(callers.filter((f) => f !== 'items/npc_swoonerfly.js'), ['items/npc_squid.js']);
    const squid = readFileSync(join(gsjs, 'items/npc_squid.js'), 'utf8');
    assert.match(squid, /this\.questPC\.location\.createItemStack\('npc_swoonerfly'/);
    assert.equal((squid.match(/this\.createSwoonerfly\(/g) || []).length, 5);
  });
});

describe('quest-only Swoonerflies', () => {
  it('omits stray world placements from street-ecology.json and features/index.js', () => {
    assert.equal(ecology.swoonerflies, undefined);
    assert.equal(ecology.swoonerflyStreetCount, undefined);
    assert.equal(existsSync(join(pub, 'js/swoonerflies.js')), false);
    assert.equal(existsSync(join(pub, 'js/features/swoonerflies-feature.js')), false);
    assert.doesNotMatch(readFileSync(join(pub, 'js/features/index.js'), 'utf8'), /swoonerfliesFeature/);
  });

  it('Area 42 location object is the tower_quest_desert instance', { skip: !hasLocations && 'location_data not beside this worktree' }, () => {
    const count = (tsid) => (readFileSync(join(locations, `${tsid}.xml`), 'utf8').match(/<objref tsid="I[A-Z0-9]+" label="Swoonerfly"\/>/g) || []).length;
    const area42 = readFileSync(join(locations, 'LHF8DDDBTPF3P4U.xml'), 'utf8');
    assert.equal(count('LHF8DDDBTPF3P4U'), 4);
    assert.match(area42, /<bool id="is_instance">true<\/bool>/);
    assert.match(area42, /<str id="instance_id">tower_quest_desert<\/str>/);
  });

  it('Gwendolyn\'s room drops all five using the fly-rooked sheet', () => {
    const room = readFileSync(join(pub, 'js/quest-rooms/gwendolyn.js'), 'utf8');
    assert.match(room, /const SWOON_FRAMES = 14; \/\/ npc_butterfly fly-rooked, 70 x 65/);
    assert.match(room, /\$\{ART\}swoonerfly_fall\.webp/);
    assert.equal((room.match(/(?<!function )swoonerfly\(ctx,/g) || []).length, 5);
    assert.ok(existsSync(join(pub, SWOONERFLY_SHEET.path)));
    const png = readFileSync(join(pub, SWOONERFLY_SHEET.path));
    assert.deepEqual([imageSize(png).w, imageSize(png).h], [SWOONERFLY_SHEET.fw * SWOONERFLY_SHEET.frames, SWOONERFLY_SHEET.fh]);
  });

  it('is the Swoonerfly\'s own SWF in fly-rooked, rendered at 3x, not a stand-in', () => {
    // npc_swoonerfly.swf is byte for byte npc_butterfly.swf; 'fly-rooked' is its sprite 9 'fly', frames 1-14.
    const r = JSON.parse(readFileSync(join(root, 'tools/vector-sprites/results.json'), 'utf8'))[SWOONERFLY_SHEET.path];
    assert.equal(r?.status, 'ok');
    assert.equal(r.swf, 'misc/npc/npc_butterfly/npc_butterfly.swf');
    assert.equal(r.sprite, 9);
    assert.equal(r.label, 'fly');
    assert.deepEqual(r.swfFrames, [1, SWOONERFLY_SHEET.frames]);
    assert.equal(r.cells, SWOONERFLY_SHEET.frames);
    const hires = join(pub, r.hires);
    assert.ok(existsSync(hires));
    assert.deepEqual([imageSize(readFileSync(hires)).w, imageSize(readFileSync(hires)).h], [3 * SWOONERFLY_SHEET.fw * SWOONERFLY_SHEET.frames, 3 * SWOONERFLY_SHEET.fh]);
    assert.match(readFileSync(join(pub, 'js/sprite-hires.js'), 'utf8'), /\["assets\/sprites\/quest-rooms\/gwendolyn\/swoonerfly_fall\.webp", "assets\/sprites\/quest-rooms\/gwendolyn\/swoonerfly_fall@3x\.webp"\]/);
    assert.doesNotMatch(readFileSync(join(pub, 'js/quest-rooms/gwendolyn.js'), 'utf8'), /recoloured butterfly/);
  });

  const items = join(root, '..', 'glitch-items');
  it('npc_swoonerfly.swf is npc_butterfly.swf, byte for byte', { skip: !existsSync(items) && 'glitch-items not beside this worktree' }, () => {
    const sha = (rel) => createHash('sha1').update(readFileSync(join(items, rel))).digest('hex');
    assert.equal(sha('inhabitants/swoonerfly/npc_swoonerfly.swf'), '63bafbd0648a4e3a629adceba425c83d1e889f48');
    assert.equal(sha('misc/npc/npc_butterfly/npc_butterfly.swf'), '63bafbd0648a4e3a629adceba425c83d1e889f48');
  });
});

describe('the name tip (#320)', () => {
  it('shows the label by the pointer, flips near the right edge, hides on leave', async () => {
    const { showNameTip, hideNameTip, wireNameTip, TAP_MS } = await import('../public/js/world-name-tip.js?v=78a0ca81');
    const els = [];
    const doc = {
      defaultView: { innerWidth: 1000 },
      createElement: () => {
        const cls = new Set();
        const el = { style: {}, attrs: {}, isConnected: true, setAttribute(k, v) { this.attrs[k] = v; }, classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)), contains: (c) => cls.has(c) } };
        els.push(el);
        return el;
      },
      body: { appendChild: () => {} },
    };
    const el = showNameTip('Swoonerfly', 400, 300, doc);
    assert.deepEqual([el.className, el.textContent, el.style.left, el.style.top, el.hidden, el.attrs.role], ['world-name-tip', 'Swoonerfly', '400px', '300px', false, 'tooltip']);
    assert.equal(el.classList.contains('is-left'), false);
    showNameTip('Swoonerfly', 900, 300, doc);
    assert.equal(el.classList.contains('is-left'), true);
    assert.equal(els.length, 1, 'one tip element for the page');
    hideNameTip();
    assert.equal(el.hidden, true);
    const handlers = {};
    wireNameTip({ on: (ev, fn) => { handlers[ev] = fn; } }, 'Swoonerfly');
    handlers.pointerover({ pointerType: 'touch', clientX: 10, clientY: 10 });
    assert.equal(el.hidden, true);
    assert.ok(TAP_MS >= 1000);
    const css = readFileSync(join(pub, 'style.css'), 'utf8');
    assert.match(css, /\.world-name-tip \{[^}]*pointer-events: none/);
    assert.match(css, /\.world-name-tip\[hidden\] \{ display: none; \}/);
  });
});

describe('the inventory', () => {
  it('reads npc_swoonerfly reachable via Gwendolyn\'s Task', () => {
    const o = JSON.parse(readFileSync(join(root, 'tools/inventory/overrides.json'), 'utf8'))['npc:npc_swoonerfly'];
    assert.equal(o.status, 'source');
    assert.match(o.reason, /Gwendolyn's Task/);
    assert.match(o.reason, /gwendolyn\.js/);
  });
});
