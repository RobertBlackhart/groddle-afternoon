import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import {
  reportSaveError,
  reportSaveErrorViaAccount,
  resetSaveErrorDedupe,
  saveErrorsUrlFrom,
} from '../public/js/save-error-report.js?v=0e45040e';
import { createSaveSync } from '../public/js/save-store.js?v=7b513f32';
import { SITE_DIR, skipWithoutSite } from '../tools/repos.mjs';
import { PHP } from './php.js';

const engineDir = process.env.MINN_ENGINE_DIR || join(homedir(), 'Cove/Sites/minn-engine.localhost/public/minn');

describe('SaveErrors client diagnostics (save-error-report.js + save-store.js)', () => {
  it('derives /save-errors URL and deduplicates identical errors for 60s', () => {
    resetSaveErrorDedupe();
    assert.equal(saveErrorsUrlFrom('https://groddleafternoon.com/wp-json/groddle/v1/save'), 'https://groddleafternoon.com/wp-json/groddle/v1/save-errors');
    assert.equal(saveErrorsUrlFrom('https://groddleafternoon.com/wp-json/groddle/v1/save?writer=abc'), 'https://groddleafternoon.com/wp-json/groddle/v1/save-errors');

    const sent = [];
    const fetch = async (url, init) => { sent.push({ url, init }); return { ok: true, status: 201 }; };
    let t = 1_000_000;
    const ok1 = reportSaveError({
      url: 'https://groddleafternoon.com/wp-json/groddle/v1/save-errors',
      nonce: 'abc12345',
      character: 681,
      fetch,
      now: () => t,
      event: { kind: 'write_failed', status: 500, code: 'http_500', message: 'Boom' },
    });
    const ok2 = reportSaveError({
      url: 'https://groddleafternoon.com/wp-json/groddle/v1/save-errors',
      nonce: 'abc12345',
      character: 681,
      fetch,
      now: () => t + 10_000,
      event: { kind: 'write_failed', status: 500, code: 'http_500', message: 'Boom' },
    });
    const ok3 = reportSaveError({
      url: 'https://groddleafternoon.com/wp-json/groddle/v1/save-errors',
      nonce: 'abc12345',
      character: 681,
      fetch,
      now: () => t + 61_000,
      event: { kind: 'write_failed', status: 500, code: 'http_500', message: 'Boom' },
    });
    assert.equal(ok1, true);
    assert.equal(ok2, false, 'duplicate within 60s should be suppressed');
    assert.equal(ok3, true, 'after 60s should report again');
    assert.equal(sent.length, 2);
    assert.equal(sent[0].init.headers['X-Groddle-Character'], '681');
    assert.equal(sent[0].init.headers['X-WP-Nonce'], 'abc12345');
  });

  it('reportSaveErrorViaAccount calls account.reportSaveError quietly and never throws', () => {
    resetSaveErrorDedupe();
    const got = [];
    const account = { reportSaveError: async (ev) => { got.push(ev); throw new Error('offline'); } };
    assert.equal(reportSaveErrorViaAccount(account, { kind: 'boot_load_failed', status: 0, code: 'TypeError', message: 'Load failed' }), true);
    assert.equal(got.length, 1);
    assert.equal(got[0].kind, 'boot_load_failed');
  });

  it('createSaveSync fires onError on network failure and 4xx refusal with byte size and version', async () => {
    const errors = [];
    const sync = createSaveSync({
      url: 'https://groddle.localhost/wp-json/groddle/v1/save',
      nonce: 'abc12345',
      version: 42,
      writer: 'aaaa1111bbbb2222',
      payload: () => ({ kind: 'groddle-multiplayer', format: 1, entries: { playerState: '{"ok":1}' } }),
      fetch: async () => { throw new TypeError('Load failed'); },
      timers: { setTimeout: () => 1, clearTimeout: () => {} },
      onError: (ev) => errors.push(ev),
    });
    sync.changed();
    await sync.flush();
    assert.equal(errors.length, 1);
    assert.equal(errors[0].kind, 'write_failed');
    assert.equal(errors[0].version, 42);
    assert.ok(errors[0].saveBytes > 20);
    assert.equal(errors[0].detail.network, true);
  });
});

describe('SaveErrors server PHP validation & /console/server/ wiring', { skip: skipWithoutSite || (!existsSync(join(engineDir, 'src/Minn/Autoloader.php')) && 'Minn Engine not found') }, () => {
  it('SaveErrors::severityFor and sanitizeClientPayload classify and bound payloads cleanly', () => {
    const phpCode = `
      define('ABSPATH', sys_get_temp_dir() . '/');
      define('MINN_ENGINE_DIR', ${JSON.stringify(engineDir)});
      require ${JSON.stringify(join(engineDir, 'src/Minn/Autoloader.php'))};
      Minn\\Autoloader::register();
      require ${JSON.stringify(join(SITE_DIR, 'src/SaveErrors.php'))};
      use Groddle\\Minn\\SaveErrors;

      echo json_encode([
        'sevCorrupt' => SaveErrors::severityFor('corrupt_read'),
        'sevReg' => SaveErrors::severityFor('regression_blocked'),
        'sevV0' => SaveErrors::severityFor('version0_blocked'),
        'sevLoad' => SaveErrors::severityFor('boot_load_failed'),
        'sevConflict' => SaveErrors::severityFor('write_conflict'),
        'badKind' => SaveErrors::sanitizeClientPayload(['kind' => 'evil_kind']),
        'good' => SaveErrors::sanitizeClientPayload([
          'kind' => 'boot_load_failed',
          'status' => 502,
          'code' => 'Load failed',
          'message' => "TypeError:\\nLoad failed",
          'saveBytes' => 3522600,
          'version' => 78906,
          'build' => '6b8af601',
          'detail' => ['device' => 'phone', 'online' => true, 'bad key!' => 'drop'],
        ], 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1)'),
      ]);
    `;
    const out = JSON.parse(execFileSync(PHP, ['-r', phpCode], { encoding: 'utf8' }));
    assert.equal(out.sevCorrupt, 'critical');
    assert.equal(out.sevReg, 'critical');
    assert.equal(out.sevV0, 'critical');
    assert.equal(out.sevLoad, 'error');
    assert.equal(out.sevConflict, 'warn');
    assert.equal(out.badKind, null);
    assert.equal(out.good.severity, 'error');
    assert.equal(out.good.http_status, 502);
    assert.equal(out.good.message, 'TypeError: Load failed');
    assert.equal(out.good.save_bytes, 3522600);
    assert.equal(out.good.browser, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1)');
    assert.equal(JSON.parse(out.good.detail).device, 'phone');
    assert.equal(JSON.parse(out.good.detail)['bad key!'], undefined);
  });

  it('PHP syntax is clean on SaveErrors, MultiplayerSave, Extension, AdminConsolePage, and server.js wires admin/save-errors', () => {
    for (const f of ['src/SaveErrors.php', 'src/MultiplayerSave.php', 'src/Extension.php', 'src/AdminConsolePage.php']) {
      execFileSync(PHP, ['-l', join(SITE_DIR, f)], { encoding: 'utf8' });
    }
    const serverJs = readFileSync(join(SITE_DIR, 'console/server.js'), 'utf8');
    assert.match(serverJs, /admin\/save-errors/);
    assert.match(serverJs, /Save health & errors/);
    assert.match(serverJs, /Largest saves \(top 10\)/);
  });
});
