/**
 * A map maker's creatures in the game (js/map-creatures.js): their own animals and moving things on a
 * builder street, and the map's field guide (js/map-field-guide.js).
 *
 * - On entering a street that carries `creatures`, builds them into the street view among its decos;
 *   those with a name can be clicked, and answer: a hello, or a verb the maker wrote. They play a clip
 *   and say a line. No verb gives or takes anything, and nothing is saved.
 * - `glow` pieces (a lamp's light) are drawn over the Dametime wash and come up as it darkens; on a
 *   street with its own light they are always lit.
 * - Zone streets only (GZ tsids) and solo only, as zone-effects-feature.js.
 *
 * Canvas data: mapCreatures (all,ready,shown), mapGuide (met/all), mapCreatureLast (id:verb).
 */
import { mapOutfit, wearOutfit, wornOutfit } from '../map-wardrobe.js?v=1a193c5f';
import { createMapCreatures, creatureVerbs, creatureAnswer, HELLO_VERB } from '../map-creatures.js?v=a9a0b7b9';
import { createFieldGuide, GUIDE_COPY } from '../map-field-guide.js?v=6620b3f2';
import { mapGuide } from '../community-map.js?v=d728dc81';
import { isZoneTsid } from '../zone-streets.js?v=b40010d5';
import { isSolo, resolveGameMode } from '../game-mode.js?v=1ecf2899';

export const MAP_CREATURES_FEATURE_ID = 'map-creatures';
export const MAP_CREATURE_CLASS = 'map_creature';

/** The night wash's strength (js/game-day.js: 0.3 at midnight) at which lamps are first seen, and full. */
const LAMPS_FROM = 0.06;
const LAMPS_FULL = 0.24;

let live = null;
let lights = null;
let tsid = '';
let ownLight = false;
let targets = new Map();
let guide = null;
let lastData = 0;
let last = '';

/** PURE: how much of the lamps shows (0..1) for the night wash's strength. */
export function lampShare(wash, own = false) {
  if (own) return 1;
  return Math.max(0, Math.min(1, ((Number(wash) || 0) - LAMPS_FROM) / (LAMPS_FULL - LAMPS_FROM)));
}

function drop() {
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
function portrait(c) {
  try {
    const tex = c.frames?.[c.n.clips.idle.from];
    const res = tex?.source?.resource;
    if (!res || typeof document === 'undefined') return null;
    const k = (Number(res.naturalWidth || res.width) || tex.source.width) / tex.source.width;
    const f = tex.frame;
    const out = document.createElement('canvas');
    out.width = 80;
    out.height = 80;
    const s = Math.min(80 / f.width, 80 / f.height);
    out.getContext('2d').drawImage(res, f.x * k, f.y * k, f.width * k, f.height * k, (80 - f.width * s) / 2, 80 - f.height * s, f.width * s, f.height * s);
    out.setAttribute('aria-hidden', 'true');
    return out;
  } catch {
    return null;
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
}

export const mapCreaturesFeature = {
  id: MAP_CREATURES_FEATURE_ID,

  onStreetEnter(street, engine) {
    drop();
    if (!street?.creatures?.length || !isZoneTsid(street.tsid) || !isSolo(resolveGameMode())) return;
    const view = engine.streetView;
    const PIXI = engine.PIXI || globalThis.PIXI;
    if (!view || !PIXI) return;
    tsid = street.tsid;
    ownLight = Boolean(street.ownLight);
    lights = street.creatures.some((c) => c?.glow) ? lightsLayer(engine, PIXI) : null;
    live = createMapCreatures(street, PIXI, view, { available: engine.decoAvailable || null, lights });
    for (const c of live.creatures) {
      if (!creatureVerbs(c.n).length || c.n.glow) continue;
      // The hover rim needs the pointer to reach into the creature's own layer.
      if (c.lc) c.lc.interactiveChildren = true;
      const target = engine.register({ classId: MAP_CREATURE_CLASS, featureId: MAP_CREATURES_FEATURE_ID, label: c.n.name, subtitle: c.n.about, sprite: c.sprite, creature: c, turn: 0 });
      targets.set(target, c);
    }
    const book = mapGuide();
    if (!guide && book) {
      guide = createFieldGuide(document, book.groups, { title: book.title });
      guide?.mount(document.getElementById('draft-banner'));
    }
    publish(engine);
  },

  onStreetClear() {
    drop();
  },

  onTick(dtMs, now, engine) {
    if (!live) return;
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
    const c = targets.get(target);
    return c ? creatureVerbs(c.n, wornOutfit()?.id) : null;
  },

  runVerb(target, verbId, engine) {
    const c = targets.get(target);
    const answer = c ? creatureAnswer(c.n, verbId, target.turn) : null;
    if (!answer) return true;
    if (verbId === HELLO_VERB.id) target.turn += 1;
    // One of the map's outfits (js/map-wardrobe.js): on, or off again when it is the one worn.
    const off = answer.wear && wornOutfit()?.id === answer.wear;
    if (answer.wear) {
      if (!mapOutfit(answer.wear)) { engine.toast?.('That one is out being mended.', 3000); return true; }
      wearOutfit(answer.wear);
      showWorn();
      if (off) return true;
    }
    const secs = c.mind.play(answer.clip, { face: c.n.move ? Math.sign((engine.player?.x ?? c.sprite.x) - c.sprite.x) : 0 });
    if (answer.says) {
      const ms = Math.max(2800, Math.min(9000, 1400 + answer.says.length * 60));
      engine.say?.(target, answer.says, ms);
      c.mind.hold(Math.max(0, ms / 1000 - secs));
    }
    meet(engine, c);
    last = `${c.n.id}:${verbId}`;
    publish(engine);
    return true;
  },

  /** QA / tests. */
  _state() {
    return { live, lights, targets, guide, last };
  },
};
