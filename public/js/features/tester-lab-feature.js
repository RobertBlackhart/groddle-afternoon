/**
 * The Testers' Lab (ours): permanent gated dark-room hangout for testers (> 25 report points)
 * and administrators. Pure data/rules/layout live in js/tester-lab.js.
 *
 * - Draws the dark-room light pools, animated decos (Teleporter_Beam, bureaucratic_hall_tv_1_animated,
 *   bureaucrat_farmgame), and all 6 interactive stations grounded on TESTER_LAB_FLOOR_Y.
 * - Held under instance hold 'tester_lab' (in PLACE_HOLDS: Camera Mode Snaps, chat, sitting,
 *   /code, and emotes work inside the lab; map travel uses the Exit Door or HUD Leave lab).
 * - Online multiplayer shares LAB_TESTERS via realtimeStreet(), syncing keepsakes, button gags,
 *   gs4 reboots, and the shared House Radio (vine-radio-feature.js partyRadio mode).
 *
 * QA (solo): /play/?autostart=1&fresh=1&questoffer=off&qa=testerlab
 */

import { addItem, ensureItem } from '../inventory.js?v=222eac99';
import { textureFromUrl } from '../textures.js?v=62457266';
import { standOnFeet } from '../sprite-feet.js?v=98e3e44a';
import { sceneAnim } from '../deco-anim.js?v=3d37552b';
import { getAmbientMusicConfig } from '../ambient-music.js?v=7b78d503';
import { radioPlaylist } from '../vine-radio.js?v=73986513';
import { FURNITURE_UPGRADES } from '../furniture-upgrades.js?v=00304ffb';
import { INTERROGATION_FALLBACK } from '../interrogation-room.js?v=f621c3b9';
import { mayTune, normalizeRadio, partyPick, radioSeekSec } from '../birthday-party.js?v=2505079e';
import {
  TESTER_LAB_ARRIVE_SCREEN,
  TESTER_LAB_BOUNDS,
  TESTER_LAB_BUTTON_GAGS,
  TESTER_LAB_CEILING_STYLE,
  TESTER_LAB_DOOR,
  TESTER_LAB_FLOOR_Y,
  TESTER_LAB_HIDDEN_GROUPS,
  TESTER_LAB_KEEPSAKES,
  TESTER_LAB_KEEPSAKE_META,
  TESTER_LAB_LABEL,
  TESTER_LAB_LIGHTS,
  TESTER_LAB_MP_STREET,
  TESTER_LAB_PROTOTYPES,
  TESTER_LAB_RADIO_SPOT,
  TESTER_LAB_REBOOT_LINE,
  TESTER_LAB_STATIONS,
  TESTER_LAB_TEXT,
  TESTER_LAB_TSID,
  isTesterLabTsid,
  normalizeTesterLabState,
  testerLabAllowed,
  testerLabEcology,
  testerLabPreview,
} from '../tester-lab.js?v=e5596d40';

export const TESTER_LAB_FEATURE_ID = 'tester-lab';
const HOLD = 'tester_lab';

const DOOR_CLASS = 'tester_lab_door';
const TELEPORTER_CLASS = 'tester_lab_teleporter';
const WORKBENCH_CLASS = 'tester_lab_workbench';
const LAPTOP_CLASS = 'tester_lab_laptop';
const BUTTON_CLASS = 'tester_lab_button';
const SERVER_CLASS = 'tester_lab_server';
const KEEPSAKES_CLASS = 'tester_lab_keepsakes';

const DARK_SCALE = 4;
const DARK = 'rgba(4, 7, 13, 0.91)';

let returnTo = null;
let labState = normalizeTesterLabState();
let radio = normalizeRadio();
let radioRecvAt = 0;
let radioTunedAt = 0;
let buttonCount = 0;
let last = '';
let qaStarted = false;
let leaving = false;
let mp = null; // { client, unsub }

let views = [];
let targets = [];
let darknessSpr = null;
let demonGlow = null;
let serverGlow = null;
let buttonGlow = null;
let keepsakeSprites = {}; // { [id]: sprite }
let workbenchTarget = null;
let keepsakesTarget = null;

let flickerUntil = 0;
let serverFlickerUntil = 0;
let animClock = 0;

let hud = null; // { bar, btn }
let modalHost = null;
let activeModal = null; // { kind, engine }

const isMp = (engine) => engine?.mode === 'multiplayer';
const here = (engine) => isTesterLabTsid(engine?.streetTsid);
const screen = (x, y) => ({ x: x - TESTER_LAB_BOUNDS.l, y: y - TESTER_LAB_BOUNDS.t });

function syncEngineState(engine) {
  if (!engine) return;
  if (engine.testerLabState && typeof engine.testerLabState === 'object') {
    engine.testerLabState.stylesUnlocked = labState.stylesUnlocked;
    engine.testerLabState.keepsakes = [...labState.keepsakes];
  } else {
    engine.testerLabState = {
      stylesUnlocked: labState.stylesUnlocked,
      keepsakes: [...labState.keepsakes],
    };
  }
}

function readEngineState(engine) {
  if (!engine?.testerLabState) return;
  const merged = normalizeTesterLabState({
    stylesUnlocked: labState.stylesUnlocked || engine.testerLabState.stylesUnlocked,
    keepsakes: [...labState.keepsakes, ...(engine.testerLabState.keepsakes || [])],
  });
  labState = merged;
  syncEngineState(engine);
}

function publish(engine) {
  engine?.setData?.('testerLab', here(engine) ? '1' : '');
  engine?.setData?.('testerLabStyles', labState.stylesUnlocked ? '1' : '');
  engine?.setData?.('testerLabKeepsakes', labState.keepsakes.join(','));
  engine?.setData?.('testerLabButtons', String(buttonCount));
  engine?.setData?.('testerLabLast', last);
}

function note(engine, text) {
  last = text;
  engine?.setData?.('testerLabLast', text);
}

/* ------------------------------------------------------------------ */
/* Styles & HUD / Modal Chrome                                        */
/* ------------------------------------------------------------------ */

