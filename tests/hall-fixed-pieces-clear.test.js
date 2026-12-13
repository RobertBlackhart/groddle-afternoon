/**
 * Live v0.106.1 (2026-12-13, Group Meadows 1: halls 689 and 693): once the Library was built, the hall's
 * Charter stood over the Library Annex's left half. The Annex (about 387 px wide) stands centred on the
 * Bookcase's spot (js/group-hall-library.js libraryAnnexX), and meadow-1 had put the Bookcase 200 px from
 * the Charter (#1144), a gap picked when the 149 px Bookcase was all that stood there.
 *
 * Root: hand-placed spots checked only against the pieces that stood when they were picked, never against
 * the wider pieces that later go up on them. The guard: on every hall street, at every hall level and every
 * Library state, the fixed pieces players can't move stand clear of each other, GAP px apart:
 * the Charter, the Bookcase, the Library's build stage or Annex, the hall building (the hut, then the
 * clubhouse and the mansion), the signposts, the Giant's Request board and its seed, the shrine, and the
 * Community Garden's bed and the Mining Area's rocks where the layout pins them.
 * Allowed: the Bookcase in front of the build stage (it stands there while the Library is built), and the
 * Mining Area's rocks among themselves (one cluster).
 * KNOWN lists what already stood too close on other halls when this guard came in (lane charterfix,
 * 2026-12-13), each a follow-up, not a pass: a pair not listed fails, and a listed pair that no longer
 * crowds fails too, so the list only shrinks.
 *
 * Run: node --test tests/hall-fixed-pieces-clear.test.js
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HALL_STREET_JOBS, hallUpgradePins } from '../public/js/group-hall-street.js?v=c1c1da08';
import { BOOKCASE_ART, CHARTER_ART, HALL_BOOK_PLACES } from '../public/js/group-hall-books.js?v=06a0762b';
import { bookcaseStands, libraryAnnexFor, libraryAnnexX } from '../public/js/group-hall-library.js?v=bbd356e5';
import { GOAL_PLACES_BY_HAND, SEED_KIND_IDS, SEED_PLOT_ART, SEED_READY, boardArt, goalPlacesFrom, seedArt } from '../public/js/hall-goals.js?v=477031d9';
import { HALL_SHRINE_DAIS_ART, HALL_SHRINE_SPOTS } from '../public/js/group-hall-shrine.js?v=0a4f839c';
import { HALL_UPGRADES, hallStreetAt } from '../public/js/group-hall-upgrades.js?v=25aa2da0';
import { ROCK_SHAPE_WIDTHS } from '../public/js/street-ecology.js?v=32965792';

const root = join(import.meta.dirname, '..');
const rawStreet = (job) => JSON.parse(readFileSync(join(root, `public/assets/streets/${HALL_STREET_JOBS[job].tsid}.json`), 'utf8'));

/** The least room between two fixed pieces, px. */
const GAP = 24;
/** A signpost's room (js/group-hall-board.js SIGNPOST_W: its posts and the arms' reach). */
const SIGNPOST_W = 160;
/** The Community Garden's bed and its crops (street-ecology.js PLACEMENT_FOOTPRINTS.gardens). */
const GARDEN_W = 280;
/** The request's seed grown into a trant: its widest full-grown frame. */
const SEED_W = Math.max(SEED_PLOT_ART.w, ...SEED_KIND_IDS.map((k) => seedArt(SEED_READY, k).w));
/** The Mining Area's rocks in their pinned order (two Metal, a Dullite, a Beryl). */
const MINE_ROCKS = Object.entries(HALL_UPGRADES.find((u) => u.key === 'mining')?.counts || {}).flatMap(([cls, n]) => Array(n).fill(cls));
const rockW = (i, shape) => ROCK_SHAPE_WIDTHS[MINE_ROCKS[i]]?.[shape] || Math.max(...Object.values(ROCK_SHAPE_WIDTHS).flat());

const span = (what, x, w) => ({ what, l: Math.round(x - w / 2), r: Math.round(x + w / 2) });

/** PURE: the fixed pieces on hall `job`'s street at `level` with the Library at `library` (null, 'build', 'built'). */
function fixedPieces(job, level, library) {
  const street = hallStreetAt(structuredClone(rawStreet(job)), level);
  const B = street.bounds;
  const place = HALL_BOOK_PLACES[job];
  const out = [span('charter', place.charter.x, CHARTER_ART.w)];
  if (bookcaseStands(library)) out.push(span('bookcase', place.bookcase.x, BOOKCASE_ART.w));
  const look = libraryAnnexFor(job, library);
  if (look) out.push(span(look.key === 'stage' ? 'stage' : 'annex', libraryAnnexX(place.bookcase.x), look.w));
  // The hall building: the hut (a deco, its door narrower) at level 0, then the building that is its door.
  if (level === 0) {
    const hut = street.layers.find((l) => l.name === 'middleground')?.decos?.find((d) => d.id === 'deco_group_hall_hut');
    assert.ok(hut, `hall ${job}: the hut stands at level 0`);
    out.push(span('hall', hut.x, hut.w));
  } else {
    const door = (street.doors || []).find((d) => d.id === 'door_group_hall_room');
    assert.ok(door, `hall ${job}: the hall building at level ${level}`);
    out.push(span('hall', B.l + Number(door.x), Number(door.w)));
  }
  for (const s of street.signposts || []) out.push(span('signpost', Number(s.x), SIGNPOST_W));
  const goals = GOAL_PLACES_BY_HAND[job] || goalPlacesFrom(HALL_STREET_JOBS[job].layout);
  if (goals?.board) out.push(span('request', goals.board.x, boardArt(0, 1).w));
  if (goals?.seed) out.push(span('seed', goals.seed.x, SEED_W));
  if (HALL_SHRINE_SPOTS[job]) out.push(span('shrine', HALL_SHRINE_SPOTS[job].x, HALL_SHRINE_DAIS_ART.w));
  const pins = hallUpgradePins(job);
  if (pins && level >= 1) for (const g of pins.gardenBeds) out.push(span('garden', B.l + g.x, Math.max(GARDEN_W, (Number(g.cols) || 4) * 50)));
  if (pins && level >= 2) pins.rockSpots.forEach(([x, , shape], i) => out.push(span(`rock${i}`, B.l + x, rockW(i, shape))));
  return out;
}

