/**
 * Report #1320 / I487 (Option A): unified NFC Unicode naming rule for all in-world `Name Me!`
 * objects (animals, home/Quarter/Treehouse pets, Heli Kitties, Staff Pet Cat, Cubimals, bags,
 * Quarter lots, and Towers/floors), with brief toast feedback when unsupported characters are
 * removed, while player character names and group names remain ASCII.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  OBJECT_NAME_ALLOWED,
  OBJECT_NAME_DROP,
  OBJECT_NAME_NEEDS,
  OBJECT_NAME_NEEDS_MSG,
  cleanObjectName,
  sanitizeObjectName,
  strippedNameNotice,
  validObjectName,
} from '../public/js/object-names.js?v=7bf96d88';
import { animalNameAsSaved, animalNameHint, nameAnimal, sanitizeAnimalName } from '../public/js/animal-husbandry.js?fresh=objnames';
import { actMessage } from '../public/js/street-objects.js?fresh=objnames';
import { otherOwners, ownPetRows } from '../public/js/quarter-pets-mp.js?fresh=objnames';
import { createKitty, nameKitty, sanitizeKittyName } from '../public/js/heli-kitties.js?fresh=objnames';
import { normalizePetCat } from '../public/js/pet-cat.js?fresh=objnames';
import { nameCubimal, sanitizeCubimalName } from '../public/js/cubimals.js?fresh=objnames';
import { cleanBagName } from '../public/js/bag-names.js?fresh=objnames';
import { cleanLotName, lotNameProblem } from '../public/js/quarter-lot-look.js?fresh=objnames';
import { cleanTowerName } from '../public/js/home-tower.js?fresh=objnames';
import { characterNameProblem } from '../public/js/account-forms.js?fresh=objnames';
import { groupNameProblem } from '../public/js/groups.js?fresh=objnames';
import { applyCubimalName } from '../public/js/features/cubimal-race-feature.js?fresh=objnames';
import { bagsFeature } from '../public/js/features/bags-feature.js?fresh=objnames';
import { createDroppedItemState } from '../public/js/world-items.js?fresh=objnames';

const APPROVED_NAMES = [
  'El Jalapeño',
  '¡Hola, Señor Piña!',
  '¿Qué tal?',
  'Café-au-Lait',
  'Dr. Milkshake',
  "Mr. O'Malley",
];

describe('unified NFC Unicode object naming rule (js/object-names.js)', () => {
  it('accepts all approved Unicode, diacritic, and punctuation examples identically across every surface', () => {
    for (const sample of APPROVED_NAMES) {
      assert.deepEqual(sanitizeObjectName(sample), { name: sample, stripped: false, ok: true }, sample);
      assert.equal(cleanObjectName(sample), sample, sample);
      assert.equal(validObjectName(sample), sample, sample);
      assert.equal(sanitizeAnimalName(sample), sample, `animal: ${sample}`);
      assert.equal(animalNameAsSaved(sample), sample, `animalSaved: ${sample}`);
      assert.equal(actMessage({ req: 1, id: 'pig:0', verb: 'name', name: sample }).name, sample, `wire: ${sample}`);
      assert.equal(ownPetRows({ animals: [{ id: 'a1', classId: 'npc_piggy', x: 100, homeX: 100, state: { userName: sample } }] })[0].name, sample, `ownPet: ${sample}`);
      assert.equal(otherOwners({ owners: [{ id: 2, name: 'Bo', rows: [{ id: 'a1', class: 'npc_piggy', x: 100, homeX: 100, name: sample }] }] }, 1)[0].rows[0].name, sample, `otherPet: ${sample}`);
      assert.equal(sanitizeKittyName(sample), sample, `kitty: ${sample}`);
      assert.equal(normalizePetCat({ cat: { name: sample } }).name, sample, `petCat: ${sample}`);
      assert.equal(sanitizeCubimalName(sample), sample, `cubimal: ${sample}`);
      assert.equal(cleanBagName(sample), sample, `bag: ${sample}`);
      assert.equal(lotNameProblem(sample), null, `lot: ${sample}`);
      assert.equal(cleanLotName(sample), sample, `lotClean: ${sample}`);
      assert.equal(cleanTowerName(sample), sample, `tower: ${sample}`);
    }
  });

  it('normalizes decomposed NFD diacritics to NFC and curly apostrophes to straight without marking stripped', () => {
    const nfd = 'El Jalapen\u0303o';
    assert.deepEqual(sanitizeObjectName(nfd), { name: 'El Jalapeño', stripped: false, ok: true });
    assert.equal(validObjectName(nfd), 'El Jalapeño');
    assert.equal(cleanLotName(nfd), 'El Jalapeño');

    const curly = 'Mr. O\u2019Malley \u2018Jr.\u2019';
    assert.deepEqual(sanitizeObjectName(curly), { name: "Mr. O'Malley 'Jr.'", stripped: false, ok: true });
    assert.equal(validObjectName(curly), "Mr. O'Malley 'Jr.'");
  });

  it('collapses repeated whitespace, trims, and caps at per-object max code points', () => {
    assert.deepEqual(sanitizeObjectName('   El   Jalapeño   '), { name: 'El Jalapeño', stripped: false, ok: true });
    assert.equal(cleanObjectName('ñ'.repeat(40), 32), 'ñ'.repeat(32));
    assert.equal(cleanTowerName('ñ'.repeat(40)), 'ñ'.repeat(25));
  });

  it('strips emoji and unsupported symbols with stripped=true and a plain-words notice (no em/en dash)', () => {
    const res = sanitizeObjectName('El Jalapeño 🌶️ @#');
    assert.deepEqual(res, { name: 'El Jalapeño', stripped: true, ok: true });
    const notice = strippedNameNotice(res.name);
    assert.equal(notice, 'Some unsupported characters were removed. Saved as El Jalapeño.');
    assert.doesNotMatch(notice, /[\u2013\u2014]/, 'no em-dash or en-dash');
    assert.equal(OBJECT_NAME_ALLOWED.test('ñ'), true);
    assert.equal(OBJECT_NAME_ALLOWED.test('¡'), true);
    assert.equal(OBJECT_NAME_ALLOWED.test('¿'), true);
    assert.equal(OBJECT_NAME_ALLOWED.test('@'), false);
    assert.equal(OBJECT_NAME_DROP.global, true);
    assert.equal(OBJECT_NAME_NEEDS.test('ñ'), true);
    assert.equal(OBJECT_NAME_NEEDS.test('¡!?'), false);
  });

  it('rejects punctuation-only names everywhere', () => {
    const punctOnly = ['¡!?', "-'.", '!!!', '¿?!', '   '];
    const ctx = { learned: ['animalkinship_5'], playerId: 'p1', nowS: 1000 };
    for (const bad of punctOnly) {
      assert.equal(sanitizeObjectName(bad).ok, false, bad);
      assert.equal(cleanObjectName(bad), '', bad);
      assert.equal(validObjectName(bad), '', bad);
      assert.equal(nameAnimal('npc_piggy', {}, bad, ctx).ok, false, `animal: ${bad}`);
      assert.equal(nameKitty(createKitty(), bad, ctx).ok, false, `kitty: ${bad}`);
      assert.equal(nameCubimal({}, 'npc_cubimal_chick', bad).ok, false, `cubimal: ${bad}`);
      assert.equal(cleanBagName(bad), '', `bag: ${bad}`);
      assert.equal(cleanTowerName(bad), '', `tower: ${bad}`);
      if (bad.trim()) {
        assert.notEqual(lotNameProblem(bad), null, `lot: ${bad}`);
        assert.equal(animalNameHint('npc_piggy', bad).ok, false, `hint: ${bad}`);
      }
    }
  });

  it('surfaces stripped-character toast feedback on Name Me! submit for Cubimals and bags', () => {
    const cubiToasts = [];
    const cubiEngine = {
      player: { x: 0, y: 0 },
      say: () => {},
      toast: (msg) => cubiToasts.push(msg),
      achievement: () => {},
      refreshPack: () => {},
      save: () => {},
      setData: () => {},
    };
    assert.equal(applyCubimalName(cubiEngine, 'npc_cubimal_chick', 'El Jalapeño 🌶️'), true);
    assert.equal(cubiToasts.at(-1), strippedNameNotice('El Jalapeño'));
    assert.equal(applyCubimalName(cubiEngine, 'npc_cubimal_chick', '¡!?'), false);
    assert.equal(cubiToasts.at(-1), OBJECT_NAME_NEEDS_MSG);

    const bagToasts = [];
    const bagEngine = {
      inv: { bag_bigger: 1 },
      setData: () => {},
      toast: (msg) => bagToasts.push(msg),
      updateHud: () => {},
      refreshPack: () => {},
      playSound: () => {},
      save: () => {},
      droppedItems: createDroppedItemState(),
      dropTsid: 'L1',
      droppedItemsChanged: () => {},
    };
    bagsFeature.restore({}, bagEngine);
    const bagRes = bagsFeature.packRenameFirst('bag_bigger', 'Café-au-Lait @#', bagEngine);
    assert.equal(bagRes.ok, true);
    assert.equal(bagRes.name, 'Café-au-Lait');
    assert.equal(bagToasts.at(-1), strippedNameNotice('Café-au-Lait'));
  });

  it('keeps player character names and group names ASCII (not widened)', () => {
    assert.notEqual(characterNameProblem('El Jalapeño'), '', 'character names stay ASCII');
    assert.notEqual(characterNameProblem('¡Hola!'), '', 'character names reject punctuation');
    assert.notEqual(groupNameProblem('El Jalapeño'), '', 'group names stay ASCII');
    assert.notEqual(groupNameProblem('¡Hola!'), '', 'group names reject punctuation');
  });
});
