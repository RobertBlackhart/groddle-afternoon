/**
 * #1628: a player set the Crafty Bot down in the house, asked for Bananas, and read "Waiting: needs a Fruit
 * Changing Machine in your house" while the machine sat in a bag in the pack.
 *
 * Glitch's bot read one source (items/npc_crafty_bot.js 1947-1953 getIngredientSource: the location when set
 * down, else the container it rides in; findItem 1905-1910 and ingredientSourceCountItem 2055-2080 the same),
 * so the rule stays: set down, the bot never takes from the pack. What changes (ours) is the waiting line: when
 * the pack holds what the job waits for, it says to set it down here or put it in a cabinet.
 * Run: node --test tests/craftybot-bag-tools-1628.test.js
 */
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from '../public/js/craftybot.js?v=74344a3f';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');
const FEATURE = readFileSync(join(PUBLIC, 'js/features/craftybot-feature.js'), 'utf8');

before(() => {
  C.setCraftybotSpecs(JSON.parse(readFileSync(join(PUBLIC, 'assets/content/craftybot-specs.json'), 'utf8')).specs);
});

const NAMES = {
  fruit_changing_machine: ['Fruit Changing Machine', 'Fruit Changing Machines'],
  cherry: ['Cherry', 'Cherries'],
  banana: ['Banana', 'Bananas'],
};
const L = (c) => ({ single: NAMES[c]?.[0] || c, plural: NAMES[c]?.[1] || `${c}s`, article: 'a' });

/** The house (the bot's source, set down) and the pack beside it, which only packCount reads. */
function houseWorld(house, pack) {
  return {
    inLocation: true,
    count: (cls) => String(cls).split('|').reduce((a, c) => a + (house[c] || 0), 0),
    packCount: (cls) => String(cls).split('|').reduce((a, c) => a + (pack[c] || 0), 0),
    find: (cls) => {
      for (const c of String(cls).split('|')) if (house[c] > 0) return { id: c, cls: c, x: 0 };
      return null;
    },
    take: (id, cls, n) => {
      const k = Math.min(house[id] || 0, n);
      house[id] = (house[id] || 0) - k;
      return k;
    },
    wear: () => ({ broke: false }),
    drop: (c, n) => { house[c] = (house[c] || 0) + n; },
    give: (c, n) => { pack[c] = (pack[c] || 0) + n; },
    imagination() {},
  };
}

function botIn(where) {
  const bot = C.createCraftybotState();
  C.createBot(bot, 0, where, 1000);
  return bot;
}

describe('#1628: the waiting line says where to put a tool the pack holds', () => {
  it('set down, a Fruit Changing Machine in the pack: says to set it down here', () => {
    const bot = botIn('interior');
    const world = houseWorld({ cherry: 40 }, { fruit_changing_machine: 1 });
    C.setJobTotal(bot, world, 'banana', 10);
    assert.equal(C.jobWaiting(bot, 0, L, world),
      "Waiting: needs a Fruit Changing Machine in your house. I can't reach into your pack, so set yours down here or put it in a cabinet.");
  });

  it('set down, an ingredient only in the pack: says to set them down here', () => {
    const bot = botIn('interior');
    const world = houseWorld({ fruit_changing_machine: 1 }, { cherry: 40 });
    C.setJobTotal(bot, world, 'banana', 10);
    assert.match(C.jobWaiting(bot, 0, L, world),
      /^Waiting: needs \d+ more Cherries in your house\. I can't reach into your pack, so set them down here or put them in a cabinet\.$/);
  });

  it('nothing in the pack either: the plain line, as before', () => {
    const bot = botIn('interior');
    const world = houseWorld({ cherry: 40 }, {});
    C.setJobTotal(bot, world, 'banana', 10);
    assert.equal(C.jobWaiting(bot, 0, L, world), 'Waiting: needs a Fruit Changing Machine in your house');
  });

  it('Glitch\'s one source stays: set down, the bot never takes or keeps the pack\'s machine or fruit', () => {
    const bot = botIn('interior');
    const pack = { fruit_changing_machine: 1, cherry: 40 };
    const house = {};
    const world = houseWorld(house, pack);
    C.setJobTotal(bot, world, 'banana', 10);
    C.advanceCraftybot(bot, 1000 + 30 * 60_000, world);
    assert.equal(bot.queue[0].crafted, 0);
    assert.deepEqual(pack, { fruit_changing_machine: 1, cherry: 40 });
  });

  it('the feature\'s world answers packCount from the pack, only while the bot stands in the house', () => {
    assert.match(FEATURE, /packCount\(cls, \{ toolWear, full \} = \{\}\) \{\s*if \(!inLocation\) return 0;[\s\S]*?packHave\(engine, c\)/);
  });
});
