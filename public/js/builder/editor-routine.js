/**
 * LEVEL BUILDER editor: a creature's routine (js/map-routines.js) in plain words, inside its inspector
 * (js/builder/editor-creatures.js).
 *
 *   verbRoutines(ctx, ui)   one folded part a verb: what it wants first and what it says until then, what it
 *                           remembers, what changes hands, and (More) once, a sound, something later
 *   manners(ctx, ui)        one folded part for the creature: friends, noticing you, shyness, moods
 *   zoneThings(zone)        everything handed over anywhere on the map, for the lists of things
 *
 * What it remembers is typed as words with commas between, never as code:
 *   needs   petted, not asleep, holding bun, map bell rung    →  ["petted", "!asleep", "has:bun", "map:bell_rung"]
 *   sets    fed, no longer hungry, map bell rung               →  ["fed", "-hungry", "map:bell_rung"]
 */
import { CREATURE_LIMITS } from '../map-creatures.js?v=956f93d8';
import { CONDITION, CREATURE_SOUNDS, ROUTINE_LIMITS, ROUTINE_RANGES, SETTING, thingsOf } from '../map-routines.js?v=6ad6182d';

const plain = (flag) => flag.replace(/_/g, ' ');
const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));

/** PURE: a word or two as a flag or an id ("Warm bun" is warm_bun), or ''. */
export function flagOf(words) {
  return String(words || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^[^a-z]+|_+$/g, '').slice(0, 24).replace(/_+$/, '');
}

/** PURE: conditions, and what is remembered, as words. */
export const conditionWords = (list) => (list || []).map((c) => (c[0] === '!' ? 'not ' : '') + plain(c.replace(/^!/, '').replace(/^has:/, 'holding ').replace(/^map:/, 'map '))).join(', ');
export const settingWords = (list) => (list || []).map((c) => (c[0] === '-' ? 'no longer ' : '') + plain(c.replace(/^-/, '').replace(/^map:/, 'map '))).join(', ');

function parse(text, cut, mark, kinds, re) {
  const out = [];
  for (const raw of String(text || '').split(/[,\n]/)) {
    let w = raw.trim().toLowerCase();
    if (!w) continue;
    const off = cut.test(w);
    if (off) w = w.replace(cut, '');
    const kind = kinds.find((k) => k.re.test(w));
    const flag = flagOf(kind ? w.replace(kind.re, '') : w);
    const v = `${off ? mark : ''}${kind?.as || ''}${flag}`;
    if (!flag || !re.test(v)) return { error: `"${raw.trim()}" is not something it can remember. Use a word or two, like: petted` };
    if (!out.includes(v)) out.push(v);
  }
  if (out.length > ROUTINE_LIMITS.flags) return { error: `At most ${ROUTINE_LIMITS.flags} at a time.` };
  return { list: out };
}
const MAP = { re: /^map[ :]\s*/, as: 'map:' };
const HAS = { re: /^(?:holding\s+|has:)/, as: 'has:' };
/** PURE: the words back: { list } or { error }. */
export const parseConditions = (text) => parse(text, /^(?:not\s+|!)/, '!', [HAS, MAP], CONDITION);
export const parseSettings = (text) => parse(text, /^(?:no longer\s+|-)/, '-', [MAP], SETTING);

/** PURE: every thing handed over on the map, one of each: [{ id, name, pic }]. */
export function zoneThings(zone) {
  const out = new Map();
  for (const s of zone?.streets || []) for (const c of s?.street?.creatures || []) for (const { thing } of thingsOf(c)) if (thing.id && !out.has(thing.id)) out.set(thing.id, thing);
  return [...out.values()];
}

/** Which folded parts are open: the inspector is built again after every change. */
const open = new Set();
function fold(el, key, words, ...kids) {
  const d = el('details', { class: 'builder-routine', 'data-builder-routine': key, open: open.has(key) ? true : null }, el('summary', { text: words }), ...kids.flat().filter(Boolean));
  d.addEventListener('toggle', () => { if (d.open) open.add(key); else open.delete(key); });
  return d;
}

