/**
 * Every name a game file uses is declared in it, imported by it, or the browser's own (2026-12-23). `node --check` says
 * nothing of a missing import: the name throws only when its line runs. game.js reported a failed save through a
 * reportPageError it never imported, so no failed save's error reached the report form (its caller is guarded), and a
 * visit through any home's front door would have thrown the same way.
 *
 * Flat per file: a name declared in one function and used in another is not seen.
 *
 * Run: node --test tests/undeclared-names.test.js
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import * as acorn from 'acorn';

const root = join(import.meta.dirname, '../public');
/** What a page or a worker has without declaring it (node's own globals cover the rest). */
const BROWSER = 'window document self localStorage sessionStorage location history screen caches CSS innerWidth innerHeight devicePixelRatio visualViewport matchMedia getComputedStyle requestAnimationFrame cancelAnimationFrame addEventListener removeEventListener confirm alert prompt createImageBitmap Image Audio Option Element HTMLElement HTMLCanvasElement Node DOMParser DOMPoint DOMMatrix Path2D ImageData OffscreenCanvas WebGL2RenderingContext FileReader XMLHttpRequest Worker WorkerGlobalScope AudioContext webkitAudioContext ResizeObserver IntersectionObserver MutationObserver CustomEvent KeyboardEvent PointerEvent MouseEvent PIXI arguments undefined'.split(' ');
const KNOWN = new Set([...Object.getOwnPropertyNames(globalThis), ...BROWSER]);

/** @returns {string[]} "name:line" of each name used and declared nowhere in the source */
function undeclared(source) {
  const ast = acorn.parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  const decl = new Set();
  const used = new Map();
  const pat = (p) => { if (!p) return; if (p.type === 'Identifier') decl.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((q) => pat(q.type === 'RestElement' ? q.argument : q.value)); else if (p.type === 'ArrayPattern') p.elements.forEach(pat); else if (p.type === 'RestElement') pat(p.argument); else if (p.type === 'AssignmentPattern') pat(p.left); };
  const walk = (n, parent, key) => {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'VariableDeclarator') pat(n.id);
    if (/Function/.test(n.type)) { if (n.id) decl.add(n.id.name); n.params.forEach(pat); }
    if (/^Class(Decl|Expr)/.test(n.type) && n.id) decl.add(n.id.name);
    if (n.type === 'CatchClause') pat(n.param);
    if (/^Import.*Specifier$/.test(n.type)) { decl.add(n.local.name); return; }
    if (n.type === 'ExportSpecifier') { return; }
    if (n.type === 'Identifier') {
      const prop = (parent.type === 'MemberExpression' && key === 'property' && !parent.computed) || (['Property','MethodDefinition','PropertyDefinition'].includes(parent.type) && key === 'key' && !parent.computed && !parent.shorthand) || /^(Labeled|Break|Continue)Statement$/.test(parent.type) || parent.type === 'MetaProperty';
      if (!prop && !used.has(n.name)) used.set(n.name, n.loc.start.line);
      return;
    }
    for (const k of Object.keys(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach((c) => walk(c, n, k)); else if (v && typeof v === 'object' && v.type) walk(v, n, k); }
  };
  walk(ast, { type: '' }, '');
  return [...used].filter(([n]) => !decl.has(n) && !KNOWN.has(n)).map(([n, line]) => `${n}:${line}`);
}

describe('names used without being declared', () => {
  it('the check sees a missing import, and no more', () => {
    assert.deepEqual(undeclared("import { a } from './a.js';\nconst f = ({ b, c: d = 1 }, ...e) => a(b, d, e, { g: 1 }.g);\nf(gone);"), ['gone:3']);
  });
  it('game.js and every js/ file have none', () => {
    const files = ['game.js', ...readdirSync(join(root, 'js'), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => join('js', f))];
    assert.ok(files.length > 300, `${files.length} files`);
    const bad = files.map((f) => [f, undeclared(readFileSync(join(root, f), 'utf8'))]).filter(([, names]) => names.length);
    assert.deepEqual(bad, []);
  });
});
