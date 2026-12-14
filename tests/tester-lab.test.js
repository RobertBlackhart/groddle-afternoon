/**
 * The Testers' Lab: gate rules, dark-room street JSON, 21 hidden furniture styles + Test Greenhouse
 * Ceiling unlock, /code access for 25+ pt testers, Your places wiring, and feature hooks.
 *
 * Run: node --test tests/tester-lab.test.js
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  TESTER_LAB_BOUNDS,
  TESTER_LAB_BUTTON_GAGS,
  TESTER_LAB_DOOR,
  TESTER_LAB_FLOOR_Y,
  TESTER_LAB_HIDDEN_GROUPS,
  TESTER_LAB_KEEPSAKES,
  TESTER_LAB_LABEL,
  TESTER_LAB_MIN_POINTS,
  TESTER_LAB_MP_STREET,
  TESTER_LAB_PROTOTYPES,
  TESTER_LAB_REBOOT_LINE,
  TESTER_LAB_TSID,
  TESTER_LAB_WALLS,
  isTesterLabTsid,
  normalizeTesterLabState,
  testerLabAllowed,
  testerLabPreview,
  testerLabStreet,
  testerLabStylesUnlocked,
} from '../public/js/tester-lab.js?v=e5596d40';
import { testerLabFeature } from '../public/js/features/tester-lab-feature.js?v=b195bba9';
import { INTERROGATION_FLOOR_Y } from '../public/js/interrogation-room.js?v=f621c3b9';
import { FURNITURE_UPGRADES, applyUpgrade, listUpgrades } from '../public/js/furniture-upgrades.js?v=00304ffb';
import { createHomeDecorState, listTextures, setHomeTexture } from '../public/js/home-decor.js?v=96caa10d';
import { codeAllowed } from '../public/js/code-mode.js?v=be346d79';
import { createPlayerSave, restorePlayerSave } from '../public/js/player-save.js?v=e9b8aa3b';
import { HUB_MAP_STREETS } from '../public/js/hub-maps-data.js?v=ffe222f1';
import { joinableStreet } from '../public/js/shared-street.js?v=fa289168';

const root = join(import.meta.dirname, '..');

describe("The Testers' Lab: gate & constants", () => {
  it('testerLabAllowed checks testerLab, admin, >25 testerPoints online, and ?qa=testerlab solo', () => {
    const mp = { mode: 'multiplayer' };
    assert.equal(testerLabAllowed(mp, { testerLab: true }), true);
    assert.equal(testerLabAllowed(mp, { admin: true }), true);
    assert.equal(testerLabAllowed(mp, { testerPoints: 26 }), true);
    assert.equal(testerLabAllowed(mp, { testerPoints: 25 }), false);
    assert.equal(testerLabAllowed(mp, { testerPoints: 0 }), false);
    assert.equal(testerLabAllowed(mp, { testerLab: false, admin: false }), false);
    assert.equal(testerLabAllowed(mp, {}), false);

    assert.equal(testerLabAllowed({ mode: 'solo', param: (k) => (k === 'qa' ? 'testerlab' : null) }), true);
    assert.equal(testerLabAllowed({ mode: 'solo' }, undefined, { search: '?qa=testerlab' }), true);
    assert.equal(testerLabAllowed({ mode: 'solo', param: () => null }, undefined, { search: '' }), false);
    assert.equal(testerLabPreview({ mode: 'multiplayer', param: () => 'testerlab' }, { search: '?qa=testerlab' }), false);
  });

  it('isTesterLabTsid matches GIFTESTERSLAB01, LIFTESTERSLAB01, and LAB_TESTERS', () => {
    assert.equal(TESTER_LAB_TSID, 'GIFTESTERSLAB01');
    assert.equal(TESTER_LAB_MP_STREET, 'LAB_TESTERS');
    assert.equal(TESTER_LAB_MIN_POINTS, 25);
    assert.equal(isTesterLabTsid('GIFTESTERSLAB01'), true);
    assert.equal(isTesterLabTsid('LIFTESTERSLAB01'), true);
    assert.equal(isTesterLabTsid('LAB_TESTERS'), true);
    assert.equal(isTesterLabTsid('GLI2V0UN7RD1T2J'), false);
    assert.equal(joinableStreet('LAB_TESTERS'), true);
  });

  it('gags, prototypes, keepsakes, and reboot copy meet requirements (no em/en dashes)', () => {
    assert.ok(TESTER_LAB_BUTTON_GAGS.length >= 8);
    for (const gag of TESTER_LAB_BUTTON_GAGS) {
      assert.doesNotMatch(gag, /[—–]/, `gag must not contain em/en dashes: ${gag}`);
    }
    assert.equal(TESTER_LAB_REBOOT_LINE, "You hear a ghostly 'gs4:443 is going down in 10 sec' and the server blinks back online!");
    assert.deepEqual([...TESTER_LAB_KEEPSAKES], ['artifact_roll_of_blueprints', 'artifact_goggles']);
    assert.ok(TESTER_LAB_PROTOTYPES.some((p) => p.id === 'climb-lab' && p.extraLinks?.length === 3));
    assert.ok(TESTER_LAB_PROTOTYPES.some((p) => p.id === 'map-maker' && p.href === '/maps/make/'));
  });

  it('testerLabStylesUnlocked checks engine.testerLabState.stylesUnlocked', () => {
    assert.equal(testerLabStylesUnlocked({}), false);
    assert.equal(testerLabStylesUnlocked({ testerLabState: { stylesUnlocked: false } }), false);
    assert.equal(testerLabStylesUnlocked({ testerLabState: { stylesUnlocked: true } }), true);
  });
});

describe("The Testers' Lab: dark-room street JSON", () => {
  it('builds a 1440 x 1296 dark-room street with exit door, walls, bulbs, and verified decos', () => {
    const street = testerLabStreet();
    assert.equal(street.tsid, TESTER_LAB_TSID);
    assert.equal(street.label, TESTER_LAB_LABEL);
    assert.deepEqual(street.bounds, { l: -720, r: 720, t: -1296, b: 0 });
    assert.equal(street.bounds.r - street.bounds.l, 1440);
    assert.equal(street.bounds.b - street.bounds.t, 1296);
    assert.equal(TESTER_LAB_FLOOR_Y, INTERROGATION_FLOOR_Y);
    assert.equal(street.platforms[0].y1, INTERROGATION_FLOOR_Y);
    assert.deepEqual(street.barriers.map((b) => b.x), [TESTER_LAB_WALLS.l, TESTER_LAB_WALLS.r]);
    assert.equal(street.ownLight, true);
    assert.equal(street.physics?.setting?.y_cam_offset, 220);

    const allDecos = street.layers.flatMap((l) => l.decos || []);
    const sprites = new Set(allDecos.map((d) => d.sprite));
    for (const req of [
      'door_asset_bureaucratic_hall_int',
      'Teleporter_Base',
      'hanging_lightbulb',
      'bureaucratic_hall_light_ray_1',
      'newxpblack_choosestreetstyle_blueprint_meadow',
      'newxpblack_choosestreetstyle_blueprint_firebog',
      'cubicle_desk',
      'cubicle_wall_double',
      'rook_hall_placeholder_painting_frame',
      'flash_crasher_demon',
    ]) {
      assert.ok(sprites.has(req), `expected deco ${req}`);
      assert.ok(existsSync(join(root, 'public/assets/decos/groddle', `${req}.webp`)), `asset exists: ${req}.webp`);
    }
    const door = allDecos.find((d) => d.sprite === TESTER_LAB_DOOR.sprite);
    assert.equal(door.x, -530);
    assert.equal(door.y, INTERROGATION_FLOOR_Y);
  });

  it('writes GIFTESTERSLAB01.json and is NOT listed on any public hub map', () => {
    const file = join(root, 'public/assets/streets/GIFTESTERSLAB01.json');
    assert.ok(existsSync(file), 'GIFTESTERSLAB01.json exists');
    const json = JSON.parse(readFileSync(file, 'utf8'));
    assert.equal(json.tsid, TESTER_LAB_TSID);
    const allHubStreets = Object.values(HUB_MAP_STREETS).flat();
    assert.equal(allHubStreets.includes(TESTER_LAB_TSID), false, 'not on any public hub map');
  });
});

describe('21 hidden furniture styles + Test Greenhouse Ceiling unlock', () => {
  it('listUpgrades hides all 21 hidden styles by default and exposes all 21 when includeHidden is true', () => {
    let defaultHiddenShown = 0;
    let unlockedHiddenShown = 0;
    const unlockedIds = [];
    for (const [cls, def] of Object.entries(FURNITURE_UPGRADES)) {
      const piece = { id: 1, classTsid: cls, upgradeId: '', upgradeHistory: [] };
      const plain = listUpgrades(piece, cls);
      const full = listUpgrades(piece, cls, { includeHidden: true });
      for (const [id, row] of Object.entries(def.upgrades)) {
        if (!row.art || row.visible) continue;
        if (plain.some((o) => o.id === id)) defaultHiddenShown += 1;
        const found = full.find((o) => o.id === id);
        if (found) {
          unlockedHiddenShown += 1;
          assert.equal(found.labOnly, true, `${cls}:${id} flagged labOnly`);
          unlockedIds.push(`${cls}:${id}`);
        }
      }
    }
    assert.equal(defaultHiddenShown, 0, 'all 21 stay hidden when includeHidden is false');
    assert.equal(unlockedHiddenShown, 21, 'all 21 appear when includeHidden is true');

    const groupedCount = TESTER_LAB_HIDDEN_GROUPS.reduce((n, g) => n + g.items.length, 0);
    assert.equal(groupedCount, 21, 'workbench groups cover all 21 hidden styles');
  });

  it('applyUpgrade refuses hidden styles without includeHidden and applies them with includeHidden', () => {
    const piece = { id: 1, classTsid: 'furniture_tabledeco', upgradeId: '', upgradeHistory: [] };
    assert.equal(applyUpgrade(piece, '373', { baseLabel: 'Table Deco', currants: 0 }).ok, false);
    const res = applyUpgrade(piece, '373', { baseLabel: 'Table Deco', currants: 0, includeHidden: true });
    assert.equal(res.ok, true);
    assert.equal(piece.upgradeId, '373');
  });

  it('Test Greenhouse Ceiling is hidden & refused unless includeLab is true', () => {
    assert.equal(listTextures('ceiling').some((t) => t.key === 'test_greenhouse_ceiling'), false);
    assert.equal(listTextures('ceiling', { includeLab: true }).some((t) => t.key === 'test_greenhouse_ceiling'), true);
    const state = createHomeDecorState();
    assert.equal(setHomeTexture(state, 'ceiling', 'test_greenhouse_ceiling').ok, false);
    const ok = setHomeTexture(state, 'ceiling', 'test_greenhouse_ceiling', { includeLab: true });
    assert.equal(ok.ok, true);
    assert.equal(state.ceiling, 'test_greenhouse_ceiling');
  });
});

describe('/code access & Home panel / save wiring', () => {
  it('codeAllowed allows testerLab: true and admin: true, still refuses plain players', () => {
    assert.equal(codeAllowed({ mode: 'multiplayer' }, { testerLab: true }), true);
    assert.equal(codeAllowed({ mode: 'multiplayer' }, { admin: true }), true);
    assert.equal(codeAllowed({ mode: 'multiplayer' }, { testerLab: false, team: false }), false);
    assert.equal(codeAllowed({ mode: 'multiplayer' }, {}), false);
    assert.equal(codeAllowed({ mode: 'solo', param: (k) => (k === 'qa' ? 'testerlab' : null) }), true);
  });

  it('game.js wires the testerlab card in renderHomePanel and persists testerLabState', () => {
    const game = readFileSync(join(root, 'public/game.js'), 'utf8');
    assert.match(game, /if \(testerLabAllowed\(engine\)\)/);
    assert.match(game, /id: 'testerlab'/);
    assert.match(game, /pic: 'testerlab'/);
    assert.match(game, /action: 'testerlab'/);
    assert.match(game, /slot\.dataset\.homePlacePic === 'testerlab'/);
    assert.match(game, /action === 'testerlab'\) features\.query\('enterTesterLab', engine\)/);
    assert.match(game, /testerLab: testerLabState/);

    const save = createPlayerSave({
      systems: { testerLab: { stylesUnlocked: true, keepsakes: ['artifact_goggles', 'bogus_item'] } },
    });
    assert.deepEqual(save.systems.testerLab, { stylesUnlocked: true, keepsakes: ['artifact_goggles'] });
    const restored = normalizeTesterLabState();
    restorePlayerSave(save, {}, {}, { testerLab: restored });
    assert.deepEqual(restored, { stylesUnlocked: true, keepsakes: ['artifact_goggles'] });
  });

  it('testerLabFeature reports realtimeStreet LAB_TESTERS, cameraHoldAllowed, snapPlaceHere, and partyRadio', () => {
    const inside = { mode: 'multiplayer', streetTsid: TESTER_LAB_TSID, instanceHold: 'tester_lab' };
    assert.equal(testerLabFeature.realtimeStreet(inside), TESTER_LAB_MP_STREET);
    assert.equal(testerLabFeature.cameraHoldAllowed(inside), true);
    assert.deepEqual(testerLabFeature.snapPlaceHere(inside), { place: 'tester_lab', label: TESTER_LAB_LABEL });
    assert.equal(testerLabFeature.partyRadio(inside)?.mode, 'party');
    assert.equal(testerLabFeature.deadEndRun(inside), 'tester-lab');
    assert.equal(testerLabFeature.travelGate('GLI2V0UN7RD1T2J', inside)?.ok, false);
    assert.equal(testerLabFeature.travelGate(TESTER_LAB_TSID, { mode: 'multiplayer', streetTsid: 'GLI2V0UN7RD1T2J' })?.ok, false);
  });
});
