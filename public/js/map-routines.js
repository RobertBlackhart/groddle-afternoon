/**
 * COMMUNITY MAPS: creatures with a mind of their own (Austin 2026-12-22, The Groddle Zoo's second version).
 * What a Piggy, a Butterfly, a Crab, a Fox and a Sloth had in the original: it wants something first, says
 * no with a reason, remembers what you did, makes something you can take to someone else, and changes how
 * it stands and talks. Every field here is optional; a creature without them plays as it always did
 * (js/map-creatures.js, which reads these fields through normaliseRoutine).
 *
 *   FLAGS       a creature's memory of this visit: short words ("petted"). "map:<word>" is the whole map's.
 *               `met` comes by itself with a hello or a verb that worked; `hiding` is on while it hides
 *   a condition "petted", "!asleep" (not), "map:bell_rung", "has:bun" (the bun is in your hands)
 *   verb adds   needs [conditions], takes "<thing>" (must be in your hands; used up), sets ["fed", "-hungry"],
 *               gives {thing}, tip (the menu's small line), sound (CREATURE_SOUNDS), once (gone once it worked),
 *               and when needs or takes are not met: why "..." (greyed, with the reason), refuse { says, clip }
 *               (you may choose it, and are told off) or hide: true. With none of them: greyed, in our words.
 *               A verb with both answers for its needs; those met and the thing missing, it is greyed, naming it
 *   after       { secs, sets, clip, says, gives, sound } on a verb: later. What it gives waits at its feet
 *   moods       [{ when, idle, walk, hello, refuse, says, about, still }]: the first whose `when` holds. idle,
 *               walk, hello and refuse (the one a verb it turns down plays) name clips
 *   near        { dist, clip, says [lines], when, sets, once, rest }: it notices you walk up
 *   shy         { run, back, hide }: run about within `run` px and it hides; stand still, or go away, for `back`
 *               seconds and it comes out. hide: the clip it hides in (held on its last frame); without one it is
 *               not seen at all
 *   friend      the flag that means you are friends (the field guide counts them)
 *   a thing     { id, name, pic: { sprite, frame: [x, y, w, h], w, h } }
 *
 * You hold one thing at a time. A thing put down, or swapped for another, lies where you stood and can be
 * picked up again, so nothing a routine needs is ever lost. None of it is the player's: it is this visit's,
 * in this module's memory, never saved, and never in the pack.
 *
 * All of this file is pure (no Pixi, no DOM); features/map-creatures-feature.js draws it.
 */