/** A thing's name and picture; `set` gets the whole thing, or null for none. */
function thingFields(ctx, ui, name, label, thing, set) {
  const { text, pick } = ui;
  const known = ctx.things || [];
  const make = (words) => {
    const id = flagOf(words);
    if (!words) return set(null);
    if (!id) return ctx.say('A thing\'s name starts with a letter.', 'bad');
    const same = known.find((t) => t.id === id);
    return set({ id, name: words, ...(thing?.pic || same?.pic ? { pic: thing?.pic || same.pic } : {}) });
  };
  return [
    text(`${name}-name`, label, thing?.name, ROUTINE_LIMITS.thing, make, known.length ? `Such as ${known[0].name}` : 'Such as Warm bun'),
    thing ? pick(`${name}-pic`, 'Its picture', [['', 'None: only its name'], ...(thing.pic && !ctx.arts.some((a) => a.name === thing.pic.sprite) ? [[thing.pic.sprite, ctx.words(thing.pic.sprite)]] : []), ...ctx.arts.map((a) => [a.name, a.words])], thing.pic?.sprite || '', (v) => {
      const a = ctx.arts.find((x) => x.name === v);
      const { pic: _, ...rest } = thing;
      const k = Math.min(1, 60 / Math.max(1, (Number(a?.w) || 80) / 2, (Number(a?.h) || 80) / 2));
      const side = (n) => clamp(Math.round(((Number(n) || 80) / 2) * k), ROUTINE_RANGES.pic);
      set(v ? { ...rest, pic: { sprite: v, w: side(a?.w), h: side(a?.h) } } : rest);
    }) : null,
  ];
}

/** Words it remembers: a text field that says what it could not read. */
function flagField(ctx, ui, name, label, list, words, read, set, placeholder) {
  return ui.text(name, label, words(list), 300, (v) => {
    const r = read(v);
    if (r.error) return ctx.say(r.error, 'bad');
    return set(r.list.length ? r.list : null);
  }, placeholder);
}

const with_ = (o, patch) => {
  const out = { ...o };
  for (const [k, v] of Object.entries(patch)) if (v === null || v === undefined || v === '' || v === false) delete out[k]; else out[k] = v;
  return out;
};

