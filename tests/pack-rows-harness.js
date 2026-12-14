/**
 * The pack popover's rows for one item class, built outside the browser the way game.js
 * renderPackPopover builds them (#1263): the item's own use row (a feature's, a buff item's, a food's), every
 * feature's pack verbs (with their sort hints), Drop at the foot, then sortPackRows. A rested player
 * at level 60 who knows every skill holds five of the item; anything else a feature asks the engine
 * for answers undefined. game.js's own use rows for Cubimal boxes, the Stoot doll and tickets are not modelled.
 */
import { getBuffItemInfo } from '../public/js/buffs.js?v=90f91ea5';
import { getItemUseInfo } from '../public/js/inventory.js?v=222eac99';
import { listSkills } from '../public/js/skills.js?v=1e9f9d46';
import { sortPackRows } from '../public/js/pack-verb-order.js?v=aea7450a';

const SKILLS = listSkills().map((s) => s.classTsid || s.id || s);

export function packEngine(classTsid) {
  const base = {
    inv: { [classTsid]: 5 },
    pc: { energy: 100, mood: 100, energyMax: 100, moodMax: 100, level: 60, imagination: 1e6 },
    hasBuff: () => false,
    activeBuffIds: () => [],
    learnedSkills: SKILLS,
    skills: { learned: SKILLS },
    toolState: {},
    player: { x: 0, y: 0 },
    interactables: [],
    unlockedAchievements: [],
    mode: 'solo',
    param: () => null,
  };
  return new Proxy(base, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' ? () => undefined : undefined) });
}

/**
 * Every feature's pack verbs, as the host lists them (feature-host.js packVerbs: `first` ones ahead),
 * each feature asked on its own so one that needs more of the engine than this one has is skipped.
 */
function featureVerbs(host, classTsid) {
  const engine = packEngine(classTsid);
  const out = [];
  for (const feature of host.features || []) {
    if (typeof feature.packVerbs !== 'function') continue;
    let verbs = [];
    try {
      verbs = feature.packVerbs(classTsid, engine, { stackCount: 5 }) || [];
    } catch {
      continue;
    }
    for (const verb of verbs) if (verb && typeof verb.id === 'string') out.push({ ...verb, featureId: feature.id });
  }
  return [...out.filter((v) => v.first === true), ...out.filter((v) => v.first !== true)];
}

/** The unsorted rows (use row, feature verbs, Drop) as renderPackPopover pushes them. */
export function packRowsUnsorted(host, classTsid) {
  const rows = [];
  // game.js getPackUseInfo: a feature's own use (packUseInfo), a buff item's, else the food or drink's.
  const engine = packEngine(classTsid);
  let use = null;
  try {
    use = host.query('packUseInfo', classTsid, engine);
  } catch {
    use = null;
  }
  const buff = getBuffItemInfo(classTsid);
  if (!use && buff?.def) use = { verb: buff.verb };
  if (!use) use = getItemUseInfo(classTsid);
  if (use?.verb && (use.usable !== false || use.showDisabled)) rows.push({ label: `${use.verb} one`, sortVerb: use.verb, source: 'use' });
  for (const v of featureVerbs(host, classTsid)) {
    rows.push({
      label: v.label,
      source: v.featureId,
      ...(v.sortVerb ? { sortVerb: v.sortVerb } : {}),
      ...(Number.isFinite(v.sortOn) ? { sortOn: v.sortOn } : {}),
      ...(v.first === true ? { first: true } : {}),
    });
  }
  rows.push({ label: 'Drop', sortTail: true, source: 'card' });
  return rows;
}

export function packRows(host, classTsid) {
  return sortPackRows(classTsid, packRowsUnsorted(host, classTsid));
}
