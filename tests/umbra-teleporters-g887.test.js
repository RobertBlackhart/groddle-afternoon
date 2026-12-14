/**
 * G887 (left open: "Umbra's archived teleporter has no target"; Austin 2026-12-13: wire Umbra's top
 * and bottom Collision-triggered Teleporters to Seeyam Far and Gimbap Bop as in Glitch).
 * LDOSHD9J6NT2HUJ.xml 5 (no_teleportation, kept), 523-538 (four teleporters), and its events
 * enter_from_bottom / enter_from_top: the Seeyam Far door lands you on the bottom floor, the Gimbap Bop
 * door on the top floor. The bottom box leads back to Seeyam Far, the top one to Gimbap Bop, each in
 * front of the door that leads in (js/collision-teleporters.js). Checked both ways: in by each door,
 * reach the box, out to the floor by that door, and in again.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { UMBRA_TSID, SEEYAM_FAR_TSID, GIMBAP_BOP_TSID, collisionTeleportersOn, TELEPORTER_CENSUS } from '../public/js/collision-teleporters.js?v=323c8309';
import { walkInTeleportersOn, mapShowsTeleporter } from '../public/js/features/hidden-floors-feature.js?v=e87e4257';
import { inTeleporter } from '../public/js/hidden-floors.js?v=32a69f2e';
import { reachStreet, streetBuff } from '../public/js/builder/reach-graph.js?v=b56b0b54';
import { resolveGround } from '../public/js/street-model.js?v=7d91398b';
import { buildReachGraph } from '../public/js/builder/reach-graph.js?v=b56b0b54';

const pub = join(import.meta.dirname, '..', 'public');
const street = (tsid) => JSON.parse(readFileSync(join(pub, 'assets/streets', `${tsid}.json`), 'utf8'));
const umbra = street(UMBRA_TSID);
const NEW_JUMP = 0.7105;

/** The door in a neighbour that leads into Umbra, and where it lands you (Umbra screen space). */
function doorIn(tsid) {
  const s = street(tsid);
  const door = s.doors.find((d) => d.connect?.street === UMBRA_TSID);
  return { s, door, arrive: door.connect.arrive };
}
/** A row's box as a door target, for the reach graph. */
const boxDoor = (row) => ({ id: row.id, x: row.box.x, y: row.box.y, w: row.box.w, h: row.box.h, connect: { label: row.label } });
const floorUnder = (s, x, y) => {
  const { world } = buildReachGraph(s, {});
  return resolveGround(world.col(x), x, y - 20, 0, 40);
};

describe('G887: Umbra\'s teleporters lead to Seeyam Far and Gimbap Bop', () => {
  const rows = collisionTeleportersOn(UMBRA_TSID);
  const bottom = rows.find((r) => r.to === SEEYAM_FAR_TSID);
  const top = rows.find((r) => r.to === GIMBAP_BOP_TSID);

  it('two boxes, run with the walk-in teleporters; the census says so; no map shortcut (no_teleportation)', () => {
    assert.ok(bottom && top);
    const ids = walkInTeleportersOn(UMBRA_TSID).map((r) => r.id);
    assert.ok(ids.includes(bottom.id) && ids.includes(top.id));
    assert.equal(TELEPORTER_CENSUS.find((r) => r.tsid === UMBRA_TSID).state, 'here');
    for (const r of [bottom, top]) assert.equal(mapShowsTeleporter(umbra, r), false, r.id);
  });

  for (const [name, tsid, pick] of [['Seeyam Far', SEEYAM_FAR_TSID, () => bottom], ['Gimbap Bop', GIMBAP_BOP_TSID, () => top]]) {
    it(`${name}: its door lands you by the box that leads back, not in it`, () => {
      const row = pick();
      const { arrive } = doorIn(tsid);
      assert.ok(!inTeleporter(arrive, row), 'the landing is clear of the box');
      assert.ok(Math.abs(arrive.y - row.box.y) <= 2, 'the box stands on the floor the door lands you on');
      assert.ok(Math.abs(arrive.x - row.box.x) < 400, 'and near the landing');
      const r = reachStreet({ ...umbra, doors: [boxDoor(row)] }, [{ x: arrive.x, y: arrive.y - 20, from: name }], {});
      assert.equal(r.targets.find((t) => t.id === row.id).reachedFrom[0], true, 'walked to from the landing');
    });

    it(`${name}: the box puts you on the floor in front of the door into Umbra`, () => {
      const row = pick();
      const { s, door } = doorIn(tsid);
      assert.equal(row.arrive.x, door.x);
      const ground = floorUnder(s, row.arrive.x, row.arrive.y);
      assert.ok(ground && Math.abs(ground.y - row.arrive.y) <= 4, `${name}: stands on a floor (${ground?.y})`);
    });
  }

  it('back from Penumbra (its return ledge), a new character still gets to a way out', () => {
    const r = reachStreet({ ...umbra, doors: [boxDoor(bottom), boxDoor(top)] }, [{ x: 300, y: 120, from: 'Penumbra' }], {
      buff: { ...streetBuff(umbra).buff, jump: (streetBuff(umbra).buff.jump ?? 1) * NEW_JUMP },
    });
    assert.ok(r.targets.some((t) => (t.id === bottom.id || t.id === top.id) && t.reachedFrom[0]));
  });
});
