/**
 * Zero-Setup Clothing Sandbox (I598, report #1683): pure engine for turning
 * player-created or AI-generated PNG/SVG/WebP garment artwork into live,
 * animated Glitch avatar articles for js/avatar-compositor.js.
 *
 * Pure JS (no DOM, no network):
 *  - Empirically measured Glitch rig slot bounds for dress, shirt, skirt, coat, hat, shoes
 *  - Copy-paste BYO-AI prompts (image-gen PNG or zero-file SVG paste)
 *  - Edge flood-fill background remover + transparent-margin auto-trimmer
 *  - Live affine-rigged custom article builder ({ data, source }) for prepareLook()
 *  - Self-contained .json design pack serialization/validation
 *  - Built-in sample SVGs for one-click previewing
 */

import { CORE_FRAMES, IDLE_FRAMES } from './avatar-anims.js?v=88190182';

export const SANDBOX_PACK_KIND = 'groddle-clothing-sandbox-pack';
export const SANDBOX_PACK_FORMAT = 1;
export const SANDBOX_STORAGE_KEY = 'groddle_clothing_sandbox_closet_v1';

/** Total frame slots expected by avatar-rig.js (core + idle merged). */
export const SANDBOX_TOTAL_FRAMES = CORE_FRAMES.length + IDLE_FRAMES.length;

/** Default garment fitting parameters. */
export const DEFAULT_FIT = Object.freeze({
  dx: 0,
  dy: 0,
  scale: 1,
  rotDeg: 0,
  flipX: false,
  allowsHair: true,
});

/** Default image cleanup options. */
export const DEFAULT_CLEAN = Object.freeze({
  removeBg: true,
  tolerance: 36,
  trim: true,
});

/**
 * Empirically measured Glitch rig bounding boxes (1x rig units, median across
 * real articles in assets/avatar/articles/<slot>/*.json).
 */