export function verbRoutines(ctx, ui) {
  const { el, item, dis } = ctx;
  const { text, pick, check, num } = ui;
  const verbs = item.verbs || [];
  const clips = [['', 'Nothing special'], ...Object.keys(item.clips || {}).map((k) => [k, k])];
  const sounds = [['', 'The usual'], ...Object.entries(CREATURE_SOUNDS)];
  return verbs.map((v, i) => {
    const p = `verb${i}`;
    const set = (patch, label = 'routine') => ctx.set({ verbs: verbs.map((x, j) => (j === i ? with_(x, patch) : x)) }, label);
    const waits = Boolean(v.needs?.length || v.takes);
    const how = v.hide ? 'hide' : v.refuse ? 'refuse' : 'why';
    const after = v.after;
    const later = (patch) => set({ after: with_(after, patch) });
    const bits = [waits ? 'wants something first' : '', v.takes ? 'takes' : '', v.gives ? 'gives' : '', after ? 'later' : '', v.once ? 'once' : ''].filter(Boolean);
    return fold(el, `${ctx.id}/${p}`, `Routine of "${v.label}"${bits.length ? `: ${bits.join(', ')}` : ''}`,
      flagField(ctx, ui, `${p}-needs`, 'Only when', v.needs, conditionWords, parseConditions, (needs) => set({ needs }), 'petted, not asleep, holding bun'),
      pick(`${p}-takes`, 'Takes from your hands', [['', 'Nothing'], ...(v.takes && !(ctx.things || []).some((t) => t.id === v.takes) ? [[v.takes, `${plain(v.takes)} (nobody gives it yet)`]] : []), ...(ctx.things || []).map((t) => [t.id, t.name])], v.takes || '', (takes) => set({ takes })),
      waits ? pick(`${p}-how`, 'Until then', [['why', 'It is greyed, with a reason'], ['refuse', 'You can try, and are told off'], ['hide', 'It is not on the menu']], how, (h) => set({ hide: h === 'hide', why: h === 'why' ? v.why || v.refuse?.says : null, refuse: h === 'refuse' ? v.refuse || { says: v.why || 'Not yet.' } : null })) : null,
      waits && how === 'why' ? text(`${p}-why`, 'The reason', v.why, ROUTINE_LIMITS.why, (why) => set({ why }), 'Give it some love first.') : null,
      waits && how === 'refuse' ? text(`${p}-refuse`, 'It says', v.refuse?.says, CREATURE_LIMITS.line, (says) => set({ refuse: says || v.refuse?.clip ? with_(v.refuse, { says }) : null }), 'Hands off until we are introduced.') : null,
      waits && how === 'refuse' ? pick(`${p}-refuse-clip`, 'And plays', clips, v.refuse?.clip || '', (clip) => set({ refuse: with_(v.refuse, { clip }) })) : null,
      flagField(ctx, ui, `${p}-sets`, 'Then it remembers', v.sets, settingWords, parseSettings, (sets) => set({ sets }), 'petted, no longer hungry'),
      thingFields(ctx, ui, `${p}-gives`, 'Puts in your hands', v.gives, (gives) => set({ gives })),
      fold(el, `${ctx.id}/${p}/more`, 'More',
        text(`${p}-tip`, 'Small line under the menu', v.tip, ROUTINE_LIMITS.tip, (tip) => set({ tip })),
        pick(`${p}-sound`, 'Sound', sounds, v.sound || '', (sound) => set({ sound })),
        check(`${p}-once`, v.once, 'Works only once a visit', (once) => set({ once })),
        check(`${p}-after`, after, 'Something happens later', (on) => set({ after: on ? { secs: 20 } : null })),
        after ? [
          el('div', { class: 'builder-grid' }, num(`${p}-after-secs`, 'After (seconds)', after.secs, (n) => later({ secs: clamp(n, ROUTINE_RANGES.secs) }), { min: '1', max: '600' })),
          text(`${p}-after-says`, 'It says then', after.says, CREATURE_LIMITS.line, (says) => later({ says }), 'I made you this.'),
          pick(`${p}-after-clip`, 'And plays', clips, after.clip || '', (clip) => later({ clip })),
          flagField(ctx, ui, `${p}-after-sets`, 'And remembers', after.sets, settingWords, parseSettings, (sets) => later({ sets }), 'laid an egg'),
          thingFields(ctx, ui, `${p}-after-gives`, 'Leaves at its feet', after.gives, (gives) => later({ gives })),
        ].flat() : null),
      dis.disabled ? null : el('p', { class: 'builder-sub', text: 'Words are up to you, with commas between. "holding bun" is what is in their hands, "map bell rung" is remembered by the whole map.' }));
  });
}

