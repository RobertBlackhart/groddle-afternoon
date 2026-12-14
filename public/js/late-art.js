/**
 * #818, #819 (R46's sibling): a street's art that comes in late or fails never ends the trip.
 *
 * enterStreet awaited the shrine's sheet with nothing to catch it. A sheet with no answer in 20 s
 * fails (js/textures.js, #768), so the whole trip failed, and R46's restore put the player back on
 * the street they had left (#818: the GPS arrow walk bounced; #819: a Map teleport did the same).
 * Glitch's client drew the location and let an item's art arrive when it came (an item's view
 * loads its own swf: LocationRenderer adds the view at once). Trees, Paradise's decos and the
 * Irrigator already treat their art this way here (`loadTexture(...).catch(() => null)`; a sheet kept
 * in a module's own cache uses js/textures.js loadKeptTexture, R77, so the failure is not kept).
 *
 * - settledWithin(promise, ms): waits a short while for art that is nearly in, so a street whose art
 *   is quick is built in the same order as ever; never rejects.
 * - artWhenItArrives(load, { gone }): runs load() until it resolves, trying again after each of
 *   RETRY_WAITS_MS (js/textures.js asks for a failed picture afresh after the same waits), and stops
 *   once the street it was for is gone. Resolves load's answer, or null; never rejects.
 *
 * The street load's other waits on art already end on their own and never throw: the signpost
 * pictures (street-render.js loadSignpostTextures: 2 s), the words' font (world-text.js
 * loadWorldFont: its wait), and the two data files beside them, the deco manifest (loadDecoManifest
 * falls back to the new zone art) and the arrivals table (street-arrival.js: null).
 * tests/street-load-art-818.test.js stalls each in turn.
 */
import { RETRY_WAITS_MS } from './load-retry.js?v=477aa7a7';

/** How long a street waits for an item's art before it is shown without it (the signposts' 2 s). */
export const STREET_ART_WAIT_MS = 2_000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, Number(ms) || 0)));
}

/** True when `promise` resolves within `ms`; false when it fails or is still out. Never rejects. */
export function settledWithin(promise, ms = STREET_ART_WAIT_MS) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), Math.max(0, Number(ms) || 0));
    Promise.resolve(promise).then(() => finish(true), () => finish(false));
  });
}

/**
 * load() until it resolves, a wait of `waits[i]` after each failure, while `gone()` is false.
 * Resolves load's answer, or null once the street is gone or the tries are spent. Never rejects.
 */
export async function artWhenItArrives(load, { gone = () => false, waits = RETRY_WAITS_MS, pause = sleep, warn } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    if (gone()) return null;
    try {
      return await load();
    } catch (err) {
      warn?.(err, attempt);
      if (attempt >= waits.length) return null;
    }
    await pause(waits[attempt]);
  }
}

/**
 * R77 (#1284's siblings, lane texcache): the waits before art that failed is asked for again: the
 * picture loads' own (RETRY_WAITS_MS: 1 s, 4 s, 16 s), then a minute, then every five minutes, so a
 * file that is really missing costs a dozen requests an hour, not one a frame.
 */
export const KEPT_ART_WAITS_MS = Object.freeze([...RETRY_WAITS_MS, 60_000, 300_000]);

function laterUnref(fn, ms) {
  const t = setTimeout(fn, Math.max(0, Number(ms) || 0));
  t?.unref?.();
  return t;
}

/**
 * R77: the one cache for art a module keeps by key (a URL, a class, a look): a deco's timeline, a
 * drawn mark, a laptop's pictures. Each of these used to keep its first answer for the session, a
 * failure too (`cache.set(url, load().catch(() => null))`), so art whose first fetch failed never
 * appeared (#1284: a Patch stayed invisible). This cache never keeps a failure:
 *
 * - get(key, ...args): Promise of the art, or null when this try failed (the caller draws without
 *   it, as before). A landed answer is kept; a try in flight is shared; a failure is not kept, and the next
 *   get asks again once its wait (`waits`, the last one repeating) has passed since that failure, so
 *   a missing file is not asked for on every frame. Never rejects.
 * - whenArrives(key, fn, { alive }): fn(art) once, when the art lands (at once when it has). While
 *   someone waits, the cache asks again by itself after each wait (`waits.length` times in a row at
 *   most; a later get still asks), so a caller drawn without its art is drawn again when it comes.
 *   `alive()` false drops the wait (the sprite it would draw on is gone). Returns a cancel function.
 * - peek(key): the landed art or null. forget(key) / clear(): drop what is kept.
 *
 * `load(key, landed, ...args)` returns the art or a promise of it (args: the last get's for that
 * key); a rejection or a `failed(value)` answer (null or undefined unless given) is a failure. `landed(art)` takes art that arrives later by itself
 * (a picture's own retry, js/textures.js createKeptTextures).
 */
