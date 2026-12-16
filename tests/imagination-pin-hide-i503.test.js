/**
 * I503 (montuos & kevbob): Imagination Upgrade Cards — Pin 1 Card + Reversible Hide Card.
 * Run: node --test tests/imagination-pin-hide-i503.test.js
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HAND_SIZE,
  createImaginationState,
  dealHand,
  hiddenUpgradeList,
  hideUpgradeCard,
  normalizeImaginationState,
  purchaseCard,
  reshuffleHand,
  togglePinCard,
  unhideUpgradeCard,
} from '../public/js/imagination.js?v=1e5cbee3';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const featureSrc = readFileSync(join(root, 'public/js/features/imagination-feature.js'), 'utf8');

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

describe('I503 Imagination Upgrade Cards: Reversible Hide Card', () => {
  it('hides a card from hand & future deals, clears its pin, and restores it reversibly', () => {
    const state = createImaginationState();
    const ctx = makeCtx([]);
    dealHand(state, ctx, seeded(21));

    const targetId = state.hand[0].class_tsid;
    togglePinCard(state, 0);
    assert.equal(state.pinnedUpgradeId, targetId);

    const hiddenRes = hideUpgradeCard(state, 0, ctx, { rng: seeded(22) });
    assert.equal(hiddenRes.ok, true);
    assert.equal(hiddenRes.id, targetId);
    assert.equal(state.pinnedUpgradeId, null, 'hiding pinned card clears pin');
    assert.ok(state.hiddenUpgradeIds.includes(targetId));
    assert.ok(!state.hand.some((c) => c?.class_tsid === targetId), 'hidden card removed from hand');

    // Reshuffle never deals hidden card again
    for (let i = 0; i < 8; i += 1) {
      reshuffleHand(state, ctx, { free: false, rng: seeded(100 + i) });
      assert.ok(!state.hand.some((c) => c?.class_tsid === targetId), `hidden card absent after reshuffle ${i}`);
    }

    // Hidden drawer list includes clean name
    const hiddenRows = hiddenUpgradeList(state, ctx);
    assert.equal(hiddenRows.length, 1);
    assert.equal(hiddenRows[0].id, targetId);
    assert.ok(!hiddenRows[0].name.includes('{amount}'), 'clean display name without placeholder');

    // Restore brings it back into the deck
    const unhideRes = unhideUpgradeCard(state, targetId, ctx, { rng: seeded(55) });
    assert.equal(unhideRes.ok, true);
    assert.deepEqual(state.hiddenUpgradeIds, []);
    assert.equal(hiddenUpgradeList(state, ctx).length, 0);
  });

  it('gracefully handles hiding all remaining eligible cards and refills hand on restore', () => {
    const state = createImaginationState();
    const tinyCtx = {
      ...makeCtx([]),
      offerable: (id) => id === 'jump_1' || id === 'keepable_reshuffle',
    };
    dealHand(state, tinyCtx, seeded(3));
    assert.ok(state.hand.filter(Boolean).length >= 2, 'hand filled from tiny pool');

    // Hiding each unique card clears all copies (including repeatable keepable cards) until hand is empty
    for (let guard = 0; guard < 5 && state.hand.some(Boolean); guard += 1) {
      const slot = state.hand.findIndex(Boolean);
      hideUpgradeCard(state, slot, tinyCtx, { rng: seeded(4 + guard) });
    }

    assert.equal(state.hand.filter(Boolean).length, 0, 'hand is empty when all eligible cards are hidden');
    assert.equal(hiddenUpgradeList(state, tinyCtx).length, 2);

    // Restoring one card immediately refills a hand slot
    unhideUpgradeCard(state, 'jump_1', tinyCtx, { rng: seeded(6) });
    assert.ok(state.hand.some((c) => c?.class_tsid === 'jump_1'), 'restored card dealt back into empty hand');
  });

  it('persists pinnedUpgradeId and hiddenUpgradeIds cleanly through normalizeImaginationState', () => {
    const state = createImaginationState();
    const ctx = makeCtx([]);
    dealHand(state, ctx, seeded(77));
    const pinnedId = state.hand[0].class_tsid;
    const hideId = state.hand[1].class_tsid === pinnedId ? state.hand[2].class_tsid : state.hand[1].class_tsid;
    togglePinCard(state, 0);
    state.hiddenUpgradeIds = [hideId, hideId, 'not_a_real_card'];

    const restored = normalizeImaginationState(JSON.parse(JSON.stringify(state)));
    assert.equal(restored.pinnedUpgradeId, pinnedId);
    assert.deepEqual(restored.hiddenUpgradeIds, [hideId]);

    // If a corrupt save has the same card both pinned and hidden, pin is cleared
    const conflict = normalizeImaginationState({ ...state, pinnedUpgradeId: hideId, hiddenUpgradeIds: [hideId] });
    assert.equal(conflict.pinnedUpgradeId, null);
    assert.deepEqual(conflict.hiddenUpgradeIds, [hideId]);
  });

  it('wires Pin, Hide, and collapsible Hidden cards drawer cleanly in imagination-feature.js without em/en dashes', () => {
    assert.match(featureSrc, /data-img-pin|imgPin/);
    assert.match(featureSrc, /data-img-hide|imgHide/);
    assert.match(featureSrc, /data-img-unhide|imgUnhide/);
    assert.match(featureSrc, /Hidden cards \(\$\{list\.length\}\)/);
    assert.match(featureSrc, /All remaining eligible upgrade cards are hidden/);
    const uiStrings = featureSrc.match(/(?:Pinned|Unpinned|Hid|Restored|Hidden cards|All remaining eligible)[^`\n'"]*/g) || [];
    for (const s of uiStrings) assert.ok(!/[—–]/.test(s), `unexpected dash in UI string: ${s}`);
  });
});