export const FLAG = /^[a-z][a-z0-9_]{0,23}$/;
export const CONDITION = /^!?(?:(?:map|has):)?[a-z][a-z0-9_]{0,23}$/;
export const SETTING = /^-?(?:map:)?[a-z][a-z0-9_]{0,23}$/;
/** What a routine may carry (the schema's, and BuilderOps' on the site). */
export const ROUTINE_LIMITS = Object.freeze({ flags: 10, moods: 6, nearSays: 4, tip: 80, why: 120, thing: 40 });
export const ROUTINE_RANGES = Object.freeze({ secs: [1, 600], dist: [20, 800], nearRest: [1, 600], run: [40, 1000], back: [1, 60], pic: [4, 400] });
/** The game's own sounds a verb may make: key to plain words (the maker's list). */
export const CREATURE_SOUNDS = Object.freeze({
  PET_PIGGY: 'Pet', FEED_PIGGY: 'Feed', NIBBLE_PIGGY: 'Nibble', PIGGY_SCOFFS: 'Scoff', PIGGY_PLOP: 'Plop',
  HAPPY_CHICKEN: 'Happy cluck', CHICKEN_SQUEEZED: 'Squeezed squawk', BUTTERFLY_SING: 'Tiny singing', BUTTERFLY_MILK: 'Milking', BUTTERFLY_LOTION: 'Lotion',
  KITTY_MEW: 'Mew', FLYING_KITTY_PURR: 'Purr', FOX_EAT: 'Quick munch', FOX_BRUSH: 'Brush', SLOTH_EAT: 'Slow munch', SLOTH_SPIT: 'Spit', CROAK: 'Croak',
  EMO_BEAR_HUG: 'Hug', EMOTIONAL_BEAR_HIGH_5: 'High five', KISS_SEND: 'Kiss', ITEM_PICKUP: 'Pick up', ITEM_GIVE: 'Hand over', ITEM_DROP: 'Drop', ITEM_EAT: 'Eat', ITEM_DRINK: 'Drink',
  WATER_SPLASH: 'Splash', WATERING_CAN: 'Watering', HARVEST: 'Harvest', SHOVEL: 'Dig', DOOR_OPEN: 'Door opens', DOOR_CLOSE: 'Door shuts', DOOR_CREAK: 'Creak',
  BURP: 'Burp', SNEEZING_AHCHOO: 'Sneeze', HEARTBEAT: 'Heartbeat', GONG_GIANTS: 'Gong', SPLANK: 'Splank', CAMERA_SHUTTER: 'Camera', LITTLE_STAR_1: 'Chime', CLICK_SUCCESS: 'Yes', CLICK_FAILURE: 'No',
});
export const ROUTINE_COPY = Object.freeze({
  needs: 'Not just now.',
  takes: (name) => `Bring ${name ? `this first: ${name}.` : 'something for it first.'}`,
  busy: 'Give it a moment.',
  hiding: 'It is hiding. Stand still for a bit.',
  holding: (name) => `In your hands: ${name}`,
  swapped: (now, was) => `In your hands: ${now}. At your feet: ${was}.`,
  putDown: 'Put it down',
  down: (name) => `${name} is by your feet if you want it back.`,
  pickUp: 'Pick up',
  lying: 'Somebody could use this',
  friends: (name) => `You and ${name} are friends now.`,
});
/** px a second: slower than this is standing still, faster is running about. */
export const STILL_SPEED = 12;
export const RUN_SPEED = 70;

const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);
const within = (v, d, [lo, hi]) => Math.max(lo, Math.min(hi, num(v, d)));
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = (v, re, max) => (Array.isArray(v) ? v : []).map(String).filter((x) => re.test(x)).slice(0, max);
const isObj = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** PURE: a thing you can hold, or null. */
export function normaliseThing(t) {
  const name = text(t?.name, ROUTINE_LIMITS.thing);
  if (!isObj(t) || !FLAG.test(String(t.id || '')) || !name) return null;
  const p = isObj(t.pic) && typeof t.pic.sprite === 'string' && t.pic.sprite ? t.pic : null;
  const frame = Array.isArray(p?.frame) && p.frame.length === 4 && p.frame.every((x) => Number.isFinite(Number(x))) ? p.frame.map(Number) : null;
  return { id: t.id, name, pic: p ? { sprite: p.sprite, w: within(p.w, 40, ROUTINE_RANGES.pic), h: within(p.h, 40, ROUTINE_RANGES.pic), ...(frame ? { frame } : {}) } : null };
}

const sound = (v) => (Object.hasOwn(CREATURE_SOUNDS, String(v || '')) ? String(v) : '');