const STYLE = `
.tlab-hud {
  position: absolute; z-index: calc(var(--z-notice) + 4); top: 56px; left: 16px;
  display: flex; align-items: center; gap: 10px; padding: 5px 8px 5px 12px; border-radius: 999px;
  color: #eaf2ff; background: rgba(16, 23, 35, 0.94);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45), inset 0 0 0 1.5px rgba(114, 178, 255, 0.35);
  font-family: var(--font-ui, system-ui, sans-serif); font-weight: 800; font-size: 13px; white-space: nowrap;
}
.tlab-hud[hidden] { display: none; }
.tlab-hud img { width: 22px; height: 22px; object-fit: contain; }
.tlab-hud .tlab-dot { width: 8px; height: 8px; border-radius: 50%; background: #5be3a4; box-shadow: 0 0 8px #5be3a4; }
.tlab-hud button {
  border: 0; border-radius: 999px; padding: 4px 12px; font: inherit; font-size: 12px; cursor: pointer;
  color: #0e1622; background: #8cc8ff; font-weight: 800;
}
.tlab-hud button:hover { background: #add9ff; }

.tlab-backdrop {
  position: fixed; inset: 0; z-index: calc(var(--z-modal, 2000) + 12);
  background: rgba(5, 9, 16, 0.72); backdrop-filter: blur(3px);
  display: flex; align-items: center; justify-content: center; padding: 18px;
}
.tlab-backdrop[hidden] { display: none; }
.tlab-dialog {
  width: min(760px, 100%); max-height: min(84vh, 720px); display: flex; flex-direction: column;
  background: #141c29; color: #ebf2ff; border-radius: 16px;
  border: 1px solid rgba(130, 176, 235, 0.28);
  box-shadow: 0 22px 60px rgba(0, 0, 0, 0.6);
  font-family: var(--font-ui, system-ui, sans-serif); overflow: hidden;
}
.tlab-dialog.is-narrow { width: min(540px, 100%); }
.tlab-head {
  display: flex; align-items: center; gap: 12px; padding: 14px 18px;
  background: linear-gradient(180deg, #1b2638, #141c29);
  border-bottom: 1px solid rgba(130, 176, 235, 0.2);
}
.tlab-head img { width: 32px; height: 32px; object-fit: contain; }
.tlab-head h2 { margin: 0; font-size: 18px; font-weight: 800; flex: 1; color: #f6f9ff; }
.tlab-head .tlab-close {
  border: 1px solid rgba(255, 255, 255, 0.16); background: rgba(255, 255, 255, 0.06);
  color: #cfe0ff; width: 30px; height: 30px; border-radius: 8px; font-size: 20px; line-height: 1; cursor: pointer;
}
.tlab-head .tlab-close:hover { background: rgba(255, 255, 255, 0.14); color: #fff; }
.tlab-body { padding: 16px 18px; overflow: auto; display: flex; flex-direction: column; gap: 14px; }
.tlab-lead { margin: 0; font-size: 13.5px; line-height: 1.5; color: #b9cae3; }

.tlab-card-list { display: flex; flex-direction: column; gap: 10px; }
.tlab-card {
  display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; border-radius: 12px;
  background: #1b2535; border: 1px solid rgba(130, 176, 235, 0.18);
}
.tlab-card-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.tlab-card h3 { margin: 0; font-size: 15.5px; color: #fff; }
.tlab-tag {
  font-size: 11px; font-weight: 800; padding: 2px 8px; border-radius: 999px;
  background: rgba(91, 227, 164, 0.15); color: #7af0ba; border: 1px solid rgba(91, 227, 164, 0.35);
}
.tlab-tag.is-gold { background: rgba(255, 209, 102, 0.14); color: #ffd97a; border-color: rgba(255, 209, 102, 0.36); }
.tlab-card p { margin: 0; font-size: 13px; line-height: 1.45; color: #b7c7df; }
.tlab-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 2px; }
.tlab-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  padding: 7px 14px; border-radius: 9px; border: 1px solid rgba(140, 200, 255, 0.32);
  background: #233349; color: #e8f3ff; text-decoration: none; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer;
}
.tlab-btn:hover:not(:disabled) { background: #2c415e; border-color: rgba(140, 200, 255, 0.6); }
.tlab-btn.primary { background: #4aa3ff; border-color: #6ab5ff; color: #081320; font-weight: 800; }
.tlab-btn.primary:hover:not(:disabled) { background: #6cb6ff; }
.tlab-btn:disabled { opacity: 0.55; cursor: default; }

.tlab-unlock-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  padding: 12px 14px; border-radius: 12px; background: #1c283b; border: 1px solid rgba(120, 185, 255, 0.28);
}
.tlab-group { display: flex; flex-direction: column; gap: 8px; }
.tlab-group-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.tlab-group h3 { margin: 0; font-size: 14px; color: #dceaff; }
.tlab-group small { font-size: 12px; color: #8ea5c7; }
.tlab-style-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(126px, 1fr)); gap: 8px;
}
.tlab-style-tile {
  display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 8px 6px;
  border-radius: 10px; background: #101723; border: 1px solid rgba(130, 176, 235, 0.14);
  text-align: center;
}
.tlab-style-tile img { width: 58px; height: 58px; object-fit: contain; }
.tlab-style-tile span { font-size: 11.5px; line-height: 1.25; color: #d5e4fa; font-weight: 600; }

.tlab-keepsake-row {
  display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-radius: 12px;
  background: #1b2535; border: 1px solid rgba(130, 176, 235, 0.2);
}
.tlab-keepsake-row img { width: 52px; height: 52px; object-fit: contain; flex: 0 0 52px; }
.tlab-keepsake-info { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.tlab-keepsake-info strong { font-size: 14.5px; color: #fff; }
.tlab-keepsake-info p { margin: 0; font-size: 12.5px; color: #b5c5dd; line-height: 1.4; }
`;

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById('tester-lab-feature-style')) return;
  const style = document.createElement('style');
  style.id = 'tester-lab-feature-style';
  style.textContent = STYLE;
  document.head.appendChild(style);
}

function buildHud(engine) {
  if (hud?.bar?.isConnected || typeof document === 'undefined') return;
  ensureStyles();
  const host = document.getElementById('hog-haul-hud')?.parentElement || document.body;
  const bar = document.createElement('section');
  bar.id = 'tester-lab-hud';
  bar.className = 'tlab-hud';
  bar.hidden = true;
  bar.setAttribute('aria-live', 'polite');
  const dot = document.createElement('span');
  dot.className = 'tlab-dot';
  dot.setAttribute('aria-hidden', 'true');
  const img = document.createElement('img');
  img.alt = '';
  img.src = 'assets/sprites/furniture/upgrades/furniture_tabledeco/139@3x.webp';
  const title = document.createElement('span');
  title.textContent = TESTER_LAB_LABEL;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.tlabLeave = '';
  btn.textContent = TESTER_LAB_TEXT.leave;
  btn.title = TESTER_LAB_TEXT.leaveTip;
  btn.addEventListener('click', () => leaveTesterLab(engine));
  bar.append(dot, img, title, btn);
  host.appendChild(bar);
  hud = { bar, btn };
}

function renderHud(engine) {
  if (!hud) return;
  hud.bar.hidden = !here(engine);
}

function ensureModalHost() {
  if (modalHost?.isConnected || typeof document === 'undefined') return modalHost;
  ensureStyles();
  modalHost = document.createElement('div');
  modalHost.id = 'tester-lab-modal';
  modalHost.className = 'tlab-backdrop';
  modalHost.hidden = true;
  modalHost.addEventListener('click', (e) => {
    if (e.target === modalHost) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeModal) {
      e.stopPropagation();
      closeModal();
    }
  });
  document.body.appendChild(modalHost);
  return modalHost;
}

export function closeModal() {
  activeModal = null;
  if (modalHost) {
    modalHost.hidden = true;
    modalHost.replaceChildren();
  }
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, '');
    else if (v !== false && v != null) node.setAttribute(k, String(v));
  }
  for (const child of [].concat(children)) {
    if (child != null) node.append(child);
  }
  return node;
}

function openDialog(kind, engine, { title, icon, narrow = false }, contentNodes) {
  const host = ensureModalHost();
  if (!host) return;
  activeModal = { kind, engine };
  const closeBtn = el('button', {
    type: 'button',
    class: 'tlab-close',
    'aria-label': 'Close',
    text: '×',
    onclick: () => closeModal(),
  });
  const head = el('div', { class: 'tlab-head' }, [
    icon ? el('img', { src: icon, alt: '' }) : null,
    el('h2', { text: title }),
    closeBtn,
  ]);
  const body = el('div', { class: 'tlab-body' }, contentNodes);
  const dlg = el('div', {
    class: `tlab-dialog${narrow ? ' is-narrow' : ''}`,
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': title,
    'data-tlab-modal': kind,
  }, [head, body]);
  host.replaceChildren(dlg);
  host.hidden = false;
  closeBtn.focus?.({ preventScroll: true });
}

/* ------------------------------------------------------------------ */
/* Station Modals                                                     */
/* ------------------------------------------------------------------ */

function openTeleporterModal(engine) {
  const cards = TESTER_LAB_PROTOTYPES.map((p) => {
    const actions = Array.isArray(p.extraLinks) && p.extraLinks.length
      ? p.extraLinks.map((lnk, i) => el('a', {
        class: `tlab-btn${i === 0 ? ' primary' : ''}`,
        href: lnk.href,
        target: '_blank',
        rel: 'noopener',
        text: lnk.label,
      }))
      : [el('a', {
        class: 'tlab-btn primary',
        href: p.href,
        target: '_blank',
        rel: 'noopener',
        text: `Launch ${p.name}`,
      })];
    return el('div', { class: 'tlab-card', 'data-proto-id': p.id }, [
      el('div', { class: 'tlab-card-row' }, [
        el('h3', { text: p.name }),
        p.tag ? el('span', { class: 'tlab-tag', text: p.tag }) : null,
      ]),
      el('p', { text: p.desc }),
      el('div', { class: 'tlab-actions' }, actions),
    ]);
  });
  openDialog('teleporter', engine, {
    title: 'Prototype Teleporter',
    icon: 'assets/decos/groddle/Teleporter_Base.webp',
    narrow: true,
  }, [
    el('p', { class: 'tlab-lead', text: 'Jump straight into unreleased experiments and tester tools. Links open in a new tab so your session in the Lab stays put.' }),
    el('div', { class: 'tlab-card-list' }, cards),
  ]);
  note(engine, 'modal:teleporter');
}

