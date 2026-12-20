/**
 * I559: Interactive Tower build cost calculator on /encyclopedia/how/tower-costs/
 * (rendered by tools/encyclopedia/cost-guides.mjs). Reads the authoritative
 * per-project step table embedded at build time from js/home-tower.js
 * TOWER_JOBS, lets a player pick the floors they already have and the floor
 * they want to reach, and sums every material, tool go and energy across that
 * exact stretch with a one-click link into What do I need? (the recipe planner).
 */
const fmt = (n) => Number(n).toLocaleString('en-US');

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/** Planner query string matching tools/encyclopedia/recipes-all.mjs planHref. */
function planQuery(list) {
  if (!list.length) return '';
  if (list.length === 1) return `?make=${encodeURIComponent(list[0].id)}&n=${list[0].n}`;
  return `?make=${list.map((m) => `${encodeURIComponent(m.id)}:${m.n}`).join(',')}`;
}

/**
 * Pure range sum over the embedded steps.
 * `fromFloors` is how many floors the player already has: 0 (no Tower yet), or 2..8.
 * `toFloor` is the target floor: 2..9, strictly greater than `fromFloors`.
 */
export function sumTowerRange(data, fromFloors, toFloor) {
  const from = fromFloors === 0 ? 0 : Math.max(2, Math.min(data.maxFloors - 1, Math.floor(Number(fromFloors) || 0)));
  const minTo = from === 0 ? data.startFloors : from + 1;
  const to = Math.max(minTo, Math.min(data.maxFloors, Math.floor(Number(toFloor) || data.maxFloors)));
  const picked = data.steps.filter((s) => (s.floor === 0 ? from === 0 && to >= data.startFloors : s.floor > from && s.floor <= to));
  const items = {};
  const work = {};
  let energy = 0;
  for (const s of picked) {
    for (const [id, n] of Object.entries(s.items)) items[id] = (items[id] || 0) + n;
    for (const [id, n] of Object.entries(s.work)) work[id] = (work[id] || 0) + n;
    energy += s.energy;
  }
  return {
    from,
    to,
    steps: picked,
    items,
    work,
    energy,
    includesPlan: from === 0,
  };
}

