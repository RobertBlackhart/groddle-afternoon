/**
 * I345: the Finder in the game (the rules are js/item-finder.js, the window js/ui/finder-window.js).
 *
 * Shift+F, backquote and the pack's magnifier open it in Modern. Classic keeps Glitch's Inventory Search in
 * the pack row, and so does Decoration Mode, whose Pack tab filters the pack in its dock.
 *
 * What you keep comes from the save already on the page (the pack's layout; homes-feature homeFinderRooms):
 * no request, and nothing to a server. Picking a place:
 * - on you: its bag opens and the stack's menu comes up, as the pack search's pick does (game.js).
 * - in the room you stand in: the piece glows and opens, the stack lit (home-storage-feature).
 * - anywhere else at home: a card with the trip there (the same trips, checks and refusals as /house, /tower
 *   and the Home window's places) and, with Eyeballery, Look inside: a window to read, nothing comes out of it.
 *   Arriving within a couple of minutes, the piece you were after glows and opens.
 *
 * #1529: the furniture standing in your rooms and the things set down on their shelves, tables and floors come
 * too (`home`), for the window's folded "In your home" group: read from the save's rooms and its own stacks
 * (js/ground-stacks.js ownGroundRows), never the shared stacks online, which the server keeps.
 *
 * QA: &homedemo=interior&homefloordemo=built&finderdemo=1 (a stocked house; =look with Eyeballery; homes-feature).
 * QA (solo, or a local host): window.groddleItemFinder: state(), open(), type(text), data(),
 * redrawRoom(), enter(tsid), learn() (Eyeballery).
 */

import { exposeQA } from '../qa-gate.js?v=f4e2cd82';
import { createFinderWindow } from '../ui/finder-window.js?v=34f8ad28';
import { ownGroundRows } from '../ground-stacks.js?v=22792362';
import { FINDER_LOOK_SKILL, FINDER_TEXT as T, finderCanLook, finderGoLabel, finderHitName, finderSlotNow, finderWhere } from '../item-finder.js?v=fce117ad';

export const ITEM_FINDER_ID = 'item-finder';
/** How long after setting off the piece you were after still opens as you reach it. */
const ARRIVE_MS = 120000;
/** Let the room settle (its loading card goes) before the piece opens. */
const SETTLE_MS = 700;

let dialog = null;
/** The piece you set off for: { zone, floor, uid, cls, slot, until, hereAt }, or null. */
let bound = null;

const isClassic = () => globalThis.document?.documentElement?.dataset?.ui === 'classic';
const docked = () => Boolean(globalThis.document?.getElementById?.('pack-bar')?.dataset?.hbDock);

/** Everything you keep, as js/item-finder.js places and stacks. */
export function finderData(engine) {
  const places = [];
  const stacks = [];
  const pack = engine.packFinderEntries?.() || { stacks: [], bags: [], rock: [] };
  places.push({ key: 'pack', zone: 'you', floor: 0, order: 0, label: T.yourPack, kind: 'pack', icon: '', here: true });
  pack.bags.forEach((b, i) => places.push({ key: `bag:${b.bag.key}`, zone: 'you', floor: 0, order: i + 1, label: b.bag.label, kind: 'bag', icon: b.icon, used: b.bag.used, capacity: b.bag.capacity, here: true, ref: b }));
  for (const s of pack.stacks) stacks.push({ cls: s.classTsid, label: s.label, count: s.count, icon: s.icon, place: s.container === 'pack' ? 'pack' : `bag:${s.container}`, slot: s.index });
  if (pack.rock.length) {
    places.push({ key: 'rock', zone: 'you', floor: 0, order: 99, label: T.rock, kind: 'rock', icon: pack.rockIcon || '', here: true });
    for (const s of pack.rock) stacks.push({ cls: s.classTsid, label: s.label, count: s.count, icon: s.icon, place: 'rock', slot: -1 });
  }
  const home = engine.query?.('homeFinderRooms', engine);
  if (!home) return { places, stacks, home: [] };
  const things = [];
  for (const room of home.rooms) {
    const pieces = engine.query?.('storageFinderPieces', room.decor.placed, engine) || [];
    things.push(...homeThings(engine, room, new Set(pieces.map((p) => p.uid))));
    pieces.forEach((p, i) => {
      const key = `${room.zone}:${room.floor}:${p.uid}`;
      places.push({ key, zone: room.zone, floor: room.floor, floorLabel: room.label, here: room.here, order: i, label: p.label, alias: p.alias, kind: p.kind, icon: p.icon, used: p.used, capacity: p.capacity, holds: p.holds, uid: p.uid, x: p.x });
      for (const s of p.stacks) stacks.push({ ...s, place: key });
    });
  }
  const stored = engine.query?.('storageFinderFurniture', home.storage, engine) || [];
  if (stored.length) {
    places.push({ key: 'store', zone: 'house', floor: 0, order: 999, label: T.furnitureStore, kind: 'store', icon: '', here: false });
    for (const s of stored) stacks.push({ ...s, place: 'store', slot: -1 });
  }
  return { places, stacks, home: named(engine, things) };
}

