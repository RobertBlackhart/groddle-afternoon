/**
 * Local Group Library Card Catalog (#1385 / I509 / I470, Testers' Lab Beta):
 * Pure rules: Lab-only feature flag, local Group Library book index builder (title, author,
 * short blurb / first line, bay & shelf location), and multi-token search + bay filtering.
 * No Pixi, no DOM.
 */

import { testerLabAllowed } from './tester-lab.js?v=ffc4509b';
import { LIBRARY_ROW_SHARES, LIBRARY_TEXT, bookBay } from './group-hall-library.js?v=fa2f9b8b';

export const CARD_CATALOG_FEATURE_ID = 'library-card-catalog';
export const CARD_CATALOG_FLAG_KEY = 'groddle_lab_card_catalog_flag';
export const CARD_CATALOG_BLURB_MAX = 120;

export const CARD_CATALOG_TEXT = Object.freeze({
  kicker: 'Group Library · Lab Beta',
  title: (group) => (group ? `${group}'s Card Catalog` : 'Library Card Catalog'),
  label: 'Card Catalog',
  subtitle: 'Search every book shelved in this Library',
  verb: 'Search catalog',
  verbTip: 'Search every book shelved in this Group Library',
  searchPlaceholder: 'Search by title, author, excerpt, or bay...',
  allBays: 'All bays',
  emptyLibrary: 'No books are shelved in this Group Library yet. Bind a written note into a book and shelve it in any bay.',
  noMatches: (q) => `No books in this Library match "${q}".`,
  noMatchesInBay: (bayLabel) => `No books are shelved in ${bayLabel} yet.`,
  clearSearch: 'Clear search',
  read: 'Read',
  inspectBay: 'Open bay',
  shelfAt: (bayLabel, shelf) => `${bayLabel} · Shelf ${shelf}`,
  countAll: (total) => `${total} ${total === 1 ? 'book' : 'books'} indexed in this Library`,
  countShown: (shown, total) => `Showing ${shown} of ${total} ${total === 1 ? 'book' : 'books'}`,
  enabledToast: 'Group Library Card Catalog enabled! Visit any Group Library and click its Card Catalog.',
  disabledToast: 'Group Library Card Catalog disabled.',
  flagOnLabel: 'Feature Flag: ON (Disable)',
  flagOffLabel: 'Enable Card Catalog Flag',
});

/* ------------------------------------------------------------------ */
/* Lab-only Feature Flag (mirrors finder.js)                          */
/* ------------------------------------------------------------------ */