function initTowerCalc(box) {
  const raw = document.getElementById('tower-calc-data');
  if (!raw) return;
  const data = JSON.parse(raw.textContent || '{}');
  if (!Array.isArray(data.steps) || !data.steps.length) return;

  const form = box.querySelector('form[data-tower-calc-form]');
  const fromSel = form?.elements?.from;
  const toSel = form?.elements?.to;
  const out = box.querySelector('[data-tower-calc-out]');
  if (!form || !fromSel || !toSel || !out) return;

  const base = data.base || '../../../';
  const plannerBase = `${base}${data.plannerPath || 'encyclopedia/recipes/planner/'}`;
  const tableRows = new Map(
    [...document.querySelectorAll('.cost-tower tbody tr[id]')].map((tr) => [tr.id, tr]),
  );

  // Restore ?from=...&to=... if provided in URL.
  const q = new URLSearchParams(location.search);
  if (q.has('from')) {
    const v = String(q.get('from'));
    if ([...fromSel.options].some((o) => o.value === v)) fromSel.value = v;
  }
  if (q.has('to')) {
    const v = String(q.get('to'));
    if ([...toSel.options].some((o) => o.value === v)) toSel.value = v;
  }

  const labelFor = (id, n) => {
    const m = data.meta[id];
    if (!m) return id;
    return n === 1 ? m.name : (m.plural || m.name);
  };

  const render = (syncUrl = false) => {
    const rawFrom = Number(fromSel.value);
    const rawTo = Number(toSel.value);
    const minTo = rawFrom === 0 ? data.startFloors : rawFrom + 1;

    // Disable invalid target floors below minTo and bump `to` if needed.
    for (const opt of toSel.options) {
      opt.disabled = Number(opt.value) < minTo;
    }
    if (rawTo < minTo) toSel.value = String(minTo);

    const sum = sumTowerRange(data, Number(fromSel.value), Number(toSel.value));

    // Update active state on preset buttons.
    for (const btn of box.querySelectorAll('[data-preset-from]')) {
      const active = Number(btn.dataset.presetFrom) === sum.from && Number(btn.dataset.presetTo) === sum.to;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.classList.toggle('is-active', active);
    }

    // Highlight matching rows in the floor-by-floor table below.
    const activeIds = new Set(sum.steps.map((s) => s.id));
    for (const [id, tr] of tableRows) tr.classList.toggle('cost-in-range', activeIds.has(id));

    const rangeTitle = sum.from === 0
      ? (sum.to === data.startFloors
        ? `The Tower (floors 1 to ${data.startFloors})`
        : `The Tower through Floor ${sum.to} (floors 1 to ${sum.to})`)
      : (sum.from + 1 === sum.to
        ? `Floor ${sum.to} only`
        : `Floors ${sum.from + 1} to ${sum.to}`);

    const matOrder = data.matOrder || Object.keys(sum.items);
    const matCards = matOrder
      .filter((id) => sum.items[id] > 0)
      .map((id) => {
        const n = sum.items[id];
        const m = data.meta[id] || { name: id, plural: id, made: false, icon: '' };
        const img = m.icon ? `<img class="tower-calc-ic" src="${esc(base + m.icon)}" alt="" width="28" height="28" loading="lazy" decoding="async" />` : '';
        const itemHref = `${base}encyclopedia/items/${encodeURIComponent(id)}/`;
        const countHtml = m.made
          ? `<a class="cost-plan tower-calc-n" href="${esc(plannerBase + planQuery([{ id, n }]))}" title="${esc(`What do I need? Plan ${fmt(n)} ${labelFor(id, n)}`)}">${fmt(n)}</a>`
          : `<span class="tower-calc-n">${fmt(n)}</span>`;
        const tag = m.made ? 'crafted' : 'bought or gathered';
        return `<li class="tower-calc-card">${img}<span class="tower-calc-info">${countHtml} <a class="tower-calc-name" href="${esc(itemHref)}">${esc(labelFor(id, n))}</a><span class="cost-sub"><span class="ency-sep">,</span> ${tag}</span></span></li>`;
      });

    const workChips = Object.entries(sum.work)
      .filter(([, n]) => n > 0)
      .map(([id, n]) => {
        const href = `${base}encyclopedia/items/${encodeURIComponent(id)}/`;
        return `<span class="tower-calc-chip">${fmt(n)} <a href="${esc(href)}">${esc(labelFor(id, 1))}</a></span>`;
      });

    const craftedList = matOrder
      .filter((id) => sum.items[id] > 0 && data.meta[id]?.made)
      .map((id) => ({ id, n: sum.items[id] }));
    const planAllHref = craftedList.length ? `${plannerBase}${planQuery(craftedList)}` : '';

    const planNote = sum.includesPlan
      ? `<p class="tower-calc-note">Plus the Tower plan itself: <strong>${fmt(data.planImg)} iMG</strong> (requires level ${fmt(data.minLevel)}).</p>`
      : '';

    const projCount = sum.steps.length;
    out.innerHTML = `
      <div class="tower-calc-head">
        <div>
          <h3 class="tower-calc-title">${esc(rangeTitle)}</h3>
          <p class="tower-calc-meta">${fmt(projCount)} ${projCount === 1 ? 'project' : 'projects'} · <strong>${fmt(sum.energy)} energy</strong> for tool work</p>
        </div>
        ${planAllHref ? `<a class="tower-calc-plan" href="${esc(planAllHref)}">Plan crafted materials in What do I need?</a>` : ''}
      </div>
      ${planNote}
      <ul class="tower-calc-grid">${matCards.join('')}</ul>
      <div class="tower-calc-work">
        <span class="tower-calc-work-label">Tool work<span class="ency-sep">:</span></span>
        ${workChips.join(' ')}
      </div>
    `;

    if (syncUrl) {
      const next = new URLSearchParams(location.search);
      if (sum.from === 0 && sum.to === data.maxFloors) {
        next.delete('from');
        next.delete('to');
      } else {
        next.set('from', String(sum.from));
        next.set('to', String(sum.to));
      }
      const qs = next.toString();
      history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`);
    }
  };

  form.addEventListener('change', () => render(true));
  form.addEventListener('submit', (e) => { e.preventDefault(); render(true); });
  for (const btn of box.querySelectorAll('[data-preset-from]')) {
    btn.addEventListener('click', () => {
      fromSel.value = btn.dataset.presetFrom;
      toSel.value = btn.dataset.presetTo;
      render(true);
    });
  }

  render(false);
}

if (typeof document !== 'undefined') {
  const box = document.querySelector('[data-tower-calc]');
  if (box) initTowerCalc(box);
}