/** #1529: the save's own stacks of a room are kept under its place key (homes-feature dropTsid, towerDropTsid). */
export function homeRoomKey(room) {
  const floor = Math.max(0, Math.floor(Number(room?.floor) || 0));
  if (room?.zone === 'house') return floor ? `RH_HOME_FLOOR_${floor}` : 'RH_HOME_INT';
  if (room?.zone === 'tower') return `RH_HOME_TOWER_${floor}`;
  if (room?.zone === 'apartment') return 'RH_HOME_APT';
  if (room?.zone === 'treehouse') return 'RH_HOME_TREE';
  return '';
}

/**
 * #1529: a room's furniture (but the storage pieces, which are places already: `storage` their uids) and the
 * save's own stacks set down in it, as home things without their words yet (named() adds them).
 */
function homeThings(engine, room, storage) {
  const at = { zone: room.zone, floor: room.floor, floorLabel: room.label, here: room.here };
  const out = [];
  for (const row of Array.isArray(room.decor?.placed) ? room.decor.placed : []) {
    if (row?.classTsid && !storage.has(row.id)) out.push({ ...at, cls: String(row.classTsid), count: 1, kind: 'piece' });
  }
  const key = homeRoomKey(room);
  for (const row of key ? ownGroundRows(engine, key) : []) {
    const count = Math.floor(Number(row?.count) || 0);
    if (row?.classTsid && count > 0) out.push({ ...at, cls: String(row.classTsid), count, kind: 'stack' });
  }
  return out;
}

/** Each home thing's name and picture, asked once for every class (home-storage-feature's words for a piece in storage). */
function named(engine, things) {
  if (!things.length) return things;
  const ask = Object.fromEntries(things.map((t) => [t.cls, 1]));
  const words = new Map((engine.query?.('storageFinderFurniture', ask, engine) || []).map((w) => [w.cls, w]));
  return things.map((t) => ({ ...t, label: words.get(t.cls)?.label || t.cls, icon: words.get(t.cls)?.icon || '' }));
}

/** The row of a place as it is now (the room may have been rearranged since the search), with its room. */
function pieceNow(engine, place) {
  const room = (engine.query?.('homeFinderRooms', engine)?.rooms || []).find((r) => r.zone === place.zone && r.floor === place.floor);
  const row = room?.decor?.placed?.find((p) => p.id === place.uid);
  return row ? { room, row } : null;
}

function showHere(engine, place, cls, slot) {
  const now = pieceNow(engine, place);
  if (!now) return false;
  return engine.query?.('storageFinderShow', place.uid, { slot: finderSlotNow(now.row.contents, cls, slot) }, engine) === true;
}

async function setOff(engine, place, cls, slot) {
  // Asked for every trip: a floor change inside the house, and the apartment's and treehouse's, do not ask it themselves.
  const refused = engine.query?.('homeTripRefusal', engine);
  if (refused) {
    engine.toast?.(refused, 3200);
    engine.setData?.('finderTrip', `refused:${place.key}`);
    return;
  }
  bound = { zone: place.zone, floor: place.floor, uid: place.uid, cls, slot, until: Date.now() + ARRIVE_MS, hereAt: 0 };
  let went = false;
  try {
    went = await engine.query?.('homeFinderGo', { zone: place.zone, floor: place.floor, x: place.x }, engine);
  } catch (err) {
    console.warn('[finder] trip', err?.message || err);
  }
  if (went !== true) bound = null;
  engine.setData?.('finderTrip', `${went === true ? 'went' : 'stayed'}:${place.key}`);
}

