#!/usr/bin/env python3
"""
Build all 10 pixel-aligned Tigger (brindled tortoiseshell) animated sprite sheets
(@1x and @3x WebP) for the Staff Pet Cat, register them in
tools/vector-sprites/results.json, and regenerate public/js/sprite-hires.js.

Pipeline:
  1. Export all 287 vector SVG frames of DefineSprite_114 (adult Heli Kitty) from
     glitch-items/inhabitants/heli_kitty/npc_kitty_chicken.swf at zoom 3 via tools/ffdec.py.
  2. Transform each SVG with Tigger's deterministic brindled tortoiseshell SVG skin
     (five seamless organic fur patterns locked in each shape's local coordinates —
     zero polka dots, zero frame-to-frame shimmer; pale olive-green irises, warm cream
     nose-bridge blaze & chin, dark charcoal nose leather, dusty-peach inner ears,
     peachy-cream-dipped paws, and tortoiseshell coat on body, ears, and tails).
  3. Rasterize every used frame via rsvg-convert at 4x supersampling with
     shape-rendering="crispEdges" and premultiplied 4:1 box-downscale to exact 370x306
     (exact 4x4 MSAA: crisp anti-aliased edges and zero hairline seams between shapes).
  4. Composite each of the 10 sheets using the exact heli-kitty placement from
     tools/vector-sprites/animals.json and results.json (fw=136, fh=115, cols, swfFrames,
     mirror, offset3x), write @3x lossless WebP and @1x box-downscaled WebP under
     public/assets/sprites/kitties/tigger/.
  5. Verify silhouette IoU against the original public/assets/sprites/kitties/kitty-*@3x.webp
     (assert >= 0.95 on every sheet).
  6. Register all 10 @3x entries in tools/vector-sprites/results.json and regenerate
     public/js/sprite-hires.js via tools/vector-sprites/build.mjs writeModule().

Usage:
  python3 tools/vector-sprites/build-tigger.py [--clean] [--work /tmp/tigger-build]
"""
import argparse
import concurrent.futures
import io
import json
import math
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
PUBLIC = os.path.join(ROOT, 'public')
TOOLS = os.path.join(ROOT, 'tools')
SWF = os.path.join(os.path.expanduser('~'), 'Documents/glitch-audit/glitch-items/inhabitants/heli_kitty/npc_kitty_chicken.swf')
ANIMALS_JSON = os.path.join(HERE, 'animals.json')
RESULTS_JSON = os.path.join(HERE, 'results.json')
OUT_DIR = os.path.join(PUBLIC, 'assets/sprites/kitties/tigger')
ORIG_DIR = os.path.join(PUBLIC, 'assets/sprites/kitties')

sys.path.insert(0, TOOLS)
import ffdec  # noqa: E402


# ---------------------------------------------------------------------------
# Procedural seamless brindled tortoiseshell SVG patterns (deterministic)
# ---------------------------------------------------------------------------

def _organic_fleck_path(rng, rx, ry, angle_deg):
    """Build a tapered, organic curved fur fleck centered at (0, 0)."""
    ang = math.radians(angle_deg)
    ca, sa = math.cos(ang), math.sin(ang)
    # 6 control points around an elongated fusiform shape with mild organic jitter
    pts = []
    for k in range(6):
        theta = (math.pi * 2.0 * k) / 6.0
        jitter = rng.uniform(0.80, 1.22)
        lx = math.cos(theta) * rx * jitter
        ly = math.sin(theta) * ry * jitter
        x = lx * ca - ly * sa
        y = lx * sa + ly * ca
        pts.append((x, y))
    # Smooth closed quadratic spline using midpoints
    n = len(pts)
    mids = [((pts[i][0] + pts[(i + 1) % n][0]) * 0.5, (pts[i][1] + pts[(i + 1) % n][1]) * 0.5) for i in range(n)]
    parts = [f'M {mids[-1][0]:.2f},{mids[-1][1]:.2f}']
    for i in range(n):
        parts.append(f'Q {pts[i][0]:.2f},{pts[i][1]:.2f} {mids[i][0]:.2f},{mids[i][1]:.2f}')
    parts.append('Z')
    return ' '.join(parts)


