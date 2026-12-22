/**
 * A map maker's creatures in the game (js/map-creatures.js): their own animals and moving things on a
 * builder street, and the map's field guide (js/map-field-guide.js).
 *
 * - On entering a street that carries `creatures`, builds them into the street view among its decos;
 *   those with a name can be clicked, and answer: a hello, or a verb the maker wrote. They play a clip
 *   and say a line. No verb gives or takes anything of the player's, and nothing is saved.
 * - A creature with a routine (js/map-routines.js) also remembers this visit: verbs that want something
 *   first, a thing to carry to someone else (js/map-hands.js), what happens later, moods, noticing you, and
 *   hiding from anyone who runs about. The memory is this module's, one map at a time, gone with the page.
 * - `glow` pieces (a lamp's light) are drawn over the Dametime wash and come up as it darkens; on a
 *   street with its own light they are always lit.
 * - Zone streets only (GZ tsids) and solo only, as zone-effects-feature.js.
 *
 * Canvas data: mapCreatures (all,ready,shown), mapGuide (met/all), mapCreatureLast (id:verb), mapHands
 * (the thing you hold), mapFriends.
 */
import { mapOutfit, wearOutfit, wornOutfit } from '../map-wardrobe.js?v=1a193c5f';
import { createMapCreatures, creatureVerbs, creatureAnswer, HELLO_VERB } from '../map-creatures.js?v=956f93d8';
import { createFieldGuide, GUIDE_COPY } from '../map-field-guide.js?v=67df3af5';
import { communityMap, mapGuide } from '../community-map.js?v=2356251f';
import { createVisit, ROUTINE_COPY } from '../map-routines.js?v=6ad6182d';
import { pictureOf, showHands, thingSprite } from '../map-hands.js?v=40365efa';
import { isZoneTsid } from '../zone-streets.js?v=b40010d5';
import { isSolo, resolveGameMode } from '../game-mode.js?v=1ecf2899';

export const MAP_CREATURES_FEATURE_ID = 'map-creatures';
export const MAP_CREATURE_CLASS = 'map_creature';
/** A thing lying on the floor (js/map-routines.js), and its one verb. */
export const MAP_THING_CLASS = 'map_thing';
export const PICK_UP = 'map_thing_pickup';

/** The night wash's strength (js/game-day.js: 0.3 at midnight) at which lamps are first seen, and full. */
const LAMPS_FROM = 0.06;
const LAMPS_FULL = 0.24;

let live = null;
let lights = null;
let tsid = '';
let ownLight = false;
let targets = new Map();
let guide = null;
/** This visit's memory (js/map-routines.js), and whose it is. */
let visit = null;
let visitOf = '';
/** What lies on this street: thing record → { view, target }. */
let lying = new Map();
/** What you hold, as drawn: { thing, view }. */
let held = null;
/** Your last spot on a floor, and how fast you are going. */
const feet = { x: 0, y: 0, px: 0, py: 0, speed: 0, side: 1 };
let lastData = 0;
let last = '';

/** PURE: how much of the lamps shows (0..1) for the night wash's strength. */
export function lampShare(wash, own = false) {
  if (own) return 1;
  return Math.max(0, Math.min(1, ((Number(wash) || 0) - LAMPS_FROM) / (LAMPS_FULL - LAMPS_FROM)));
}

function drop(engine) {
  for (const { target } of lying.values()) engine?.unregister?.(target);
  for (const { view } of lying.values()) view.destroy();
  lying = new Map();
  held?.view.destroy();
  held = null;
  live?.destroy();
  live = null;
  targets = new Map();
  if (lights && !lights.destroyed) lights.destroy({ children: true });
  lights = null;
}

const washOf = (world) => world?.children?.find((c) => c.label === 'dametime-atmosphere') || null;

/** A container just over the night wash, under the speech bubbles. */
function lightsLayer(engine, PIXI) {
  const world = engine.entityLayer?.parent;
  const wash = washOf(world);
  if (!world || !wash) return null;
  const c = new PIXI.Container();
  c.label = 'map-lights';
  c.eventMode = 'none';
  world.addChildAt(c, world.getChildIndex(wash) + 1);
  return c;
}

/** One frame of a creature as a small canvas for the guide (its standing pose), or null. */
const portrait = (c) => pictureOf(c.frames?.[c.n.clips.idle.from], 80);

const keyOf = (c) => `${tsid}/${c.n.id}`;
const sayFor = (line) => Math.max(2800, Math.min(9000, 1400 + line.length * 60));

