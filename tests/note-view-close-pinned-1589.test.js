/**
 * #1589: the Book reader's only Close sat at the foot of a card that scrolls (max-height min(76vh, 620px)),
 * so on a 411 x 810 phone a long page put it far below the fold. Every window in the note card's shell
 * (js/note-view.js: notes, the reader, the note picker, reports; js/book-view.js: the Bookcase and a
 * Library bay, the charter wall, binding) now keeps its last button row pinned to the card's foot while
 * the words scroll under it, as Glitch's NoteDialog kept Done under a fixed text box (NoteDialog.as
 * 160-161); the notice board keeps its head (Add a note, Close) at the top.
 *
 * Run: node --test tests/note-view-close-pinned-1589.test.js (Chrome; GRODDLE_TEST_PURE=1 skips that part)
 */
import { after as afterAll, before as beforeAll, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('#1589 the button row stays in sight (pure)', () => {
  it('the card\'s last button row, its own or its form\'s, is sticky at the foot; the board\'s head at the top', () => {
    const src = readFileSync(join(root, 'public/js/note-view.js'), 'utf8');
    assert.match(src, /\.note-view \.note-card > \.note-actions:last-child, \.note-view \.note-card > form:last-child > \.note-actions:last-child \{ position: sticky; bottom:/);
    assert.match(src, /\.note-view \.board-head \{ position: sticky; top:/);
  });
});

let chromium = null;
if (process.env.GRODDLE_TEST_PURE !== '1') {
  try { chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }
}

describe('#1589 in Chrome on a 411 x 810 phone: Close is in sight without scrolling', { skip: !chromium && 'no playwright' }, () => {
  const LOCK_WAIT_MS = 30 * 60_000;
  let server = null;
  let chrome = null;
  beforeAll(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    const { startServer } = await import('../tools/qa/serve.mjs');
    chrome = await openBrowser({ label: 'note-view-close-pinned-1589 test', waitMs: LOCK_WAIT_MS });
    server = await startServer({ root: join(root, 'public') });
  }, { timeout: LOCK_WAIT_MS + 60_000 });
  afterAll(async () => {
    await chrome?.close();
    await server?.stop();
  });

  /** The card's Close: on screen inside the card, and the button a tap there lands on. */
  const closeShown = (tab) => tab.evaluate(() => {
    const card = document.querySelector('.note-view .note-card');
    const r = card.getBoundingClientRect();
    const c = [...card.querySelectorAll('button')].filter((b) => b.textContent === 'Close').pop().getBoundingClientRect();
    const hit = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
    return { overflows: card.scrollHeight > card.clientHeight + 40, inCard: c.top >= r.top && c.bottom <= r.bottom + 0.5 && c.bottom <= innerHeight, tapped: hit?.textContent === 'Close' };
  });

  async function open(autoplay) {
    const ctx = await chrome.browser.newContext({ viewport: { width: 411, height: 810 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await ctx.addInitScript(() => localStorage.setItem('groddle-play-device', 'qa-game'));
    const tab = await ctx.newPage();
    await tab.goto(`http://127.0.0.1:${server.address().port}/play/?autostart=1&fresh=1&questoffer=off&halldemo=built&hallstart=library&hallbooksautoplay=${autoplay}`, { waitUntil: 'load' });
    await tab.waitForSelector('.note-view .note-card', { timeout: 60_000 });
    await tab.waitForTimeout(500);
    return { ctx, tab };
  }

  it('the Book reader with a long page', { timeout: 120_000 }, async () => {
    const { ctx, tab } = await open('read');
    try {
      await tab.click('.note-view button:has-text("Next page")');
      await tab.waitForTimeout(300);
      // A page as long as a real Book page may run (BOOK_LIMITS body).
      await tab.evaluate(() => { document.querySelector('.note-view .note-body').textContent = 'Lorem ipsum dolor sit amet. '.repeat(70); });
      await tab.waitForTimeout(200);
      const shown = await closeShown(tab);
      assert.equal(shown.overflows, true, 'the page scrolls');
      assert.equal(shown.inCard, true, JSON.stringify(shown));
      assert.equal(shown.tapped, true, 'nothing covers Close');
    } finally {
      await ctx.close();
    }
  });

  it('a Library bay with a long shelf', { timeout: 120_000 }, async () => {
    const { ctx, tab } = await open('bookcase');
    try {
      await tab.evaluate(() => {
        const shelf = document.querySelector('.note-view .book-shelf');
        const row = shelf.querySelector('.book-row');
        for (let i = 0; i < 14; i++) shelf.appendChild(row.cloneNode(true));
      });
      await tab.waitForTimeout(200);
      const shown = await closeShown(tab);
      assert.equal(shown.overflows, true, 'the shelf scrolls');
      assert.equal(shown.inCard, true, JSON.stringify(shown));
      assert.equal(shown.tapped, true, 'nothing covers Close');
    } finally {
      await ctx.close();
    }
  });
});