def _build_brindle_pattern(pat_id, size, base_hex, flecks, seed):
    """
    Generate a seamlessly tiling SVG <pattern> in userSpaceOnUse coordinates.
    flecks: list of (count, palette, rx_range, ry_range, angle_range, opacity_range).
    Every fleck near an edge is wrapped across [0, size) x [0, size) for zero tile seams.
    """
    rng = random.Random(seed)
    lines = [
        f'<pattern id="{pat_id}" patternUnits="userSpaceOnUse" width="{size}" height="{size}">',
        f'<rect width="{size}" height="{size}" fill="{base_hex}"/>',
    ]
    for count, palette, rx_rng, ry_rng, ang_rng, op_rng in flecks:
        for _ in range(count):
            cx = rng.uniform(0.0, size)
            cy = rng.uniform(0.0, size)
            rx = rng.uniform(*rx_rng)
            ry = rng.uniform(*ry_rng)
            ang = rng.uniform(*ang_rng)
            color = rng.choice(palette)
            op = rng.uniform(*op_rng)
            d = _organic_fleck_path(rng, rx, ry, ang)
            pad = max(rx, ry) * 1.4
            xs = [cx]
            if cx < pad:
                xs.append(cx + size)
            if cx > size - pad:
                xs.append(cx - size)
            ys = [cy]
            if cy < pad:
                ys.append(cy + size)
            if cy > size - pad:
                ys.append(cy - size)
            for tx in xs:
                for ty in ys:
                    lines.append(
                        f'<path d="{d}" transform="translate({tx:.2f},{ty:.2f})" fill="{color}" fill-opacity="{op:.2f}"/>'
                    )
    lines.append('</pattern>')
    return '\n'.join(lines)


def build_tigger_patterns():
    """All 5 seamless organic tortoiseshell patterns, locked in shape local coordinates."""
    fur_main = _build_brindle_pattern(
        'tiggerFurMain',
        26,
        '#1c1816',
        [
            # Broad subtle dark espresso tufts for rich coat texture
            (10, ['#2b231e', '#6e3e1a'], (1.6, 3.0), (0.45, 0.95), (-40, 40), (0.72, 0.90)),
            # Warm caramel & amber brindle flecks (signature tortoiseshell mottling)
            (28, ['#8f5324', '#b26f34', '#b87437', '#c98542', '#d89a56'], (1.1, 2.7), (0.35, 0.85), (-42, 42), (0.72, 0.94)),
            # Brighter ginger-cream highlights (sparingly sprinkled)
            (12, ['#d89a56', '#e8bf84'], (0.9, 2.2), (0.32, 0.72), (-38, 38), (0.70, 0.90)),
        ],
        seed=4201,
    )
    fur_mid = _build_brindle_pattern(
        'tiggerFurMid',
        26,
        '#151210',
        [
            (12, ['#241d19', '#522e13'], (1.4, 2.8), (0.42, 0.88), (-40, 40), (0.75, 0.92)),
            (22, ['#6e3e19', '#8d5224', '#b87437', '#bd7a3c'], (1.1, 2.5), (0.35, 0.78), (-42, 42), (0.70, 0.92)),
        ],
        seed=4202,
    )
    stripe = _build_brindle_pattern(
        'tiggerStripe',
        20,
        '#100e0d',
        [
            (14, ['#241b16', '#3d2412', '#593519'], (1.0, 2.4), (0.35, 0.78), (-40, 40), (0.75, 0.94)),
        ],
        seed=4203,
    )
    belly = _build_brindle_pattern(
        'tiggerBelly',
        22,
        '#2c221b',
        [
            (10, ['#201a16', '#9e602b'], (1.3, 2.8), (0.40, 0.85), (-38, 38), (0.74, 0.92)),
            (22, ['#9e602b', '#c6874a', '#d79e5e', '#e4bc84', '#efd4a8'], (1.1, 2.6), (0.38, 0.82), (-40, 40), (0.72, 0.95)),
        ],
        seed=4204,
    )
    paw = _build_brindle_pattern(
        'tiggerPaw',
        16,
        '#e9cfa2',
        [
            # Soft cream & ginger wash on peachy-cream dipped paws
            (14, ['#f3dfc0', '#edd5ae', '#d4985a', '#c17f3f'], (1.0, 2.4), (0.38, 0.82), (-36, 36), (0.70, 0.94)),
            # A few crisp dark espresso tortie flecks on the toes
            (6, ['#261f1b'], (0.8, 1.7), (0.30, 0.65), (-36, 36), (0.74, 0.94)),
        ],
        seed=4205,
    )
    return '\n'.join([fur_main, fur_mid, stripe, belly, paw])