function unlockExtraStyles(engine) {
  if (labState.stylesUnlocked) return;
  labState = normalizeTesterLabState({ ...labState, stylesUnlocked: true });
  syncEngineState(engine);
  engine.playSound?.('LEVEL_UP', { volume: 0.45 });
  engine.toast?.(TESTER_LAB_TEXT.unlockedToast, 4600);
  engine.pushActivity?.(TESTER_LAB_TEXT.unlockedToast);
  engine.save?.();
  if (workbenchTarget) workbenchTarget.subtitle = '21 styles + greenhouse ceiling unlocked';
  note(engine, 'styles-unlocked');
  publish(engine);
  if (activeModal?.kind === 'workbench') openWorkbenchModal(engine);
}

function openWorkbenchModal(engine) {
  readEngineState(engine);
  const unlocked = labState.stylesUnlocked;
  const statusBar = el('div', { class: 'tlab-unlock-bar' }, [
    unlocked
      ? el('div', { class: 'tlab-card-row' }, [
        el('span', { class: 'tlab-tag', text: 'Unlocked' }),
        el('span', { class: 'tlab-lead', text: 'All 21 hidden furniture styles and Test Greenhouse Ceiling are active in your home Decorate picker.' }),
      ])
      : el('span', { class: 'tlab-lead', text: 'Unlock 21 hidden Glitch furniture styles and the unreleased Test Greenhouse Ceiling for your home Decorate picker.' }),
    unlocked
      ? null
      : el('button', {
        type: 'button',
        class: 'tlab-btn primary',
        'data-tlab-unlock-styles': '1',
        text: 'Unlock All Extra Styles',
        onclick: () => unlockExtraStyles(engine),
      }),
  ]);

  const sections = TESTER_LAB_HIDDEN_GROUPS.map((grp) => {
    const tiles = grp.items.map(({ classTsid, id }) => {
      const row = FURNITURE_UPGRADES[classTsid]?.upgrades?.[id];
      const name = String(row?.name || `${classTsid} #${id}`).trim();
      const src = row?.art?.path || '';
      return el('div', { class: 'tlab-style-tile', 'data-lab-style': `${classTsid}:${id}` }, [
        src ? el('img', { src, alt: name, loading: 'lazy' }) : null,
        el('span', { text: name }),
      ]);
    });
    return el('section', { class: 'tlab-group' }, [
      el('div', { class: 'tlab-group-head' }, [
        el('h3', { text: grp.title }),
        el('small', { text: grp.subtitle }),
      ]),
      el('div', { class: 'tlab-style-grid' }, tiles),
    ]);
  });

  // Add Test Greenhouse Ceiling section
  sections.push(el('section', { class: 'tlab-group' }, [
    el('div', { class: 'tlab-group-head' }, [
      el('h3', { text: 'Bonus Ceiling Finish' }),
      el('small', { text: 'Extracted from home_wallpaper.swf for tester homes.' }),
    ]),
    el('div', { class: 'tlab-style-grid' }, [
      el('div', { class: 'tlab-style-tile', 'data-lab-ceiling': TESTER_LAB_CEILING_STYLE.key }, [
        el('img', { src: TESTER_LAB_CEILING_STYLE.swatch, alt: TESTER_LAB_CEILING_STYLE.name, loading: 'lazy' }),
        el('span', { text: TESTER_LAB_CEILING_STYLE.name }),
      ]),
    ]),
  ]));

  openDialog('workbench', engine, {
    title: 'Extra Decoration Styles',
    icon: 'assets/sprites/furniture/upgrades/furniture_tabledeco/139@3x.webp',
  }, [statusBar, ...sections]);
  note(engine, 'modal:workbench');
}

function openLaptopModal(engine) {
  openDialog('laptop', engine, {
    title: 'Coding Desk (/code)',
    icon: 'assets/sprites/code-mode/laptop_open.png',
    narrow: true,
  }, [
    el('p', { class: 'tlab-lead', text: 'Testers with over 25 report points have /code unlocked everywhere in Ur. Type /code in chat to sit down with your laptop, watch lines of code rise off the screen, and occasionally spot a tiny hopping bug.' }),
    el('div', { class: 'tlab-card' }, [
      el('div', { class: 'tlab-card-row' }, [
        el('h3', { text: 'Try /code right now' }),
        el('span', { class: 'tlab-tag', text: 'Unlocked' }),
      ]),
      el('p', { text: 'Sit down right here in the Lab with your laptop open. Walk, jump, or run /code again to pack it away.' }),
      el('div', { class: 'tlab-actions' }, [
        el('button', {
          type: 'button',
          class: 'tlab-btn primary',
          'data-tlab-try-code': '1',
          text: 'Try /code here',
          onclick: () => {
            closeModal();
            const res = engine.query?.('codeCommand', engine);
            if (!res?.ok && res?.line) engine.toast?.(res.line, 2600);
          },
        }),
      ]),
    ]),
  ]);
  note(engine, 'modal:laptop');
}

function claimKeepsake(engine, id) {
  if (!TESTER_LAB_KEEPSAKES.includes(id)) return;
  readEngineState(engine);
  if (labState.keepsakes.includes(id)) {
    engine.toast?.(TESTER_LAB_TEXT.keepsakeAlready, 2600);
    return;
  }
  if (isMp(engine)) {
    const client = mp?.client || engine.query?.('realtimeClient');
    if (!client?.send || client.send('lab_keepsake', { c: id }) === false) {
      engine.toast?.(TESTER_LAB_TEXT.offline, 2600);
    }
    return;
  }
  grantKeepsakeLocal(engine, id);
}

function grantKeepsakeLocal(engine, id) {
  if (!TESTER_LAB_KEEPSAKES.includes(id)) return;
  if (!labState.keepsakes.includes(id)) {
    labState = normalizeTesterLabState({ ...labState, keepsakes: [...labState.keepsakes, id] });
  }
  syncEngineState(engine);
  ensureItem(id);
  if (engine.inv) addItem(engine.inv, id, 1);
  const meta = TESTER_LAB_KEEPSAKE_META[id];
  const label = meta?.name || id;
  engine.playSound?.('ITEM_PICKUP', { volume: 0.5 });
  engine.toast?.(TESTER_LAB_TEXT.keepsakeClaimed(label), 3600);
  engine.pushActivity?.(TESTER_LAB_TEXT.keepsakeClaimed(label));
  engine.refreshPack?.();
  engine.save?.();
  refreshKeepsakeProps();
  note(engine, `keepsake:${id}`);
  publish(engine);
  if (activeModal?.kind === 'keepsakes') openKeepsakesModal(engine);
}