/** PURE: a verb's routine fields, only those it has (so a plain verb stays { label, clip, says }). */
export function normaliseVerbRoutine(v, clips, line) {
  const out = {};
  const L = ROUTINE_LIMITS;
  const put = (k, val) => { if (Array.isArray(val) ? val.length : val) out[k] = val; };
  put('needs', list(v?.needs, CONDITION, L.flags));
  put('sets', list(v?.sets, SETTING, L.flags));
  if (FLAG.test(String(v?.takes || ''))) out.takes = v.takes;
  put('gives', normaliseThing(v?.gives));
  put('tip', text(v?.tip, L.tip));
  put('why', text(v?.why, L.why));
  put('sound', sound(v?.sound));
  if (isObj(v?.refuse)) {
    const r = { says: text(v.refuse.says, line), clip: clips[v.refuse.clip] ? v.refuse.clip : null };
    if (r.says || r.clip) out.refuse = r;
  }
  if (v?.hide === true) out.hide = true;
  if (v?.once === true) out.once = true;
  if (isObj(v?.after)) {
    const a = v.after;
    out.after = { secs: within(a.secs, 10, ROUTINE_RANGES.secs), sets: list(a.sets, SETTING, L.flags), clip: clips[a.clip] ? a.clip : null, says: text(a.says, line), gives: normaliseThing(a.gives), sound: sound(a.sound) };
  }
  return out;
}

/** PURE: a creature's own routine fields, only those it has: { friend, near, shy, moods }. */
export function normaliseRoutine(c, clips, words) {
  const out = {};
  const L = ROUTINE_LIMITS;
  const says = (v, max) => (Array.isArray(v) ? v : typeof v === 'string' ? [v] : []).map((s) => text(s, words.line)).filter(Boolean).slice(0, max);
  const clip = (v) => (clips[v] ? v : null);
  if (FLAG.test(String(c?.friend || ''))) out.friend = c.friend;
  if (isObj(c?.near)) {
    const n = c.near;
    out.near = { dist: within(n.dist, 180, ROUTINE_RANGES.dist), clip: clip(n.clip), says: says(n.says, L.nearSays), when: list(n.when, CONDITION, L.flags), sets: list(n.sets, SETTING, L.flags), once: n.once === true, rest: within(n.rest, 25, ROUTINE_RANGES.nearRest) };
  }
  if (isObj(c?.shy)) out.shy = { run: within(c.shy.run, 260, ROUTINE_RANGES.run), back: within(c.shy.back, 3, ROUTINE_RANGES.back), hide: clip(c.shy.hide) };
  const moods = (Array.isArray(c?.moods) ? c.moods : []).filter(isObj).slice(0, L.moods).map((m) => ({
    when: list(m.when, CONDITION, L.flags), idle: clip(m.idle), walk: clip(m.walk), hello: clip(m.hello), refuse: clip(m.refuse), says: says(m.says, words.says), about: text(m.about, words.about), still: m.still === true,
  }));
  if (moods.length) out.moods = moods;
  return out;
}

/** PURE: every thing a creature hands over or leaves, as written: [{ thing, verb }]. */
export function thingsOf(c) {
  return (Array.isArray(c?.verbs) ? c.verbs : []).flatMap((v, verb) => [v?.gives, v?.after?.gives].filter(isObj).map((thing) => ({ thing, verb })));
}

/** PURE: the pictures a creature draws, its own first (the maker's art checks and the pack tools read this). */
export function creatureSprites(c) {
  return [c?.sprite, ...thingsOf(c).map((t) => t.thing.pic?.sprite)].filter((s) => typeof s === 'string' && s);
}

/**
 * PURE: one visit's memory. Creatures go by a key, "<tsid>/<id>"; `n` is the creature, normalised.
 * `now` is any clock in ms. Nothing here is written down anywhere.
 */