export function cardCatalogFlagOn() {
  try {
    return globalThis.localStorage?.getItem(CARD_CATALOG_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export function setCardCatalogFlag(on) {
  try {
    if (on) globalThis.localStorage?.setItem(CARD_CATALOG_FLAG_KEY, '1');
    else globalThis.localStorage?.removeItem(CARD_CATALOG_FLAG_KEY);
  } catch { /* ignore storage errors */ }
  return Boolean(on);
}

/**
 * Group Library Card Catalog is strictly gated behind its Lab feature flag AND Testers' Lab
 * eligibility (>25 report points or admin online; or ?qa=testerlab / ?cardcatalog=1 in solo QA).
 */
export function cardCatalogEnabled(engine) {
  if (!engine) return false;
  if (engine.mode !== 'multiplayer' && String(engine.param?.('cardcatalog') || '') === '1') {
    return true;
  }
  if (!testerLabAllowed(engine)) return false;
  return cardCatalogFlagOn();
}

/* ------------------------------------------------------------------ */
/* Book blurb, shelf slot, index & search (pure)                      */
/* ------------------------------------------------------------------ */

/**
 * PURE: short blurb / first line from a book's pages list or raw blurb string,
 * collapsed to plain single-line text capped at `maxChars`.
 */
export function bookBlurb(pagesOrText, maxChars = CARD_CATALOG_BLURB_MAX) {
  const cap = Math.max(20, Math.floor(Number(maxChars) || CARD_CATALOG_BLURB_MAX));
  let raw = '';
  if (typeof pagesOrText === 'string') {
    raw = pagesOrText;
  } else if (Array.isArray(pagesOrText)) {
    for (const p of pagesOrText) {
      const body = String(p?.body ?? '').trim();
      if (body) {
        raw = body;
        break;
      }
    }
    if (!raw && pagesOrText[0]?.title) raw = String(pagesOrText[0].title);
  }
  const firstLine = String(raw || '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim())
    .find(Boolean) || '';
  const chars = Array.from(firstLine);
  if (chars.length <= cap) return firstLine;
  return `${chars.slice(0, cap - 3).join('').trimEnd()}...`;
}

/**
 * PURE: 1-based shelf number (Shelf 1 = bottom sill .. Shelf 5 = top arch) for the `index`-th
 * book in a bay, matching `libraryShelfSpots` (bottom-up order of LIBRARY_ROW_SHARES).
 */
export function shelfRowForIndex(index) {
  const idx = Math.max(0, Math.floor(Number(index) || 0));
  const shares = [...LIBRARY_ROW_SHARES].reverse();
  let seen = 0;
  for (let i = 0; i < shares.length; i += 1) {
    seen += shares[i];
    if (idx < seen) return i + 1;
  }
  return shares.length;
}

/**
 * PURE: build the searchable index for every book currently shelved in a Group Library.
 * `rows`: normalized `libraryRows(data)` ({ books, ... }); `bays`: `libraryBays(data)` ([{ bay, name, label, count }]).
 */
export function buildCardCatalogIndex(rows = {}, bays = []) {
  const books = Array.isArray(rows?.books) ? rows.books : Array.isArray(rows) ? rows : [];
  const bayMap = new Map((Array.isArray(bays) ? bays : []).map((b) => [Number(b.bay), String(b.label || LIBRARY_TEXT.bay(b.bay))]));
  const perBayIndex = new Map();
  return books.map((b) => {
    const bay = bookBay(b);
    const slot = perBayIndex.get(bay) || 0;
    perBayIndex.set(bay, slot + 1);
    const bayLabel = bayMap.get(bay) || LIBRARY_TEXT.bay(bay);
    const shelf = shelfRowForIndex(slot);
    const title = String(b.title || '').trim();
    const by = String(b.by || '').trim();
    const blurb = bookBlurb(b.blurb || b.pages || '');
    const shelvedBy = String(b.shelvedBy?.name || '').trim();
    return {
      key: String(b.key || ''),
      title,
      by,
      blurb,
      pages: Math.max(0, Math.floor(Number(b.pages) || 0)),
      cover: String(b.cover || 'blue'),
      bay,
      bayLabel,
      shelf,
      shelvedBy,
      location: CARD_CATALOG_TEXT.shelfAt(bayLabel, shelf),
    };
  });
}

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * PURE: filter & rank indexed Card Catalog entries by multi-token `query` and optional `bayFilter` (0 = all, 1..3 = bay).
 */
export function searchCardCatalog(entries = [], query = '', bayFilter = 0) {
  const list = Array.isArray(entries) ? entries : [];
  const bay = Math.floor(Number(bayFilter) || 0);
  const scoped = bay >= 1 && bay <= 3 ? list.filter((e) => e.bay === bay) : list;
  const q = norm(query);
  if (!q) return [...scoped];
  const tokens = q.split(' ').filter(Boolean);
  const scored = [];
  for (const entry of scoped) {
    const titleN = norm(entry.title);
    const byN = norm(entry.by);
    const blurbN = norm(entry.blurb);
    const bayN = norm(entry.bayLabel);
    const shelvedN = norm(entry.shelvedBy);
    const hay = `${titleN} ${byN} ${blurbN} ${bayN} shelf ${entry.shelf} bay ${entry.bay} ${shelvedN}`;
    if (!tokens.every((t) => hay.includes(t))) continue;
    let rank = 4;
    if (titleN === q) rank = 0;
    else if (titleN.startsWith(q)) rank = 1;
    else if (titleN.includes(q)) rank = 2;
    else if (byN.includes(q)) rank = 3;
    scored.push({ entry, rank });
  }
  scored.sort((a, b) => a.rank - b.rank || a.entry.title.localeCompare(b.entry.title));
  return scored.map((s) => s.entry);
}
