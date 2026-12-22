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

  it('adds it after Community boards, every other byte kept, and is idempotent', () => {
    const out = addCreationsLink(menu);
    assert.equal(out.changed, true);
    assert.equal(out.markup, menu.replace(boards, `${boards}\n\n<!-- wp:navigation-link {"label":"Community creations","url":"/creations/","kind":"custom"} /-->`));
    assert.deepEqual(parseMenu(out.markup)[0].children.map((l) => l.href), ['/players/', '/chat/', CREATIONS.url, '/map-maker/']);
    const again = addCreationsLink(out.markup);
    assert.equal(again.changed, false);
    assert.equal(again.markup, out.markup);
  });

  it('refuses a menu of any other shape', () => {
    assert.throws(() => addCreationsLink(''), /one top-level Multiplayer submenu/);
    assert.throws(() => addCreationsLink(menu.replace('/chat/', '/talk/')), /no Community boards link/);
    assert.throws(() => addCreationsLink(`${menu}\n<!-- wp:navigation-link {"label":"Made","url":"/creations/","kind":"custom"} /-->`), /somewhere else/);
    assert.ok(readFileSync(join(GAME_DIR, 'tools/site-nav/add-creations-link.mjs'), 'utf8').includes('--live'));
  });
});