export function createVisit() {
  const own = new Map();
  const map = new Set();
  const used = new Set();
  const ground = new Map();
  const known = new Map();
  const spots = new Map();
  const names = new Map();
  const senses = new Map();
  const friends = new Set();
  let waiting = [];
  let hands = null;

  const mine = (key) => own.get(key) || own.set(key, new Set()).get(key);
  const sense = (key) => senses.get(key) || senses.set(key, { on: false, last: -Infinity, done: false, turn: 0, hidden: false, calm: 0 }).get(key);
  const holds = (key, cond) => {
    const not = cond[0] === '!';
    const word = not ? cond.slice(1) : cond;
    const on = word.startsWith('map:') ? map.has(word.slice(4)) : word.startsWith('has:') ? hands?.id === word.slice(4) : mine(key).has(word);
    return on !== not;
  };
  const all = (key, conds) => (conds || []).every((c) => holds(key, c));
  const set = (key, sets) => {
    for (const s of sets || []) {
      const off = s[0] === '-';
      const word = off ? s.slice(1) : s;
      const into = word.startsWith('map:') ? map : mine(key);
      const flag = word.replace(/^map:/, '');
      if (off) into.delete(flag); else into.add(flag);
    }
  };
  /** Leaves a thing on a street's floor; one of a kind a street is enough. */
  const lay = (tsid, thing, x, y) => {
    const here = ground.get(tsid) || ground.set(tsid, []).get(tsid);
    if (!here.some((g) => g.thing.id === thing.id)) here.push({ thing, x, y });
  };
  const befriended = (n, key) => {
    if (!n.friend || friends.has(key) || !mine(key).has(n.friend)) return false;
    friends.add(key);
    return true;
  };
  const busy = (key, i) => waiting.some((w) => w.key === key && w.verb === i);
  /** Why verb i can't be done now: null (it can), or { how: 'hide' | 'refuse' | 'why', why, refuse }. */
  const blocked = (n, key, i) => {
    const v = n.verbs[i];
    if (v.once && used.has(`${key}#${i}`)) return { how: 'hide' };
    const lacks = !all(key, v.needs);
    const wants = v.takes && hands?.id !== v.takes;
    if (lacks || wants) {
      if (v.hide) return { how: 'hide' };
      // Its refuse and its reason speak of what it needs; once that is met, only the thing is missing.
      if (!lacks && v.needs) return { how: 'why', why: ROUTINE_COPY.takes(names.get(v.takes)) };
      if (v.refuse) return { how: 'refuse', refuse: v.refuse };
      return { how: 'why', why: v.why || (lacks ? ROUTINE_COPY.needs : ROUTINE_COPY.takes(names.get(v.takes))) };
    }
    if (mine(key).has('hiding') && !(v.needs || []).includes('hiding')) return { how: 'why', why: ROUTINE_COPY.hiding };
    if (v.after && busy(key, i)) return { how: 'why', why: v.why || ROUTINE_COPY.busy };
    return null;
  };

  return {
    /** Everyone on a street, so what they do later still happens once you have left it. */
    know(key, n) {
      known.set(key, n);
      for (const v of n.verbs) for (const t of [v.gives, v.after?.gives]) if (t) names.set(t.id, t.name);
    },
    get hands() { return hands; },
    get friends() { return friends.size; },
    has: (key, cond) => holds(key, cond),
    on: (tsid) => ground.get(tsid) || [],
    hiding: (key) => mine(key).has('hiding'),

    /** The menu's rows for its verbs: [{ i, enabled, reason, tip }], without those that are out of sight. */
    rows(n, key) {
      const out = [];
      n.verbs.forEach((v, i) => {
        const b = blocked(n, key, i);
        if (b?.how === 'hide') return;
        out.push({ i, enabled: b?.how !== 'why', reason: b?.why || '', tip: v.tip || '' });
      });
      return out;
    },

    /** Its mood now: what the first that holds changes, or null. */
    mood(n, key) {
      return (n.moods || []).find((m) => all(key, m.when)) || null;
    },

    /** You said hello. */
    greet(n, key) {
      mine(key).add('met');
      return { friend: befriended(n, key) };
    },

    /**
     * Verb i chosen, standing at `at` { tsid, x, y } (your feet). Answers { ok, clip, says, sound, took, gave,
     * left (what you had to put down for it), friend }, or null when it cannot be done.
     */
    choose(n, key, i, at, now) {
      const v = n.verbs[i];
      const b = v ? blocked(n, key, i) : { how: 'hide' };
      if (b?.how === 'refuse') return { ok: false, clip: b.refuse.clip || this.mood(n, key)?.refuse || null, says: b.refuse.says, sound: '' };
      if (b) return null;
      const out = { ok: true, clip: v.clip, says: v.says, sound: v.sound || '', took: null, gave: null, left: null, friend: false, ...(v.wear ? { wear: v.wear } : {}) };
      if (v.takes) { out.took = hands; hands = null; }
      if (v.gives) {
        if (hands && hands.id !== v.gives.id) { out.left = hands; lay(at.tsid, hands, at.x, at.y); }
        hands = v.gives;
        out.gave = v.gives;
      }
      mine(key).add('met');
      set(key, v.sets);
      if (v.once) used.add(`${key}#${i}`);
      if (v.after) waiting.push({ key, verb: i, due: now + v.after.secs * 1000, after: v.after });
      out.friend = befriended(n, key);
      return out;
    },

    /** Where a creature stands now (its feet), for what it leaves. */
    stood(key, x, y) {
      const s = spots.get(key);
      if (s) { s.x = x; s.y = y; } else spots.set(key, { x, y });
    },

    /** What has come due: [{ key, tsid, name, clip, says, sound, left, friend }]. */
    due(now) {
      if (!waiting.some((w) => w.due <= now)) return [];
      const ready = waiting.filter((w) => w.due <= now).sort((a, b) => a.due - b.due);
      waiting = waiting.filter((w) => w.due > now);
      return ready.map(({ key, after }) => {
        const n = known.get(key);
        const tsid = key.split('/')[0];
        set(key, after.sets);
        const spot = spots.get(key);
        if (after.gives && spot) lay(tsid, after.gives, spot.x, spot.y);
        return { key, tsid, name: n?.name || '', clip: after.clip, says: after.says, sound: after.sound, left: after.gives, friend: Boolean(n && befriended(n, key)) };
      });
    },

    /**
     * You, `dx` px from it (and `dy` up or down), going `speed` px a second, `dt` seconds on. Answers { clip,
     * says } when it notices you now, else null. `calm`: it is in the middle of something with you.
     */
    sense(n, key, { dx, dy = 0, speed, dt, now, calm = false }) {
      const s = sense(key);
      const level = Math.abs(dy) < Math.max(160, n.h);
      if (n.shy) {
        const close = level && Math.abs(dx) < n.shy.run;
        if (close && speed > RUN_SPEED && !calm) { mine(key).add('hiding'); s.calm = 0; } else if (mine(key).has('hiding')) {
          s.calm = !close || speed < STILL_SPEED ? s.calm + dt : 0;
          if (s.calm >= n.shy.back) mine(key).delete('hiding');
        }
      }
      if (!n.near || (n.near.once && s.done)) return null;
      const at = level && Math.abs(dx) < n.near.dist * (s.on ? 1.2 : 1) && !mine(key).has('hiding') && all(key, n.near.when);
      const fresh = at && !s.on && now - s.last >= n.near.rest * 1000;
      if (!at) s.on = false;
      if (!fresh || calm) return null;
      s.on = true;
      s.last = now;
      s.done = true;
      set(key, n.near.sets);
      const says = n.near.says.length ? n.near.says[s.turn % n.near.says.length] : '';
      s.turn += 1;
      return { clip: n.near.clip, says, friend: befriended(n, key) };
    },

    /** Put down what you hold, at your feet. Answers it, or null. */
    putDown({ tsid, x, y }) {
      const was = hands;
      if (was) lay(tsid, was, x, y);
      hands = null;
      return was;
    },

    /** Take a thing off the floor. Answers { took, left }, or null when it is gone. */
    pickUp(g, { tsid, x, y }) {
      const here = ground.get(tsid) || [];
      const at = here.indexOf(g);
      if (at < 0) return null;
      here.splice(at, 1);
      const left = hands && hands.id !== g.thing.id ? hands : null;
      if (left) lay(tsid, left, x, y);
      hands = g.thing;
      return { took: g.thing, left };
    },
  };
}

