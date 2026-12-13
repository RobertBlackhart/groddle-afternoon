/**
 * #1220: Vantalu and its siblings had next to no animals. A street gets Piggies, Butterflies and
 * Chickens from its 2012 encyclopedia page in the Wayback Machine (tools/ecology/animal-census.json)
 * or the snapshot's items, and 48 outdoor streets were never captured (25 of Vantalu's 29, the Vortex
 * of Random, the Start streets, Old Main Street). tools/ecology/street-animals-research.json gives each
 * its animals street by street, each row with its source (a loading card, a panorama, the location
 * XML, the new-player tutorial in config_prod.js) and how sure it is; build-street-ecology.mjs
 * applyResearch puts them in at the street caps, never by hand (inventions street-animal-research-table).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const read = (rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'));
const catalog = read('public/assets/content/street-ecology.json');
const table = read('tools/ecology/street-animals-research.json').streets;
const census = new Map(read('tools/ecology/animal-census.json').streets.map((r) => [r.tsid, r]));
const index = read('public/assets/streets/index.json').streets;
const FIELDS = Object.freeze({ npc_piggy: 'piggies', npc_butterfly: 'butterflies', npc_chicken: 'chickens', npc_batterfly: 'batterflies' });
const CAPS = Object.freeze({ npc_piggy: 3, npc_butterfly: 3, npc_chicken: 2, npc_batterfly: Infinity });
const SOURCE = /^(loading card [A-Za-z0-9_-]{11} \d+:\d\d|panorama johnexploresur \d+|xml (disallow_animals|Dead Piggy)|newxp greeting_locations config_prod\.js \d+-\d+)$/;
const byTsid = new Map(table.map((r) => [r.tsid, r]));
const research = catalog.animalResearch || {};
const shows = (row) => Object.fromEntries(Object.values(FIELDS).map((f) => [f, row[f]]));

describe('#1220 the uncaptured streets\' animals, street by street from the research', () => {
  it('every row names its street, a known source and how sure it is', () => {
    assert.equal(table.length, 48);
    assert.equal(byTsid.size, 48, 'one row a street');
    for (const row of table) {
      assert.ok(catalog.streets[row.tsid], `${row.tsid} has an ecology row`);
      assert.equal(row.label, index[row.tsid]?.label, row.tsid);
      assert.match(row.source, SOURCE, row.label);
      assert.ok(['exact', 'visible', 'inferred'].includes(row.confidence), row.label);
      if (row.source.startsWith('panorama')) assert.equal(row.confidence, 'visible', row.label);
      if (row.source.startsWith('xml')) assert.equal(row.confidence, 'exact', row.label);
      for (const field of Object.values(FIELDS)) assert.ok(Number.isInteger(row[field]) && row[field] >= 0, `${row.label} ${field}`);
      assert.ok(!census.has(row.tsid) && !catalog.streets[row.tsid].interior, `${row.label}: uncaptured and outdoors`);
    }
  });

  it('every street in the table has its row\'s animals, at the street caps, marked with the row\'s source', () => {
    assert.equal(research.streetCount, 48);
    for (const row of table) {
      const street = catalog.streets[row.tsid];
      const got = research.streets[row.tsid];
      assert.equal(got.source, row.source, row.label);
      for (const [cls, field] of Object.entries(FIELDS)) {
        const want = Math.min(row[field], CAPS[cls]);
        assert.equal(street.counts[cls] || 0, want, `${row.label} ${field}`);
        assert.equal(got[field], want, `${row.label} ${field} (summary)`);
        const ev = catalog[field][row.tsid];
        if (!row[field]) {
          assert.equal(ev, undefined, `${row.label} ${field}: none, no evidence`);
          continue;
        }
        assert.equal(ev.count, row[field], `${row.label} ${field}: the source's count`);
        assert.deepEqual(ev.research, { source: row.source, confidence: row.confidence }, row.label);
        assert.equal(ev.wayback, undefined, 'not a Wayback record');
        // How many are added past the record (the planner places those aside: tests/planner-aside-1220.test.js).
        assert.equal(street.animalEstimate[cls], want - Math.min(ev.snapshot || 0, CAPS[cls]), `${row.label} ${field}: added`);
      }
      if (street.animalEstimate) assert.equal(street.animalEstimate.source, row.source, row.label);
    }
  });

  it('the loading cards\' exact counts (sOvo5Mlstv4, checked frame by frame)', () => {
    const card = (label) => shows(table.find((r) => r.label === label && r.source.startsWith('loading card sOvo5Mlstv4')));
    assert.deepEqual(card('Taboon Tribute'), { piggies: 4, butterflies: 7, chickens: 7, batterflies: 0 });
    assert.deepEqual(card('Spagh Federa'), { piggies: 5, butterflies: 9, chickens: 4, batterflies: 0 });
    assert.deepEqual(card('Lebben Laps'), { piggies: 5, butterflies: 8, chickens: 7, batterflies: 0 });
    assert.deepEqual(card('Gabouta Bouts'), { piggies: 10, butterflies: 8, chickens: 8, batterflies: 0 });
    assert.deepEqual(card('Mmumawwa Wala'), { piggies: 3, butterflies: 7, chickens: 6, batterflies: 0 });
  });

  it('the caves have Batterflies and no Piggies; the Vortex, Mental Space and Old Main Street none; the Starts 1 Butterfly, 1 Chicken', () => {
    for (const label of ['Guraibe Gran', 'Mutta Maart', 'Zalaib Labra']) {
      const row = table.find((r) => r.label === label);
      assert.equal(row.piggies, 0, label);
      assert.ok(row.batterflies > 0 && row.chickens > 0 && row.butterflies > 0, label);
      assert.equal(catalog.streets[row.tsid].counts.npc_batterfly, row.batterflies, label);
    }
    for (const label of ['Rook Cemetery', 'Volcano Villa', 'Bliss', 'Savanna Sunset', "Ain't That Dry", 'Piano Party', 'Mental Space', 'Old Main Street']) {
      const row = table.find((r) => r.label === label);
      assert.deepEqual(shows(row), { piggies: 0, butterflies: 0, chickens: 0, batterflies: 0 }, label);
      const c = catalog.streets[row.tsid].counts;
      assert.ok(!c.npc_piggy && !c.npc_butterfly && !c.npc_chicken && !c.npc_batterfly, label);
      assert.equal(catalog.streets[row.tsid].animalEstimate, undefined, label);
    }
    assert.equal(catalog.streets.GA9QTSIOV4F31QH.counts.npc_salmon, 17, 'Bliss keeps its 17 Salmon');
    const starts = table.filter((r) => / Start$/.test(r.label));
    assert.equal(starts.length, 15);
    for (const row of starts) assert.deepEqual(shows(row), { piggies: 0, butterflies: 1, chickens: 1, batterflies: 0 }, row.label);
  });

  it('no street outside the table gets an added animal', () => {
    for (const [tsid, row] of Object.entries(catalog.streets)) {
      if (!byTsid.has(tsid)) assert.equal(row.animalEstimate, undefined, tsid);
    }
    for (const field of Object.values(FIELDS)) {
      for (const [tsid, ev] of Object.entries(catalog[field])) if (ev.research) assert.ok(byTsid.has(tsid), `${field} ${tsid}`);
    }
  });
});