TIGGER_PATTERNS = build_tigger_patterns()


# ---------------------------------------------------------------------------
# CharacterId-aware SVG recoloring rules
# ---------------------------------------------------------------------------

EYE_CHARS = {'63', '64', '69', '70', '73', '74', '75', '76'}
SQUINT_CHARS = {'71', '72', '92', '93'}
PAW_CHARS = {'66', '67', '79', '82'}
AWAKE_MUZZLE_CHARS = {'65', '99', '100', '101', '102', '103', '104', '105', '106', '107'}
SLEEP_MUZZLE_CHARS = {'94'}
EAR_CHARS = {'60', '62', '96', '98'}
BODY_CHARS = {'61', '81', '95', '108'}
TAIL_CHARS = {'59', '68', '77', '78', '80', '83', '97'}
WISP_CHARS = {'109', '110', '111', '112', '113'}

# Warm cream blaze bridging between the eyes and nose on awake/chew/happy muzzles
NOSE_BLAZE_PATH = (
    '<path d="M 2.3,-2.5 Q 3.6,-5.2 4.9,-2.4 Q 4.3,0.4 3.5,1.2 Q 2.6,0.3 2.3,-2.5 Z" '
    'fill="#f3dfb9" fill-opacity="0.92"/>'
)

# Default fallback palette (used for body/ears/tails unless overridden per part)
BASE_FILL_MAP = {
    '#bbb7ae': 'url(#tiggerFurMain)',
    '#c7c3b9': 'url(#tiggerFurMain)',
    '#a7a39b': 'url(#tiggerFurMid)',
    '#94908b': 'url(#tiggerFurMid)',
    '#84817a': 'url(#tiggerStripe)',
    '#7f7b76': 'url(#tiggerStripe)',
    '#908d86': 'url(#tiggerStripe)',
    '#726f6b': '#120f0d',
    '#544e40': '#120f0d',
    '#605e5a': '#0d0b0a',
    '#665d4e': '#14100e',
    '#554c3f': '#14100e',
    '#e8e1e1': 'url(#tiggerBelly)',
    '#ccc6c6': '#b98048',
    '#aea8a8': '#784923',
    '#ad927b': '#b57a67',
    '#907967': '#875343',
    '#b7a98b': '#c88948',
    '#998d75': '#945a28',
    '#807562': '#8f5324',
    '#746b59': '#543015',
    '#d9d3ca': '#e4be86',
    '#ede6e6': '#f3dfb9',
    '#a78579': '#2c221e',
    '#a9a59d': '#d4985a',
    '#d6c9bd': '#f3dfb9',
    '#fcf5f5': '#fcfbf6',
    '#282727': '#0b0a09',
    '#825e5a': '#b0c965',
}