/** You became friends: the guide counts it. */
function befriend(engine, key, name) {
  guide?.friend(key);
  engine.toast?.(ROUTINE_COPY.friends(name), 4500);
  engine.playSound?.('RAINBOW_GOODJOB', { volume: 0.7 });
}

/** What lies on this street's floor and what is in your hands, drawn to match the visit. */
function showThings(engine) {
  const PIXI = engine.PIXI || globalThis.PIXI;
  const layer = engine.entityLayer;
  if (!visit || !PIXI || !layer) return;
  const here = visit.on(tsid);
  for (const [g, { view, target }] of lying) {
    if (here.includes(g)) continue;
    engine.unregister?.(target);
    view.destroy();
    lying.delete(g);
  }
  for (const g of here) {
    if (lying.has(g)) continue;
    const view = thingSprite(PIXI, g.thing);
    Object.assign(view.sprite, { x: g.x, y: g.y, zIndex: 34 });
    layer.addChild(view.sprite);
    lying.set(g, { view, target: engine.register({ classId: MAP_THING_CLASS, featureId: MAP_CREATURES_FEATURE_ID, label: g.thing.name, subtitle: ROUTINE_COPY.lying, sprite: view.sprite, thing: g }) });
  }
  if (held?.thing !== visit.hands) {
    held?.view.destroy();
    held = null;
    if (visit.hands) {
      const view = thingSprite(PIXI, visit.hands, { max: 44 });
      view.sprite.zIndex = 60;
      view.sprite.eventMode = 'none';
      layer.addChild(view.sprite);
      held = { thing: visit.hands, view, named: false };
    }
    nameHands(engine);
  }
}

/** The banner's line, drawn again once its picture has landed. */
function nameHands(engine) {
  const picture = held ? pictureOf(held.view.frame(), 44) : null;
  if (held) held.named = Boolean(picture) || !held.thing.pic;
  showHands(globalThis.document, held?.thing || null, {
    picture,
    onPutDown: () => {
      const was = visit.putDown({ tsid, x: feet.x, y: feet.y });
      if (was) engine.toast?.(ROUTINE_COPY.down(was.name), 3000);
      engine.playSound?.('ITEM_DROP');
      showThings(engine);
      publish(engine);
    },
  });
}

/** Everyone's mood, and whether they hide, as the visit has them now. */
function setMoods(engine) {
  for (const [target, c] of targets) {
    const { n } = c;
    if (n.moods) {
      const m = visit.mood(n, keyOf(c));
      if (c.mood !== m) {
        c.mood = m;
        c.mind.mood(m);
      }
      const about = m?.about || n.about;
      if (target.subtitle !== about) target.subtitle = about;
    }
    if (n.shy) {
      const hides = visit.hiding(keyOf(c));
      c.mind.hide(hides, n.shy.hide);
      // Not there to be found while it is out of sight.
      target.absent = hides && !n.shy.hide;
    }
    if (c.routine) engine.refreshVerbMenu?.(target);
  }
}

/** Something a creature does by itself, now or later: its clip, its line, its sound. */
function act(engine, c, target, { clip, says, sound, face = 0 }) {
  const secs = c.mind.play(clip, { face });
  if (sound) engine.playSound?.(sound);
  if (!says) return;
  const ms = sayFor(says);
  engine.say?.(target, says, ms);
  c.mind.hold(Math.max(0, ms / 1000 - secs));
}