export const SANDBOX_SLOTS = Object.freeze([
  Object.freeze({
    id: 'dress',
    label: 'Dress',
    shortLabel: 'Dress',
    recommendedSize: '512 x 700 px',
    guideViewBox: Object.freeze([-17, -33, 17, 14]),
    sideParts: Object.freeze([
      Object.freeze({ part: 'dress', bounds: Object.freeze([-17, -33, 17, 14]) }),
    ]),
    backParts: Object.freeze([
      Object.freeze({ part: 'backDress', bounds: Object.freeze([-26, -27, 17, 19]) }),
    ]),
    clearsSlots: Object.freeze(['skirt', 'shirt', 'pants']),
    promptHint: 'A full dress covering the torso down to mid-shin, with a clean neckline and flared or fitted hem, no sleeves or tiny cap sleeves.',
  }),
  Object.freeze({
    id: 'shirt',
    label: 'Shirt / Top',
    shortLabel: 'Shirt',
    recommendedSize: '512 x 640 px',
    guideViewBox: Object.freeze([-10, -33, 12, -4]),
    sideParts: Object.freeze([
      Object.freeze({ part: 'shirtTorso', bounds: Object.freeze([-10, -33, 12, -4]) }),
    ]),
    backParts: Object.freeze([
      Object.freeze({ part: 'backShirtTorso', bounds: Object.freeze([-12, -27, 11, -3]) }),
    ]),
    clearsSlots: Object.freeze(['dress']),
    promptHint: 'A torso shirt, tunic, or sweater vest (sleeveless or short cap sleeves) ending neatly at the waist.',
  }),
  Object.freeze({
    id: 'skirt',
    label: 'Skirt',
    shortLabel: 'Skirt',
    recommendedSize: '640 x 480 px',
    guideViewBox: Object.freeze([-15, -10, 15, 11]),
    sideParts: Object.freeze([
      Object.freeze({ part: 'skirt', bounds: Object.freeze([-15, -10, 15, 11]) }),
    ]),
    backParts: Object.freeze([
      Object.freeze({ part: 'backSkirt', bounds: Object.freeze([-21, -9, 15, 12]) }),
    ]),
    clearsSlots: Object.freeze(['dress']),
    promptHint: 'A standalone skirt starting at a neat waistband and flaring smoothly toward knee length.',
  }),
  Object.freeze({
    id: 'coat',
    label: 'Coat / Jacket',
    shortLabel: 'Coat',
    recommendedSize: '512 x 700 px',
    guideViewBox: Object.freeze([-16, -35, 13, 7]),
    sideParts: Object.freeze([
      Object.freeze({ part: 'coatClose', bounds: Object.freeze([-16, -35, 13, 7]) }),
    ]),
    backParts: Object.freeze([
      Object.freeze({ part: 'backCoat', bounds: Object.freeze([-15, -28, 15, 4]) }),
    ]),
    clearsSlots: Object.freeze([]),
    promptHint: 'An outer coat, vest, poncho, or cardigan worn over the torso with crisp lapels, buttons, or trim.',
  }),
  Object.freeze({
    id: 'hat',
    label: 'Hat / Headpiece',
    shortLabel: 'Hat',
    recommendedSize: '600 x 600 px',
    guideViewBox: Object.freeze([-23, -30, 39, 31]),
    sideParts: Object.freeze([
      Object.freeze({ part: 'sideHat', bounds: Object.freeze([-23, -30, 39, 31]) }),
    ]),
    backParts: Object.freeze([
      Object.freeze({ part: 'backHat', bounds: Object.freeze([-30, -58, 29, 1]) }),
    ]),
    clearsSlots: Object.freeze([]),
    promptHint: 'A whimsical hat, beret, crown, or headpiece seen in 3/4 side profile facing right, shaped to sit atop a round head.',
  }),
  Object.freeze({
    id: 'shoes',
    label: 'Shoes',
    shortLabel: 'Shoes',
    recommendedSize: '640 x 400 px',
    guideViewBox: Object.freeze([-5, 2, 15, 13]),
    sideParts: Object.freeze([
      Object.freeze({ part: 'shoeClose', bounds: Object.freeze([-5, 2, 15, 13]) }),
      Object.freeze({ part: 'shoeOffside', bounds: Object.freeze([-7, -1, 13, 11]) }),
    ]),
    backParts: Object.freeze([
      Object.freeze({ part: 'backShoeRight', bounds: Object.freeze([-5, -3, 8, 12]) }),
      Object.freeze({ part: 'backShoeLeft', bounds: Object.freeze([-7, -3, 5, 11]) }),
    ]),
    clearsSlots: Object.freeze([]),
    promptHint: 'A single chunky cute shoe seen in side profile facing right, with a flat sole along the bottom edge.',
  }),
]);

export const SANDBOX_SLOT_BY_ID = Object.freeze(
  Object.fromEntries(SANDBOX_SLOTS.map((s) => [s.id, s])),
);

export function sandboxSlot(slotId) {
  return SANDBOX_SLOT_BY_ID[String(slotId || '').toLowerCase()] || SANDBOX_SLOTS[0];
}

export function clampNum(v, min, max, fallback = 0) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function normalizeFit(raw = {}) {
  return {
    dx: Math.round(clampNum(raw?.dx, -60, 60, DEFAULT_FIT.dx) * 2) / 2,
    dy: Math.round(clampNum(raw?.dy, -60, 60, DEFAULT_FIT.dy) * 2) / 2,
    scale: Math.round(clampNum(raw?.scale, 0.25, 3.0, DEFAULT_FIT.scale) * 100) / 100,
    rotDeg: Math.round(clampNum(raw?.rotDeg, -180, 180, DEFAULT_FIT.rotDeg)),
    flipX: Boolean(raw?.flipX),
    allowsHair: raw?.allowsHair === undefined ? DEFAULT_FIT.allowsHair : Boolean(raw.allowsHair),
  };
}

