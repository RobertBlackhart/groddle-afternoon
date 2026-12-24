/**
 * Quiet, deduplicated client-side save error reporter (#1792 follow-up).
 *
 * Posts technical diagnostics (kind, HTTP status, code, message, save byte size,
 * version, build, street/device) to POST /groddle/v1/save-errors so save failures
 * surface immediately in /console/server/ and /groddle-check.
 *
 * Never throws, never blocks gameplay, never includes save contents or chat.
 */

const DEDUPE_MS = 60_000;
const recentKeys = new Map();

/** Derive .../groddle/v1/save-errors from a .../groddle/v1/save URL, or ''. */
export function saveErrorsUrlFrom(saveUrl) {
  const raw = String(saveUrl || '');
  if (!raw) return '';
  return raw.replace(/\/save(?:\?.*)?$/, '/save-errors');
}

function shouldSend(event, now) {
  const key = `${event?.kind || ''}|${event?.status || 0}|${event?.code || ''}`;
  const last = recentKeys.get(key) || 0;
  if (now - last < DEDUPE_MS) return false;
  recentKeys.set(key, now);
  if (recentKeys.size > 64) {
    for (const [k, t] of recentKeys) {
      if (now - t >= DEDUPE_MS) recentKeys.delete(k);
    }
  }
  return true;
}

/** Reset the in-memory deduplication cache (for unit tests). */
export function resetSaveErrorDedupe() {
  recentKeys.clear();
}

/**
 * Best-effort POST to /groddle/v1/save-errors using a raw fetch function.
 * Returns true if a request was dispatched, false if skipped/deduped.
 */
export function reportSaveError({
  url,
  nonce = '',
  character = 0,
  fetch: fetchFn = globalThis.fetch?.bind(globalThis),
  event,
  now = () => Date.now(),
} = {}) {
  if (!url || typeof fetchFn !== 'function' || !event || typeof event !== 'object') return false;
  const ts = now();
  if (!shouldSend(event, ts)) return false;
  const headers = { 'Content-Type': 'application/json' };
  if (nonce) headers['X-WP-Nonce'] = String(nonce);
  const cid = Number(character);
  if (Number.isInteger(cid) && cid > 0) headers['X-Groddle-Character'] = String(cid);
  try {
    Promise.resolve(fetchFn(url, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      keepalive: true,
      headers,
      body: JSON.stringify(event),
    })).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

/** Best-effort report through a createMinnAccount() client. */
export function reportSaveErrorViaAccount(account, event, { now = () => Date.now() } = {}) {
  if (!account || typeof account.reportSaveError !== 'function' || !event || typeof event !== 'object') return false;
  if (!shouldSend(event, now())) return false;
  try {
    Promise.resolve(account.reportSaveError(event)).catch(() => {});
    return true;
  } catch {
    return false;
  }
}