/** One moment of the routines: what has come due, who notices you, who hides. */
function routines(dtMs, now, engine) {
  const p = engine.player;
  if (!visit || !p) return;
  const dt = Math.max(0.001, dtMs / 1000);
  const v = Math.hypot(p.x - feet.px, p.y - feet.py) / dt;
  feet.speed += (Math.min(v, 2000) - feet.speed) * Math.min(1, dt * 12);
  if (Math.abs(p.x - feet.px) > 0.5) feet.side = Math.sign(p.x - feet.px);
  Object.assign(feet, { px: p.x, py: p.y });
  if (p.onGround !== false) Object.assign(feet, { x: p.x, y: p.y });
  let changed = false;
  for (const d of visit.due(now)) {
    changed = true;
    const at = d.tsid === tsid ? [...targets].find(([, c]) => keyOf(c) === d.key) : null;
    if (at && !visit.hiding(d.key)) act(engine, at[1], at[0], d);
    if (d.friend) befriend(engine, d.key, d.name);
  }
  const busyWith = engine.interactionTarget?.();
  for (const [target, c] of targets) {
    if (!c.routine || c.sprite.destroyed) continue;
    const x = c.sprite.x + (c.lc?.x || 0);
    const y = c.sprite.y + (c.lc?.y || 0);
    const key = keyOf(c);
    if (c.n.layer === 'middleground') visit.stood(key, x, c.n.move?.kind === 'float' ? y - c.mind.out.dy : y);
    if (!c.n.near && !c.n.shy) continue;
    const seen = visit.sense(c.n, key, { dx: p.x - x, dy: p.y - y, speed: feet.speed, dt, now, calm: busyWith === target });
    if (!seen) continue;
    changed = true;
    act(engine, c, target, { ...seen, face: c.n.move ? Math.sign(p.x - x) : 0 });
    if (seen.friend) befriend(engine, key, c.n.name);
  }
  setMoods(engine);
  if (changed) { showThings(engine); publish(engine); }
  if (held && !held.view.sprite.destroyed) {
    // At hand height, on the side they last went: over the head is where bubbles go.
    held.view.sprite.x = p.x + feet.side * 26;
    held.view.sprite.y = p.y - 22;
    if (!held.named && held.view.frame()) nameHands(engine);
  }
}

function meet(engine, c) {
  if (!c.n.guide || !guide) return;
  const r = guide.meet(`${tsid}/${c.n.id}`, portrait(c));
  if (!r.fresh) return;
  if (r.done) {
    engine.playSound?.('QUEST_COMPLETE');
    engine.toast?.(GUIDE_COPY.all(r.title), 7000);
  } else if (r.street) {
    engine.playSound?.('RAINBOW_GOODJOB', { volume: 0.7 });
    engine.toast?.(GUIDE_COPY.street(r.street), 4500);
  } else {
    // The count itself is on the banner's button, which flashes (js/map-field-guide.js).
    engine.playSound?.('CLICK_SUCCESS');
  }
}

/** What you borrowed, on the visit's banner, with the way to take it off wherever you are. */
function showWorn() {
  const doc = globalThis.document;
  const banner = doc?.getElementById?.('draft-banner');
  let b = doc?.getElementById?.('map-worn');
  const on = wornOutfit();
  if (!banner || !on) { b?.remove(); return; }
  if (!b) {
    b = doc.createElement('button');
    b.id = 'map-worn';
    b.type = 'button';
    b.style.cssText = 'font:inherit;color:inherit;background:none;border:1px solid #ffe7a0;border-radius:999px;padding:2px 10px;cursor:pointer';
    b.addEventListener('click', () => { wearOutfit(''); showWorn(); b.blur(); });
    banner.append(b);
  }
  b.textContent = `Take off ${on.name}`;
}

function publish(engine) {
  const s = live?.stats();
  engine.setData?.('mapCreatures', s ? `${s.creatures},${s.ready},${s.shown}` : '');
  engine.setData?.('mapGuide', guide ? `${guide.met}/${guide.all}` : '');
  engine.setData?.('mapCreatureLast', last);
  engine.setData?.('mapWorn', wornOutfit()?.id || '');
  engine.setData?.('mapHands', visit?.hands?.id || '');
  engine.setData?.('mapFriends', visit ? String(visit.friends) : '');
}