export function normalizeClean(raw = {}) {
  return {
    removeBg: raw?.removeBg === undefined ? DEFAULT_CLEAN.removeBg : Boolean(raw.removeBg),
    tolerance: Math.round(clampNum(raw?.tolerance, 4, 120, DEFAULT_CLEAN.tolerance)),
    trim: raw?.trim === undefined ? DEFAULT_CLEAN.trim : Boolean(raw.trim),
  };
}

/**
 * Copy-paste prompt for players using their own AI (ChatGPT, Gemini, Claude, etc.).
 * mode: 'image' (PNG/WebP image generation) | 'svg' (copy-paste SVG code from any text chat).
 * Plain prose, zero em-dashes or en-dashes.
 */
export function buildAiDesignPrompt({ slot = 'dress', idea = '', mode = 'image', bgColor = 'white' } = {}) {
  const s = sandboxSlot(slot);
  const desc = String(idea || '').trim() || `a whimsical ${s.shortLabel.toLowerCase()} with playful color-blocked details`;
  if (mode === 'svg') {
    return [
      `Design a single 2D cartoon game clothing item as a clean, self-contained SVG (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">).`,
      `Garment slot: ${s.label}.`,
      `Design idea: ${desc}.`,
      `Art style: Classic Tiny Speck "Glitch" 2D vector art: cheerful flat-shaded cartoon shapes, soft curved contours, subtle highlight/shadow bands, and crisp darker-tinted outlines (no photorealism, no harsh neon gradients).`,
      `Framing: ${s.promptHint}`,
      `Rules:`,
      `- Draw ONLY the isolated clothing item centered inside the viewBox with roughly 10% padding.`,
      `- Do NOT draw any character body, mannequin, face, hair, legs, or background rectangle (transparent background).`,
      `- Orient the item in 3/4 side view facing right.`,
      `- Return ONLY the raw <svg>...</svg> markup so I can paste it straight into the Groddle Clothing Sandbox.`,
    ].join('\n');
  }
  const bgLine = bgColor === 'magenta'
    ? 'Place the garment on a completely flat, solid bright magenta (#FF00FF) background with zero shadows or gradients so auto-cutout is effortless.'
    : bgColor === 'transparent'
      ? 'Output with a clean transparent background (PNG) and zero drop shadows.'
      : 'Place the garment on a completely flat, solid pure white (#FFFFFF) background with zero floor shadow or scenery so auto-cutout is effortless.';
  return [
    `Create a single 2D cartoon game clothing asset in the whimsical flat-vector style of Tiny Speck's Glitch.`,
    `Garment slot: ${s.label} (recommended proportions: ${s.recommendedSize}).`,
    `Design idea: ${desc}.`,
    `Shape guide: ${s.promptHint}`,
    `Art direction:`,
    `- Crisp 2D hand-inked cartoon vector aesthetic with warm flat fills, clean darker-tinted outlines, and simple layered shading.`,
    `- 3/4 side profile facing RIGHT.`,
    `- Draw ONLY the standalone clothing piece centered in the frame with comfortable margins. NO mannequin, NO character body, NO head, NO arms, NO legs, NO text, and NO watermark.`,
    `- ${bgLine}`,
  ].join('\n');
}

/**
 * Extract raw <svg>...</svg> markup from pasted text (handles markdown ```svg fences).
 * Strips <script> tags and inline on* event handlers for safe rendering.
 */
