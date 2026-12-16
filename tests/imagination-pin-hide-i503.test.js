/**
 * I503 (montuos & kevbob) + N1: Imagination Upgrade Cards — Pin 1 Card intact,
 * Hide option removed so deck rarity stays fair and legacy saves restore hidden cards.
 * Run: node --test tests/imagination-pin-hide-i503.test.js
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as imagination from '../public/js/imagination.js?v=2610f40d';

const {
  HAND_SIZE,
  buildDeck,
  createImaginationState,
  dealHand,
  normalizeImaginationState,
  purchaseCard,
  reshuffleHand,
  togglePinCard,
} = imagination;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const featureSrc = readFileSync(join(root, 'public/js/features/imagination-feature.js'), 'utf8');
const styleSrc = readFileSync(join(root, 'public/style.css'), 'utf8');

function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const TEST_POOL = ['jump_1', 'animalkinship_1', 'energy_tank', 'brain_capacity', 'quoin_multiplier', 'keepable_reshuffle'];
function makeCtx(owned = []) {
  return {
    level: 20,
    owned,
    learned: ['animalkinship_1'],
    achievements: [],
    questsDone: [],
    maxEnergy: 100,
    quoinMultiplier: 1,
    brainCapacity: 20,
    offerable: (id) => TEST_POOL.includes(id),
  };
}

describe('I503 Imagination Upgrade Cards: Pin 1 Card', () => {
  it('pins at most 1 card, moves pin when pinning another, unpins on second toggle, and keeps pinned card across reshuffles', () => {
    const state = createImaginationState();
    const ctx = makeCtx([]);
    dealHand(state, ctx, seeded(7));
    assert.equal(state.hand.filter(Boolean).length, HAND_SIZE);

    const slot1Card = { ...state.hand[1] };
    const slot0Card = { ...state.hand[0] };

    // Pin slot 1
    const p1 = togglePinCard(state, 1);
    assert.deepEqual(p1, { ok: true, pinned: true, id: slot1Card.class_tsid });
    assert.equal(state.pinnedUpgradeId, slot1Card.class_tsid);

    // Pinning slot 0 moves the pin (max 1 pinned at a time)
    if (slot0Card.class_tsid !== slot1Card.class_tsid) {
      const p0 = togglePinCard(state, 0);
      assert.deepEqual(p0, { ok: true, pinned: true, id: slot0Card.class_tsid });
      assert.equal(state.pinnedUpgradeId, slot0Card.class_tsid);
      // Pin slot 1 again
      togglePinCard(state, 1);
    }

    // Reshuffle keeps slot 1 pinned in place with exact card details
    const r = reshuffleHand(state, ctx, { dayKey: 'day-1', free: true, rng: seeded(99) });
    assert.equal(r.ok, true);
    assert.equal(r.pinnedSlot, 1);
    assert.deepEqual(state.hand[1], slot1Card, 'pinned card stayed in its exact slot with exact cost/amount');
    assert.equal(state.pinnedUpgradeId, slot1Card.class_tsid);

    // Reshuffle with a Reshuffle Card (free: false) also preserves the pinned slot
    const r2 = reshuffleHand(state, ctx, { free: false, rng: seeded(123) });
    assert.equal(r2.ok, true);
    assert.equal(r2.pinnedSlot, 1);
    assert.deepEqual(state.hand[1], slot1Card);

    // Unpin clears pinnedUpgradeId
    const u = togglePinCard(state, 1);
    assert.deepEqual(u, { ok: true, pinned: false, id: slot1Card.class_tsid });
    assert.equal(state.pinnedUpgradeId, null);
  });

  it('buying the pinned card clears pinnedUpgradeId', () => {
    const state = createImaginationState();
    const owned = [];
    const ctx = makeCtx(owned);
    dealHand(state, ctx, seeded(12));

    const pinned = state.hand[0];
    togglePinCard(state, 0);
    assert.equal(state.pinnedUpgradeId, pinned.class_tsid);

    const wallet = { imagination: 999_999 };
    const res = purchaseCard(state, owned, wallet, 0, ctx, { rng: seeded(13) });
    assert.equal(res.ok, true);
    assert.equal(state.pinnedUpgradeId, null, 'buying pinned card clears pin');
  });
});

describe('N1 Imagination Upgrade Cards: Hide option removed', () => {
  it('removes hideUpgradeCard, unhideUpgradeCard, and hiddenUpgradeList exports', () => {
    assert.equal('hideUpgradeCard' in imagination, false);
    assert.equal('unhideUpgradeCard' in imagination, false);
    assert.equal('hiddenUpgradeList' in imagination, false);
  });

  it('normalizes legacy saves with hiddenUpgradeIds cleanly to [] and keeps all cards eligible in buildDeck/dealHand/reshuffleHand', () => {
    const state = createImaginationState();
    const ctx = makeCtx([]);
    dealHand(state, ctx, seeded(77));
    const pinnedId = state.hand[0].class_tsid;
    const hideId = state.hand[1].class_tsid === pinnedId ? state.hand[2].class_tsid : state.hand[1].class_tsid;
    togglePinCard(state, 0);

    const legacy = { ...JSON.parse(JSON.stringify(state)), hiddenUpgradeIds: [hideId, pinnedId, 'jump_1', 'not_a_real_card'] };
    const restored = normalizeImaginationState(legacy);
    assert.deepEqual(restored.hiddenUpgradeIds, [], 'legacy hiddenUpgradeIds always cleared');
    assert.equal(restored.pinnedUpgradeId, pinnedId, 'pinned card preserved');

    // Even if a caller passes hidden in ctx or state.hiddenUpgradeIds directly, deck and dealHand never filter cards out
    const deckAll = buildDeck(ctx);
    const deckWithHidden = buildDeck({ ...ctx, hidden: ['jump_1', 'keepable_reshuffle'] });
    assert.equal(deckWithHidden.length, deckAll.length);
    assert.ok(deckWithHidden.some((c) => c.class_tsid === 'jump_1'));

    const tinyCtx = {
      ...makeCtx([]),
      offerable: (id) => id === 'jump_1' || id === 'keepable_reshuffle',
    };
    const dirtyState = createImaginationState();
    dirtyState.hiddenUpgradeIds = ['jump_1', 'keepable_reshuffle'];
    dealHand(dirtyState, tinyCtx, seeded(3));
    assert.ok(dirtyState.hand.some((c) => c?.class_tsid === 'jump_1'), 'dealHand ignores hiddenUpgradeIds');
    reshuffleHand(dirtyState, tinyCtx, { free: false, rng: seeded(5) });
    assert.ok(dirtyState.hand.some((c) => c?.class_tsid === 'jump_1'), 'reshuffleHand ignores hiddenUpgradeIds');
  });

  it('keeps Pin UI/CSS in imagination-feature.js and style.css while removing all Hide UI/CSS', () => {
    assert.match(featureSrc, /data-img-pin|imgPin/);
    assert.doesNotMatch(featureSrc, /data-img-hide|imgHide|hideSlot|hideUpgradeCard/);
    assert.doesNotMatch(featureSrc, /data-img-unhide|imgUnhide|unhideCard|unhideUpgradeCard/);
    assert.doesNotMatch(featureSrc, /hiddenCardsBlock|hiddenOpen|img-hidden-badge|\.img-hidden\b|\.img-unhide\b/);

    assert.match(styleSrc, /\[data-ui="modern"\] #imagination-panel \.img-card\.pinned \.img-face/);
    assert.match(styleSrc, /\[data-ui="modern"\] #imagination-panel \.img-card-action/);
    assert.doesNotMatch(styleSrc, /#imagination-panel \.img-hidden\b/);
    assert.doesNotMatch(styleSrc, /#imagination-panel \.img-unhide\b/);

    const uiStrings = featureSrc.match(/(?:Pinned|Unpinned)[^`\n'"]*/g) || [];
    for (const s of uiStrings) assert.ok(!/[—–]/.test(s), `unexpected dash in UI string: ${s}`);
  });
});