function openKeepsakesModal(engine) {
  readEngineState(engine);
  const rows = TESTER_LAB_KEEPSAKES.map((id) => {
    const meta = TESTER_LAB_KEEPSAKE_META[id];
    const claimed = labState.keepsakes.includes(id);
    return el('div', { class: 'tlab-keepsake-row', 'data-keepsake': id }, [
      el('img', { src: meta.icon, alt: meta.name }),
      el('div', { class: 'tlab-keepsake-info' }, [
        el('div', { class: 'tlab-card-row' }, [
          el('strong', { text: meta.name }),
          el('span', { class: 'tlab-tag is-gold', text: 'Untradeable keepsake' }),
        ]),
        el('p', { text: meta.desc }),
      ]),
      el('button', {
        type: 'button',
        class: `tlab-btn${claimed ? '' : ' primary'}`,
        disabled: claimed,
        'data-tlab-claim': id,
        text: claimed ? 'Claimed' : 'Claim',
        onclick: () => claimKeepsake(engine, id),
      }),
    ]);
  });
  openDialog('keepsakes', engine, {
    title: 'Tester Keepsakes',
    icon: 'assets/sprites/icons/artifact_goggles@3x.webp',
    narrow: true,
  }, [
    el('p', { class: 'tlab-lead', text: 'Every tester in the Lab may claim one of each untradeable keepsake for their pack.' }),
    el('div', { class: 'tlab-card-list' }, rows),
  ]);
  note(engine, 'modal:keepsakes');
}

/* ------------------------------------------------------------------ */
/* Button Gags & Server Reboot                                        */
/* ------------------------------------------------------------------ */

function pressRedButton(engine) {
  if (isMp(engine)) {
    const client = mp?.client || engine.query?.('realtimeClient');
    if (!client?.send || client.send('lab_button', {}) === false) {
      engine.toast?.(TESTER_LAB_TEXT.offline, 2600);
    }
    return;
  }
  buttonCount += 1;
  triggerButtonGag(engine, buttonCount, '');
}

function triggerButtonGag(engine, count, who = '') {
  const n = Math.max(1, Number(count) || buttonCount || 1);
  buttonCount = n;
  flickerUntil = Date.now() + 1400;
  const gag = TESTER_LAB_BUTTON_GAGS[(n - 1) % TESTER_LAB_BUTTON_GAGS.length];
  const prefix = who ? `${who} pressed DO NOT PRESS (#${n}): ` : `DO NOT PRESS (#${n}): `;
  const line = `${prefix}${gag}`;
  engine.playSound?.('ITEM_DROP', { volume: 0.55 });
  const at = screen(TESTER_LAB_STATIONS.button.x, TESTER_LAB_STATIONS.button.y);
  engine.floatText?.(at.x, at.y - 36, `#${n}!`, 0xff7b7b);
  engine.toast?.(line, 4400);
  engine.pushActivity?.(line);
  note(engine, `button:${n}`);
  publish(engine);
}

function rebootServer(engine) {
  if (isMp(engine)) {
    const client = mp?.client || engine.query?.('realtimeClient');
    if (!client?.send || client.send('lab_server_reboot', {}) === false) {
      engine.toast?.(TESTER_LAB_TEXT.offline, 2600);
    }
    return;
  }
  triggerServerReboot(engine, '');
}

function triggerServerReboot(engine, who = '') {
  serverFlickerUntil = Date.now() + 1800;
  const line = who ? `${who} rebooted gs4. ${TESTER_LAB_REBOOT_LINE}` : TESTER_LAB_REBOOT_LINE;
  engine.playSound?.('UI_TOGGLE', { volume: 0.55 });
  const at = screen(TESTER_LAB_STATIONS.serverRack.x, TESTER_LAB_STATIONS.serverRack.y);
  engine.floatText?.(at.x, at.y - 120, 'gs4:443 rebooting...', 0x80e8ff);
  engine.toast?.(line, 4600);
  engine.pushActivity?.(line);
  note(engine, 'reboot:gs4');
  publish(engine);
}

/* ------------------------------------------------------------------ */
/* Shared Lab Radio (via vine-radio-feature.js party mode)            */
/* ------------------------------------------------------------------ */

function radioLabelOf(pick) {
  return radioPlaylist(pick, { config: getAmbientMusicConfig() })?.label || 'music';
}

function isLabRadioKeeper(engine) {
  return globalThis.GRODDLE_MP_BOOT?.admin === true || !isMp(engine);
}

function setLabRadio(engine, next) {
  if (!here(engine)) return false;
  const keeper = isLabRadioKeeper(engine);
  const ok = mayTune(radio, { keeper, lastAt: radioTunedAt });
  if (!ok.ok) {
    engine.toast?.(ok.text, 2600);
    return false;
  }
  const pick = next?.pick ? partyPick(next.pick) : '';
  if (next?.on && !pick && !radio.pick) return false;
  radioTunedAt = Date.now();
  if (isMp(engine)) {
    const client = mp?.client || engine.query?.('realtimeClient');
    if (!client?.send || client.send('lab_radio', next?.on ? { on: true, ...(pick ? { pick } : {}) } : { on: false }) === false) {
      engine.toast?.(TESTER_LAB_TEXT.offline, 2600);
      return false;
    }
    return true;
  }
  const at = Date.now();
  applyRadio(engine, { ...radio, on: Boolean(next?.on), pick: pick || radio.pick, by: 'You', at, now: at });
  return true;
}

function lockLabRadio(engine, locked) {
  if (!here(engine) || !isLabRadioKeeper(engine)) return false;
  if (isMp(engine)) {
    const client = mp?.client || engine.query?.('realtimeClient');
    return Boolean(client?.send && client.send('lab_radio_lock', { locked: Boolean(locked) }) !== false);
  }
  const at = Date.now();
  applyRadio(engine, { ...radio, locked: Boolean(locked), locked_by: locked ? 'You' : '', at: radio.at, now: at });
  return true;
}

function applyRadio(engine, seed, { quiet = false } = {}) {
  const before = radio;
  radio = normalizeRadio(seed);
  radioRecvAt = Date.now();
  if (!quiet && here(engine)) {
    const who = radio.by || 'Someone';
    if (radio.on && (radio.pick !== before.pick || !before.on || radio.at !== before.at)) {
      engine.pushActivity?.(`${who} tuned the Lab Radio to ${radioLabelOf(radio.pick)}.`);
    } else if (!radio.on && before.on) {
      engine.pushActivity?.(`${who} stopped the Lab Radio.`);
    }
  }
  engine.query?.('vineRadioSync', engine);
  publish(engine);
}

/* ------------------------------------------------------------------ */
/* Pixi Rendering: Darkness, Animated Decos & Grounded Stations       */
/* ------------------------------------------------------------------ */

function addProp(engine, url, wx, wy, w, h, zIndex = 10, extra = {}) {
  const { PIXI } = engine;
  const spr = new PIXI.Sprite(textureFromUrl(url));
  standOnFeet(spr);
  const at = screen(wx, wy);
  spr.x = at.x;
  spr.y = at.y;
  spr.width = w;
  spr.height = h;
  spr.zIndex = zIndex;
  spr.eventMode = 'none';
  if (extra.alpha != null) spr.alpha = extra.alpha;
  if (extra.label) spr.label = extra.label;
  engine.entityLayer.addChild(spr);
  views.push(spr);
  return spr;
}

/** Draw a single cropped frame (idx) from a horizontal machine-apart spritesheet. */
function addCroppedProp(engine, url, { fw, fh, idx = 2 }, wx, wy, targetH, zIndex = 10, extra = {}) {
  const { PIXI } = engine;
  const baseTex = textureFromUrl(url);
  const targetW = Math.round(targetH * (fw / fh));
  const spr = new PIXI.Sprite(PIXI.Texture.EMPTY);
  spr.anchor.set(0.5, 1);
  const at = screen(wx, wy);
  spr.x = at.x;
  spr.y = at.y;
  spr.zIndex = zIndex;
  spr.eventMode = 'none';
  if (extra.label) spr.label = extra.label;
  const applyCrop = () => {
    if (spr.destroyed || spr._cropped) return;
    const src = baseTex.source;
    const sw = src?.pixelWidth || src?.width || baseTex.width || 0;
    if (sw < fw * (idx + 1)) return;
    spr._cropped = true;
    const frameTex = new PIXI.Texture({ source: src, frame: new PIXI.Rectangle(fw * idx, 0, fw, fh) });
    spr.texture = frameTex;
    spr._ownFrame = frameTex;
    spr.width = targetW;
    spr.height = targetH;
  };
  applyCrop();
  if (!spr._cropped) {
    baseTex.source?.on?.('update', applyCrop);
    spr.onRender = applyCrop;
  }
  engine.entityLayer.addChild(spr);
  views.push(spr);
  return spr;
}

