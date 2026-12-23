/**
 * I706 (#1677, Osprey; Austin's pick B, 2026-12-21, "we need better seperation from look/outfit ... some
 * parts need to be in both. Like hair might need to change"): the Character Builder parts the Look (hair,
 * face, skin) from the Outfit (clothes). Save look and Save outfit sit with Wear; the saved outfits are all
 * shown with one look (a saved look picked, else your own) and the saved looks all in one outfit (the
 * "Shown in" choice), so neither row changes as you try things on; an outfit may keep its own hair.
 * Checked in Chrome at 1440x900 (three looks, four outfits, Look 2 shown, looks in Default, Sunday best
 * with its own hair, Cowpoke worn "with Look 2").
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CLOTHING_SETS_TEXT, FACE_LOOKS_TEXT, applyOutfit, createClothingSets, extractOutfitHair, lookPreview, normalizeClothingSets,
  outfitPreview, removeClothingSet, removeFaceLook, saveClothingSet, saveFaceLook, setLookDress, setOutfitHair, setShownLook, shownLook,
} from '../public/js/clothing-sets.js?fresh=i706';

const root = join(import.meta.dirname, '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const me = { outfit: { hair: 'hair_a', eyes: 'eyes_a', shirt: 'shirt_a', pants: 'pants_a' }, skinColor: 'ccaa88' };
const hatted = { outfit: { hair: 'hair_b', eyes: 'eyes_b', hat: 'hat_b', shirt: 'shirt_b', pants: 'pants_b' } };
const pinkFace = { outfit: { hair: 'hair_c', eyes: 'eyes_c', shirt: 'shirt_c' } };

describe('I706 Look and Outfit in the Character Builder', () => {
  it('an outfit keeps the hair it was saved with, and wears it only when asked', () => {
    const state = createClothingSets();
    const { set } = saveClothingSet(state, hatted, 'Hat day', 1);
    assert.deepEqual(extractOutfitHair(hatted).outfit, { hair: 'hair_b' });
    assert.equal(set.hair.outfit.hair, 'hair_b');
    assert.equal(applyOutfit(me, set).outfit.hair, 'hair_a', 'the look\'s hair by default');
    assert.equal(applyOutfit(me, set).outfit.hat, 'hat_b');
    assert.equal(setOutfitHair(state, 0, true).ok, true);
    assert.equal(applyOutfit(me, set).outfit.hair, 'hair_b', 'its own hair once kept');
    assert.equal(applyOutfit(me, set).outfit.eyes, 'eyes_a', 'never the face');
    setOutfitHair(state, 0, false);
    assert.equal(set.withHair, undefined);
    // An outfit from before I706 has no hair to keep.
    const old = normalizeClothingSets({ sets: [{ id: 's1', clothes: { outfit: { hat: 'hat_b' } } }] });
    assert.equal(setOutfitHair(old, 0, true).reason, 'no-hair');
  });

  it('the outfits show the picked look (else yours); the looks show one outfit (yours, none, or a saved one)', () => {
    const state = createClothingSets();
    saveClothingSet(state, hatted, 'Hat day', 1);
    const { entry } = saveFaceLook(state, pinkFace, 'Pink', 2);
    assert.equal(outfitPreview(state, state.sets[0], me).outfit.eyes, 'eyes_a', 'your own look until one is picked');
    setShownLook(state, entry.id);
    assert.equal(shownLook(state)?.id, entry.id);
    const shown = outfitPreview(state, state.sets[0], me);
    assert.deepEqual([shown.outfit.eyes, shown.outfit.hair, shown.outfit.hat], ['eyes_c', 'hair_c', 'hat_b']);
    // The looks: in what you have on, in no outfit, in a saved outfit.
    assert.equal(lookPreview(state, entry, me).outfit.shirt, 'shirt_a');
    setLookDress(state, 'none');
    // I736: 'none', not left out (a slot left out draws the catalog's default clothes).
    assert.equal(lookPreview(state, entry, me).outfit.shirt, 'none');
    setLookDress(state, state.sets[0].id);
    const dressed = lookPreview(state, entry, me);
    assert.deepEqual([dressed.outfit.shirt, dressed.outfit.hat, dressed.outfit.eyes], ['shirt_b', 'hat_b', 'eyes_c']);
    // Kept with the save, and let go when what they name is removed.
    const back = normalizeClothingSets(JSON.parse(JSON.stringify(state)));
    assert.deepEqual(back.show, state.show);
    removeFaceLook(state, 0);
    removeClothingSet(state, 0);
    assert.deepEqual(state.show, { look: '', dress: '' });
    assert.deepEqual(normalizeClothingSets({ show: { look: 'gone', dress: 'gone' } }).show, { look: '', dress: '' });
  });

  it('the builder names the two groups, puts Save look and Save outfit by Wear, and folds the worn-look history', () => {
    const game = read('public/game.js');
    assert.match(game, /const VECTOR_TAB_GROUPS = Object\.freeze\(\{ hair: 'Look', top: 'Outfit' \}\);/);
    assert.match(read('public/play/index.html'), /id="avatar-apply" title="Put this on your Glitch">Wear</);
    const feature = read('public/js/features/clothing-sets-feature.js');
    assert.match(feature, /if \(apply\) apply\.before\(takeOffBtn, saveLookBtn, saveOutfitBtn\);/);
    assert.match(feature, /box\.append\(outfits\.wrap, looks\.wrap, confirm\);/, 'both rows in view, no tabs');
    assert.match(read('public/js/features/your-looks-feature.js'), /body\.hidden = true;/);
    for (const T of [CLOTHING_SETS_TEXT, FACE_LOOKS_TEXT]) {
      for (const [k, v] of Object.entries(T)) {
        const text = typeof v === 'function' ? v('Pink', 2) : String(v);
        assert.ok(!/[—–]/.test(text), `${k}: ${text}`);
      }
    }
  });
});
