/**
 * WATER ALL BY TOUCH (#1789, Austin 2026-12-24): the bed's own Water all is reached through a thin strip
 * along the bed's front or its name (js/garden-view.js gardenHitBoxes). Under a thumb a plot takes that
 * tap and one plot gets watered. While you stand by a bed with dry plots, the on-screen controls have a
 * round Water all button beside Act, with the count of dry plots. It runs the bed's own verb (its energy, the can's wear,
 * a shared garden's rules), and is there only when the verb would work: a Watering Can in the pack and energy left.
 * A new idea, not Glitch's: Glitch had no touch controls, and its can watered one plot at a time.
 *
 * QA: canvas data waterAllButton (the count on the button, empty while it is away).
 */

/** How far past a bed's sides, and over or under its front, the feet may be (world px). */
export const WATER_ALL_SIDE = 70;
export const WATER_ALL_RISE = 90;

/**
 * PURE: the bed to offer Water all on: the nearest of `beds` ({ x, y, w } its front's middle and width,
 * with anything else the caller keeps on it) the feet (`x`, `y`) stand by; null when none is.
 */
export function bedAtHand(beds, { x, y } = {}, { side = WATER_ALL_SIDE, rise = WATER_ALL_RISE } = {}) {
  let best = null;
  let bestD = Infinity;
  for (const b of beds || []) {
    const d = Math.abs(b.x - x);
    if (!(d <= (Number(b.w) || 0) / 2 + side) || !(Math.abs(b.y - y) <= rise) || d >= bestD) continue;
    best = b;
    bestD = d;
  }
  return best;
}

/** Mounts the button into `controls` (#touch-controls). `onPress` runs a tap. Returns { el, show(count), destroy }. */
export function mountWaterAllButton(doc, { controls, icon = '', onPress = () => {}, setData = () => {} } = {}) {
  if (!doc || !controls) return null;
  const el = doc.createElement('button');
  el.type = 'button';
  el.className = 'touch-water';
  el.hidden = true;
  const img = doc.createElement('img');
  img.src = icon;
  img.alt = '';
  img.draggable = false;
  const words = doc.createElement('span');
  words.textContent = 'Water all';
  const badge = doc.createElement('b');
  el.append(img, words, badge);
  el.addEventListener('click', (e) => {
    e.preventDefault();
    onPress();
  });
  controls.append(el);
  let shown = 0;
  return {
    el,
    show(count) {
      const n = Math.max(0, Math.floor(Number(count) || 0));
      if (n === shown) return;
      shown = n;
      el.hidden = !n;
      badge.textContent = n ? String(n) : '';
      el.setAttribute('aria-label', n === 1 ? 'Water all: 1 dry plot' : `Water all: ${n} dry plots`);
      setData('waterAllButton', n ? String(n) : '');
    },
    destroy: () => el.remove(),
  };
}
