/**
 * The player card as a dressing room (Modern; inventions dressing-room). Glitch's player menu
 * (PlayerInfoUI.as, PlayerStatsUI.as, PlayerInfoButtons.as) was a list: level, iMG, mood, energy and
 * currants over the buttons. Classic keeps that list (game.js renderPlayerMenu). Ours is a small room with
 * your Glitch in it, where the things around them are the buttons: a brain on the shelf (Skills), a mirror
 * with your face in it (Vanity), a wardrobe whose doors swing open (Wardrobe) and a bookcase
 * (Encyclopedia). Mood, energy and currants are on the bar right above it, so the card keeps what the bar
 * lacks: how far the next level is, and the whole name of the skill you are learning.
 *
 * Every picture is one the game already has: Tiny Speck's furniture, mirror, books, rug, wallpaper and
 * level-up badge (CC0), and our own Oak Library bookcase.
 */

const FURNITURE = 'assets/sprites/furniture/';

/** A picture set on element.style carries its cache key itself (js/data-urls.js). */
const keyedArt = (url) => (typeof globalThis.groddleDataUrl === 'function' ? globalThis.groddleDataUrl(url) : url);

export const ROOM_ART = Object.freeze({
  brain: 'assets/imagination/cards/art_brain.svg',
  shelf: `${FURNITURE}furniture_shelf@3x.webp`,
  mirror: 'assets/sprites/icons/artifact_mirror_with_scribbles@3x.webp',
  wardrobe: `${FURNITURE}bag_cabinet_nice_3_4@3x.webp`,
  /** What hangs inside: the avatar's own garments, cut out by tools/dressing-room/build.mjs. */
  closet: ['rain_coat', 'polkadot_dress', 'top_hat', 'rain_boots'].map((n) => `assets/ui/dressing-room/${n}.webp`),
  bookcase: `${FURNITURE}upgrades/furniture_bookcase/9101@3x.webp`,
  books: ['burgundy', 'teal', 'ochre', 'forest', 'plum', 'cream'].map((c) => `assets/sprites/books/book-${c}@3x.webp`),
  rug: `${FURNITURE}upgrades/furniture_rug/133@3x.webp`,
  badge: 'assets/ui/levelup/badge.webp',
});

/** The things in the room, in the order the keyboard walks them (the player menu's own order). */
export const ROOM_THINGS = Object.freeze(['skills', 'vanity', 'wardrobe', 'encyclopedia']);

const count = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
const share = (n) => Math.max(0, Math.min(1, Number(n) || 0));

/**
 * PURE: the words and shares the card shows.
 * @param {{ level: number, remaining: number, progress: number, atCap: boolean }} info levelInfoForXp
 * @param {{ name: string, left: string, progress: number } | null} study the skill being learned
 */
export function roomModel(info, study = null) {
  return {
    level: info.level,
    levelLine: `Level ${info.level}`,
    toNext: info.atCap ? '' : `${count(info.remaining)} iMG`,
    nextLine: info.atCap ? '' : ` to level ${info.level + 1}`,
    progress: info.atCap ? 1 : share(info.progress),
    study: study?.name ? { name: study.name, left: study.left || '', progress: share(study.progress) } : null,
    skillsTip: study?.name ? `Skills. Learning ${study.name}${study.left ? `, ${study.left} left` : ''}` : 'Skills',
  };
}

/**
 * Draws the room into the player menu. `labels` are the four buttons' words and `go` what each does;
 * returns { canvas, setFace(url) }: the canvas your Glitch is painted on, and the mirror's picture.
 */
export function renderDressingRoom(menu, { info, study = null, labels, go }) {
  const doc = menu.ownerDocument;
  const m = roomModel(info, study);
  const el = (tag, cls, ...kids) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    n.append(...kids);
    return n;
  };
  const pic = (src, cls) => {
    const img = el('img', cls);
    img.src = src;
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    return img;
  };

  const face = el('span', 'dr-face');
  const books = el('span', 'dr-books', ...ROOM_ART.books.map((src) => pic(src)));
  const door = (side) => {
    const d = el('span', `dr-door dr-door-${side}`);
    d.append(pic(ROOM_ART.wardrobe));
    return d;
  };
  const art = {
    skills: () => [el('span', 'dr-brain', pic(ROOM_ART.brain)), pic(ROOM_ART.shelf, 'dr-shelf')],
    vanity: () => [pic(ROOM_ART.mirror, 'dr-frame'), el('span', 'dr-glass', face)],
    wardrobe: () => [
      pic(ROOM_ART.wardrobe, 'dr-frame'),
      el('span', 'dr-closet', ...ROOM_ART.closet.map((src) => pic(src))),
      door('left'), door('right'),
    ],
    encyclopedia: () => [pic(ROOM_ART.bookcase, 'dr-frame'), books],
  };
  const things = ROOM_THINGS.map((id) => {
    const btn = el('button', `dr-thing dr-${id}`);
    btn.type = 'button';
    btn.dataset.roomThing = id;
    const pics = el('span', 'dr-art', ...art[id]());
    pics.setAttribute('aria-hidden', 'true');
    btn.append(pics, el('span', 'dr-tag', labels[id]));
    if (id === 'skills') {
      btn.setAttribute('aria-label', m.skillsTip);
      if (m.study) {
        btn.classList.add('is-learning');
        btn.style.setProperty('--dr-learned', String(m.study.progress));
      }
    }
    btn.addEventListener('click', () => go[id]());
    return btn;
  });

  const canvas = el('canvas', 'dr-you');
  canvas.setAttribute('aria-hidden', 'true');
  const badge = el('span', 'dr-badge', pic(ROOM_ART.badge), el('b', '', String(m.level)));
  badge.setAttribute('aria-hidden', 'true');
  const room = el('div', 'dr-room', el('span', 'dr-floor'), pic(ROOM_ART.rug, 'dr-rug'), badge, ...things, canvas);

  const bar = (value, cls) => {
    const b = el('span', `dr-bar ${cls}`, el('i'));
    b.style.setProperty('--dr-share', String(value));
    b.setAttribute('aria-hidden', 'true');
    return b;
  };
  const foot = el('div', 'dr-foot');
  const levelRow = el('p', 'dr-row', el('b', '', m.levelLine));
  if (m.toNext) levelRow.append(el('span', '', el('b', '', m.toNext), m.nextLine));
  foot.append(levelRow, bar(m.progress, 'dr-bar-level'));
  if (m.study) {
    foot.append(el('p', 'dr-row dr-study', el('span', 'dr-study-name', 'Learning ', el('b', '', m.study.name)), el('span', 'dr-study-left', m.study.left)));
  }
  menu.replaceChildren(room, foot);
  menu.classList.add('is-room');

  return {
    canvas,
    setFace(url) {
      if (url) face.style.backgroundImage = `url("${keyedArt(url)}")`;
    },
  };
}
