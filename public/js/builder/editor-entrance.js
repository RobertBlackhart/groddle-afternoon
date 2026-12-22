/**
 * The map maker's Entrance window (Austin 2026-12-22; js/map-gates.js, site src/MapGates.php): the picture a
 * shared map stands behind on a street of Ur, and, for an administrator, where it stands: a street, a spot
 * dragged along that street's own picture, and a size. The maker's half is one picture named entrance and
 * the way out (the street panel's "Way out here", editor.js placeSection).
 */
export const STRIP_W = 6000; // the widest street most have; a strip is drawn to its own street's width

/** PURE: the maker's entrance picture among the map's art, or null: gz_u7_entrance, or gz_u7_zoo_entrance (MapGates::picture). */
export function entranceArt(assets) {
  for (const [name, a] of Object.entries(assets || {})) {
    if (/^gz_u\d+_(?:[a-z0-9_]+_)?entrance$/.test(name) && a?.origin === 'player' && a.w >= 40 && a.h >= 40) return { name, w: Math.round(a.w / 2), h: Math.round(a.h / 2) };
  }
  return null;
}

/** PURE: the ground under x on a shipped street (its own coordinates): the lowest floor there, or 0. */
export function groundAt(platforms, x) {
  let y = null;
  for (const p of platforms || []) {
    const [a, b] = p.x1 <= p.x2 ? [p, { x: p.x2, y: p.y2 }] : [{ x1: p.x2, y1: p.y2 }, { x: p.x1, y: p.y1 }];
    if (x < a.x1 || x > b.x || b.x === a.x1) continue;
    const at = a.y1 + ((b.y - a.y1) * (x - a.x1)) / (b.x - a.x1);
    if (y == null || at > y) y = at;
  }
  return y == null ? 0 : Math.round(y);
}

/**
 * ctx: { el, btn, field, root, say, failed, session(), artUrl(name), admin(): boolean, api: { gates(),
 * setGate(body) }, streets(): Promise<[{ tsid, label, hub }]>, street(tsid): Promise<its JSON>, searchStreets }.
 */
