/**
 * The loading screen, Watch it grow (Austin 2026-12-23). Ours: Glitch's was a globe with an empty sky.
 * The page (play/index.html #boot-loader) draws the logo's hill, path and sun or moon at once; this adds
 * what is alive on it: one of Tiny Speck's six trees (CC0), a different kind each day, which grows a size
 * at a time through its ten real sizes as the start goes (js/boot-progress.js names the steps),
 * butterflies by day and fireflies by night (data-boot-look on <html>). A tap shakes the tree.
 *
 * The art never holds up the game: the pictures are asked for one at a time at low priority, sizes are
 * skipped when they come in slower than the steps, and nothing waits for them. With no loader on the
 * page every call does nothing.
 */

/** The six, one a day in this order. */
export const BOOT_TREES = Object.freeze(['fruit', 'spice', 'bean', 'egg', 'bubble', 'gas']);
export const BOOT_SIZES = 10;
/** The size each step grows to (js/boot-progress.js BOOT_STEPS). The code step has three (treeSizeFor). */
const STEP_SIZE = Object.freeze({ code: 1, screen: 3, pictures: 4, sounds: 5, catalogs: 6, recipes: 7, world: 8, street: 9, look: 10 });
/** At least this long at each size, so a fast load still shows the tree growing. */
export const SIZE_MS = 120;
/** A picture slower than this: the tree jumps to the size the start has reached. */
export const SLOW_MS = 600;
/** The full-grown tree is seen this long before the game shows, and the game waits for it at most GROWN_CAP_MS. */
export const GROWN_MS = 250;
export const GROWN_CAP_MS = 600;

/** PURE: the day's tree, by the player's own calendar day. */
export function treeOfDay(date = new Date()) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return BOOT_TREES[day % BOOT_TREES.length];
}

/** PURE: the size (1 to 10) for a step; the code step, the longest, grows with the files fetched. */
export function treeSizeFor(step, files = 0) {
  if (step === 'code') return files >= 500 ? 3 : files >= 150 ? 2 : 1;
  return STEP_SIZE[step] || 1;
}

/**
 * PURE: the next size to show: one up, two when the start is well ahead (a fast load), or straight to the
 * target when pictures come in slowly. The first is always the seedling.
 */
export function nextSize(shown, target, lastMs = 0) {
  if (shown >= target) return 0;
  if (lastMs > SLOW_MS) return target;
  return shown && target - shown > 3 ? shown + 2 : shown + 1;
}

export const treePicture = (tree, size) => `assets/boot/trees/${tree}-${size}.webp`;

let scene = null;

const still = () => {
  try { return Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches); } catch { return false; }
};

/** True while pictures are worth fetching: the page is booting, or the tree was asked for full grown. */
const wanted = (doc) => Boolean(scene?.grown) || Boolean(doc.body?.classList?.contains('is-booting'));

/**
 * Puts a size up. The picture is swapped whole, in one paint, and the little pop is on the tree around it
 * (style.css boot-pop-a and -b take turns): two pictures fading over each other blinked out while the
 * game's code held the page.
 */
function show(img, size) {
  scene.tree.replaceChildren(img);
  scene.tree.classList.toggle('is-odd', !scene.tree.classList.contains('is-odd'));
  scene.tree.dataset.size = String(size);
  scene.shown = size;
  scene.shownAt = Date.now();
}

function pump(doc) {
  if (!scene || scene.busy || !wanted(doc)) return;
  const size = nextSize(scene.shown, scene.target, scene.grown ? Infinity : scene.lastMs);
  if (!size) return;
  scene.busy = true;
  const t0 = Date.now();
  const img = doc.createElement('img');
  img.alt = '';
  img.decoding = 'sync';
  img.fetchPriority = 'low';
  const next = (ok) => {
    if (ok) show(img, size);
    else scene.shown = size; // a picture that would not load is skipped
    scene.busy = false;
    if (scene.shown >= BOOT_SIZES) scene.onGrown?.();
    pump(doc);
  };
  img.src = treePicture(scene.kind, size);
  img.decode().then(() => {
    scene.lastMs = Date.now() - t0;
    setTimeout(next, Math.max(0, scene.shownAt + SIZE_MS - Date.now()), true);
  }, () => next(false));
}

