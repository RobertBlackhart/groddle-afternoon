/**
 * Ad blockers' generic hiding rules against every class and id the game draws.
 *
 * #155 (2026-11-27): AdGuard's Social media list hides .social-tab and .social-count on every site, and
 * the Modern Social drawer used both, so its tabs vanished. They became .sd-tab and .sd-count.
 * #1557 (2026-12-19): Brave's opt-in Social media blocker (Fanboy's Social) and Annoying distractions
 * blocker (Fanboy's Annoyances) hide ##.social-head, ##.social-tabs, ###social-view and ##.social-badge,
 * so the drawer lost its head (with its only collapse arrow), its tabs and its log. They are .sd-head,
 * .sd-tabs, #sd-view (.sd-view) and .sd-badge now (js/ui/social-drawer.js, style.css, css/classic.css).
 *
 * The first check only knew a fixed list of AdGuard social-* names, so it could not see #1557. This one
 * reads every generic hiding rule (a rule with no site, or only ~excluded sites) whose selector is one
 * class or one id, optionally with a tag (##.x, ###x, ##div.x), or one class or id attribute match
 * (##[class^="x"], ##[id*="x"]), from saved copies of the public lists below, and checks them against
 * every class and id the game draws: play/**.html, game.js, js/**, style.css, css/**, play/**.css.
 * Rules with more than one part (##.a .b, ##.a:has(...)) are not read; generic exceptions (#@#) in the
 * same list cancel a rule.
 *
 * The fixture, tests/fixtures/adblock-generic-hides.sha256.txt, holds no list text (the lists are GPL
 * or CC BY-SA): one line a rule, the first 10 hex of sha256 of its key, then the codes of the lists that
 * hold it. A key is '.name' or '#name' (a tag in front is dropped, [class="x"] and [class~="x"] are
 * '.x'), or for a part match the attribute as written: [class^="x"], [id*="x"], [class$="x"],
 * [class|="x"]. The test hashes the game's own names the same way (and each name's prefixes,
 * suffixes and inner runs for part matches) and looks them up; at 40 bits a false match is negligible.
 * The test never reaches the network. Refresh it (lists change daily; do it when a player reports something hidden, or before a release):
 *   node tests/social-adblock-classes.test.js --refresh               (fetches the LISTS urls)
 *   node tests/social-adblock-classes.test.js --refresh --from=<dir>  (reads <dir>/<CODE>.txt instead)
 * then run the test. A new hit is a class or id to rename (prefer a short neutral one, as sd-*).
 * See every hit with its file and line: node tests/social-adblock-classes.test.js --report
 * Run: node --test tests/social-adblock-classes.test.js
 */
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const FIXTURE = join(ROOT, 'tests/fixtures/adblock-generic-hides.sha256.txt');
/** The fixture's hash of a key: the first 10 hex (40 bits) of its sha256. */
export const hashKey = (key) => createHash('sha256').update(key).digest('hex').slice(0, 10);
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