export function entranceDialog(ctx) {
  const { el, btn, field } = ctx;
  const picture = el('div', { class: 'builder-entrance-picture' });
  const admin = el('div', { class: 'builder-entrance-place', hidden: true });
  const status = el('p', { class: 'builder-sub', role: 'status', 'aria-live': 'polite' });
  const dialog = el('dialog', { class: 'builder-dialog builder-dialog-wide', 'aria-labelledby': 'builder-entrance-title', 'data-builder-entrance-dialog': '' },
    el('h2', { id: 'builder-entrance-title', text: 'Entrance' }),
    el('p', { class: 'builder-sub', text: 'A shared map can have an entrance on a street of Ur: players walk up, press Enter and they are in. Upload a picture named entrance with its feet at the bottom, at twice the size it should stand (a gate 500 wide is a 1000 px picture). Then mark the way out on the street players arrive on: open it, bring your gate to the middle of the view and press "Way out here".' }),
    picture, admin, status,
    el('form', { method: 'dialog', class: 'builder-row' }, el('button', { class: 'builder-btn', text: 'Close' })));
  ctx.root.append(dialog);

  let art = null;
  let kept = []; // the entrances the site has
  let at = null; // { tsid, label, x, scale, flip, street }

  // —— Where it stands (administrators) ——
  const find = el('input', { type: 'search', name: 'entrance-street', autocomplete: 'off', placeholder: 'A street of Ur', 'aria-controls': 'builder-entrance-streets' });
  const found = el('ul', { class: 'builder-entrance-streets', id: 'builder-entrance-streets' });
  const strip = el('div', { class: 'builder-entrance-strip', 'data-builder-entrance-strip': '', hidden: true });
  const back = el('img', { alt: '', class: 'builder-entrance-back', draggable: 'false' });
  const gate = el('img', { alt: 'The entrance', class: 'builder-entrance-gate', tabindex: '0', draggable: 'false' });
  strip.append(back, gate);
  const name = el('strong', {});
  const across = el('input', { type: 'number', name: 'entrance-x', step: '10' });
  const scale = el('input', { type: 'range', name: 'entrance-scale', min: '0.4', max: '1.6', step: '0.05' });
  const flip = el('input', { type: 'checkbox', name: 'entrance-flip' });
  const put = btn('Put it up', { class: 'builder-btn builder-primary', 'data-builder-entrance-put': '' });
  const drop = btn('Take it down', { class: 'builder-btn', 'data-builder-entrance-drop': '', hidden: true });
  const see = el('a', { class: 'builder-btn', target: '_blank', rel: 'noopener', 'data-builder-entrance-see': '', hidden: true, text: 'See it there' });
  const spot = el('div', { class: 'builder-entrance-spot', hidden: true }, el('p', { class: 'builder-entrance-on' }, 'On ', name), strip,
    el('div', { class: 'builder-grid' }, field('Across the street', across), field('Size', scale)),
    el('label', { class: 'builder-check' }, flip, ' Facing the other way'));
  admin.append(el('h3', { class: 'builder-h3', text: 'Where it stands in Ur' }), field('Street', find), found, spot, el('div', { class: 'builder-row builder-wrap' }, put, drop, see));

  const mine = () => kept.find((g) => g.map === ctx.session()?.id) || null;
  const wide = () => (at?.street?.bounds ? at.street.bounds.r - at.street.bounds.l : STRIP_W);
  function draw() {
    spot.hidden = !at?.street;
    strip.hidden = !at?.street;
    put.textContent = mine() ? 'Move it here' : 'Put it up';
    put.disabled = !at?.street || !art;
    drop.hidden = !mine();
    see.hidden = !mine();
    const g = mine();
    if (g) see.href = `/play/?practice=1&autostart=1&questoffer=off&hstip=0&streetdemo=${encodeURIComponent(g.tsid)}&streetx=${Math.max(60, Math.round(g.x - (at?.street?.bounds?.l ?? -STRIP_W / 2)) - 60)}&streety=${Math.round(g.y - (at?.street?.bounds?.t ?? -1000)) - 10}`;
    if (!at?.street || !art) return;
    const { l, r, b } = at.street.bounds;
    at.x = Math.max(l + 40, Math.min(r - 40, Math.round(at.x)));
    at.y = groundAt(at.street.platforms, at.x);
    name.textContent = at.label;
    across.value = String(at.x);
    across.min = String(l);
    across.max = String(r);
    scale.value = String(at.scale);
    flip.checked = at.flip;
    const pc = 100 / wide();
    // The strip runs the street's whole width, its floor (y 0) along the bottom.
    gate.style.width = `${art.w * at.scale * pc}%`;
    gate.style.left = `${(at.x - l) * pc}%`;
    gate.style.bottom = `calc(${((b - at.y) / wide()).toFixed(5)} * var(--strip-w, 100%))`;
    gate.style.transform = `translateX(-50%)${at.flip ? ' scaleX(-1)' : ''}`;
    strip.style.setProperty('--strip-w', `${strip.clientWidth}px`);
  }
  async function pick(row, from = null) {
    found.replaceChildren();
    try {
      const street = await ctx.street(row.tsid);
      at = { tsid: row.tsid, label: street.label || row.label || row.tsid, x: from?.x ?? Math.round((street.bounds.l + street.bounds.r) / 2), scale: from?.scale ?? 1, flip: from?.flip === true, street };
      back.src = `/assets/loading-strips/${encodeURIComponent(row.tsid)}.webp`;
      find.value = '';
      draw();
    } catch (err) { ctx.failed(err); }
  }
  let list = null;
  find.addEventListener('input', async () => {
    list ||= ctx.streets().catch(() => []);
    const rows = find.value.trim() ? ctx.searchStreets(await list, find.value, 8) : [];
    found.replaceChildren(...rows.map((s) => el('li', {}, btn(`${s.label}${s.hub ? `, ${s.hub}` : ''}`, { class: 'builder-mini', 'data-street': s.tsid, onclick: () => pick(s) }))));
  });
  const change = (patch) => { if (at) { Object.assign(at, patch); draw(); } };
  across.addEventListener('change', () => { const x = Number(across.value); if (Number.isFinite(x)) change({ x }); });
  scale.addEventListener('input', () => change({ scale: Number(scale.value) || 1 }));
  flip.addEventListener('change', () => change({ flip: flip.checked }));
  const slide = (e) => { const r = strip.getBoundingClientRect(); if (at?.street && r.width) change({ x: at.street.bounds.l + ((e.clientX - r.left) / r.width) * wide() }); };
  let held = false;
  strip.addEventListener('pointerdown', (e) => { held = true; strip.setPointerCapture?.(e.pointerId); e.preventDefault(); slide(e); });
  strip.addEventListener('pointermove', (e) => { if (held) slide(e); });
  for (const t of ['pointerup', 'pointercancel']) strip.addEventListener(t, () => { held = false; });
  gate.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    change({ x: (at?.x || 0) + d * (e.shiftKey ? 100 : 20) });
  });
  async function send(body, words) {
    put.disabled = true;
    try {
      kept = (await ctx.api.setGate({ map: ctx.session().id, ...body })).gates || [];
      status.textContent = words;
    } catch (err) {
      status.textContent = err?.message || 'That did not work. Try again in a moment.';
    }
    draw();
  }
  put.addEventListener('click', () => at && send({ tsid: at.tsid, x: at.x, y: at.y, scale: at.scale, flip: at.flip }, `It stands on ${at.label}. Players see it within a minute, the next time they come by.`));
  drop.addEventListener('click', () => send({ remove: true }, 'Taken down. The map itself stays as it is.'));

  return {
    dialog,
    async open() {
      const s = ctx.session();
      if (!s) return;
      art = entranceArt(s.zone.assets);
      at = null;
      status.textContent = '';
      const url = art ? ctx.artUrl(art.name) : '';
      picture.replaceChildren(...(art ? [el('img', { src: url, alt: 'This map\'s entrance', width: String(art.w), height: String(art.h) }), el('p', { class: 'builder-sub', text: `It stands ${art.w} by ${art.h}.` })] : [el('p', { class: 'builder-sub builder-warn', text: 'No entrance picture yet.' })]));
      gate.src = url;
      admin.hidden = !ctx.admin();
      draw();
      dialog.showModal();
      if (admin.hidden) return;
      try { kept = (await ctx.api.gates()).gates || []; } catch (err) { ctx.failed(err); }
      const g = mine();
      if (g) await pick({ tsid: g.tsid }, g);
      draw();
    },
  };
}