/** js/boot-progress.js: the start is on this step (and has fetched this many files). */
export function growBootTree(step, files = 0, doc = globalThis.document) {
  if (!scene) return;
  scene.target = Math.max(scene.target, treeSizeFor(step, files));
  pump(doc);
}

/** The tree full grown, whatever size it had reached: the game is ready, or the screen is back up to leave (#797). */
export function showGrownTree(doc = globalThis.document) {
  if (!scene) return;
  scene.grown = true; // straight to the last size
  scene.target = BOOT_SIZES;
  pump(doc);
}

/** What flies: two butterflies in the light look, twelve fireflies in the dark one. */
function addFliers(doc, stage, dark) {
  const add = (className, vars, child) => {
    const el = doc.createElement('i');
    el.className = className;
    for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
    if (child) el.append(doc.createElement('i'));
    stage.append(el);
  };
  if (!dark) {
    add('boot-fly', { '--at': '-1s' }, true);
    add('boot-fly', { '--at': '-8.5s' }, true);
    return;
  }
  const scatter = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 12; i += 1) {
    add('boot-firefly', {
      '--x': `${(6 + scatter(i + 3) * 80).toFixed(1)}%`,
      '--y': (0.03 + scatter(i + 40) * 0.6).toFixed(2),
      '--glow': `${2.6 + (i % 4) * 0.5}s`,
      '--drift': `${6 + (i % 5)}s`,
      '--at': `${-(i * 0.7).toFixed(1)}s`,
    });
  }
}

/** Puts the living parts on the loading screen. Once; false with no loader on the page. */
export function mountBootScene(doc = globalThis.document) {
  const tree = doc?.getElementById?.('boot-tree');
  if (!tree || scene) return false;
  // QA: ?boottree=<kind> shows one of the six.
  const asked = new URLSearchParams(globalThis.location?.search || '').get('boottree');
  scene = { tree, kind: BOOT_TREES.includes(asked) ? asked : treeOfDay(), shown: 0, shownAt: 0, target: 1, lastMs: 0, busy: false, grown: false, onGrown: null };
  tree.dataset.tree = scene.kind;
  addFliers(doc, tree.parentElement, doc.documentElement.dataset.bootLook === 'dark');
  doc.getElementById('boot-loader').addEventListener('pointerdown', (e) => {
    if (e.target.closest?.('button')) return;
    tree.classList.remove('is-shaken');
    void tree.offsetWidth; // starts the shake over
    tree.classList.add('is-shaken');
  });
  tree.addEventListener('animationend', (e) => { if (e.animationName === 'boot-shake') tree.classList.remove('is-shaken'); });
  pump(doc);
  return true;
}

/**
 * game.js: the game is ready. The tree finishes growing, then the game is simply there: no fade and no
 * other transition (Austin 2026-12-23).
 */
export function endBootScene(loader) {
  if (!loader || loader.hidden) return;
  loader.classList.add('is-leaving');
  let over = false;
  const hide = () => {
    if (over) return;
    over = true;
    loader.classList.remove('is-leaving');
    // Back up again to say the game is leaving (#797), or with an error: it stays.
    if (!loader.dataset.leaving && !loader.classList.contains('is-error')) loader.hidden = true;
  };
  setTimeout(hide, GROWN_CAP_MS);
  if (!scene) {
    hide();
    return;
  }
  scene.onGrown = () => setTimeout(hide, GROWN_MS);
  if (scene.shown >= BOOT_SIZES) scene.onGrown();
  else showGrownTree(loader.ownerDocument);
}