def map_fill(char_id, color):
    c = color.lower()
    if char_id in EYE_CHARS:
        return {
            '#282727': '#0b0a09',
            '#825e5a': '#b0c965',
            '#554c3f': '#14100e',
            '#fcf5f5': '#fcfbf6',
        }.get(c, BASE_FILL_MAP.get(c, color))
    if char_id in SQUINT_CHARS:
        return {
            '#a7a39b': 'url(#tiggerFurMain)',
            '#554c3f': '#14100e',
            '#605e5a': '#0d0b0a',
        }.get(c, BASE_FILL_MAP.get(c, color))
    if char_id in PAW_CHARS:
        return {
            '#bbb7ae': 'url(#tiggerPaw)',
            '#a7a39b': 'url(#tiggerPaw)',
            '#84817a': '#231c18',
        }.get(c, BASE_FILL_MAP.get(c, color))
    if char_id in AWAKE_MUZZLE_CHARS:
        return {
            '#ede6e6': '#f3dfb9',
            '#a78579': '#2c221e',
            '#554c3f': '#14100e',
            '#a9a59d': '#d4985a',
            '#908d86': 'url(#tiggerStripe)',
            '#a7a39b': 'url(#tiggerFurMid)',
            '#bbb7ae': 'url(#tiggerFurMain)',
            '#ad927b': '#c4796e',
            '#907967': '#87483f',
            '#d6c9bd': '#f3dfb9',
        }.get(c, BASE_FILL_MAP.get(c, color))
    if char_id in SLEEP_MUZZLE_CHARS:
        return {
            '#ede6e6': '#f2dcb6',
            '#a78579': '#2c221e',
            '#a7a39b': 'url(#tiggerFurMid)',
            '#a9a59d': 'url(#tiggerFurMid)',
        }.get(c, BASE_FILL_MAP.get(c, color))
    if char_id in WISP_CHARS:
        return {'#726f6b': '#c88948'}.get(c, BASE_FILL_MAP.get(c, color))
    return BASE_FILL_MAP.get(c, color)


USE_RE = re.compile(r'<use[^>]*ffdec:characterId="(\d+)"[^>]*xlink:href="#(shape\d+)"')
SHAPE_RE = re.compile(r'(<g id="(shape\d+)">)(.*?)(</g>)', re.S)
FILL_RE = re.compile(r'fill="(#[0-9a-fA-F]{6})"')


def skin_svg(svg_text):
    """Apply Tigger's tortoiseshell skin to one FFDec zoom-3 SVG frame."""
    # Ensure exact integer 370x306 viewport matching FFDec PNG export (369.75 -> 370)
    svg_text = svg_text.replace('width="369.75px"', 'width="370px"').replace('height="306.0px"', 'height="306px"')
    # Enable crispEdges so 4x supersampling + 4:1 box-average acts as exact 4x4 MSAA (zero seams)
    if 'shape-rendering=' not in svg_text:
        svg_text = svg_text.replace('<svg ', '<svg shape-rendering="crispEdges" ', 1)

    # Map shapeN -> characterId
    id_map = {m.group(2): m.group(1) for m in USE_RE.finditer(svg_text)}

    # Recolor rotor-tail motion-blur gradient stops (frames 52-59 hitBall)
    svg_text = svg_text.replace('stop-color="#a7a39b"', 'stop-color="#3b2618"')

    # Inject Tigger patterns into <defs>
    if '<defs>' in svg_text:
        svg_text = svg_text.replace('<defs>', f'<defs>\n{TIGGER_PATTERNS}\n', 1)
    else:
        svg_text = svg_text.replace('</svg>', f'<defs>\n{TIGGER_PATTERNS}\n</defs>\n</svg>', 1)

    # Recolor each shape group according to its characterId
    def replace_shape(m):
        head, sid, body, tail = m.groups()
        cid = id_map.get(sid, '')
        new_body = FILL_RE.sub(lambda fm: f'fill="{map_fill(cid, fm.group(1))}"', body)
        if cid in AWAKE_MUZZLE_CHARS:
            new_body = f'{new_body}\n{NOSE_BLAZE_PATH}'
        return f'{head}{new_body}{tail}'

    return SHAPE_RE.sub(replace_shape, svg_text)


