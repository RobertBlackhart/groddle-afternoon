// Lane sitecopy (2026-12-13): "Recently restored" on the home page and the restoration report led with
// commits players never see ("The zone schema takes a room's own end shade", a fix to the edge-sweep
// tool). The list reads only commits that change the game or the built site (public/).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RECENT_LOG_ARGS } from '../tools/build-restoration.mjs';

const root = join(import.meta.dirname, '..');

describe('Recently restored lists only changes players can see', () => {
  it('reads the log of public/ alone', () => {
    assert.deepEqual(RECENT_LOG_ARGS.slice(-2), ['--', 'public']);
  });

  it('every listed change touched public/', (t) => {
    let log;
    try {
      log = execFileSync('git', ['log', '-300', '--format=%x1e%s', '--name-only'], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    } catch {
      return t.skip('no git history');
    }
    const touched = new Map();
    for (const rec of log.split('\x1e').filter(Boolean)) {
      const [subject, ...paths] = rec.split('\n').filter(Boolean);
      touched.set(subject, (touched.get(subject) || false) || paths.some((p) => p.startsWith('public/')));
    }
    const data = JSON.parse(readFileSync(join(root, 'public', 'restoration', 'data.json'), 'utf8'));
    const kinds = { new: '📦 NEW', improve: '👌 IMPROVE', fix: '🐛 FIX' };
    for (const r of data.git.recent) {
      const subject = `${kinds[r.kind]}: ${r.text}`;
      if (touched.has(subject)) assert.ok(touched.get(subject), `${subject}: changes nothing under public/`);
    }
  });
});