export const mapCreaturesFeature = {
  id: MAP_CREATURES_FEATURE_ID,

  onStreetEnter(street, engine) {
    drop(engine);
    // A visit goes on through a street where nobody lives: what you hold is still in your hands.
    if (!(street?.creatures?.length || visit) || !isZoneTsid(street.tsid) || !isSolo(resolveGameMode())) return;
    const view = engine.streetView;
    const PIXI = engine.PIXI || globalThis.PIXI;
    if (!view || !PIXI) return;
    tsid = street.tsid;
    const map = communityMap();
    const whose = `${map?.id || mapGuide()?.title || ''}#${map?.version ?? ''}`;
    if (!visit || visitOf !== whose) { visit = createVisit(); visitOf = whose; }
    ownLight = Boolean(street.ownLight);
    lights = street.creatures?.some((c) => c?.glow) ? lightsLayer(engine, PIXI) : null;
    live = createMapCreatures(street, PIXI, view, { available: engine.decoAvailable || null, lights });
    for (const c of live.creatures) {
      if (!creatureVerbs(c.n).length || c.n.glow) continue;
      // The hover rim needs the pointer to reach into the creature's own layer.
      if (c.lc) c.lc.interactiveChildren = true;
      const target = engine.register({ classId: MAP_CREATURE_CLASS, featureId: MAP_CREATURES_FEATURE_ID, label: c.n.name, subtitle: c.n.about, sprite: c.sprite, creature: c, turn: 0 });
      targets.set(target, c);
      visit.know(keyOf(c), c.n);
      c.routine = Boolean(c.n.near || c.n.shy || c.n.moods || c.n.friend || c.n.verbs.some((v) => v.needs || v.takes || v.gives || v.after || v.sets || v.once));
    }
    const p = engine.player;
    if (p) Object.assign(feet, { x: p.x, y: p.y, px: p.x, py: p.y, speed: 0 });
    showThings(engine);
    setMoods(engine);
    const book = mapGuide();
    if (!guide && book) {
      guide = createFieldGuide(document, book.groups, { title: book.title });
      guide?.mount(document.getElementById('draft-banner'));
    }
    publish(engine);
  },

  onStreetClear(engine) {
    drop(engine);
  },

  onTick(dtMs, now, engine) {
    if (!live) return;
    routines(dtMs, now, engine);
    const world = engine.entityLayer?.parent;
    const wash = lights ? washOf(world) : null;
    // Someone whose menu is open waits for you, facing you.
    const at = engine.interactionTarget?.();
    const c = at ? targets.get(at) : null;
    if (c) c.mind.hold(0.5, c.n.move ? Math.sign((engine.player?.x ?? c.sprite.x) - c.sprite.x) : 0);
    live.update(dtMs, engine.camera, lampShare(wash?.visible ? wash.alpha : 0, ownLight));
    if (now - lastData > 500) {
      lastData = now;
      publish(engine);
    }
  },

  verbsFor(target) {
    if (target?.classId === MAP_THING_CLASS) return lying.has(target.thing) ? [{ id: PICK_UP, label: ROUTINE_COPY.pickUp, enabled: true, reason: '' }] : [];
    const c = targets.get(target);
    return c ? creatureVerbs(c.n, wornOutfit()?.id, visit?.rows(c.n, keyOf(c))) : null;
  },

  runVerb(target, verbId, engine) {
    const at = { tsid, x: feet.x, y: feet.y };
    if (target?.classId === MAP_THING_CLASS) {
      const got = visit?.pickUp(target.thing, at);
      if (got) {
        engine.playSound?.('ITEM_PICKUP');
        engine.toast?.(got.left ? ROUTINE_COPY.swapped(got.took.name, got.left.name) : ROUTINE_COPY.holding(got.took.name), 3000);
      }
      showThings(engine);
      setMoods(engine);
      publish(engine);
      return true;
    }
    const c = targets.get(target);
    if (!c || !visit) return true;
    const key = keyOf(c);
    const face = c.n.move ? Math.sign((engine.player?.x ?? c.sprite.x) - c.sprite.x) : 0;
    if (verbId === HELLO_VERB.id) {
      const answer = creatureAnswer(c.n, verbId, target.turn, c.mood);
      target.turn += 1;
      const { friend } = visit.greet(c.n, key);
      act(engine, c, target, { ...answer, face });
      meet(engine, c);
      if (friend) befriend(engine, key, c.n.name);
    } else {
      const i = Number(/^creature_(\d+)$/.exec(String(verbId))?.[1] ?? -1);
      const wear = c.n.verbs[i]?.wear;
      if (wear && !mapOutfit(wear)) { engine.toast?.('That one is out being mended.', 3000); return true; }
      const off = Boolean(wear) && wornOutfit()?.id === wear;
      const did = visit.choose(c.n, key, i, at, Date.now());
      if (!did) return true;
      // One of the map's outfits (js/map-wardrobe.js): on, or off again when it is the one worn.
      if (did.wear) {
        wearOutfit(did.wear);
        showWorn();
        if (off) return true;
      }
      act(engine, c, target, { ...did, face });
      if (did.gave) {
        if (!did.sound) engine.playSound?.('ITEM_PICKUP');
        engine.toast?.(did.left ? ROUTINE_COPY.swapped(did.gave.name, did.left.name) : ROUTINE_COPY.holding(did.gave.name), 3000);
      } else if (did.took && !did.sound) engine.playSound?.('ITEM_GIVE');
      showThings(engine);
      meet(engine, c);
      if (did.friend) befriend(engine, key, c.n.name);
    }
    setMoods(engine);
    last = `${c.n.id}:${verbId}`;
    publish(engine);
    return true;
  },

  /** QA / tests. */
  _state() {
    return { live, lights, targets, guide, last, visit, lying, held, feet };
  },
};