/** The lists read, by code: the default and opt-in lists of uBlock Origin, AdGuard and Brave. */
export const LISTS = {
  AG2: ['AdGuard Base', 'https://filters.adtidy.org/extension/ublock/filters/2.txt'],
  AG3: ['AdGuard Tracking Protection', 'https://filters.adtidy.org/extension/ublock/filters/3.txt'],
  AG4: ['AdGuard Social Media', 'https://filters.adtidy.org/extension/ublock/filters/4.txt'],
  AG14: ['AdGuard Annoyances', 'https://filters.adtidy.org/extension/ublock/filters/14.txt'],
  EL: ['EasyList', 'https://easylist.to/easylist/easylist.txt'],
  EP: ['EasyPrivacy', 'https://easylist.to/easylist/easyprivacy.txt'],
  FS: ['Fanboy Social (Brave: Social media blocker)', 'https://easylist.to/easylist/fanboy-social.txt'],
  FA: ['Fanboy Annoyances', 'https://secure.fanboy.co.nz/fanboy-annoyance.txt'],
  FAU: ['Fanboy Annoyances, uBO (Brave: Annoying distractions blocker)', 'https://secure.fanboy.co.nz/fanboy-annoyance_ubo.txt'],
  UBO: ['uBlock filters', 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/filters.txt'],
  UBOG: ['uBlock filters, general', 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/filters-general.txt'],
  CHAT: ['Fanboy Anti-Chat (Brave: Chat app blocker)', 'https://raw.githubusercontent.com/easylist/easylist/master/fanboy-addon/fanboy_chatapps_third-party.txt'],
  NEWS: ['Fanboy Newsletter (Brave: Newsletter popup blocker)', 'https://secure.fanboy.co.nz/fanboy-newsletter.txt'],
  MOB: ['Fanboy Mobile Notifications (Brave: Mobile app promo blocker)', 'https://secure.fanboy.co.nz/fanboy-mobile-notifications.txt'],
};

// —— The lists ——

const IDENT = '-?[A-Za-z_][A-Za-z0-9_-]*';
const SIMPLE = new RegExp(`^([a-z][a-z0-9]*)?([.#])(${IDENT})$`);
const ATTR = /^([a-z][a-z0-9]*)?\[(class|id)\s*([\^*$~|]?)=\s*(["']?)([^"'\]\\]+)\4(\s+[is])?\]$/;

/** A selector's key (see the head of this file), or null when it is not a one-part class or id selector. */
export function ruleKey(sel) {
  const s = sel.trim().replace(/:remove\(\)$/, '');
  const m = s.match(SIMPLE);
  if (m) return `${m[2]}${m[3]}`;
  const a = s.match(ATTR);
  if (!a || a[6]) return null;
  if (a[3] === '' || a[3] === '~') return /\s/.test(a[5]) ? null : `${a[2] === 'class' ? '.' : '#'}${a[5]}`;
  return `[${a[2]}${a[3]}="${a[5]}"]`;
}

/** The keys of the generic one-part class and id hiding rules of one list's text, less its #@# exceptions. */
export function genericHides(text) {
  const hide = new Set();
  const allow = new Set();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line[0] === '!' || line[0] === '[') continue;
    // ##sel and #@#sel; not #?# #$# #%# (extended, CSS, scripts), ##+js(...) or ##^ (HTML filtering).
    const m = line.match(/^([^#]*)(##|#@#)(?![+^])(.+)$/);
    if (!m) continue;
    const domains = m[1].split(',').map((d) => d.trim()).filter(Boolean);
    if (!domains.every((d) => d.startsWith('~'))) continue;
    if (/:style\(/.test(m[3])) continue;
    for (const part of m[3].split(',')) {
      const sel = ruleKey(part);
      if (sel) (m[2] === '##' ? hide : allow).add(sel);
    }
  }
  for (const s of allow) hide.delete(s);
  return hide;
}

/** Rebuilds the fixture from the lists (fetched, or <from>/<CODE>.txt). */
async function refresh(from) {
  const by = new Map();
  const head = [];
  for (const [code, [name, url]] of Object.entries(LISTS)) {
    const text = from ? readFileSync(join(from, `${code}.txt`), 'utf8') : await (await fetch(url)).text();
    const version = (text.match(/^! *(?:Version|Last modified): *(.+)$/m) || [])[1]?.trim() || '';
    const hides = genericHides(text);
    head.push(`! ${code}\t${name}\t${url}\t${version}\t${hides.size}`);
    for (const s of hides) {
      const h = hashKey(s);
      by.set(h, [...(by.get(h) || []), code]);
    }
  }
  const lines = [...by].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([h, codes]) => `${h} ${codes.join(',')}`);
  writeFileSync(FIXTURE, [
    '! 40-bit sha256 hashes of the generic class and id hiding rules of public ad-blocking lists, with the codes of the lists that hold each; it holds no list text (tests/social-adblock-classes.test.js).',
    `! Refreshed ${new Date().toISOString().slice(0, 10)}. Refresh: node tests/social-adblock-classes.test.js --refresh`,
    '! code\tlist\turl\tversion\trules',
    ...head,
    ...lines,
    '',
  ].join('\n'));
  console.log(`wrote ${FIXTURE}: ${lines.length} hashes`);
}

/** The fixture: Map of key hash to the codes of the lists that hide it. */
function loadFixture() {
  const out = new Map();
  for (const line of readFileSync(FIXTURE, 'utf8').split('\n')) {
    if (!line || line[0] === '!') continue;
    const [h, codes] = line.split(' ');
    out.set(h, codes);
  }
  return out;
}

// —— What the game draws ——

function files(dir, test) {
  const out = [];
  if (!existsSync(join(ROOT, dir))) return out;
  for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) {
      if (!['assets', 'vendor'].includes(e.name)) out.push(...files(rel, test));
    } else if (test(e.name)) out.push(rel);
  }
  return out;
}

/** The game's sources: its pages, scripts and stylesheets (not the encyclopedia, world map or site pages). */
export function gameSources() {
  return [
    ...files('public/play', (n) => n.endsWith('.html') || n.endsWith('.css')),
    'public/game.js',
    ...files('public/js', (n) => n.endsWith('.js')),
    'public/style.css',
    ...files('public/css', (n) => n.endsWith('.css')),
  ];
}

const NAME = new RegExp(`^${IDENT}$`);
let linesOf = { src: null, starts: [] };
/** The 1-based line of offset i in src (the line starts of the last file are kept). */
function lineAt(src, i) {
  if (linesOf.src !== src) {
    const starts = [0];
    for (let k = src.indexOf('\n'); k !== -1; k = src.indexOf('\n', k + 1)) starts.push(k + 1);
    linesOf = { src, starts };
  }
  const { starts } = linesOf;
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= i) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

/** Whether a / at i in src opens a regular expression (not a division). */
function regexStart(src, i) {
  let j = i - 1;
  while (j >= 0 && /\s/.test(src[j])) j--;
  if (j < 0) return true;
  if (/[\w$]/.test(src[j])) {
    let w = j;
    while (w > 0 && /[\w$]/.test(src[w - 1])) w--;
    return /^(?:return|typeof|case|in|of|delete|void|throw|new|yield|await|else|do)$/.test(src.slice(w, j + 1));
  }
  return /[(,=:[!&|?{};+\-*%<>~^]/.test(src[j]);
}

/** Blanks comments (CSS and JS) and the insides of JS regular expressions to spaces, keeping offsets and strings. */
function blankComments(src, js) {
  const out = src.split('');
  let i = 0;
  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  while (i < src.length) {
    const c = src[i];
    const d = src[i + 1];
    if (c === '/' && d === '*') {
      const e = src.indexOf('*/', i + 2);
      const end = e === -1 ? src.length : e + 2;
      blank(i, end);
      i = end;
    } else if (js && c === '/' && d === '/') {
      const e = src.indexOf('\n', i);
      const end = e === -1 ? src.length : e;
      blank(i, end);
      i = end;
    } else if (c === '"' || c === "'" || (js && c === '`')) {
      i = skipString(src, i);
    } else if (js && c === '/' && regexStart(src, i)) {
      let k = i + 1;
      let cls = false;
      while (k < src.length && src[k] !== '\n') {
        if (src[k] === '\\') k++;
        else if (src[k] === '[') cls = true;
        else if (src[k] === ']') cls = false;
        else if (src[k] === '/' && !cls) break;
        k++;
      }
      blank(i + 1, k);
      i = k + 1;
    } else i++;
  }
  return out.join('');
}

/** The offset just past the string or template literal that opens at i. */
function skipString(src, i) {
  const q = src[i];
  let k = i + 1;
  while (k < src.length) {
    const c = src[k];
    if (c === '\\') k += 2;
    else if (c === q) return k + 1;
    else if (q === '`' && c === '$' && src[k + 1] === '{') k = skipCode(src, k + 2, '}') + 1;
    else if (q !== '`' && c === '\n') return k;
    else k++;
  }
  return k;
}

/** The offset of the bracket that closes code opened just before i (at depth 0, `close`). */
function skipCode(src, i, close) {
  let depth = 0;
  let k = i;
  while (k < src.length) {
    const c = src[k];
    if (c === '"' || c === "'" || c === '`') { k = skipString(src, k); continue; }
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) {
      if (depth === 0 && c === close) return k;
      depth--;
    }
    k++;
  }
  return k;
}

/**
 * The string pieces of one expression from i: each literal's static text, with whether its first and
 * last word run on into code (`'is-' + x`, `${a}-b`), which makes them part of a name, not a name.
 * Stops at a comma, ; or closing bracket at depth 0 (or, with args, at the call's closing bracket).
 */
function exprStrings(src, i, { args = false } = {}) {
  const out = [];
  let depth = 0;
  let k = i;
  const prevCode = (p) => { let j = p - 1; while (j >= 0 && /\s/.test(src[j])) j--; return src[j]; };
  const nextCode = (p) => { let j = p; while (j < src.length && /\s/.test(src[j])) j++; return src[j]; };
  while (k < src.length) {
    const c = src[k];
    if (c === '"' || c === "'" || c === '`') {
      const end = skipString(src, k);
      const joinedBefore = prevCode(k) === '+';
      const joinedAfter = nextCode(end) === '+';
      if (c === '`') {
        // Static parts between ${...}.
        let s = k + 1;
        let first = true;
        for (let j = k + 1; j < end - 1; j++) {
          if (src[j] === '\\') { j++; continue; }
          if (src[j] === '$' && src[j + 1] === '{') {
            out.push({ text: src.slice(s, j), at: s, runBefore: first ? joinedBefore : true, runAfter: true });
            j = skipCode(src, j + 2, '}');
            s = j + 1;
            first = false;
          }
        }
        out.push({ text: src.slice(s, end - 1), at: s, runBefore: first ? joinedBefore : true, runAfter: joinedAfter });
      } else out.push({ text: src.slice(k + 1, end - 1), at: k + 1, runBefore: joinedBefore, runAfter: joinedAfter });
      k = end;
      continue;
    }
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) {
      if (depth === 0) break;
      depth--;
    } else if (depth === 0 && (c === ';' || (c === ',' && !args))) break;
    k++;
  }
  return out;
}

/** The whole words of a string piece (a word that runs on into code is dropped). */
function pieceWords(p) {
  const words = [];
  const re = /\S+/g;
  let m;
  while ((m = re.exec(p.text))) {
    if (m.index === 0 && p.runBefore) continue;
    if (m.index + m[0].length === p.text.length && p.runAfter) continue;
    words.push({ word: m[0], at: p.at + m.index });
  }
  return words;
}

/** Class and id names in a selector string (`.a > #b`), skipping attribute brackets and runs into code. */
function selectorNames(p, add, src) {
  const text = p.text.replace(/\[[^\]]*\]/g, (s) => ' '.repeat(s.length));
  const re = new RegExp(`([.#])(${IDENT})`, 'g');
  let m;
  while ((m = re.exec(text))) {
    const end = m.index + m[0].length;
    if (end === text.length && p.runAfter) continue;
    if (m.index === 0 && p.runBefore) continue;
    if (/[\w-]/.test(text[m.index - 1] || '')) continue;
    add(m[1] === '.' ? 'class' : 'id', m[2], src, p.at + m.index);
  }
}

/** class="..." and id="..." in markup (a page, or markup in a string). */
function markupNames(text, at, add, src) {
  for (const m of text.matchAll(/\s(class|id)\s*=\s*(["'])([^"'<>]*?)\2/g)) {
    const kind = m[1] === 'class' ? 'class' : 'id';
    const vs = m[3];
    if (vs.includes('${')) continue;
    for (const w of vs.split(/\s+/)) if (NAME.test(w)) add(kind, w, src, at + m.index);
  }
}

/** Class and id names a stylesheet selects. */
function cssNames(css, at, add, src) {
  const text = blankComments(css, false);
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'") { i = skipString(text, i) - 1; continue; }
    if (c === '{') {
      const prelude = text.slice(start, i);
      if (!/^\s*@/.test(prelude)) selectorNames({ text: prelude, at: at + start }, add, src);
      start = i + 1;
    } else if (c === '}' || c === ';') start = i + 1;
  }
}

const TAGS = 'a|abbr|article|aside|b|button|canvas|caption|code|dd|details|dialog|div|dl|dt|em|fieldset|figcaption|figure|footer|form|h1|h2|h3|h4|h5|h6|header|hr|i|img|input|kbd|label|legend|li|main|mark|meter|nav|ol|optgroup|option|output|p|picture|pre|progress|s|section|select|small|span|strong|sub|summary|sup|svg|table|tbody|td|textarea|tfoot|th|thead|time|tr|u|ul|video';

const KEEP = new RegExp(`^(['"])(?:class|id|${TAGS})\\1$`);

/** Class and id names a script draws or looks for. */
function jsNames(js, add, src) {
  const text = blankComments(js, true);
  // The code alone, for finding where names go: string insides blanked, but for 'class', 'id' and tags.
  const code = text.split('');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c !== '"' && c !== "'" && c !== '`') continue;
    const end = skipString(text, i);
    if (!KEEP.test(text.slice(i, end))) for (let k = i + 1; k < end - 1; k++) if (code[k] !== '\n') code[k] = ' ';
    i = end - 1;
  }
  const codeText = code.join('');
  const classExpr = (i, opts) => { for (const p of exprStrings(text, i, opts)) for (const w of pieceWords(p)) if (NAME.test(w.word)) add('class', w.word, src, w.at); };
  const idExpr = (i, opts) => { for (const p of exprStrings(text, i, opts)) for (const w of pieceWords(p)) if (NAME.test(w.word)) add('id', w.word, src, w.at); };
  // class: 'a b', className = 'a', className: 'a', className += ' a', setAttribute('class', 'a')
  for (const m of codeText.matchAll(/(?:\bclass|\bclassName|['"]class['"])\s*(?::|\+?=(?!=))\s*|setAttribute\(\s*['"]class['"]\s*,\s*/g)) classExpr(m.index + m[0].length);
  // classList.add('a', 'b'), .remove, .toggle, .contains, .replace
  for (const m of codeText.matchAll(/classList\.(?:add|remove|toggle|contains|replace)\(\s*/g)) classExpr(m.index + m[0].length, { args: true });
  // el('div', 'a b') and el(doc, 'div', 'a b'): a helper whose first argument is a tag and second a class string.
  for (const m of codeText.matchAll(new RegExp(`\\b\\w+\\(\\s*(?:\\w+\\s*,\\s*)?['"](?:${TAGS})['"]\\s*,\\s*(?=['"\`])`, 'g'))) classExpr(m.index + m[0].length);
  // el('div', { id: 'x', ... }): an id in a tag helper's attributes.
  for (const m of codeText.matchAll(new RegExp(`\\b\\w+\\(\\s*(?:\\w+\\s*,\\s*)?['"](?:${TAGS})['"]\\s*,\\s*\\{`, 'g'))) {
    const open = m.index + m[0].length;
    const close = skipCode(text, open, '}');
    const obj = text.slice(open, close);
    for (const k of obj.matchAll(/(?:^|[{,\s])(?:id|['"]id['"])\s*:\s*/g)) idExpr(open + k.index + k[0].length);
  }
  // x.id = 'a', getElementById('a'), setAttribute('id', 'a')
  for (const m of codeText.matchAll(/\.id\s*=(?!=)\s*|getElementById\(\s*|setAttribute\(\s*['"]id['"]\s*,\s*/g)) idExpr(m.index + m[0].length);
  // querySelector('.a #b'), querySelectorAll, closest, matches
  for (const m of codeText.matchAll(/\b(?:querySelector(?:All)?|closest|matches)\(\s*/g)) {
    for (const p of exprStrings(text, m.index + m[0].length, { args: true })) selectorNames(p, add, src);
  }
  // Markup and CSS inside strings: class="a" id="b", and `.a { ... }`.
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c !== '"' && c !== "'" && c !== '`') continue;
    const end = skipString(text, i);
    const body = text.slice(i + 1, end - 1);
    if (/\s(?:class|id)\s*=\s*["']/.test(body)) markupNames(body, i + 1, add, src);
    if (c === '`' && /[.#][\w-]+[^{}]*\{[^{}]*:[^{}]*\}/.test(body)) cssNames(body.replace(/\$\{[^}]*\}/g, (s) => ' '.repeat(s.length)), i + 1, add, src);
    i = end - 1;
  }
}

/** Every class and id the game draws: Map of 'class name' / 'id name' to its places (file:line). */
export function gameNames() {
  const found = new Map();
  const cache = new Map();
  const readCached = (f) => { if (!cache.has(f)) cache.set(f, read(f)); return cache.get(f); };
  const addCached = (kind, name, file, at) => {
    const key = `${kind} ${name}`;
    if (!found.has(key)) found.set(key, new Set());
    found.get(key).add(`${file.replace(/^public\//, '')}:${lineAt(readCached(file), at)}`);
  };
  for (const f of gameSources()) {
    const src = readCached(f);
    if (f.endsWith('.css')) cssNames(src, 0, addCached, f);
    else if (f.endsWith('.html')) {
      markupNames(src, 0, addCached, f);
      for (const m of src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) cssNames(m[1], m.index + m[0].indexOf(m[1]), addCached, f);
      for (const m of src.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) jsNames(m[1], (k, n, s, at) => addCached(k, n, s, m.index + m[0].indexOf(m[1]) + at), f);
    } else jsNames(src, addCached, f);
  }
  return found;
}

/** Every key a rule could have that hides an element with this class or id. */
export function nameKeys(kind, name) {
  const attr = kind === 'class' ? 'class' : 'id';
  const keys = [`${kind === 'class' ? '.' : '#'}${name}`];
  for (let i = 0; i < name.length; i++) {
    keys.push(`[${attr}^="${name.slice(0, i + 1)}"]`, `[${attr}$="${name.slice(i)}"]`);
    for (let j = i + 1; j <= name.length; j++) keys.push(`[${attr}*="${name.slice(i, j)}"]`);
    if (name[i] === '-' && i > 0) keys.push(`[${attr}|="${name.slice(0, i)}"]`);
  }
  keys.push(`[${attr}|="${name}"]`);
  return keys;
}

/** Every hit: { key: 'class x', rule (the matching key, made from the game's name), lists, places }. */
export function hits(fixture = loadFixture(), names = gameNames()) {
  const out = [];
  for (const [key, places] of names) {
    const [kind, name] = key.split(' ');
    for (const rule of nameKeys(kind, name)) {
      const lists = fixture.get(hashKey(rule));
      if (lists) out.push({ key, rule, lists, places: [...places] });
    }
  }
  return out.sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
}

/**
 * Known hits waiting on a rename ('class x' / 'id x'), if a refresh finds some that cannot be fixed at
 * once. None on 2026-12-19. When one is renamed take it out (the test fails while a listed name no
 * longer hits, so this only shrinks).
 */
const PENDING = new Set([]);

if (process.argv.includes('--refresh')) {
  const from = process.argv.find((a) => a.startsWith('--from='))?.slice(7);
  await refresh(from);
}
if (process.argv.includes('--report')) {
  for (const h of hits()) console.log(`${h.key}\t${h.rule}\t${h.lists}\t${h.places.join(' ')}`);
}

describe('#155 #1557: no class or id the game draws is one an ad-blocking list hides on every site', () => {
  it('the fixture holds hashed rules of every list, and no list text', () => {
    const text = readFileSync(FIXTURE, 'utf8');
    for (const code of Object.keys(LISTS)) assert.match(text, new RegExp(`^! ${code}\\t`, 'm'), code);
    const f = loadFixture();
    assert.ok(f.size > 10000, `${f.size} hashes`);
    for (const line of text.split('\n')) if (line && line[0] !== '!') assert.match(line, /^[0-9a-f]{10} [A-Z0-9]+(,[A-Z0-9]+)*$/);
    // The four names of #1557 and the one of #155 the lists still have.
    for (const s of ['.social-head', '.social-tabs', '#social-view', '.social-badge', '.social-tab']) assert.ok(f.has(hashKey(s)), s);
  });

  it('the parser reads generic hides and exceptions, and skips site rules', () => {
    const h = genericHides([
      '! comment', '##.a', '###b', '~x.com##.c', 'x.com##.d', 'x.com,~y.com##.e', '##div.f', '##.g .h', '##.i:has(p)',
      '##[class^="j-"]', '##.k:remove()', '##.l:style(color: red)', '#?#.m', '##+js(n)', '##.o', '#@#.o', '##.p, .q',
    ].join('\n'));
    assert.deepEqual([...h].sort(), ['#b', '.a', '.c', '.f', '.k', '.p', '.q', '[class^="j-"]']);
  });

  it('a name hits a part rule through its prefixes, suffixes and inner runs', () => {
    const f = new Map(['[class^="ad-"]', '[id$="-promo"]', '[class*="sponsor"]', '[class|="share"]'].map((k) => [hashKey(k), 'T']));
    const one = (kind, name) => hits(f, new Map([[`${kind} ${name}`, new Set(['x:1'])]])).map((h) => h.rule);
    assert.deepEqual(one('class', 'ad-slot'), ['[class^="ad-"]']);
    assert.deepEqual(one('id', 'shop-promo'), ['[id$="-promo"]']);
    assert.deepEqual(one('class', 'big-sponsored-box'), ['[class*="sponsor"]']);
    assert.deepEqual(one('class', 'share-row'), ['[class|="share"]']);
    assert.deepEqual(one('class', 'lead-ad-slot'), []);
    assert.deepEqual(one('id', 'ad-slot'), []);
  });

  it('the scan finds the drawer\'s names, built and styled', () => {
    const names = gameNames();
    for (const k of ['class sd-head', 'class sd-tabs', 'id sd-view', 'class sd-badge', 'class sd-tab', 'class social-drawer', 'id local-chat-dock']) assert.ok(names.has(k), k);
    assert.ok(names.size > 2000, `${names.size} names`);
  });

  it('no hits but the known ones', () => {
    const fresh = hits().filter((h) => !PENDING.has(h.key)).map((h) => `${h.key} (${h.rule} in ${h.lists}): ${h.places.slice(0, 3).join(', ')}`);
    assert.deepEqual(fresh, []);
  });

  it('every known hit still hits (take renamed ones out of PENDING)', () => {
    const now = new Set(hits().map((h) => h.key));
    assert.deepEqual([...PENDING].filter((k) => !now.has(k)), []);
  });

  it('the tab row\'s buttons are .sd-tab and an Activity line\'s count .sd-count, styled in Modern and Classic', () => {
    const js = read('public/js/ui/social-drawer.js');
    assert.match(js, /class: `\$\{chats \? 'sd-tab is-chats' : 'sd-tab'\}\$\{muted \? ' is-muted' : ''\}`/);
    assert.match(js, /el\('span', \{ class: 'sd-count' \}/);
    assert.match(read('public/style.css'), /\.social-drawer \.sd-tab \{/);
    assert.match(read('public/style.css'), /\n\.sd-count \{/);
    assert.match(read('public/css/classic.css'), /\.social-drawer \.sd-tab \{/);
    assert.match(read('public/css/classic.css'), /\.social-drawer \.sd-count \{/);
  });
});
