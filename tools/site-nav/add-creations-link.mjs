#!/usr/bin/env node
/**
 * Puts the players' own maps and clothes (/creations/) in the header menu (Austin 2026-12-22: community
 * clothes go live with voting, and What's New leads with Community Creations): a Community creations link
 * after Community boards in the Multiplayer submenu. Nothing else changes. A release step, run after
 * groddle_clothes_enabled is on: until then /creations/ is not there.
 *
 * It changes only that one block, keeping every other byte of the menu, and it is idempotent. A menu of
 * any other shape is refused and nothing is written.
 *
 *   node tools/site-nav/add-creations-link.mjs --menu=<file>                    print the changed markup
 *   node tools/site-nav/add-creations-link.mjs --site=<webroot> [--write]       the local site, through WP-CLI
 *   node tools/site-nav/add-creations-link.mjs --live [--write]                 groddleafternoon.com over SSH
 *
 * --site and --live read the newest published wp_navigation post (as SiteNav::links does) and only show
 * the change unless --write is given; after writing they read the post back and check it.
 */
import { readFileSync } from 'node:fs';

import { blocks, runner } from './add-gaps-link.mjs';

export const CREATIONS = { label: 'Community creations', url: '/creations/' };

const LINK = 'core/navigation-link';
const SUBMENU = 'core/navigation-submenu';
const urlOf = (n) => String(n.attrs.url || '').replace(/\/?$/, '/');
const line = () => `<!-- wp:navigation-link ${JSON.stringify({ label: CREATIONS.label, url: CREATIONS.url, kind: 'custom' })} /-->`;

/** The menu with the change made: { markup, changed, note }. Throws (writing nothing) when the menu is not the shape it expects. */
export function addCreationsLink(markup) {
  markup = String(markup);
  const all = blocks(markup);
  const walk = (list) => list.flatMap((n) => [n, ...walk(n.inner)]);
  const there = walk(all).filter((n) => (n.name === LINK || n.name === SUBMENU) && urlOf(n) === CREATIONS.url);
  const multi = all.filter((n) => n.name === SUBMENU && n.attrs.label === 'Multiplayer');
  if (multi.length !== 1) throw new Error(`expected one top-level Multiplayer submenu, found ${multi.length}`);
  if (there.length === 1 && multi[0].inner.includes(there[0])) return { markup, changed: false, note: 'the menu already has Community creations under Multiplayer' };
  if (there.length) throw new Error('the menu already links to /creations/ somewhere else: change it in Minn Admin');
  const boards = multi[0].inner.find((n) => n.name === LINK && urlOf(n) === '/chat/');
  if (!boards) throw new Error('the Multiplayer submenu has no Community boards link to stand after');
  return { markup: `${markup.slice(0, boards.end)}\n\n${line()}${markup.slice(boards.end)}`, changed: true, note: 'added Community creations after Community boards under Multiplayer' };
}

function main() {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, ...v]) => [k, v.join('=') || true]));
  if (args.menu) {
    const out = addCreationsLink(readFileSync(args.menu, 'utf8'));
    console.error(out.note);
    process.stdout.write(out.markup);
    return;
  }
  if (!args.site && !args.live) {
    console.error('usage: add-creations-link.mjs (--menu=<file> | --site=<webroot> | --live) [--write]');
    process.exit(2);
  }
  const wp = runner(args);
  const menus = JSON.parse(wp(['post', 'list', '--post_type=wp_navigation', '--post_status=publish', '--fields=ID,post_date', '--format=json']) || '[]');
  menus.sort((a, b) => (a.post_date === b.post_date ? Number(b.ID) - Number(a.ID) : (a.post_date < b.post_date ? 1 : -1)));
  if (!menus.length) throw new Error('no published Navigation menu');
  const id = String(menus[0].ID);
  // WP-CLI prints the field with a newline after it, which is not part of the post.
  const before = wp(['post', 'get', id, '--field=post_content']).replace(/\n$/, '');
  const out = addCreationsLink(before);
  console.log(`menu ${id}: ${out.note}`);
  if (!out.changed) return;
  if (!args.write) {
    console.log('\n--- after (not written; add --write) ---\n' + out.markup);
    return;
  }
  wp(['post', 'update', id, '-'], out.markup);
  const after = wp(['post', 'get', id, '--field=post_content']).replace(/\n$/, '');
  if (after !== out.markup) throw new Error(`menu ${id} reads back different from what was written: check it in Minn Admin`);
  console.log(`menu ${id} written and read back`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    main();
  } catch (err) {
    console.error(`add-creations-link: ${err.message}`);
    process.exit(1);
  }
}