function addStationHitbox(engine, { classId, label, subtitle, wx, wy, w, h, zIndex = 28, chooserIcon }) {
  const { PIXI } = engine;
  const at = screen(wx, wy);
  const box = new PIXI.Container();
  box.x = at.x;
  box.y = at.y;
  box.zIndex = zIndex;
  box._worldHitW = w;
  box._worldHitH = h;
  box.hitArea = new PIXI.Rectangle(-w / 2, -h, w, h);
  box.eventMode = 'static';
  box.cursor = 'pointer';

  // Subtle hover highlight ring grounded at the station
  const hover = new PIXI.Graphics()
    .roundRect(-w / 2 + 4, -h + 4, w - 8, h - 6, 10)
    .stroke({ color: 0x8cc8ff, width: 2, alpha: 0.45 })
    .fill({ color: 0x6cb5ff, alpha: 0.06 });
  hover.visible = false;
  hover.eventMode = 'none';
  box.addChild(hover);
  box.on('pointerover', () => { hover.visible = true; });
  box.on('pointerout', () => { hover.visible = false; });

  engine.entityLayer.addChild(box);
  views.push(box);
  const target = engine.register({
    classId,
    featureId: TESTER_LAB_FEATURE_ID,
    label,
    subtitle,
    sprite: box,
    ...(chooserIcon ? { chooserIcon } : {}),
  });
  targets.push(target);
  return { box, target };
}