export function manners(ctx, ui) {
  const { el, item } = ctx;
  const { text, pick, area, check, num } = ui;
  const key = `${ctx.id}/manners`;
  const put = (k, v, label = k) => (v && Object.keys(v).length ? ctx.set({ [k]: v }, label) : ctx.unset([k], label));
  const clips = [['', 'As usual'], ...Object.keys(item.clips || {}).map((k) => [k, k])];
  const lines = (v, max) => { const out = v.split('\n').map((l) => l.trim().slice(0, CREATURE_LIMITS.line)).filter(Boolean).slice(0, max); return out.length ? out : null; };
  const { near, shy } = item;
  const moods = item.moods || [];
  const setMood = (i, patch) => put('moods', moods.map((m, j) => (j === i ? with_(m, patch) : m)), 'mood');
  const bits = [item.friend ? 'can be a friend' : '', near ? 'notices you' : '', shy ? 'shy' : '', moods.length ? `${moods.length} mood${moods.length === 1 ? '' : 's'}` : ''].filter(Boolean);
  return fold(el, key, `Manners and moods${bits.length ? `: ${bits.join(', ')}` : ''}`,
    text('friend', 'You are friends once it remembers', item.friend ? plain(item.friend) : '', 24, (v) => (flagOf(v) ? ctx.set({ friend: flagOf(v) }, 'friend') : ctx.unset(['friend'], 'friend')), 'trusts you'),
    check('near', near, 'Notices you walking up', (on) => put('near', on ? { dist: 180 } : null)),
    near ? [
      el('div', { class: 'builder-grid' }, num('near-dist', 'Within (px)', near.dist, (v) => put('near', { ...near, dist: clamp(v, ROUTINE_RANGES.dist) })), num('near-rest', 'At most every (s)', near.rest ?? 25, (v) => put('near', { ...near, rest: clamp(v, ROUTINE_RANGES.nearRest) }))),
      area('near-says', 'And says (a line each, in turn)', (near.says || []).join('\n'), 2, (v) => put('near', with_(near, { says: lines(v, ROUTINE_LIMITS.nearSays) }))),
      pick('near-clip', 'And plays', clips, near.clip || '', (clip) => put('near', with_(near, { clip }))),
      flagField(ctx, ui, 'near-when', 'Only when', near.when, conditionWords, parseConditions, (when) => put('near', with_(near, { when })), 'holding bun'),
    ].flat() : null,
    check('shy', shy, 'Shy: hides from anyone who runs about', (on) => put('shy', on ? { run: 260, back: 3 } : null)),
    shy ? [
      el('div', { class: 'builder-grid' }, num('shy-run', 'Running within (px)', shy.run, (v) => put('shy', { ...shy, run: clamp(v, ROUTINE_RANGES.run) })), num('shy-back', 'Back after (s standing still)', shy.back ?? 3, (v) => put('shy', { ...shy, back: clamp(v, ROUTINE_RANGES.back) }))),
      pick('shy-hide', 'Hides by', [['', 'Slipping out of sight'], ...clips.slice(1).map(([v, w]) => [v, `Playing ${w}, and staying like that`])], shy.hide || '', (hide) => put('shy', with_(shy, { hide }))),
    ] : null,
    moods.map((m, i) => fold(el, `${key}/mood${i}`, `Mood ${i + 1}: when ${conditionWords(m.when) || '?'}`,
      flagField(ctx, ui, `mood${i}-when`, 'When', m.when, conditionWords, parseConditions, (when) => (when ? setMood(i, { when }) : put('moods', moods.filter((_, j) => j !== i), 'mood')), 'Empty it to take the mood away'),
      area(`mood${i}-says`, 'Says, when greeted (a line each)', (m.says || []).join('\n'), 2, (v) => setMood(i, { says: lines(v, CREATURE_LIMITS.says) })),
      text(`mood${i}-about`, 'Under its name', m.about, CREATURE_LIMITS.about, (about) => setMood(i, { about }), 'As usual'),
      pick(`mood${i}-idle`, 'Stands in', clips, m.idle || '', (idle) => setMood(i, { idle })),
      pick(`mood${i}-refuse`, 'Turns things down in', clips, m.refuse || '', (refuse) => setMood(i, { refuse })),
      check(`mood${i}-still`, m.still, 'Stays where it is', (still) => setMood(i, { still })))),
    moods.length < ROUTINE_LIMITS.moods ? text('mood-new', 'Add a mood, for when', '', 200, (v) => {
      const r = parseConditions(v);
      if (r.error) return ctx.say(r.error, 'bad');
      if (!r.list.length) return null;
      open.add(`${key}/mood${moods.length}`);
      return put('moods', [...moods, { when: r.list }], 'mood');
    }, moods.length ? 'asleep' : 'not trusts you') : null,
    moods.length > 1 ? el('p', { class: 'builder-sub', text: 'The first mood that fits is the one it is in.' }) : null);
}
