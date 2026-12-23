/**
 * tools/site-nav/add-creations-link.mjs: the release step that puts Community creations in the header
 * menu (Austin 2026-12-22). It must change only that block, be safe to run twice, and refuse a menu of
 * any other shape.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { CREATIONS, addCreationsLink } from '../tools/site-nav/add-creations-link.mjs';
import { parseMenu } from '../tools/site-nav/apply.mjs';
import { GAME_DIR } from '../tools/repos.mjs';

describe('Community creations in the header menu (tools/site-nav/add-creations-link.mjs)', () => {
  const boards = '<!-- wp:navigation-link {"label":"Community boards","url":"/chat/","kind":"custom"} /-->';
  const menu = ['<!-- wp:navigation-submenu {"label":"Multiplayer","url":"/players/","kind":"custom"} -->', '<!-- wp:navigation-link {"label":"Players","url":"/players/","kind":"custom"} /-->', '', boards, '', '<!-- wp:navigation-link {"label":"Map maker","url":"/map-maker/","kind":"custom"} /-->', '<!-- /wp:navigation-submenu -->'].join('\n');

  const made = '<!-- wp:navigation-submenu {"label":"Community Creations","url":"/creations/","kind":"custom"} -->\n<!-- wp:navigation-link {"label":"Map maker","url":"/map-maker/","kind":"custom"} /-->\n\n<!-- wp:navigation-link {"label":"Clothing maker","url":"/clothing-maker/","kind":"custom"} /-->\n<!-- /wp:navigation-submenu -->';
  const maker = '<!-- wp:navigation-link {"label":"Map maker","url":"/map-maker/","kind":"custom"} /-->';

  it('takes the Map maker link in, every other byte kept, and is idempotent', () => {
    const out = addCreationsLink(menu);
    assert.equal(out.changed, true);
    assert.equal(out.markup, menu.replace(maker, made));
    const [multi] = parseMenu(out.markup);
    assert.deepEqual(multi.children.map((l) => l.href), ['/players/', '/chat/', CREATIONS.url]);
    assert.deepEqual(multi.children[2].children.map((l) => l.label), ['Map maker', 'Clothing maker']);
    const again = addCreationsLink(out.markup);
    assert.equal(again.changed, false);
    assert.equal(again.markup, out.markup);
  });

  it("takes the Clothing maker's link to its new address", () => {
    const now = addCreationsLink(menu).markup;
    const out = addCreationsLink(now.replace('/clothing-maker/', '/clothing-sandbox/'));
    assert.equal(out.changed, true);
    assert.equal(out.markup, now);
  });

  it('stands after Community boards in a menu with no Map maker link, and takes in a plain link of its own', () => {
    const bare = menu.replace(`\n\n${maker}`, '');
    assert.equal(addCreationsLink(bare).markup, bare.replace(boards, `${boards}\n\n${made}`));
    const plain = bare.replace(boards, `${boards}\n\n<!-- wp:navigation-link {"label":"Community creations","url":"/creations/","kind":"custom"} /-->\n\n${maker}`);
    assert.equal(addCreationsLink(plain).markup, bare.replace(boards, `${boards}\n\n${made}`));
  });

  it('refuses a menu of any other shape', () => {
    assert.throws(() => addCreationsLink(''), /one top-level Multiplayer submenu/);
    assert.throws(() => addCreationsLink(menu.replace('/chat/', '/talk/').replace(`\n\n${maker}`, '')), /to stand by/);
    assert.throws(() => addCreationsLink(`${menu}\n<!-- wp:navigation-link {"label":"Made","url":"/creations/","kind":"custom"} /-->`), /somewhere else/);
    assert.ok(readFileSync(join(GAME_DIR, 'tools/site-nav/add-creations-link.mjs'), 'utf8').includes('--live'));
  });
});
