#!/usr/bin/env node
/**
 * Puts what players make in the header menu (Austin 2026-12-22: "When we do cut the release we should add a
 * new menu item for "Community Creations" to the multiplayer dropdown [...] Maybe put the Map maker and
 * Clothing maker under that?"): in the Multiplayer submenu, Community Creations (/creations/) with Map maker
 * and Clothing maker under it, the third level the site draws indented (SiteNav::panel, apply.mjs, as
 * Restoration's). It stands where the Map maker link stood, or after Community boards; the old Map maker link
 * moves in. A release step, run after groddle_clothes_enabled is on: until then /creations/ is not there.
 *
 * It changes only those links, keeping every other byte of the menu, and it is idempotent. A menu of any
 * other shape is refused and nothing is written.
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

export const CREATIONS = { label: 'Community Creations', url: '/creations/' };
export const MAKERS = [{ label: 'Map maker', url: '/map-maker/' }, { label: 'Clothing maker', url: '/clothing-maker/' }];

const LINK = 'core/navigation-link';
const SUBMENU = 'core/navigation-submenu';
const urlOf = (n) => String(n.attrs.url || '').replace(/\/?$/, '/');
const attrs = ({ label, url }) => JSON.stringify({ label, url, kind: 'custom' });
const group = () => `<!-- wp:navigation-submenu ${attrs(CREATIONS)} -->\n${MAKERS.map((m) => `<!-- wp:navigation-link ${attrs(m)} /-->`).join('\n\n')}\n<!-- /wp:navigation-submenu -->`;

/** The menu with the change made: { markup, changed, note }. Throws (writing nothing) when the menu is not the shape it expects. */
export function addCreationsLink(markup) {
  markup = String(markup);
  // The Clothing maker's first address (it moved 2026-12-23).
  const moved = markup.replace(/"url":"\/clothing-sandbox\/?"/g, `"url":"${MAKERS[1].url}"`);
  if (moved !== markup) {
    const out = addCreationsLink(moved);
    return { markup: out.markup, changed: true, note: `${out.changed ? `${out.note}; ` : ''}the Clothing maker's link goes to ${MAKERS[1].url}` };
  }
  const all = blocks(markup);
  const walk = (list) => list.flatMap((n) => [n, ...walk(n.inner)]);
  const ours = [CREATIONS.url, ...MAKERS.map((m) => m.url)];
  const multi = all.filter((n) => n.name === SUBMENU && n.attrs.label === 'Multiplayer');
  if (multi.length !== 1) throw new Error(`expected one top-level Multiplayer submenu, found ${multi.length}`);
  const inner = multi[0].inner;
  const done = inner.find((n) => n.name === SUBMENU && urlOf(n) === CREATIONS.url);
  const found = walk(all).filter((n) => (n.name === LINK || n.name === SUBMENU) && ours.includes(urlOf(n)));
  if (done && found.length === ours.length && MAKERS.every((m) => done.inner.some((n) => urlOf(n) === m.url))) return { markup, changed: false, note: 'the menu already has Community Creations under Multiplayer' };
  if (done || found.some((n) => !(n.name === LINK && inner.includes(n)))) throw new Error('the menu already links to these pages somewhere else: change it in Minn Admin');
  const boards = inner.find((n) => n.name === LINK && urlOf(n) === '/chat/');
  if (!found.length && !boards) throw new Error('the Multiplayer submenu has no Map maker or Community boards link to stand by');
  let out = markup;
  if (!found.length) out = `${markup.slice(0, boards.end)}\n\n${group()}${markup.slice(boards.end)}`;
  else {
    // The first of the old links gives its place; any other goes, with the blank line before it.
    const [first, ...rest] = [...found].sort((a, b) => a.start - b.start);
    for (const n of rest.reverse()) out = out.slice(0, n.start).replace(/\n+$/, '') + out.slice(n.end);
    out = out.slice(0, first.start) + group() + out.slice(first.end);
  }
  return { markup: out, changed: true, note: `added Community Creations under Multiplayer, with ${MAKERS.map((m) => m.label).join(' and ')} in it` };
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