function drawDarkness(engine) {
  const { PIXI } = engine;
  if (typeof document === 'undefined' || !engine.fxLayer) return;
  const B = TESTER_LAB_BOUNDS;
  const w = Math.ceil((B.r - B.l) / DARK_SCALE);
  const h = Math.ceil((B.b - B.t) / DARK_SCALE);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = DARK;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-out';
  for (const L of TESTER_LAB_LIGHTS) {
    const c = screen(L.x, L.y);
    ctx.save();
    ctx.translate(c.x / DARK_SCALE, c.y / DARK_SCALE);
    ctx.scale(1, L.ry / L.rx);
    const r = L.rx / DARK_SCALE;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    const peak = 1 - (L.a || 0);
    g.addColorStop(0, `rgba(0,0,0,${peak})`);
    g.addColorStop(0.45, `rgba(0,0,0,${peak * 0.86})`);
    g.addColorStop(0.8, `rgba(0,0,0,${peak * 0.32})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
  // Subtle tungsten / cool-lab glow under the 3 bulbs
  ctx.globalCompositeOperation = 'source-over';
  for (const L of TESTER_LAB_LIGHTS.slice(0, 4)) {
    const c = screen(L.x, L.y);
    ctx.save();
    ctx.translate(c.x / DARK_SCALE, c.y / DARK_SCALE);
    ctx.scale(1, L.ry / L.rx);
    const r = L.rx / DARK_SCALE;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(150, 208, 255, 0.08)');
    g.addColorStop(1, 'rgba(150, 208, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
  const spr = new PIXI.Sprite(PIXI.Texture.from(canvas));
  spr.scale.set(DARK_SCALE);
  spr.eventMode = 'none';
  spr.label = 'tester-lab-darkness';
  spr._ownTexture = true;
  engine.fxLayer.addChildAt(spr, 0);
  views.push(spr);
  darknessSpr = spr;

  const edge = new PIXI.Graphics()
    .rect(-4000, -4000, 8000 + (B.r - B.l), 4000).fill({ color: 0x04070d, alpha: 0.96 })
    .rect(-4000, B.b - B.t, 8000 + (B.r - B.l), 4000).fill({ color: 0x04070d, alpha: 0.96 })
    .rect(-4000, 0, 4000, B.b - B.t).fill({ color: 0x04070d, alpha: 0.96 })
    .rect(B.r - B.l, 0, 4000, B.b - B.t).fill({ color: 0x04070d, alpha: 0.96 });
  edge.eventMode = 'none';
  edge.label = 'tester-lab-darkness-edge';
  engine.fxLayer.addChildAt(edge, 1);
  views.push(edge);
}

function spawnLabProps(engine) {
  const { PIXI } = engine;
  const y = TESTER_LAB_FLOOR_Y;

  // 1. Exit Door hitbox (x = -530)
  addStationHitbox(engine, {
    classId: DOOR_CLASS,
    label: TESTER_LAB_TEXT.door,
    subtitle: TESTER_LAB_TEXT.doorSub,
    wx: TESTER_LAB_DOOR.x,
    wy: TESTER_LAB_DOOR.y,
    w: TESTER_LAB_DOOR.w,
    h: TESTER_LAB_DOOR.h,
    zIndex: 25,
  });

  // 2. Prototype Teleporter (x = -350): animated Teleporter_Beam aligned with Teleporter_Base
  {
    const at = screen(-350, y + 12);
    const beam = sceneAnim(PIXI, 'Teleporter_Beam', at.x, at.y, { scale: 0.34, ax: 0.5, ay: 1 });
    beam.zIndex = 6;
    beam.alpha = 0.85;
    beam.eventMode = 'none';
    beam.label = 'tester-lab-teleporter-beam';
    engine.entityLayer.addChild(beam);
    views.push(beam);

    addStationHitbox(engine, {
      classId: TELEPORTER_CLASS,
      label: TESTER_LAB_TEXT.teleporter,
      subtitle: TESTER_LAB_TEXT.teleporterSub,
      wx: -350,
      wy: y,
      w: 145,
      h: 255,
      zIndex: 26,
      chooserIcon: 'assets/decos/groddle/Teleporter_Base.webp',
    });
  }

  // 3. Blueprint Workbench & Extra Styles (x = -125)
  {
    // Lab Counter (258@3x: 337x84 @1x, foot -22, platY 38 -> top is 60px above art bottom; at 0.65x -> 219x55, top 39px above bottom)
    addProp(engine, 'assets/sprites/furniture/upgrades/furniture_counter/258@3x.webp', -125, y + 8, 219, 55, 8, { label: 'tlab-counter' });
    const topY = y - 31;
    // Vintage Egg ][ Computer on left-center of counter
    addProp(engine, 'assets/sprites/furniture/upgrades/furniture_tabledeco/139@3x.webp', -172, topY, 48, 56, 10, { label: 'tlab-egg-pc' });
    // Scattered TEST Blocko bricks (373/374/375) on counter right
    addProp(engine, 'assets/sprites/furniture/upgrades/furniture_tabledeco/373@3x.webp', -88, topY, 30, 21, 10, { label: 'tlab-blocko-blue' });
    addProp(engine, 'assets/sprites/furniture/upgrades/furniture_tabledeco/374@3x.webp', -58, topY, 30, 21, 11, { label: 'tlab-blocko-red' });
    addProp(engine, 'assets/sprites/furniture/upgrades/furniture_tabledeco/375@3x.webp', -73, topY - 15, 30, 21, 12, { label: 'tlab-blocko-yellow' });

    const { target } = addStationHitbox(engine, {
      classId: WORKBENCH_CLASS,
      label: TESTER_LAB_TEXT.workbench,
      subtitle: labState.stylesUnlocked ? '21 styles + greenhouse ceiling unlocked' : TESTER_LAB_TEXT.workbenchSub,
      wx: -125,
      wy: y + 4,
      w: 224,
      h: 120,
      zIndex: 26,
      chooserIcon: 'assets/sprites/furniture/upgrades/furniture_tabledeco/139@3x.webp',
    });
    workbenchTarget = target;
  }

  // 4. Coding & Dev Desk (x = +85)
  {
    // Animated bureaucratic TV mounted above the cubicle partition
    const tvAt = screen(85, y - 208);
    const tv = sceneAnim(PIXI, 'bureaucratic_hall_tv_1_animated', tvAt.x, tvAt.y, { scale: 0.35, ax: 0.5, ay: 1 });
    tv.zIndex = 6;
    tv.eventMode = 'none';
    tv.label = 'tlab-wall-tv';
    engine.entityLayer.addChild(tv);
    views.push(tv);

    const deskTop = y - 68;
    // Open Coding Laptop
    addProp(engine, 'assets/sprites/code-mode/laptop_open.png', 62, deskTop + 2, 46, 40, 11, { label: 'tlab-laptop' });
    // Animated bureaucrat_farmgame monitor on desk center
    const monAt = screen(106, deskTop + 8);
    const mon = sceneAnim(PIXI, 'bureaucrat_farmgame', monAt.x, monAt.y, { scale: 0.28, ax: 0.5, ay: 1 });
    mon.zIndex = 10;
    mon.eventMode = 'none';
    mon.label = 'tlab-farmgame';
    engine.entityLayer.addChild(mon);
    views.push(mon);

    // Retrofitted CRT Monitor SDB beside the desk
    addProp(engine, 'assets/sprites/furniture/upgrades/bag_furniture_sdb/234@3x.webp', 202, y + 6, 58, 63, 9, { label: 'tlab-crt-sdb' });

    // Coding Laptop interactive hitbox
    addStationHitbox(engine, {
      classId: LAPTOP_CLASS,
      label: TESTER_LAB_TEXT.laptop,
      subtitle: TESTER_LAB_TEXT.laptopSub,
      wx: 84,
      wy: deskTop + 4,
      w: 92,
      h: 82,
      zIndex: 27,
      chooserIcon: 'assets/sprites/code-mode/laptop_open.png',
    });

    // Red DO NOT PRESS depression_button (x = +146)
    const btnPos = TESTER_LAB_STATIONS.button;
    const bAt = screen(btnPos.x, btnPos.y);
    buttonGlow = new PIXI.Graphics()
      .ellipse(0, -10, 26, 16)
      .fill({ color: 0xff3b3b, alpha: 0.24 });
    buttonGlow.x = bAt.x;
    buttonGlow.y = bAt.y;
    buttonGlow.zIndex = 12;
    buttonGlow.eventMode = 'none';
    engine.entityLayer.addChild(buttonGlow);
    views.push(buttonGlow);

    addProp(engine, 'assets/sprites/icons/depression_button@3x.webp', btnPos.x, btnPos.y + 2, 44, 21, 13, { label: 'tlab-red-button' });

    addStationHitbox(engine, {
      classId: BUTTON_CLASS,
      label: TESTER_LAB_TEXT.button,
      subtitle: TESTER_LAB_TEXT.buttonSub,
      wx: btnPos.x,
      wy: btnPos.y + 4,
      w: 52,
      h: 40,
      zIndex: 29,
      chooserIcon: 'assets/sprites/icons/depression_button@3x.webp',
    });
  }

  // 5. gs4 Game Server Rack (x = +315)
  {
    // Wall LCDs above the rack
    addProp(engine, 'assets/sprites/furniture/upgrades/furniture_walldeco/191@3x.webp', 274, y - 122, 96, 55, 7, { label: 'tlab-lcd-cyano' });
    addProp(engine, 'assets/sprites/furniture/upgrades/furniture_walldeco/192@3x.webp', 368, y - 124, 76, 48, 7, { label: 'tlab-lcd-radar' });

    // Server ambient glow (flashes on reboot)
    const sAt = screen(312, y - 48);
    serverGlow = new PIXI.Graphics()
      .ellipse(0, 0, 56, 62)
      .fill({ color: 0x52e0ff, alpha: 0.14 });
    serverGlow.x = sAt.x;
    serverGlow.y = sAt.y;
    serverGlow.zIndex = 7;
    serverGlow.eventMode = 'none';
    engine.entityLayer.addChild(serverGlow);
    views.push(serverGlow);

    // Sci-Fi Industrial SDB + gameserver rack unit seated flush on top
    addProp(engine, 'assets/sprites/furniture/upgrades/bag_furniture_sdb/548@3x.webp', 312, y + 8, 64, 85, 9, { label: 'tlab-scifi-sdb' });
    addProp(engine, 'assets/sprites/icons/gameserver@3x.webp', 312, y - 52, 64, 24, 11, { label: 'tlab-gameserver' });

    // Half-built disassembled machines (single cropped frame idx 2 from each 5-frame horizontal sheet)
    addCroppedProp(engine, 'assets/sprites/machines/blockmaker-apart.webp', { fw: 136, fh: 135, idx: 2 }, 252, y + 2, 66, 8, { label: 'tlab-blockmaker-apart' });
    addCroppedProp(engine, 'assets/sprites/machines/fuelmaker-apart.webp', { fw: 118, fh: 155, idx: 2 }, 368, y + 2, 74, 8, { label: 'tlab-fuelmaker-apart' });
    addCroppedProp(engine, 'assets/sprites/machines/metalmaker-apart.webp', { fw: 128, fh: 157, idx: 2 }, 468, y + 2, 68, 8, { label: 'tlab-metalmaker-apart' });

    // MaintenanceBot M-64 standing guard beside the rack
    addProp(engine, 'assets/sprites/encyclopedia/npc_maintenance_bot.webp', 416, y + 2, 56, 66, 11, { label: 'tlab-maint-bot' });

    addStationHitbox(engine, {
      classId: SERVER_CLASS,
      label: TESTER_LAB_TEXT.serverRack,
      subtitle: TESTER_LAB_TEXT.serverRackSub,
      wx: 325,
      wy: y + 8,
      w: 170,
      h: 118,
      zIndex: 26,
      chooserIcon: 'assets/sprites/icons/gameserver@3x.webp',
    });
  }

  // 6. Tester Keepsakes Shelf (x = +500)
  {
    // Industrial Shelf (148@3x: 239x65 @1x, foot 14, platY 43 -> surface 29px above bottom; at 0.72x -> 172x47, surface 21px above bottom)
    const shelfBottomY = y - 78;
    const shelfSurfaceY = shelfBottomY - 21;
    addProp(engine, 'assets/sprites/furniture/upgrades/furniture_shelf/148@3x.webp', 500, shelfBottomY, 172, 47, 8, { label: 'tlab-keepsake-shelf' });
    // Distinct CC0 lab props on the shelf beside the Jar of Pickled Egg Heads
    addProp(engine, 'assets/sprites/furniture/upgrades/furniture_tabledeco/346@3x.webp', 435, shelfSurfaceY, 32, 38, 10, { label: 'tlab-pickled-eggs' });
    keepsakeSprites = {
      artifact_roll_of_blueprints: addProp(engine, 'assets/decos/groddle/rolled_up_paper.webp', 479, shelfSurfaceY + 2, 48, 19, 11, { label: 'tlab-ks-blueprints' }),
      artifact_goggles: addProp(engine, 'assets/sprites/icons/tinkertool@3x.webp', 520, shelfSurfaceY, 36, 30, 11, { label: 'tlab-ks-goggles' }),
    };
    addProp(engine, 'assets/sprites/icons/beaker@3x.webp', 551, shelfSurfaceY, 24, 32, 10, { label: 'tlab-beaker' });
    addProp(engine, 'assets/sprites/icons/test_tube@3x.webp', 571, shelfSurfaceY, 20, 22, 11, { label: 'tlab-test-tube' });

    const { target } = addStationHitbox(engine, {
      classId: KEEPSAKES_CLASS,
      label: TESTER_LAB_TEXT.keepsakesShelf,
      subtitle: TESTER_LAB_TEXT.keepsakesSub,
      wx: 500,
      wy: shelfBottomY + 6,
      w: 178,
      h: 96,
      zIndex: 26,
      chooserIcon: 'assets/sprites/icons/artifact_goggles@3x.webp',
    });
    keepsakesTarget = target;
    refreshKeepsakeProps();
  }

  // Crimson demon glow in the far right corner (pops when pressing DO NOT PRESS)
  {
    const dAt = screen(610, y - 58);
    demonGlow = new PIXI.Graphics()
      .ellipse(0, 0, 74, 68)
      .fill({ color: 0xff2b3d, alpha: 0.48 });
    demonGlow.x = dAt.x;
    demonGlow.y = dAt.y;
    demonGlow.zIndex = 20;
    demonGlow.alpha = 0;
    demonGlow.eventMode = 'none';
    engine.entityLayer.addChild(demonGlow);
    views.push(demonGlow);
  }
}

function refreshKeepsakeProps() {
  for (const id of TESTER_LAB_KEEPSAKES) {
    const spr = keepsakeSprites[id];
    if (spr && !spr.destroyed) {
      spr.alpha = labState.keepsakes.includes(id) ? 0.35 : 1;
    }
  }
  if (keepsakesTarget) {
    const allClaimed = TESTER_LAB_KEEPSAKES.every((id) => labState.keepsakes.includes(id));
    keepsakesTarget.subtitle = allClaimed ? 'All keepsakes claimed' : TESTER_LAB_TEXT.keepsakesSub;
  }
}

function tickEffects(dtMs, now) {
  animClock += dtMs / 1000;
  if (buttonGlow && !buttonGlow.destroyed) {
    buttonGlow.alpha = 0.65 + Math.sin(animClock * 3.1) * 0.35;
  }
  if (darknessSpr && !darknessSpr.destroyed) {
    if (now < flickerUntil) {
      const wave = Math.sin(now / 38) * Math.cos(now / 61);
      darknessSpr.alpha = wave > 0.15 ? 0.72 : 1.0;
    } else if (darknessSpr.alpha !== 1) {
      darknessSpr.alpha = 1;
    }
  }
  if (demonGlow && !demonGlow.destroyed) {
    if (now < flickerUntil) {
      const rem = Math.max(0, (flickerUntil - now) / 1400);
      demonGlow.alpha = 0.35 + rem * 0.65;
    } else if (demonGlow.alpha > 0) {
      demonGlow.alpha = Math.max(0, demonGlow.alpha - dtMs / 400);
    }
  }
  if (serverGlow && !serverGlow.destroyed) {
    if (now < serverFlickerUntil) {
      serverGlow.alpha = 0.45 + Math.abs(Math.sin(now / 55)) * 0.55;
    } else {
      serverGlow.alpha = 0.25 + Math.sin(animClock * 1.8) * 0.1;
    }
  }
}

function clearViews(engine) {
  for (const t of targets) if (t) engine?.unregister?.(t);
  targets = [];
  workbenchTarget = null;
  keepsakesTarget = null;
  keepsakeSprites = {};
  darknessSpr = null;
  demonGlow = null;
  serverGlow = null;
  buttonGlow = null;
  for (const v of views) {
    if (v.destroyed) continue;
    v.parent?.removeChild(v);
    if (v._ownFrame) v._ownFrame.destroy(false);
    v.destroy(v._ownTexture ? { texture: true, textureSource: true } : undefined);
  }
  views = [];
}

/* ------------------------------------------------------------------ */
/* Coming & Going                                                     */
/* ------------------------------------------------------------------ */

function keepWayBack(engine) {
  if (here(engine) || !engine.street || engine.inScene?.()) return;
  returnTo = {
    tsid: engine.streetTsid,
    label: engine.street?.label || '',
    x: Math.round(engine.player?.x || 0),
    y: Math.round(engine.player?.y || 0),
  };
}

export async function enterTesterLab(engine) {
  if (!engine) return false;
  if (!testerLabAllowed(engine)) {
    engine.toast?.(TESTER_LAB_TEXT.accessDenied, 3600);
    note(engine, 'denied');
    return false;
  }
  if (here(engine)) return true;
  keepWayBack(engine);
  engine.instanceHold = HOLD;
  engine.save?.();
  note(engine, 'entering');
  const spread = isMp(engine) ? Math.round(Math.random() * 140) : 0;
  const entered = await engine.enter(TESTER_LAB_TSID, {
    spawnX: TESTER_LAB_ARRIVE_SCREEN.x + spread,
    spawnY: TESTER_LAB_ARRIVE_SCREEN.y,
    bypassFeatureGates: true,
    teleport: true,
  });
  if (entered === false) {
    engine.instanceHold = null;
    note(engine, 'enter-failed');
    return false;
  }
  return true;
}

export async function leaveTesterLab(engine) {
  if (!engine || leaving) return false;
  leaving = true;
  closeModal();
  try {
    const back = returnTo || INTERROGATION_FALLBACK;
    engine.instanceHold = null;
    engine.playSound?.('DOOR_OPEN', { volume: 0.45 });
    engine.save?.();
    note(engine, `left:${back.tsid}`);
    if (!here(engine)) return true;
    const spot = Number.isFinite(back.x) && Number.isFinite(back.y) && back.x !== null
      ? { spawnX: back.x, spawnY: back.y }
      : {};
    let arrived = await engine.enter(back.tsid, { ...spot, bypassFeatureGates: true, teleport: true });
    if (arrived === false && back.tsid !== INTERROGATION_FALLBACK.tsid) {
      arrived = await engine.enter(INTERROGATION_FALLBACK.tsid, { bypassFeatureGates: true, teleport: true });
    }
    return arrived !== false;
  } finally {
    leaving = false;
  }
}

/* ------------------------------------------------------------------ */
/* Online Websocket Hooks                                             */
/* ------------------------------------------------------------------ */

function ensureMp(engine) {
  if (mp || !isMp(engine)) return mp;
  const client = engine.query?.('realtimeClient');
  if (!client?.on) return null;
  mp = { client, unsub: [] };
  const on = (kind, fn) => mp.unsub.push(client.on(kind, fn));

  on('msg:lab_state', (msg) => {
    if (Array.isArray(msg?.taken)) {
      labState = normalizeTesterLabState({
        ...labState,
        keepsakes: [...labState.keepsakes, ...msg.taken],
      });
      syncEngineState(engine);
      refreshKeepsakeProps();
    }
    if (Number.isFinite(Number(msg?.buttonCount))) {
      buttonCount = Math.max(0, Math.floor(Number(msg.buttonCount)));
    }
    if (msg?.radio) applyRadio(engine, msg.radio, { quiet: true });
    publish(engine);
  });

  on('msg:lab_keepsake_ok', (msg) => {
    const id = String(msg?.c || '');
    if (id) grantKeepsakeLocal(engine, id);
  });

  on('msg:lab_keepsake_refused', (msg) => {
    engine.toast?.(String(msg?.text || TESTER_LAB_TEXT.keepsakeAlready), 2800);
    note(engine, `keepsake-refused:${msg?.why || 'refused'}`);
  });

  on('msg:lab_button', (msg) => {
    triggerButtonGag(engine, msg?.buttonCount ?? buttonCount + 1, String(msg?.by || ''));
  });

  on('msg:lab_server_reboot', (msg) => {
    triggerServerReboot(engine, String(msg?.by || ''));
  });

  on('msg:lab_radio', (msg) => {
    if (msg?.radio) applyRadio(engine, msg.radio);
  });

  on('msg:lab_radio_refused', (msg) => {
    if (msg?.text) engine.toast?.(String(msg.text), 2600);
    if (msg?.why !== 'slow') radioTunedAt = 0;
  });

  const sync = () => {
    if (here(engine)) client.send?.('lab_sync', {});
  };
  on('hello', sync);
  if (client.me) sync();
  return mp;
}

/* ------------------------------------------------------------------ */
/* QA Shortcut                                                        */
/* ------------------------------------------------------------------ */

function startQa(engine) {
  if (qaStarted || isMp(engine) || !engine.started || !testerLabPreview(engine)) return;
  qaStarted = true;
  enterTesterLab(engine);
}

/* ------------------------------------------------------------------ */
/* Feature Export                                                     */
/* ------------------------------------------------------------------ */

export const testerLabFeature = {
  id: TESTER_LAB_FEATURE_ID,

  save() {
    return {
      stylesUnlocked: labState.stylesUnlocked,
      keepsakes: [...labState.keepsakes],
      ...(returnTo ? { returnTo } : {}),
    };
  },

  restore(slice, engine) {
    labState = normalizeTesterLabState({
      stylesUnlocked: slice?.stylesUnlocked || engine?.testerLabState?.stylesUnlocked,
      keepsakes: [...(slice?.keepsakes || []), ...(engine?.testerLabState?.keepsakes || [])],
    });
    const back = slice?.returnTo;
    returnTo = back && typeof back.tsid === 'string' && /^[A-Z0-9_]{3,40}$/.test(back.tsid) && !isTesterLabTsid(back.tsid)
      ? { tsid: back.tsid, label: String(back.label || '').slice(0, 80), x: Math.round(Number(back.x) || 0), y: Math.round(Number(back.y) || 0) }
      : null;
    syncEngineState(engine);
  },

  reloadLocation(saved, engine) {
    if (!isTesterLabTsid(saved?.tsid)) return null;
    if (testerLabAllowed(engine)) return null;
    const back = returnTo || INTERROGATION_FALLBACK;
    return { tsid: back.tsid, x: back.x, y: back.y };
  },

  ecologyOverride(street) {
    return testerLabEcology(street?.tsid);
  },

  prepareStreet(street) {
    if (!isTesterLabTsid(street?.tsid)) return;
    street.hubName = '';
  },

  onStreetEnter(street, engine) {
    readEngineState(engine);
    buildHud(engine);
    if (isTesterLabTsid(street?.tsid)) {
      if (!testerLabAllowed(engine)) {
        engine.instanceHold = null;
        setTimeout(() => leaveTesterLab(engine), 250);
        return;
      }
      engine.instanceHold = HOLD;
      drawDarkness(engine);
      spawnLabProps(engine);
      if (isMp(engine)) {
        const conn = ensureMp(engine);
        conn?.client?.send?.('lab_sync', {});
      }
      engine.pushActivity?.(TESTER_LAB_TEXT.arrived);
      engine.toast?.(TESTER_LAB_TEXT.arrived, 3600);
      note(engine, 'inside');
    } else {
      closeModal();
      if (engine.instanceHold === HOLD) engine.instanceHold = null;
    }
    renderHud(engine);
    publish(engine);
  },

  onSceneEnter(engine) {
    closeModal();
    if (engine.instanceHold === HOLD) engine.instanceHold = null;
    renderHud(engine);
    publish(engine);
  },

  onStreetClear(engine) {
    closeModal();
    clearViews(engine);
  },

  travelGate(tsid, engine, meta = {}) {
    if (tsid === engine.streetTsid) return null;
    if (isTesterLabTsid(tsid)) {
      if (meta.bypassFeatureGates || testerLabAllowed(engine)) return null;
      return { ok: false, msg: TESTER_LAB_TEXT.accessDenied };
    }
    if (here(engine) && engine.instanceHold === HOLD && !leaving && !meta.bypassFeatureGates) {
      return { ok: false, msg: TESTER_LAB_TEXT.noMapRoutes };
    }
    return null;
  },

  onTick(dtMs, now, engine) {
    if (isMp(engine) && engine.started) ensureMp(engine);
    startQa(engine);
    if (here(engine)) tickEffects(dtMs, now);
    renderHud(engine);
  },

  verbsFor(target) {
    switch (target?.classId) {
      case DOOR_CLASS:
        return [{ id: 'leave', label: 'Return to Ur', primary: true, sort: 50, enabled: true, tooltip: TESTER_LAB_TEXT.leaveTip, durationMs: 0 }];
      case TELEPORTER_CLASS:
        return [{ id: 'open', label: 'Open Teleporter', primary: true, enabled: true, tooltip: TESTER_LAB_TEXT.teleporterSub, durationMs: 0 }];
      case WORKBENCH_CLASS:
        return [{ id: 'open', label: 'Inspect Blueprints', primary: true, enabled: true, tooltip: TESTER_LAB_TEXT.workbenchSub, durationMs: 0 }];
      case LAPTOP_CLASS:
        return [{ id: 'open', label: 'Inspect Laptop', primary: true, enabled: true, tooltip: TESTER_LAB_TEXT.laptopSub, durationMs: 0 }];
      case BUTTON_CLASS:
        return [{ id: 'press', label: 'Press', primary: true, enabled: true, tooltip: TESTER_LAB_TEXT.buttonSub, durationMs: 0 }];
      case SERVER_CLASS:
        return [{ id: 'reboot', label: 'Reboot gs4', primary: true, enabled: true, tooltip: TESTER_LAB_TEXT.serverRackSub, durationMs: 0 }];
      case KEEPSAKES_CLASS:
        return [{ id: 'open', label: 'Inspect Keepsakes', primary: true, enabled: true, tooltip: TESTER_LAB_TEXT.keepsakesSub, durationMs: 0 }];
      default:
        return null;
    }
  },

  runVerb(target, verbId, engine) {
    switch (target?.classId) {
      case DOOR_CLASS:
        if (verbId === 'leave') leaveTesterLab(engine);
        return true;
      case TELEPORTER_CLASS:
        if (verbId === 'open') openTeleporterModal(engine);
        return true;
      case WORKBENCH_CLASS:
        if (verbId === 'open') openWorkbenchModal(engine);
        return true;
      case LAPTOP_CLASS:
        if (verbId === 'open') openLaptopModal(engine);
        return true;
      case BUTTON_CLASS:
        if (verbId === 'press') pressRedButton(engine);
        return true;
      case SERVER_CLASS:
        if (verbId === 'reboot') rebootServer(engine);
        return true;
      case KEEPSAKES_CLASS:
        if (verbId === 'open') openKeepsakesModal(engine);
        return true;
      default:
        return false;
    }
  },

  enterTesterLab(engine) {
    return enterTesterLab(engine);
  },

  leaveTesterLab(engine) {
    return leaveTesterLab(engine);
  },

  deadEndRun(engine) {
    return here(engine) ? 'tester-lab' : null;
  },

  noStartingQuests(engine) {
    return here(engine) ? true : null;
  },

  realtimeStreet(engine) {
    return here(engine) ? TESTER_LAB_MP_STREET : null;
  },

  partyRadio(engine, street) {
    const tsid = street?.tsid ?? engine?.streetTsid;
    if (!isTesterLabTsid(tsid)) return null;
    const keeper = isLabRadioKeeper(engine);
    return {
      mode: 'party',
      state: { on: radio.on, pick: radio.pick, blocks: [] },
      x: TESTER_LAB_RADIO_SPOT.x - TESTER_LAB_BOUNDS.l,
      y: TESTER_LAB_RADIO_SPOT.y - TESTER_LAB_BOUNDS.t,
      scale: TESTER_LAB_RADIO_SPOT.scale,
      radio,
      keeper,
      may: !radio.locked || keeper,
      seek: radioSeekSec(radio, radioRecvAt),
      name: TESTER_LAB_LABEL,
    };
  },

  partyRadioSet(next, engine) {
    return here(engine) && setLabRadio(engine, next) ? true : null;
  },

  partyRadioLock(locked, engine) {
    return here(engine) && lockLabRadio(engine, locked) ? true : null;
  },

  cameraHoldAllowed(engine) {
    return here(engine) && engine?.instanceHold === HOLD ? true : null;
  },

  snapPlaceHere(engine) {
    return here(engine) ? { place: 'tester_lab', label: TESTER_LAB_LABEL } : null;
  },

  labelFor(tsid) {
    if (isTesterLabTsid(tsid)) return { street: TESTER_LAB_LABEL, hub: '', hubId: '67' };
    return null;
  },

  /** QA / tests. */
  _state() {
    return { labState, returnTo, buttonCount, radio, last };
  },
};