const ALLOWED = [['bookcase', 'stage']];

/**
 * Crowding that predates this guard (2026-12-13), by hall: pairs as `a x b` (names sorted, the rocks as rock).
 * - annex x hall, stage x hall: the Library (about 387 px) on a Bookcase spot picked for the 149 px Bookcase
 *   reaches over the clubhouse's or the mansion's side (the live report's root, on the hall building
 *   instead of the charter): 27 to 110 px over, most on 695, 697 and 698.
 * - charter x request: the Giant's Request board 220 px from the charter (hall-goals.js goalPlacesFrom),
 *   17 or 18 px apart; they do not touch.
 * - charter x hall (694): the mansion's side 17 px from the charter; they do not touch.
 * - garden x seed: the request's seed grown into a trant (318 px at its widest) 110 px from the bed's
 *   edge (goalPlacesFrom), its crown over the bed's end; rock x seed (693), seed x shrine (697, 698),
 *   annex x seed, seed x stage (697): the same crown at the seed's spot by hand or past the bed.
 * - bookcase x hall (697): the clubhouse's side 9 px from the Bookcase.
 */
const KNOWN = Object.freeze({
  689: ['garden x seed'],
  690: ['annex x hall', 'charter x request', 'garden x seed', 'hall x stage'],
  691: ['annex x hall', 'charter x request', 'garden x seed', 'hall x stage'],
  692: ['annex x hall', 'hall x stage'],
  693: ['garden x seed', 'rock x seed'],
  694: ['annex x hall', 'charter x hall', 'charter x request', 'garden x seed', 'hall x stage'],
  695: ['annex x hall', 'charter x request', 'garden x seed', 'hall x stage'],
  696: ['annex x hall', 'charter x request', 'garden x seed', 'hall x stage'],
  697: ['annex x hall', 'annex x seed', 'bookcase x hall', 'hall x stage', 'seed x shrine', 'seed x stage'],
  698: ['annex x hall', 'charter x request', 'garden x seed', 'hall x stage', 'seed x shrine'],
});
const pairKey = (a, b) => [a, b].map((w) => w.replace(/^rock\d+$/, 'rock')).sort().join(' x ');
const allowed = (a, b) => (a.startsWith('rock') && b.startsWith('rock')) || ALLOWED.some(([p, q]) => (a === p && b === q) || (a === q && b === p));

/** PURE: every pair of pieces closer than GAP: [{ key: 'annex x charter', text: 'charter[-1596..-1403] x annex[-1492..-1107] by 113' }, ...]. */
function crowded(pieces) {
  const out = [];
  for (let i = 0; i < pieces.length; i += 1) {
    for (let j = i + 1; j < pieces.length; j += 1) {
      const [a, b] = [pieces[i], pieces[j]];
      if (allowed(a.what, b.what)) continue;
      const gap = Math.max(a.l, b.l) - Math.min(a.r, b.r);
      if (gap < GAP) out.push({ key: pairKey(a.what, b.what), text: `${a.what}[${a.l}..${a.r}] x ${b.what}[${b.l}..${b.r}] by ${GAP - gap}` });
    }
  }
  return out;
}

const JOBS = Object.keys(HALL_BOOK_PLACES).filter((j) => HALL_STREET_JOBS[j]).sort();

describe('the fixed pieces on every hall street stand clear of each other', () => {
  it('covers every hall with a Bookcase and charter', () => {
    assert.equal(JOBS.length, 10);
  });
  for (const job of JOBS) {
    it(`hall ${job} (${HALL_STREET_JOBS[job].lotName}): at every level and Library state`, () => {
      const bad = [];
      const seen = new Set();
      for (const level of [0, 1, 2]) {
        for (const library of [null, 'build', 'built']) {
          for (const c of crowded(fixedPieces(job, level, library))) {
            seen.add(c.key);
            if (!(KNOWN[job] || []).includes(c.key)) bad.push(`level ${level}, Library ${library || 'none'}: ${c.text}`);
          }
        }
      }
      assert.deepEqual(bad, [], `hall ${job}: pieces closer than ${GAP} px`);
      assert.deepEqual((KNOWN[job] || []).filter((k) => !seen.has(k)), [], `hall ${job}: no longer crowded, take it off KNOWN`);
    });
  }

  it('the Charter keeps clear of the Annex on Group Meadows 1 (689, 693: the live report)', () => {
    for (const job of ['689', '693']) {
      const pieces = fixedPieces(job, 2, 'built');
      const charter = pieces.find((p) => p.what === 'charter');
      const annex = pieces.find((p) => p.what === 'annex');
      const gap = Math.max(charter.l, annex.l) - Math.min(charter.r, annex.r);
      assert.ok(gap >= GAP, `hall ${job}: Charter ${charter.l}..${charter.r}, Annex ${annex.l}..${annex.r}`);
    }
  });
});