export function sanitizePastedSvg(raw) {
  const text = String(raw || '').trim();
  const match = text.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;
  let svg = match[0]
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
  if (!/\sxmlns=/.test(svg)) {
    svg = svg.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg;
}

/**
 * Pure RGBA pixel cleanup:
 *  1. Optional edge flood-fill background removal (samples opaque corners, flood-fills
 *     from image borders only so interior white highlights or dark fabric never get punched out,
 *     plus 1px soft alpha feathering along the cutout edge).
 *  2. Optional transparent-margin auto-trim with a small transparent pad so Canvas2D pattern
 *     sampling stays crisp at every zoom level.
 */
export function cleanImagePixels(rgba, width, height, opts = {}) {
  const cfg = normalizeClean(opts);
  const w = Math.max(1, Math.floor(Number(width) || 0));
  const h = Math.max(1, Math.floor(Number(height) || 0));
  const out = new Uint8ClampedArray(rgba);
  let removedPixels = 0;
  let bgDetected = null;

  if (cfg.removeBg && w >= 2 && h >= 2) {
    const cornerCoords = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
    const opaqueCorners = [];
    for (const [cx, cy] of cornerCoords) {
      const idx = (cy * w + cx) * 4;
      if (out[idx + 3] >= 200) {
        opaqueCorners.push([out[idx], out[idx + 1], out[idx + 2]]);
      }
    }
    if (opaqueCorners.length > 0) {
      // Pick the largest matching cluster among opaque corners so one cropped corner never breaks cutout.
      let bestCluster = [opaqueCorners[0]];
      for (let i = 0; i < opaqueCorners.length; i++) {
        const c = opaqueCorners[i];
        const cluster = opaqueCorners.filter((o) => colorDist(c, o) <= 42);
        if (cluster.length > bestCluster.length) bestCluster = cluster;
      }
      const bg = [
        Math.round(bestCluster.reduce((s, c) => s + c[0], 0) / bestCluster.length),
        Math.round(bestCluster.reduce((s, c) => s + c[1], 0) / bestCluster.length),
        Math.round(bestCluster.reduce((s, c) => s + c[2], 0) / bestCluster.length),
      ];
      bgDetected = bg;

      const visited = new Uint8Array(w * h);
      const cleared = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;
      const tol = cfg.tolerance;

      const trySeed = (x, y) => {
        const p = y * w + x;
        if (visited[p]) return;
        const idx = p * 4;
        if (out[idx + 3] === 0 || colorDist([out[idx], out[idx + 1], out[idx + 2]], bg) <= tol) {
          visited[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let x = 0; x < w; x++) { trySeed(x, 0); trySeed(x, h - 1); }
      for (let y = 1; y < h - 1; y++) { trySeed(0, y); trySeed(w - 1, y); }

      while (head < tail) {
        const p = queue[head++];
        const idx = p * 4;
        if (out[idx + 3] > 0) {
          out[idx + 3] = 0;
          cleared[p] = 1;
          removedPixels++;
        }
        const x = p % w;
        const y = (p - x) / w;
        if (x > 0) trySeed(x - 1, y);
        if (x + 1 < w) trySeed(x + 1, y);
        if (y > 0) trySeed(x, y - 1);
        if (y + 1 < h) trySeed(x, y + 1);
      }

      // 1-pixel anti-alias edge feathering on pixels adjacent to the cleared background.
      const featherMax = tol * 1.65;
      if (removedPixels > 0 && featherMax > tol) {
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const p = y * w + x;
            if (cleared[p]) continue;
            const idx = p * 4;
            if (out[idx + 3] === 0) continue;
            const nearCleared = (x > 0 && cleared[p - 1])
              || (x + 1 < w && cleared[p + 1])
              || (y > 0 && cleared[p - w])
              || (y + 1 < h && cleared[p + w]);
            if (!nearCleared) continue;
            const d = colorDist([out[idx], out[idx + 1], out[idx + 2]], bg);
            if (d < featherMax) {
              const factor = Math.max(0, Math.min(1, (d - tol) / (featherMax - tol)));
              out[idx + 3] = Math.round(out[idx + 3] * factor);
            }
          }
        }
      }
    }
  }

  if (!cfg.trim) {
    return { data: out, width: w, height: h, removedPixels, trimmed: false, bgDetected };
  }

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (out[(y * w + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { data: out, width: w, height: h, removedPixels, trimmed: false, bgDetected };
  }

  const pad = 2;
  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const newW = cropW + pad * 2;
  const newH = cropH + pad * 2;
  const trimmedData = new Uint8ClampedArray(newW * newH * 4);
  for (let y = 0; y < cropH; y++) {
    const srcStart = ((minY + y) * w + minX) * 4;
    const dstStart = ((y + pad) * newW + pad) * 4;
    trimmedData.set(out.subarray(srcStart, srcStart + cropW * 4), dstStart);
  }
  return {
    data: trimmedData,
    width: newW,
    height: newH,
    removedPixels,
    trimmed: newW !== w || newH !== h,
    bgDetected,
  };
}

function colorDist(a, b) {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Compute bitmap-fill affine matrix + transformed quad shape for fitting an image
 * of size (imgW, imgH) into a rig bounding box [x0, y0, x1, y1] with user fit controls.
 */
export function partBitmapShape({ imgW, imgH, bounds, fit, bitmapId }) {
  const w = Math.max(1, Number(imgW) || 1);
  const h = Math.max(1, Number(imgH) || 1);
  const [x0, y0, x1, y1] = bounds;
  const bw = Math.max(1, x1 - x0);
  const bh = Math.max(1, y1 - y0);
  const f = normalizeFit(fit);

  const baseScale = Math.min(bw / w, bh / h) * f.scale;
  const sx = f.flipX ? -baseScale : baseScale;
  const sy = baseScale;
  const rad = (f.rotDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const cx = (x0 + x1) / 2 + f.dx;
  const cy = (y0 + y1) / 2 + f.dy;

  const a = cos * sx;
  const b = sin * sx;
  const c = -sin * sy;
  const d = cos * sy;
  const e = cx - (a * (w / 2) + c * (h / 2));
  const ty = cy - (b * (w / 2) + d * (h / 2));
  const m = [a, b, c, d, e, ty].map((v) => Math.round(v * 10000) / 10000);

  const pt = (u, v) => [
    Math.round((m[0] * u + m[2] * v + m[4]) * 100) / 100,
    Math.round((m[1] * u + m[3] * v + m[5]) * 100) / 100,
  ];
  const p0 = pt(0, 0);
  const p1 = pt(w, 0);
  const p2 = pt(w, h);
  const p3 = pt(0, h);
  const xs = [p0[0], p1[0], p2[0], p3[0]];
  const ys = [p0[1], p1[1], p2[1], p3[1]];

  return {
    b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    p: [
      {
        d: `M ${p0[0]} ${p0[1]} L ${p1[0]} ${p1[1]} L ${p2[0]} ${p2[1]} L ${p3[0]} ${p3[1]} Z`,
        f: { t: 'b', id: bitmapId, m, repeat: false },
      },
    ],
  };
}

/**
 * Build a custom compositor article ({ name, type, data, source, outfitEntry })
 * ready to pass to avatar-compositor.js prepareLook(look, dir, { customArticles }).
 *
 * `sideImage` and optional `backImage` can be any CanvasImageSource (HTMLCanvasElement,
 * HTMLImageElement, ImageBitmap) or a plain { width, height } descriptor in unit tests.
 */
export function buildCustomArticle({
  id = 'sandbox_item',
  slot = 'dress',
  sideImage,
  backImage = null,
  fit = DEFAULT_FIT,
  totalFrames = SANDBOX_TOTAL_FRAMES,
} = {}) {
  const s = sandboxSlot(slot);
  if (!sideImage || !(Number(sideImage.width) > 0) || !(Number(sideImage.height) > 0)) {
    throw new Error('buildCustomArticle requires a sideImage with positive width and height');
  }
  const f = normalizeFit(fit);
  // Safe unique name (avoid "boot"/"ball" so shoes always stay in shoe containers).
  const safeId = String(id || 'item').replace(/[^a-z0-9_-]/gi, '_').replace(/boot|ball/gi, 'shoe');
  const name = `sandbox_${s.id}_${safeId}`;

  const frames = new Array(Math.max(1, Math.floor(Number(totalFrames) || SANDBOX_TOTAL_FRAMES))).fill(0);
  const parts = {};
  const shapes = {};
  const bitmaps = new Map();

  bitmaps.set(1, sideImage);
  const hasBack = Boolean(backImage && Number(backImage.width) > 0 && Number(backImage.height) > 0);
  if (hasBack) bitmaps.set(2, backImage);

  let nextShapeId = 1;
  for (const spec of s.sideParts) {
    const sid = String(nextShapeId++);
    shapes[sid] = partBitmapShape({
      imgW: sideImage.width,
      imgH: sideImage.height,
      bounds: spec.bounds,
      fit: f,
      bitmapId: 1,
    });
    parts[spec.part] = {
      frames,
      variants: [[{ s: Number(sid), m: [1, 0, 0, 1, 0, 0] }]],
    };
  }

  const backSource = hasBack ? backImage : sideImage;
  const backBitmapId = hasBack ? 2 : 1;
  const backFit = hasBack ? f : { ...f, dx: -f.dx, flipX: !f.flipX };
  for (const spec of s.backParts) {
    const sid = String(nextShapeId++);
    shapes[sid] = partBitmapShape({
      imgW: backSource.width,
      imgH: backSource.height,
      bounds: spec.bounds,
      fit: backFit,
      bitmapId: backBitmapId,
    });
    parts[spec.part] = {
      frames,
      variants: [[{ s: Number(sid), m: [1, 0, 0, 1, 0, 0] }]],
    };
  }

  const data = {
    name,
    type: s.id,
    custom: true,
    idleMerged: true,
    parts,
    shapes,
    bitmaps: {},
  };

  const source = { shapes, bitmaps };
  const outfitEntry = {
    name,
    colors: {},
    ...(s.id === 'hat' ? { allowsHair: f.allowsHair } : {}),
  };

  return { name, type: s.id, data, source, outfitEntry };
}

/**
 * Overlay active custom articles onto a resolved look (immutable copy).
 * Optionally clears conflicting base slots (e.g. wearing a custom dress clears skirt/shirt/pants).
 */
export function applyCustomArticlesToLook(baseLook, customEntries = [], { clearConflicts = true } = {}) {
  const outfit = { ...(baseLook?.outfit || {}) };
  const customArticles = new Map();

  for (const entry of customEntries || []) {
    if (!entry?.type || !entry?.name || !entry?.data || !entry?.source) continue;
    const slot = sandboxSlot(entry.type);
    if (clearConflicts) {
      for (const conflict of slot.clearsSlots) {
        // Only clear base catalog items, never another custom piece worn simultaneously.
        const current = outfit[conflict];
        if (current && !String(current.name || '').startsWith('sandbox_')) {
          delete outfit[conflict];
        }
      }
    }
    outfit[entry.type] = entry.outfitEntry || { name: entry.name, colors: {} };
    customArticles.set(entry.name, { data: entry.data, source: entry.source });
  }

  return {
    look: {
      outfit,
      colors: baseLook?.colors || { skin: {}, hair: {} },
      face: baseLook?.face || {},
    },
    customArticles,
  };
}

const ALLOWED_DATA_URL = /^data:image\/(?:png|webp|jpeg|jpg|svg\+xml);/i;

export function isSafeImageDataUrl(url) {
  return typeof url === 'string' && url.length > 0 && url.length <= 2_500_000 && ALLOWED_DATA_URL.test(url);
}

/** Serialize closet items into a portable .json design pack. */
export function serializeDesignPack(items = []) {
  const cleanItems = [];
  for (const raw of items || []) {
    if (!raw || !SANDBOX_SLOT_BY_ID[raw.slot] || !isSafeImageDataUrl(raw.sideDataUrl)) continue;
    cleanItems.push({
      id: String(raw.id || `item_${cleanItems.length + 1}`).slice(0, 48),
      name: String(raw.name || `Custom ${sandboxSlot(raw.slot).shortLabel}`).trim().slice(0, 64),
      slot: raw.slot,
      sideDataUrl: raw.sideDataUrl,
      backDataUrl: isSafeImageDataUrl(raw.backDataUrl) ? raw.backDataUrl : null,
      fit: normalizeFit(raw.fit),
      clean: normalizeClean(raw.clean),
      worn: Boolean(raw.worn),
      createdAt: Number(raw.createdAt) || Date.now(),
    });
  }
  return {
    kind: SANDBOX_PACK_KIND,
    format: SANDBOX_PACK_FORMAT,
    savedAt: new Date().toISOString(),
    items: cleanItems,
  };
}

/** Parse and validate a .json design pack string or object. */
export function parseDesignPack(input) {
  let obj = input;
  if (typeof input === 'string') {
    try {
      obj = JSON.parse(input);
    } catch {
      return { ok: false, error: 'That file is not valid JSON.' };
    }
  }
  if (!obj || typeof obj !== 'object' || obj.kind !== SANDBOX_PACK_KIND) {
    return { ok: false, error: 'That file is not a Groddle Clothing Sandbox pack.' };
  }
  if (!Array.isArray(obj.items)) {
    return { ok: false, error: 'The design pack has no items list.' };
  }
  const items = [];
  for (const raw of obj.items.slice(0, 30)) {
    if (!raw || !SANDBOX_SLOT_BY_ID[raw.slot] || !isSafeImageDataUrl(raw.sideDataUrl)) continue;
    items.push({
      id: String(raw.id || `pack_${items.length + 1}`).slice(0, 48),
      name: String(raw.name || `Custom ${sandboxSlot(raw.slot).shortLabel}`).trim().slice(0, 64),
      slot: raw.slot,
      sideDataUrl: raw.sideDataUrl,
      backDataUrl: isSafeImageDataUrl(raw.backDataUrl) ? raw.backDataUrl : null,
      fit: normalizeFit(raw.fit),
      clean: normalizeClean(raw.clean),
      worn: Boolean(raw.worn),
      createdAt: Number(raw.createdAt) || Date.now(),
    });
  }
  if (!items.length) {
    return { ok: false, error: 'No valid garment images were found in that pack.' };
  }
  return { ok: true, items };
}

/**
 * Built-in Glitch-styled sample garments so players can test the live rigging
 * pipeline in one click before generating their own art.
 */
export const SANDBOX_SAMPLES = Object.freeze([
  Object.freeze({
    id: 'sample_cocktail_dress',
    name: 'Midnight Cocktail Dress',
    slot: 'dress',
    idea: 'a midnight navy velvet cocktail dress with a sweetheart neckline, gold shimmer waist sash, and softly flared hemline',
    fit: Object.freeze({ dx: 0, dy: 0, scale: 1.04, rotDeg: 0, flipX: false, allowsHair: true }),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 470">
  <path d="M96 42 C112 22 142 36 168 62 C194 36 228 22 244 42 L256 154 C272 228 308 320 318 418 C258 446 84 446 24 418 C36 320 72 228 84 154 Z" fill="#29234a" stroke="#16112b" stroke-width="11" stroke-linejoin="round"/>
  <path d="M104 54 C122 44 146 58 168 78 C190 58 216 44 234 54 L244 154 L96 154 Z" fill="#3a3166"/>
  <path d="M88 192 C142 204 202 204 254 192 L292 406 C238 424 102 424 48 406 Z" fill="#332b5c"/>
  <path d="M168 202 C182 276 196 346 218 420 L276 410 C260 338 244 268 232 198 Z" fill="#463b7a" opacity="0.65"/>
  <path d="M78 156 C136 174 206 174 262 156 L268 188 C208 206 134 206 72 188 Z" fill="#e6b84c" stroke="#16112b" stroke-width="9" stroke-linejoin="round"/>
  <ellipse cx="186" cy="176" rx="18" ry="13" fill="#fff1b8" stroke="#16112b" stroke-width="6"/>
  <path d="M108 92 C132 108 164 114 198 106" fill="none" stroke="#6d5eb0" stroke-width="7" stroke-linecap="round" opacity="0.6"/>
  <circle cx="132" cy="274" r="5" fill="#f7dc88" opacity="0.85"/>
  <circle cx="212" cy="312" r="6" fill="#f7dc88" opacity="0.85"/>
  <circle cx="154" cy="356" r="4.5" fill="#f7dc88" opacity="0.8"/>
  <circle cx="246" cy="370" r="5" fill="#f7dc88" opacity="0.75"/>
</svg>`,
  }),
  Object.freeze({
    id: 'sample_berry_beret',
    name: 'Groddle Berry Beret',
    slot: 'hat',
    idea: 'a plump plum-colored French artist beret tilted slightly with a cute dark stem nub and warm stitched headband',
    fit: Object.freeze({ dx: 2, dy: -8, scale: 0.92, rotDeg: -6, flipX: false, allowsHair: true }),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 320">
  <path d="M198 52 C202 24 224 22 224 44 C224 58 214 68 206 74" fill="none" stroke="#3b162e" stroke-width="14" stroke-linecap="round"/>
  <path d="M46 188 C32 104 118 54 222 58 C324 62 390 112 374 186 C362 232 308 248 214 248 C118 248 56 232 46 188 Z" fill="#8c3061" stroke="#3b162e" stroke-width="12" stroke-linejoin="round"/>
  <path d="M84 134 C132 82 246 74 320 108 C272 98 174 104 118 148 Z" fill="#b84b83" opacity="0.75"/>
  <path d="M74 214 C140 242 282 242 346 212 L338 250 C274 274 148 274 82 250 Z" fill="#591e41" stroke="#3b162e" stroke-width="11" stroke-linejoin="round"/>
  <circle cx="302" cy="176" r="14" fill="#f0c451" stroke="#3b162e" stroke-width="7"/>
</svg>`,
  }),
  Object.freeze({
    id: 'sample_cloudberry_cardigan',
    name: 'Cloudberry Cardigan',
    slot: 'coat',
    idea: 'a cozy terracotta-ochre Glitch cardigan with cream collar trim, big wooden buttons, and curved pockets',
    fit: Object.freeze({ dx: 0, dy: 0, scale: 1.02, rotDeg: 0, flipX: false, allowsHair: true }),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 420">
  <path d="M62 42 C108 26 212 26 258 42 L286 356 C228 386 92 386 34 356 Z" fill="#c9643b" stroke="#4d2111" stroke-width="12" stroke-linejoin="round"/>
  <path d="M114 38 L168 122 L214 38 L244 46 L178 160 L168 370 L144 370 L152 158 L84 46 Z" fill="#f5e3c3" stroke="#4d2111" stroke-width="10" stroke-linejoin="round"/>
  <circle cx="164" cy="186" r="12" fill="#6b341c" stroke="#38180a" stroke-width="5"/>
  <circle cx="164" cy="244" r="12" fill="#6b341c" stroke="#38180a" stroke-width="5"/>
  <circle cx="164" cy="302" r="12" fill="#6b341c" stroke="#38180a" stroke-width="5"/>
  <path d="M66 248 L122 252 L118 318 C98 326 80 324 62 314 Z" fill="#a84e2a" stroke="#4d2111" stroke-width="9" stroke-linejoin="round"/>
  <path d="M204 252 L258 248 L262 314 C244 324 224 326 206 318 Z" fill="#a84e2a" stroke="#4d2111" stroke-width="9" stroke-linejoin="round"/>
</svg>`,
  }),
]);
