/**
 * I569 (Austin 2026-12-19, Explainer dec-19-afternoon-check call 2): the Crafty Bot's "How do I…" guide
 * (tools/encyclopedia/crafty-bot.mjs). The same rules every guide keeps (tests/encyclopedia-how-668.test.js):
 * each fact holds against the game's code, every number is a checked fact, plain words with no dashes, and
 * every link names a built page. It also says what call 1 changed: the overflow lands at the feet.
 * Run: node --test tests/crafty-bot-guide-i569.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { CRAFTY_BOT_SLUG, craftyBotGuide } from '../tools/encyclopedia/crafty-bot.mjs';
import { guideTexts, hrefOf, linksIn } from '../tools/encyclopedia/guides.mjs';

const pub = join(import.meta.dirname, '..', 'public');
const g = craftyBotGuide();

describe('I569 the Crafty Bot guide', () => {
  it('has the shape of a guide', () => {
    assert.equal(g.slug, CRAFTY_BOT_SLUG);
    assert.equal(g.question, 'How do I use the Crafty Bot?');
    for (const k of ['short', 'answer', 'icon', 'words']) assert.ok(g[k], k);
    assert.ok(g.parts.length >= 5);
    for (const part of g.parts) assert.ok(part.h && (part.p || part.steps || part.list), part.h);
    assert.ok(g.queries.includes('crafty bot'));
    assert.deepEqual(g.covers(), ['people:npc_crafty_bot']);
  });

  it('every fact is in the text and holds against the game', () => {
    const text = guideTexts(g).join('\n');
    for (const f of g.facts) {
      assert.ok(text.includes(f.say), `not in the guide: ${f.say}`);
      assert.equal(f.ok(null), true, f.say);
    }
  });

  it('every number is one of its facts, and no dashes', () => {
    const text = [g.question, ...guideTexts(g)].join('\n');
    assert.doesNotMatch(text, /[—–]/);
    const covered = new Array(text.length).fill(false);
    for (const f of g.facts) for (let at = text.indexOf(f.say); at >= 0; at = text.indexOf(f.say, at + 1)) for (let i = at; i < at + f.say.length; i += 1) covered[i] = true;
    for (const m of text.matchAll(/\[\[[^\]|]+/g)) for (let i = m.index; i < m.index + m[0].length; i += 1) covered[i] = true;
    for (const m of text.matchAll(/\d[\d,.]*/g)) assert.ok(covered[m.index], text.slice(Math.max(0, m.index - 30), m.index + 12));
  });

  it('every link names a built page', () => {
    const links = guideTexts(g).flatMap(linksIn);
    assert.ok(links.length >= 3);
    for (const { key } of [...links, { key: g.icon }]) {
      const href = hrefOf(key, () => ({}));
      assert.ok(existsSync(join(pub, href, 'index.html')), `${key} -> ${href}`);
    }
  });

  it('says where the overflow goes now (call 1), and the house bot\'s iMG', () => {
    const text = guideTexts(g).join('\n');
    assert.match(text, /What the pouch can't hold lands on the ground at your feet\./);
    assert.match(text, /Collect works the same way: what your pack can't carry lands at your feet\./);
    assert.doesNotMatch(text, /magic rock\b.*(holds|keeps)/i);
  });
});