/**
 * PURE: what cannot work in a map's routines, for the maker's checks. `streets`: [{ key, creatures }]. Answers
 * [{ code, street, id, words, fix }]: CRT-004 a thing asked for that nothing gives, CRT-005 a flag waited for
 * that nothing sets, CRT-006 a verb nobody can ever do.
 */
export function routineProblems(streets, normalise) {
  const people = (streets || []).flatMap((s) => (s?.creatures || []).filter(isObj).map((raw) => ({ street: s.key, id: raw.id, n: normalise(raw) }))).filter((p) => !p.n.hidden);
  const given = new Set();
  const mapSet = new Set();
  const mapOff = new Set();
  const setsOf = (n) => [...n.verbs.flatMap((v) => [...(v.sets || []), ...(v.after?.sets || [])]), ...(n.near?.sets || [])];
  for (const { n } of people) {
    if (n.name) for (const v of n.verbs) for (const t of [v.gives, v.after?.gives]) if (t) given.add(t.id);
    for (const s of setsOf(n)) if (s.startsWith('map:')) mapSet.add(s.slice(4)); else if (s.startsWith('-map:')) mapOff.add(s.slice(5));
  }
  const out = [];
  for (const { street, id, n } of people) {
    const who = n.name ? `${n.name} (${id})` : `Creature ${id}`;
    const can = new Set([...setsOf(n).filter((s) => !/^-|^map:/.test(s)), ...(n.name ? ['met'] : []), ...(n.shy ? ['hiding'] : [])]);
    const say = (code, words, fix) => { if (!out.some((o) => o.id === id && o.street === street && o.words === words)) out.push({ code, street, id, words, fix }); };
    const missing = (conds) => (conds || []).filter((c) => c[0] !== '!').filter((c) => (c.startsWith('map:') ? !mapSet.has(c.slice(4)) : c.startsWith('has:') ? !given.has(c.slice(4)) : !can.has(c)));
    const flagless = (where, conds) => {
      for (const c of missing(conds)) {
        if (c.startsWith('has:')) say('CRT-004', `${who}: ${where} waits for you to hold "${c.slice(4)}", which nothing on this map gives.`, 'Let something give it, or take the condition away.');
        else say('CRT-005', `${who}: ${where} needs "${c}", which nothing ${c.startsWith('map:') ? 'on this map' : 'it does'} sets.`, 'Set it on another verb, or check the spelling.');
      }
    };
    for (const v of n.verbs) {
      flagless(`"${v.label}"`, v.needs);
      if (v.takes && !given.has(v.takes)) say('CRT-004', `${who}: "${v.label}" takes "${v.takes}", which nothing on this map gives.`, 'Let something give it, or take "takes" away.');
      const needs = new Set(v.needs || []);
      const clash = [...needs].find((c) => needs.has(`!${c}`));
      const otherHands = [...needs].find((c) => c.startsWith('has:') && ((v.takes && c !== `has:${v.takes}`) || [...needs].some((d) => d.startsWith('has:') && d !== c)));
      if (clash) say('CRT-006', `${who}: "${v.label}" needs both "${clash}" and "!${clash}", so nobody can ever do it.`, 'Take one of them away.');
      else if (otherHands) say('CRT-006', `${who}: "${v.label}" asks for two things at once, and visitors hold one.`, 'Ask for one thing.');
      else if (v.takes && needs.has(`!has:${v.takes}`)) say('CRT-006', `${who}: "${v.label}" takes "${v.takes}" but must not be done while holding it.`, 'Take one of them away.');
    }
    for (const m of n.moods || []) flagless('a mood', m.when);
    if (n.near) flagless('noticing you', n.near.when);
    if (n.friend && !can.has(n.friend)) say('CRT-005', `${who}: friends means "${n.friend}", which nothing it does sets.`, 'Set it on the verb that makes you friends.');
  }
  return out;
}
