/**
 * Report #1263: herbs' pack menus disagreed on order. Hairball Flower and Silvertongue showed
 * 1 Munch, 2 Shuck; Gandlevery 1 Shuck, 2 Munch, so a number picked a different verb per herb.
 *
 * Glitch: every herb has herb_base extract_seeds ("shuck", sort_on 54) and munch (55), and the client
 * sorted an itemstack's menu by sort_on, then label (InteractionMenuController.as 1716), so Shuck was 1
 * and Munch 2 for every herb. The remake's popover pushed the item's own use row (buffs.js
 * BUFF_ITEM_CATALOG "Munch" on six herbs) before every feature verb (supply-feature's Shuck,
 * buff-triggers-feature's Munch on Gandlevery). Now renderPackPopover sorts its rows once
 * (js/pack-verb-order.js sortPackRows) and the keys follow that order.
 * Run: node --test tests/herb-verb-order-1263.test.js
 */
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadContentCatalogsFromDir } from '../public/js/content-catalogs.js?v=17257581';
import { HERB_SEEDS } from '../public/js/item-transforms.js?v=8f50d2f6';
import { FEATURES } from '../public/js/features/index.js?v=626bf56d';
import { createFeatureHost } from '../public/js/feature-host.js?v=0f3aaf0e';
import { sortPackRows } from '../public/js/pack-verb-order.js?v=aea7450a';
import { verbRowKeys } from '../public/js/ui/verb-menu.js?v=dc6f6622';
import { packRows } from './pack-rows-harness.js';

const ROOT = join(import.meta.dirname, '..');
const game = readFileSync(join(ROOT, 'public/game.js'), 'utf8');

describe('#1263 every herb lists Shuck before Munch (herb_base sort_on 54 < 55)', () => {
  let host;
  before(async () => {
    await loadContentCatalogsFromDir(join(ROOT, 'public/assets/content'));
    host = createFeatureHost(FEATURES, { onError: () => {} });
  });

  it('renderPackPopover sorts its rows once, before the keys are given', () => {
    const at = game.indexOf('\nfunction renderPackPopover(');
    const body = game.slice(at, game.indexOf('\n}\n', at));
    const sorted = body.indexOf('rows = sortPackRows(classTsid, rows);');
    assert.ok(sorted > 0, 'renderPackPopover calls sortPackRows');
    assert.ok(sorted > body.lastIndexOf('rows.push('), 'after every row is in');
    assert.ok(sorted < body.indexOf('const keys = verbRowKeys(rows);'), 'before the keys');
    assert.match(body, /attrs: 'data-pack-use'[^\n]*sortVerb: useInfo\.verb/);
    assert.match(body, /attrs: 'data-pack-drop',\s*label: 'Drop',\s*sortTail: true/);
  });

  for (const herb of Object.keys(HERB_SEEDS)) {
    it(`${herb}: 1 Shuck, 2 Munch`, () => {
      const rows = packRows(host, herb);
      const keys = verbRowKeys(rows);
      const at = (word) => rows.findIndex((r) => r.label.startsWith(word));
      assert.ok(at('Shuck') >= 0 && at('Munch') >= 0, `${herb} shows ${rows.map((r) => r.label).join(', ')}`);
      assert.equal(keys[at('Shuck')], '1', `${herb}: ${rows.map((r) => r.label).join(', ')}`);
      assert.equal(keys[at('Munch')], '2', `${herb}: ${rows.map((r) => r.label).join(', ')}`);
    });
  }

  it('the siblings: Butterfly Milk is Shake, Sniff, Drink (53, 54, 55); Grain is Bundle before Eat (50, 55)', () => {
    const labels = (cls) => packRows(host, cls).map((r) => r.label.split(' ')[0]);
    const milk = labels('milk_butterfly').filter((l) => /^(Shake|Sniff|Drink)$/.test(l));
    assert.deepEqual(milk, ['Shake', 'Sniff', 'Drink'].filter((l) => milk.includes(l)));
    assert.ok(milk.includes('Shake'));
    assert.deepEqual(sortPackRows('grain', [{ label: 'Eat one', sortVerb: 'Eat' }, { label: 'Bundle' }]).map((r) => r.label), ['Bundle', 'Eat one']);
  });
});
