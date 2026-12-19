/**
 * #1554: Marylpole Mount Quarter's 1200 block, mailboxes "very weirdly placed". The name sign's mailbox
 * stood at its lot's foot (quarter-feature lotSign box.y = spot.y), not on the ground where it stands,
 * beside the house; the block's floor rolls (quarter.js quarterLots), so it floated or sank up to 20 px.
 * Now lotMailboxFootY follows the floor from the lot's foot to the mailbox's x (walkFloorAt, as #1273's
 * hall sign). Which side and how far from the house it stands are unchanged (Austin's call).
 *
 * Run: node --test tests/report-1554-mailboxes.test.js
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { groundYAt } from '../public/js/quarter.js?v=5a352176';
import { lotMailboxAt } from '../public/js/quarter-lot-look.js?v=21eb55b1';
import { platformsScreen } from '../public/js/street-model.js?v=dd61bc83';
import { QUARTER_HOUSE_LINE_PREFIX, lotMailboxFootY } from '../public/js/features/quarter-feature.js?v=7cd40961';

const root = join(import.meta.dirname, '..');
const streetsDir = join(root, 'public/assets/streets');
const read = (tsid) => JSON.parse(readFileSync(join(streetsDir, `${tsid}.json`), 'utf8'));

/** As quarter-feature draw(): footprints first, neighbours by x, then lotMailboxAt; each mailbox's foot as lotSign stands it. */
function mailboxes(street, platforms = platformsScreen(street)) {
  const B = street.bounds;
  const W = B.r - B.l;
  const e = street.quarter.lots.map((at) => {
    const spot = { ...at, x: at.x - B.l, y: at.y - B.t };
    const fp = { l: -spot.w / 2, r: spot.w / 2 };
    return { at, spot, abs: { l: spot.x + fp.l, r: spot.x + fp.r }, fp };
  }).sort((a, b) => a.spot.x - b.spot.x);
  return e.map((x, i) => {
    const m = lotMailboxAt(x.spot, x.fp, W, { left: e[i - 1]?.abs ?? null, right: e[i + 1]?.abs ?? null });
    return { lot: x.at.lot, spot: x.spot, m, foot: lotMailboxFootY(platforms, x.spot, m.x) };
  });
}

describe('#1554 quarter mailboxes stand on the ground', () => {
  it('on the 1200 block every mailbox foot is on the floor at its x (was up to 20 px off)', () => {
    const street = read('GQRMM1200BLOCK1');
    const B = street.bounds;
    const rows = mailboxes(street);
    assert.equal(rows.length, 10);
    // Before: the lot's foot, 1235 floated 19 px and 1245 sank 20.
    const before = rows.map((r) => Math.abs(r.spot.y - (groundYAt(street.platforms, r.m.x + B.l) - B.t)));
    assert.ok(Math.max(...before) >= 15, 'the block\'s floor rolls between a lot\'s foot and its mailbox');
    const off = rows.map((r) => [r.lot, r.foot - (groundYAt(street.platforms, r.m.x + B.l) - B.t)]).filter(([, d]) => Math.abs(d) > 2);
    assert.deepEqual(off, [], `mailbox foot minus floor (px; negative floats): ${JSON.stringify(off)}`);
  });

  it('on every house block', () => {
    let n = 0;
    for (const f of readdirSync(streetsDir).filter((x) => x.endsWith('.json'))) {
      const raw = readFileSync(join(streetsDir, f), 'utf8');
      if (!raw.includes('"quarter"')) continue;
      const street = JSON.parse(raw);
      const lots = street.quarter?.lots || [];
      // Apartment floors draw doors, not lots (draw: apartmentView).
      if (street.quarter?.style === 'apartment' || !lots.length || !lots.every((l) => Number.isFinite(l.w)) || !street.bounds) continue;
      const B = street.bounds;
      for (const r of mailboxes(street)) {
        const floor = groundYAt(street.platforms, r.m.x + B.l);
        if (floor == null) continue;
        n += 1;
        assert.ok(Math.abs(r.foot - (floor - B.t)) <= 2, `${f} lot ${r.lot}: foot ${r.foot}, floor ${floor - B.t}`);
      }
    }
    assert.ok(n >= 50, `mailboxes checked: ${n}`);
  });

  it('a claimed house\'s own lines are not the ground, and no floor keeps the lot\'s foot', () => {
    const street = read('GQRMM1200BLOCK1');
    const plats = platformsScreen(street);
    const [r] = mailboxes(street, plats);
    // A roof line right over the mailbox, as the lots' house lines join engine.platforms.
    const roof = { id: `${QUARTER_HOUSE_LINE_PREFIX}${r.lot}-roof`, x1: r.m.x - 50, y1: r.foot - 8, x2: r.m.x + 50, y2: r.foot - 8 };
    assert.equal(lotMailboxFootY([...plats, roof], r.spot, r.m.x), r.foot);
    assert.equal(lotMailboxFootY([], r.spot, r.m.x), r.spot.y);
    assert.equal(lotMailboxFootY(null, r.spot, r.m.x), r.spot.y);
  });
});
