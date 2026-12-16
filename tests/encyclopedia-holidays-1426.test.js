/**
 * #1426: Encyclopedia Holiday Pages & Seasonal Toy Vendor Entries.
 *
 * Verifies:
 *  - /encyclopedia/holidays/ index and all 6 holiday pages render dates, origin,
 *    seasonal Toy Vendor stock, seasonal items & foods, quests and achievements.
 *  - /encyclopedia/stores/toys/ lists Glitchmas Tree, String of Lights, crackers,
 *    cards, Winter Wingding Party Pack, Pot Luck Day costumes and Happy New Ur's
 *    Confetti Popper with seasonal notes and links to each holiday page.
 *  - /encyclopedia/items/glitchmas_tree/ and /encyclopedia/items/string_of_lights/
 *    are built with Toy Vendor Glitchmas vendor cards and Holiday fact rows.
 *  - Searching search-core.js for "zilloween" and "glitchmas" returns the holiday
 *    pages and all seasonal items (including Steve the Pumpkin, Steve-O-Lantern,
 *    Zille the Pumpkin, Lem-O-Lantern, candies, Glitchmas Tree and String of Lights).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HOLIDAY_ITEMS, holidayNameForSource, holidaysOfItem } from '../tools/encyclopedia/holidays.mjs';
import { addFacts, createIndex, search } from '../public/encyclopedia/search-core.js?v=b6639d60';

const spike = join(import.meta.dirname, '..');
const pub = join(spike, 'public');
const ency = join(pub, 'encyclopedia');
const read = (rel) => readFileSync(join(ency, rel), 'utf8');
const plain = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const searchData = JSON.parse(read('search.json'));
const searchIndex = createIndex(searchData.entries, searchData.sections);
for (const [sec, path] of Object.entries(searchData.facts || {})) {
  addFacts(searchIndex, sec, JSON.parse(read(path)));
}
const keyOf = (h) => `${h.e.s}:${h.e.id}`;

describe('#1426 Encyclopedia Holiday pages', () => {
  const HOLIDAY_IDS = ['zilloween', 'glitchmas', 'pi_day', 'egg_hunt', 'pot_luck_day', 'new_ur'];

  it('builds /encyclopedia/holidays/ index and all 6 holiday pages', () => {
    const index = read('holidays/index.html');
    assert.match(index, /<h1>Holidays<\/h1>/);
    assert.ok(index.includes('From the original game'));
    assert.ok(index.includes('Made for Groddle'));
    for (const id of HOLIDAY_IDS) {
      assert.ok(existsSync(join(ency, 'holidays', id, 'index.html')), `missing holidays/${id}/index.html`);
      assert.ok(index.includes(`href="../../encyclopedia/holidays/${id}/"`), `index links ${id}`);
    }
    const home = read('index.html');
    assert.ok(home.includes('href="holidays/"'), 'home page links Holidays section');
  });

  it('renders seasonal stock, items, quests and achievements on holiday pages', () => {
    const zilloween = read('holidays/zilloween/index.html');
    assert.match(zilloween, /October 17 to November 1/);
    assert.ok(zilloween.includes('encyclopedia/giants/zille/'));
    for (const id of ['pumpkin_carved_2', 'pumpkin_lit_2', 'pumpkin_carved_4', 'pumpkin_lit_5', 'birch_candy', 'seed_pumpkin']) {
      assert.ok(zilloween.includes(`encyclopedia/items/${id}/`), `zilloween links ${id}`);
    }
    for (const ach of ['pumpkin_carver', 'lanternerer', 'candy_muncher', 'mini_tricksy_treater']) {
      assert.ok(zilloween.includes(`encyclopedia/achievements/${ach}/`), `zilloween links ${ach}`);
    }

    const glitchmas = read('holidays/glitchmas/index.html');
    assert.match(glitchmas, /December 12 to January 3/);
    assert.ok(glitchmas.includes('Only stocked while the holiday is on.'));
    assert.ok(glitchmas.includes('encyclopedia/stores/toys/'));
    for (const id of ['glitchmas_tree', 'string_of_lights', 'glitchmas_cracker', 'glitchmas_card', 'party_pack_winter_wingding', 'collectors_edition_2010_glitchmas_yeti']) {
      assert.ok(glitchmas.includes(`encyclopedia/items/${id}/`), `glitchmas links ${id}`);
    }
    assert.ok(glitchmas.includes('encyclopedia/quests/glitchmas2010/'), 'glitchmas links A Holiday Thing');
    assert.ok(glitchmas.includes('encyclopedia/achievements/pop_star/'), 'glitchmas links Pop Idol');
    assert.ok(glitchmas.includes('Tree Lighter'), 'glitchmas shows Tree Lighter badge');

    const potLuck = read('holidays/pot_luck_day/index.html');
    assert.ok(potLuck.includes('encyclopedia/stores/toys/'));
    assert.ok(potLuck.includes('encyclopedia/items/turkey_tailfan/'));
    assert.ok(potLuck.includes('encyclopedia/items/rooster_plume/'));
    assert.ok(potLuck.includes('encyclopedia/items/harvest_stuffing/'));
    assert.ok(potLuck.includes('encyclopedia/items/pots_cornucopia/'));
    assert.ok(potLuck.includes('Feast Bringer'));
    assert.ok(potLuck.includes('Plume Fluffer I'));

    const newUr = read('holidays/new_ur/index.html');
    assert.ok(newUr.includes('encyclopedia/stores/toys/'));
    assert.ok(newUr.includes('Confetti Popper'));
    assert.ok(newUr.includes('Midnight Sparkly'));
    assert.ok(newUr.includes('Bubbly'));
    assert.ok(newUr.includes('Rang In the New Ur'));

    const eggHunt = read('holidays/egg_hunt/index.html');
    assert.ok(eggHunt.includes('encyclopedia/items/egghunt_egg_5/'));
    assert.ok(eggHunt.includes('encyclopedia/items/trophy_egghunt/'));
    assert.ok(eggHunt.includes('encyclopedia/achievements/collection_egg_hunter/'));

    const piDay = read('holidays/pi_day/index.html');
    assert.ok(piDay.includes('encyclopedia/items/pi/'));
    assert.ok(piDay.includes('encyclopedia/giants/ti/'));
  });

  it('writes no em-dashes or en-dashes in holiday source or built pages', () => {
    const src = readFileSync(join(spike, 'tools/encyclopedia/holidays.mjs'), 'utf8');
    assert.ok(!src.includes('—') && !src.includes('–'), 'holidays.mjs has no em/en dashes');
    for (const rel of ['holidays/index.html', ...HOLIDAY_IDS.map((id) => `holidays/${id}/index.html`)]) {
      const html = read(rel);
      assert.ok(!html.includes('—') && !html.includes('–'), `${rel} has no em/en dashes`);
    }
  });
});

describe('#1426 Seasonal Toy Vendor stock and item pages', () => {
  it('lists all seasonal stock on /encyclopedia/stores/toys/ grouped by holiday', () => {
    const toys = read('stores/toys/index.html');
    const text = plain(toys);
    assert.ok(toys.includes('<h3>Seasonal stock</h3>'));
    assert.ok(text.includes('Only stocked while each holiday is on.'));
    assert.ok(toys.includes('encyclopedia/holidays/glitchmas/'));
    assert.ok(toys.includes('encyclopedia/holidays/pot_luck_day/'));
    assert.ok(toys.includes('encyclopedia/holidays/new_ur/'));

    for (const [cls, name, price] of [
      ['glitchmas_cracker', 'Glitchmas Cracker', '550 currants'],
      ['glitchmas_card', 'Glitchmas Card', '220 currants'],
      ['glitchmas_tree', 'Glitchmas Tree', '1,500 currants'],
      ['string_of_lights', 'String of Lights', '250 currants'],
      ['party_pack_winter_wingding', 'Winter Wingding Party Pack', '1,000 currants'],
      ['turkey_tailfan', 'Turkey Tailfan', '150 currants'],
      ['rooster_plume', 'Rooster Plume', '150 currants'],
    ]) {
      assert.ok(toys.includes(`encyclopedia/items/${cls}/`), `toys links ${cls}`);
      assert.ok(text.includes(name), `toys names ${name}`);
      assert.ok(text.includes(price), `toys prices ${name} at ${price}`);
    }
    assert.ok(text.includes('Confetti Popper') && text.includes('25 currants'));
  });

  it('builds /encyclopedia/items/glitchmas_tree/ and /encyclopedia/items/string_of_lights/ with Toy Vendor Glitchmas cards', () => {
    const tree = read('items/glitchmas_tree/index.html');
    assert.match(tree, /<h1>Glitchmas Tree<\/h1>/);
    assert.match(plain(tree), /Toy Vendor, during Glitchmas/);
    assert.match(plain(tree), /1,500 currants/);
    assert.ok(tree.includes('<dt>Holiday</dt><dd><a href="../../holidays/glitchmas/">Glitchmas</a></dd>'));

    const lights = read('items/string_of_lights/index.html');
    assert.match(lights, /<h1>String of Lights<\/h1>/);
    assert.match(plain(lights), /Toy Vendor, during Glitchmas/);
    assert.match(plain(lights), /250 currants/);
    assert.ok(lights.includes('<dt>Holiday</dt><dd><a href="../../holidays/glitchmas/">Glitchmas</a></dd>'));
  });

  it('shows Toy Vendor seasonal notes on Glitchmas Cracker, Card and Winter Wingding Party Pack and names holidays instead of "its holiday"', () => {
    for (const [id, price] of [['glitchmas_cracker', '550'], ['glitchmas_card', '220'], ['party_pack_winter_wingding', '1,000']]) {
      const html = read(`items/${id}/index.html`);
      const text = plain(html);
      assert.ok(html.includes('encyclopedia/stores/toys/'), `${id} links Toy Vendor`);
      assert.ok(text.includes('Sold by the Toy Vendor during Glitchmas (December 12 to January 3).'), `${id} seasonal note`);
      assert.ok(text.includes(`${price} currants`), `${id} price`);
      assert.ok(html.includes('<dt>Holiday</dt><dd><a href="../../holidays/glitchmas/">Glitchmas</a></dd>'), `${id} Holiday fact`);
      assert.ok(!/(?:during|while) its holiday\b/i.test(text), `${id} avoids generic "its holiday"`);
    }

    const steve = plain(read('items/pumpkin_carved_2/index.html'));
    assert.ok(steve.includes('During Zilloween, made from Pumpkin'));
    assert.ok(steve.includes('During Zilloween it becomes'));
    assert.ok(!steve.includes('its holiday'));
  });
});

describe('#1426 Holiday search matching', () => {
  it('holidaysOfItem and holidayNameForSource expose holiday mappings', () => {
    assert.deepEqual(holidaysOfItem('pumpkin_carved_2').map((h) => h.id), ['zilloween']);
    assert.deepEqual(holidaysOfItem('seed_pumpkin').map((h) => h.id), ['zilloween', 'pot_luck_day']);
    assert.deepEqual(holidaysOfItem('glitchmas_tree').map((h) => h.id), ['glitchmas']);
    assert.deepEqual(holidaysOfItem('string_of_lights').map((h) => h.id), ['glitchmas']);
    assert.deepEqual(holidaysOfItem('apple'), []);
    assert.equal(holidayNameForSource('season:zilloween_carve'), 'Zilloween');
    assert.equal(holidayNameForSource('season:glitchmas_cracker'), 'Glitchmas');
    assert.equal(holidayNameForSource('season:pot_luck_rot'), 'Pot Luck Day');
    assert.equal(holidayNameForSource('season:new_ur_recipe'), 'Happy New Ur');
    assert.ok(HOLIDAY_ITEMS.zilloween.includes('pumpkin_carved_2'));
    assert.ok(HOLIDAY_ITEMS.glitchmas.includes('glitchmas_tree'));
  });

  it('searching "zilloween" finds the Zilloween page, Steve the Pumpkin, Steve-O-Lantern, Zille, Lem-O-Lantern and candies', () => {
    const { hits, fuzzy } = search(searchIndex, 'zilloween');
    assert.equal(fuzzy, false);
    const got = new Set(hits.map(keyOf));
    for (const want of [
      'holidays:zilloween',
      'items:pumpkin_carved_1', 'items:pumpkin_carved_2', 'items:pumpkin_carved_3', 'items:pumpkin_carved_4', 'items:pumpkin_carved_5',
      'items:pumpkin_lit_1', 'items:pumpkin_lit_2', 'items:pumpkin_lit_3', 'items:pumpkin_lit_4', 'items:pumpkin_lit_5',
      'items:birch_candy', 'items:corn_syrup_squares', 'items:carobish_treats',
      'items:pumpkin', 'items:pumpkin_pie', 'items:pumpkin_ale', 'items:pepitas', 'items:seed_pumpkin',
    ]) {
      assert.ok(got.has(want), `"zilloween" search should return ${want}`);
    }
  });

  it('searching "glitchmas" finds the Glitchmas page, Glitchmas Tree, String of Lights and seasonal toys', () => {
    const { hits, fuzzy } = search(searchIndex, 'glitchmas');
    assert.equal(fuzzy, false);
    const got = new Set(hits.map(keyOf));
    for (const want of [
      'holidays:glitchmas',
      'items:glitchmas_tree',
      'items:string_of_lights',
      'items:glitchmas_cracker',
      'items:glitchmas_card',
      'items:party_pack_winter_wingding',
      'items:collectors_edition_2010_glitchmas_yeti',
      'items:limited_edition_imitation_grichmas_yeti',
    ]) {
      assert.ok(got.has(want), `"glitchmas" search should return ${want}`);
    }
  });
});