export function createKeptCache(load, { waits = KEPT_ART_WAITS_MS, failed = (v) => v == null, now = () => Date.now(), later = laterUnref } = {}) {
  const kept = new Map();
  const pending = new Map();
  const misses = new Map();
  const waiting = new Map();
  const askArgs = new Map();
  // clear() / forget(): a try already out then lands in nothing.
  let gen = 0;
  const waitAfter = (count) => waits[Math.min(Math.max(1, count), waits.length) - 1] ?? 0;

  const live = (key) => {
    const list = (waiting.get(key) || []).filter((w) => !w.done && w.alive() !== false);
    if (list.length) waiting.set(key, list);
    else waiting.delete(key);
    return list;
  };

  const arrive = (key, value) => {
    if (failed(value)) return;
    kept.set(key, value);
    misses.delete(key);
    askArgs.delete(key);
    for (const w of live(key)) {
      w.done = true;
      try {
        w.fn(value);
      } catch (err) {
        // One caller's broken redraw does not keep the art from the others; it still surfaces.
        queueMicrotask(() => {
          throw err;
        });
      }
    }
    waiting.delete(key);
  };

  const selfAsk = (key) => {
    const miss = misses.get(key);
    if (!miss || miss.timer || miss.count > waits.length || !live(key).length) return;
    miss.timer = later(() => {
      miss.timer = null;
      if (misses.get(key) === miss && live(key).length) get(key, ...(askArgs.get(key) || []));
    }, waitAfter(miss.count));
  };

  function get(key, ...args) {
    const mine = gen;
    if (kept.has(key)) return Promise.resolve(kept.get(key));
    if (pending.has(key)) return pending.get(key);
    if (args.length) askArgs.set(key, args);
    const was = misses.get(key);
    if (was && now() - was.at < waitAfter(was.count)) return Promise.resolve(null);
    const promise = Promise.resolve()
      .then(() => load(key, (value) => mine === gen && arrive(key, value), ...(askArgs.get(key) || [])))
      .then((value) => {
        if (failed(value)) throw new Error('kept art: no answer');
        return value;
      })
      .then(
        (value) => {
          if (pending.get(key) === promise) pending.delete(key);
          if (mine === gen) arrive(key, value);
          return value;
        },
        () => {
          if (pending.get(key) === promise) pending.delete(key);
          if (mine !== gen) return null;
          if (kept.has(key)) return kept.get(key);
          if (was?.timer) clearTimeout(was.timer);
          misses.set(key, { count: (was?.count || 0) + 1, at: now(), timer: null });
          selfAsk(key);
          return null;
        }
      );
    pending.set(key, promise);
    return promise;
  }

  function whenArrives(key, fn, { alive = () => true } = {}) {
    if (kept.has(key)) {
      fn(kept.get(key));
      return () => {};
    }
    const w = { fn, alive, done: false };
    waiting.set(key, [...live(key), w]);
    if (!pending.has(key)) selfAsk(key);
    return () => {
      w.done = true;
    };
  }

  return {
    get,
    whenArrives,
    peek: (key) => (kept.has(key) ? kept.get(key) : null),
    has: (key) => kept.has(key),
    /** QA and tests: failed tries since the art last landed. */
    misses: (key) => misses.get(key)?.count || 0,
    forget(key) {
      gen += 1;
      kept.delete(key);
      pending.delete(key);
      askArgs.delete(key);
      if (misses.get(key)?.timer) clearTimeout(misses.get(key).timer);
      misses.delete(key);
    },
    clear() {
      for (const miss of misses.values()) if (miss.timer) clearTimeout(miss.timer);
      gen += 1;
      kept.clear();
      pending.clear();
      askArgs.clear();
      misses.clear();
      waiting.clear();
    },
  };
}