function pick(engine, { item = null, hit = null, place }, { keys }) {
  const cls = item?.cls || '';
  const slot = hit?.slot ?? -1;
  bound = null;
  engine.setData?.('finderPicked', `${cls}@${place.key}`);
  if (place.zone === 'you') {
    if (place.kind === 'rock') engine.pickPackRock?.({ keys });
    else if (place.kind === 'bag' && !item) engine.pickPackStack?.({ classTsid: place.ref.classTsid, container: 'pack', index: place.ref.index, bagKey: place.ref.bag.key, openBag: true }, { keys });
    else engine.pickPackStack?.({ classTsid: cls, container: place.kind === 'bag' ? place.key.slice(4) : 'pack', index: slot, bagKey: '' }, { keys });
    return;
  }
  const inHouse = engine.homeContext?.()?.inHome === true && engine.homeContext?.()?.room === 'interior';
  if (place.kind === 'store') {
    if (inHouse) return engine.toast?.(T.furnitureHere, 4000);
    return dialog.showWay({ icon: item.icon, title: `${item.label} x${hit.count.toLocaleString('en-US')}`, where: T.furnitureStore, note: T.furnitureUse, go: { label: T.go.house, run: () => setOff(engine, place, '', -1) } });
  }
  if (place.here && showHere(engine, place, cls, slot)) return;
  const canLook = finderCanLook(engine.learnedSkills);
  // A trip the site has not named yet (online, your apartment before its lot is known) is not offered.
  const reach = place.zone === 'apartment' ? engine.query?.('apartmentShortcut', engine) : place.zone === 'treehouse' ? engine.query?.('treehouseShortcut', engine) : true;
  dialog.showWay({
    icon: place.icon,
    title: item ? `${item.label} x${hit.count.toLocaleString('en-US')}` : place.label,
    where: item ? `${finderHitName(hit)} · ${finderWhere(place)}` : finderWhere(place),
    note: [reach ? '' : T.noWay, canLook ? '' : T.lookSkill].filter(Boolean).join(' '),
    go: reach ? { label: finderGoLabel(place, { inHouse }), run: () => setOff(engine, place, cls, slot) } : null,
    look: canLook ? () => {
      const now = pieceNow(engine, place);
      if (now) engine.query?.('storageFinderLook', now.row, { slot: finderSlotNow(now.row.contents, cls, slot), where: finderWhere(place), note: T.lookNote }, engine);
    } : null,
  });
}

/** Setting off for a piece and reaching its room: it opens once the room has settled. */
function arrive(engine) {
  if (!bound) return;
  const now = Date.now();
  if (now > bound.until) {
    bound = null;
    return;
  }
  const at = pieceNow(engine, bound);
  if (!at?.room?.here || engine.streetCardUp?.()) {
    bound.hereAt = 0;
    return;
  }
  bound.hereAt ||= now;
  if (now - bound.hereAt < SETTLE_MS) return;
  const to = bound;
  bound = null;
  showHere(engine, to, to.cls, to.slot);
}

export const itemFinderFeature = {
  id: ITEM_FINDER_ID,

  init(engine) {
    dialog = createFinderWindow({
      read: () => finderData(engine),
      onPick: (what, how) => pick(engine, what, how),
      setData: (k, v) => engine.setData?.(k, v),
    });
    exposeQA('groddleItemFinder', {
      state: () => ({ view: dialog.view(), bound }),
      open: () => itemFinderFeature.itemFinderOpen(engine),
      type: (text) => dialog._type(text),
      data: () => finderData(engine),
      redrawRoom: () => engine.refreshHomeScene?.(),
      enter: (tsid) => engine.enter?.(tsid, {}),
      learn: () => engine.grantSkill?.(FINDER_LOOK_SKILL),
    });
  },

  /** The pack's search asks first (js/ui/pack-row.js openSearch): true when the Finder took it. */
  itemFinderOpen(engine) {
    if (!dialog || isClassic() || docked() || !engine.started || engine.streetCardUp?.()) return false;
    if (dialog.view() === 'find') return true;
    engine.closePackMenus?.();
    return dialog.open();
  },

  onTick(dtMs, now, engine) {
    arrive(engine);
  },

  onStreetClear() {
    dialog?.close({ focus: false });
  },
};
