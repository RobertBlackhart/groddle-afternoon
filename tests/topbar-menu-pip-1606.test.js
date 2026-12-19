/**
 * #1606 (Brave on a phone, 384x748): the Menu button's icon and a white circle moved up and right while
 * a red pip showed. The Modern Menu icon is painted on #more-btn::before (style.css ICONSK); the Projects
 * dot was drawn on the same ::before, so its position, corner and white ring landed on the icon, and
 * Classic's flow ::after dot (not switched off in Modern for Projects) sat in the button's grid beside it.
 * Now every pip is an absolute ::after and the icon stays centred with or without one.
 * Run: node --test tests/topbar-menu-pip-1606.test.js
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(join(root, 'public/style.css'), 'utf8');

describe('#1606: the Menu button\'s pips (style.css)', () => {
  it('no rule but the icon set paints on the Menu button\'s ::before', () => {
    const sels = [...css.matchAll(/([^{}]+)\{/g)].map((m) => m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim());
    const bad = sels.filter((s) => /(#more-btn|\.more-btn)::before/.test(s) && !/:is\(#quest-btn[^)]*#more-btn/.test(s));
    assert.deepEqual(bad, []);
  });
});

let chromium = null;
try { chromium = (await import('playwright')).chromium; } catch { /* no Playwright */ }

describe('#1606: the Menu icon stays put with a pip (Chrome)', { skip: !chromium && 'no playwright' }, () => {
  let chrome = null;
  before(async () => {
    const { openBrowser } = await import('../tools/qa/browser.mjs');
    chrome = await openBrowser({ label: 'menu pip 1606', waitMs: 30 * 60_000 });
  }, { timeout: 31 * 60_000 });
  after(async () => { await chrome?.close(); });

  for (const [w, h, phone] of [[384, 748, true], [390, 844, true], [1440, 900, false]]) {
    it(`${w}x${h}: Projects dot, waiting mail, both and none`, { timeout: 30_000 }, async () => {
      const ctx = await chrome.browser.newContext({ viewport: { width: w, height: h }, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
      const tab = await ctx.newPage();
      const cls = phone ? 'touch-phone touch-input phone-layout' : '';
      await tab.setContent(`<!doctype html><html data-ui="modern" class="${cls}"><head><style>${css}</style></head><body>
        <div class="top-bar" id="top-bar"><div class="top-actions hud-actions"><button id="bug-btn" class="chrome-btn"></button>
        <div class="more-menu"><button id="more-btn" class="chrome-btn more-btn" data-study-ring=""></button>
        <div id="more-list" class="more-list" hidden><button id="projects-btn"><span class="pj-dot" hidden></span></button>
        <span class="mail-unread-badge" hidden></span></div></div></div></div></body></html>`);
      const read = () => tab.evaluate(() => {
        const b = document.getElementById('more-btn').getBoundingClientRect();
        const be = getComputedStyle(document.getElementById('more-btn'), '::before');
        const af = getComputedStyle(document.getElementById('more-btn'), '::after');
        return { pos: be.position, top: be.top, shadow: be.boxShadow, w: be.width, btn: [b.x, b.y, b.width, b.height],
          pip: af.content === 'none' ? null : { pos: af.position, top: af.top } };
      });
      const set = (pj, mail) => tab.evaluate(([pj, mail]) => {
        document.querySelector('.pj-dot').hidden = !pj;
        document.querySelector('.mail-unread-badge').hidden = !mail;
        const bar = document.getElementById('top-bar');
        if (mail) bar.dataset.mailWaits = '1'; else delete bar.dataset.mailWaits;
      }, [pj, mail]);
      await set(false, false);
      const plain = await read();
      assert.equal(plain.pip, null);
      for (const [pj, mail] of [[true, false], [false, true], [true, true]]) {
        await set(pj, mail);
        const r = await read();
        const what = `${w}x${h} projects ${pj} mail ${mail}`;
        assert.equal(r.pos, plain.pos, `${what}: the icon's position`);
        assert.equal(r.top, plain.top, `${what}: the icon's top`);
        assert.equal(r.shadow, plain.shadow, `${what}: no ring round the icon`);
        assert.deepEqual(r.btn, plain.btn, `${what}: the button`);
        assert.equal(r.pip?.pos, 'absolute', `${what}: the pip is out of the button's flow`);
        // Waiting mail's red pip (top 3px) wins the corner over the Projects dot (top 6px).
        assert.equal(r.pip.top, mail ? '3px' : '6px', `${what}: whose pip`);
      }
      await ctx.close();
    });
  }
});