# ---------------------------------------------------------------------------
# Export, rasterize, compose, verify
# ---------------------------------------------------------------------------

def export_svgs(work_dir, clean=False):
    svg_root = os.path.join(work_dir, 'svg_z3')
    done = os.path.join(svg_root, '.done')
    if clean and os.path.exists(svg_root):
        shutil.rmtree(svg_root)
    if not os.path.exists(done):
        os.makedirs(svg_root, exist_ok=True)
        print(f'  ffdec: exporting sprite 114 SVGs @3x from {os.path.basename(SWF)} ...')
        ffdec.run(
            ['-zoom', 3, '-selectid', '114', '-format', 'sprite:svg', '-export', 'sprite', svg_root, SWF],
            capture_output=True,
            check=True,
        )
        open(done, 'w').close()
    sub = next(
        (n for n in os.listdir(svg_root) if n == 'DefineSprite_114' or n.startswith('DefineSprite_114_')),
        None,
    )
    if not sub:
        raise RuntimeError(f'DefineSprite_114 export not found in {svg_root}')
    return os.path.join(svg_root, sub)


def rasterize_frame(args):
    """Skin and rasterize one SWF frame at 4x MSAA -> 370x306 RGBA numpy array."""
    fn, svg_path = args
    raw = open(svg_path, 'r', encoding='utf-8').read()
    skinned = skin_svg(raw)
    res = subprocess.run(
        ['rsvg-convert', '-z', '4', '-f', 'png'],
        input=skinned.encode('utf-8'),
        capture_output=True,
        check=True,
    )
    img = Image.open(io.BytesIO(res.stdout)).convert('RGBA')
    arr = np.asarray(img, dtype=np.float32)
    h, w = arr.shape[:2]
    # Exact 4:1 premultiplied box downscale -> 370x306
    h4, w4 = (h // 4) * 4, (w // 4) * 4
    arr = arr[:h4, :w4]
    a = arr[..., 3:4] / 255.0
    pm = np.concatenate([arr[..., :3] * a, arr[..., 3:4]], axis=-1)
    pm = pm.reshape(h4 // 4, 4, w4 // 4, 4, 4).mean(axis=(1, 3))
    out_a = pm[..., 3:4]
    out_rgb = np.where(out_a > 0, pm[..., :3] * (255.0 / np.maximum(out_a, 1e-6)), 0.0)
    out = np.clip(np.round(np.concatenate([out_rgb, out_a], axis=-1)), 0, 255).astype(np.uint8)
    return fn, out


def box_downscale_3x(rgba):
    """Exact 3:1 premultiplied RGBA box average (matches tools/vector-sprites/build.mjs)."""
    arr = rgba.astype(np.float32)
    h, w = arr.shape[:2]
    assert h % 3 == 0 and w % 3 == 0, f'Expected multiple of 3, got {w}x{h}'
    a = arr[..., 3:4] / 255.0
    pm = np.concatenate([arr[..., :3] * a, arr[..., 3:4]], axis=-1)
    pm = pm.reshape(h // 3, 3, w // 3, 3, 4).mean(axis=(1, 3))
    out_a = pm[..., 3:4]
    out_rgb = np.where(out_a > 0, pm[..., :3] * (255.0 / np.maximum(out_a, 1e-6)), 0.0)
    return np.clip(np.round(np.concatenate([out_rgb, out_a], axis=-1)), 0, 255).astype(np.uint8)


def write_webp(rgba, dest, lossless=True):
    with tempfile.NamedTemporaryFile(suffix='.png', delete=False) as tf:
        tmp_png = tf.name
    try:
        Image.fromarray(rgba, mode='RGBA').save(tmp_png, format='PNG', compress_level=1)
        cmd = (
            ['cwebp', '-quiet', '-lossless', '-exact', '-z', '9', '-metadata', 'none', tmp_png, '-o', dest]
            if lossless
            else ['cwebp', '-quiet', '-q', '88', '-alpha_q', '100', '-m', '6', '-exact', tmp_png, '-o', dest]
        )
        subprocess.run(cmd, check=True)
    finally:
        if os.path.exists(tmp_png):
            os.unlink(tmp_png)


def silhouette_iou(a_rgba, b_rgba, fw3, fh3, cols, cells):
    """Overall and per-solid-frame silhouette IoU against original @3x sheet."""
    m1 = a_rgba[..., 3] >= 128
    m2 = b_rgba[..., 3] >= 128
    union = np.logical_or(m1, m2).sum()
    overall = float(np.logical_and(m1, m2).sum() / union) if union else 1.0
    frame_ious = []
    masses = []
    for k in range(cells):
        cx = (k % cols) * fw3
        cy = (k // cols) * fh3
        c1 = m1[cy:cy + fh3, cx:cx + fw3]
        c2 = m2[cy:cy + fh3, cx:cx + fw3]
        masses.append(int(c2.sum()))
        u = int(np.logical_or(c1, c2).sum())
        frame_ious.append(float(np.logical_and(c1, c2).sum() / u) if u else 1.0)
    nz = sorted(m for m in masses if m > 0)
    med = nz[len(nz) // 2] if nz else 0
    solid = [iou for iou, m in zip(frame_ious, masses) if m >= med * 0.15]
    min_solid = min(solid) if solid else overall
    return overall, min_solid


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--clean', action='store_true', help='Re-export SVGs from SWF')
    ap.add_argument('--work', default='/tmp/tigger-build', help='Working cache directory')
    args = ap.parse_args()

    animals = json.load(open(ANIMALS_JSON, encoding='utf-8'))
    results = json.load(open(RESULTS_JSON, encoding='utf-8'))
    kitty_job = next(j for j in animals['jobs'] if j['name'] == 'heli-kitty')

    svg_dir = export_svgs(args.work, clean=args.clean)

    # Collect all SWF frames used across the 10 sheets
    sheets = []
    needed_frames = set()
    for s in kitty_job['sheets']:
        orig_path = s['path']
        r = results[orig_path]
        start, end = r['swfFrames']
        frames_list = list(range(start, end + 1))
        assert len(frames_list) == s['frames'] == r['cells'], f'frame count mismatch on {orig_path}'
        needed_frames.update(frames_list)
        sheets.append({
            'orig_path': orig_path,
            'name': os.path.basename(orig_path),
            'label': s['label'],
            'fw': s['fw'],
            'fh': s['fh'],
            'cols': s['cols'],
            'cells': s['frames'],
            'swfFrames': r['swfFrames'],
            'frames_list': frames_list,
            'mirror': r['mirror'],
            'offset3x': r['offset3x'],
        })

    print(f'  rasterizing {len(needed_frames)} unique Tigger SVG frames @4x MSAA -> 370x306 ...')
    tasks = [(fn, os.path.join(svg_dir, f'{fn}.svg')) for fn in sorted(needed_frames)]
    rendered = {}
    workers = min(os.cpu_count() or 4, 8)
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as ex:
        for fn, arr in ex.map(rasterize_frame, tasks):
            rendered[fn] = arr

    os.makedirs(OUT_DIR, exist_ok=True)
    new_results = {}
    print('  composing all 10 @3x and @1x Tigger sheets ...')
    for s in sheets:
        fw, fh, cols, cells = s['fw'], s['fh'], s['cols'], s['cells']
        rows = math.ceil(cells / cols)
        fw3, fh3 = fw * 3, fh * 3
        W3, H3 = cols * fw3, rows * fh3
        dx, dy = s['offset3x']
        mirror = s['mirror']

        sheet3x = np.zeros((H3, W3, 4), dtype=np.uint8)
        for k, fn in enumerate(s['frames_list']):
            frame = rendered[fn]
            if mirror:
                frame = frame[:, ::-1, :]
            fh_src, fw_src = frame.shape[:2]
            cx = (k % cols) * fw3
            cy = (k // cols) * fh3

            sx0 = max(0, -dx)
            sy0 = max(0, -dy)
            tx0 = max(0, dx)
            ty0 = max(0, dy)
            cw = min(fw_src - sx0, fw3 - tx0)
            ch = min(fh_src - sy0, fh3 - ty0)
            if cw > 0 and ch > 0:
                sheet3x[cy + ty0:cy + ty0 + ch, cx + tx0:cx + tx0 + cw] = frame[sy0:sy0 + ch, sx0:sx0 + cw]

        sheet1x = box_downscale_3x(sheet3x)

        stem = s['name'][:-len('.webp')]
        path1x = os.path.join(OUT_DIR, f'{stem}.webp')
        path3x = os.path.join(OUT_DIR, f'{stem}@3x.webp')
        write_webp(sheet3x, path3x, lossless=True)
        write_webp(sheet1x, path1x, lossless=False)

        # Verify pixel-exact alignment against original @3x sheet
        orig3x_path = os.path.join(ORIG_DIR, f'{stem}@3x.webp')
        orig3x = np.asarray(Image.open(orig3x_path).convert('RGBA'))
        assert orig3x.shape == sheet3x.shape, f'size mismatch on {stem}: {sheet3x.shape} vs {orig3x.shape}'
        iou, min_iou = silhouette_iou(sheet3x, orig3x, fw3, fh3, cols, cells)
        assert iou >= 0.95, f'{stem}: silhouette IoU {iou:.4f} < 0.95'

        rel1x = f'assets/sprites/kitties/tigger/{stem}.webp'
        rel3x = f'assets/sprites/kitties/tigger/{stem}@3x.webp'
        bytes3x = os.path.getsize(path3x)
        bytes1x = os.path.getsize(path1x)
        print(f'    {stem:16s} {W3:4d}x{H3:<4d} (@3x {bytes3x//1024:3d} KB, @1x {bytes1x//1024:2d} KB)  IoU={iou:.4f} (min solid={min_iou:.4f})')

        new_results[rel1x] = {
            'animal': 'pet-cat-tigger',
            'character': 'pet-cat-tigger',
            'source': 'tools/vector-sprites/build-tigger.py',
            'reference': False,
            'swf': 'inhabitants/heli_kitty/npc_kitty_chicken.swf',
            'sprite': 114,
            'label': s['label'],
            'swfFrames': s['swfFrames'],
            'cells': cells,
            'fw': fw,
            'fh': fh,
            'mirror': mirror,
            'offset3x': [dx, dy],
            'silhouetteIoU': round(iou, 4),
            'minFrameIoU': round(min_iou, 4),
            'drift': [],
            'status': 'ok',
            'hires': rel3x,
            'bytes': bytes3x,
        }

    # Update tools/vector-sprites/results.json and regenerate public/js/sprite-hires.js
    results.update(new_results)
    with open(RESULTS_JSON, 'w', encoding='utf-8') as f:
        json.dump(results, f, indent=1)
        f.write('\n')

    subprocess.run(
        [
            'node',
            '-e',
            (
                "import { readFileSync } from 'node:fs';"
                "import { writeModule } from './tools/vector-sprites/build.mjs';"
                "writeModule(JSON.parse(readFileSync('./tools/vector-sprites/results.json', 'utf8')));"
            ),
        ],
        cwd=ROOT,
        check=True,
    )
    print('  registered all 10 Tigger sheets in tools/vector-sprites/results.json and public/js/sprite-hires.js')


if __name__ == '__main__':
    main()
