#!/usr/bin/env python3
"""Cut and export the accepted 2026-12-09 icon packs (art queue jobs 23 and 24).

Job 24 (cheese_stinky):
  Clears alpha <= 3 haze from drop/B-stinky-cheese.png, trims the wedge, pads a
  clean transparent margin inside the 45 x 38 (1x), 135 x 114 (@3x) and 405 x 342
  (@9x page art) frames, and builds the before/after comparison images for
  /restoration/.

Job 23 (9 lost item icons, G174):
  Clears alpha <= 3 haze from drop/{A,B,C}-icons.png, slices the three separated
  icons per sheet, fits each to a 47 px long side at 1x (45 px art + 1 px margin
  per side), exact 3x for @3x and exact 9x for @9x page art, and composes a 3x3
  showcase grid.

Usage:
    python3 tools/made-art/cut-dec9-icons.py
"""
from __future__ import annotations

import hashlib
import io
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
SPIKE = HERE.parents[1]
PUB = SPIKE / 'public'
ICONS_DIR = PUB / 'assets/sprites/icons'
PAGE_DIR = PUB / 'assets/page-art/sprites/icons'
MADE_DIR = PUB / 'assets/made-art'
COMPARE_DIR = MADE_DIR / 'compare'

BRIEFS = Path.home() / 'Documents/glitch-audit/research/art-briefs'
CHEESE_BRIEF = BRIEFS / 'stinky-cheese-2026-12-09'
LOST_BRIEF = BRIEFS / 'lost-icons-2026-12-09'

sys.path.insert(0, str(SPIKE / 'tools'))
import webp_lossless  # noqa: E402

LOST_SHEETS = [
    ('A-icons.png', [
        'artifact_nose_of_plastic',
        'artifact_scrap_of_head_polishing_cloth',
        'artifact_stainless_precious_metal_fork',
    ]),
    ('B-icons.png', [
        'artifact_torn_corner_map',
        'set_square',
        'paper_plane',
    ]),
    ('C-icons.png', [
        'fireworks',
        'token_of_appreciation',
        'bag_escrow',
    ]),
]

ALPHA_CUTOFF = 3
LOST_CONTENT_MAX = 45  # + 1 px transparent margin per side -> 47 px max at 1x (423 px at 9x)


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def clear_low_alpha(img: Image.Image, cutoff: int = ALPHA_CUTOFF) -> Image.Image:
    """Zero RGBA wherever alpha <= cutoff."""
    arr = np.array(img.convert('RGBA'), copy=True)
    mask = arr[:, :, 3] <= cutoff
    arr[mask] = 0
    return Image.fromarray(arr, 'RGBA')


def save_page_webp(img: Image.Image, dst: Path) -> None:
    """Encode page art the same way tools/page-art/render.py does."""
    dst.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_png = tempfile.mkstemp(suffix='.png')
    os.close(fd)
    tmp_webp = f'{dst}.tmp-{os.getpid()}.webp'
    try:
        img.save(tmp_png, format='PNG')
        subprocess.run(
            ['cwebp', '-quiet', '-q', '90', '-alpha_q', '100', '-m', '6', '-exact',
             '-metadata', 'none', tmp_png, '-o', tmp_webp],
            check=True,
        )
        os.replace(tmp_webp, dst)
    finally:
        if os.path.exists(tmp_png):
            os.unlink(tmp_png)


def git_head_image(rel_path: str) -> Image.Image:
    """Load an image from git HEAD so reruns always read the original baseline."""
    raw = subprocess.check_output(['git', '-C', str(SPIKE), 'show', f'HEAD:{rel_path}'])
    return Image.open(io.BytesIO(raw)).convert('RGBA')


def verify_webp(path: Path) -> dict:
    """Decode a shipped WebP and verify alpha cleanliness and edge margins."""
    im = Image.open(path).convert('RGBA')
    arr = np.array(im)
    a = arr[:, :, 3]
    noise = int(((a >= 1) & (a <= ALPHA_CUTOFF)).sum())
    edge_max = int(max(a[0, :].max(), a[-1, :].max(), a[:, 0].max(), a[:, -1].max()))
    ys, xs = np.where(a > 0)
    bbox = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1] if len(xs) else None
    assert noise == 0, f'{path}: found {noise} pixels with alpha 1..{ALPHA_CUTOFF}'
    assert edge_max == 0, f'{path}: art touches canvas edge (edge max alpha {edge_max})'
    return {
        'w': im.width,
        'h': im.height,
        'bytes': path.stat().st_size,
        'sha256': sha256_file(path),
        'alpha_1_3': noise,
        'edge_max_alpha': edge_max,
        'bbox': bbox,
    }


def fit_centered(trimmed: Image.Image, canvas_w: int, canvas_h: int, pad_x: int, pad_y: int) -> Image.Image:
    """Fit trimmed art inside (canvas_w - 2*pad_x, canvas_h - 2*pad_y), centered, with clean alpha."""
    avail_w = canvas_w - 2 * pad_x
    avail_h = canvas_h - 2 * pad_y
    scale = min(avail_w / trimmed.width, avail_h / trimmed.height)
    tw = max(1, round(trimmed.width * scale))
    th = max(1, round(trimmed.height * scale))
    resized = trimmed.resize((tw, th), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (canvas_w, canvas_h), (0, 0, 0, 0))
    ox = (canvas_w - tw) // 2
    oy = (canvas_h - th) // 2
    canvas.paste(resized, (ox, oy))
    return clear_low_alpha(canvas)


def build_cheese() -> dict:
    """Process Job 24 (Stinky Cheese) and its showcase + comparison images."""
    src_path = CHEESE_BRIEF / 'drop/B-stinky-cheese.png'
    raw = clear_low_alpha(Image.open(src_path))
    bbox = raw.getbbox()
    assert bbox is not None
    trimmed = raw.crop(bbox)

    # Read Tiny Speck's originals from git HEAD before writing.
    orig_3x = git_head_image('public/assets/sprites/icons/cheese_stinky@3x.webp')
    orig_9x = git_head_image('public/assets/page-art/sprites/icons/cheese_stinky@9x.webp')

    # Keep the 45 x 38 (1x), 135 x 114 (@3x), 405 x 342 (@9x) canvas with clean margins.
    im_1x = fit_centered(trimmed, 45, 38, 1, 1)
    im_3x = fit_centered(trimmed, 135, 114, 3, 3)
    im_9x = fit_centered(trimmed, 405, 342, 9, 9)

    p1 = ICONS_DIR / 'cheese_stinky.webp'
    p3 = ICONS_DIR / 'cheese_stinky@3x.webp'
    p9 = PAGE_DIR / 'cheese_stinky@9x.webp'
    webp_lossless.save(im_1x, str(p1))
    webp_lossless.save(im_3x, str(p3))
    save_page_webp(im_9x, p9)

    # Showcase before image (Made for Groddle card, same 135 x 114 frame as @3x).
    before_path = MADE_DIR / 'stinky-cheese-before.webp'
    webp_lossless.save(orig_3x, str(before_path))

    # Comparison images (Our additions card): all four cheeses side by side on one baseline.
    c_fresh = Image.open(ICONS_DIR / 'cheese@3x.webp').convert('RGBA')
    c_very = Image.open(ICONS_DIR / 'cheese_very_stinky@3x.webp').convert('RGBA')
    c_vvery = Image.open(ICONS_DIR / 'cheese_very_very_stinky@3x.webp').convert('RGBA')

    def row_four(second: Image.Image) -> Image.Image:
        items = [c_fresh, second, c_very, c_vvery]
        gap = 24
        pad = 12
        w = pad * 2 + sum(i.width for i in items) + gap * (len(items) - 1)
        h = pad * 2 + max(i.height for i in items)
        out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        x = pad
        base_y = h - pad
        for i in items:
            out.paste(i, (x, base_y - i.height), i)
            x += i.width + gap
        return out

    COMPARE_DIR.mkdir(parents=True, exist_ok=True)
    cmp_orig_row = COMPARE_DIR / 'stinky-cheese-original.webp'
    cmp_new_row = COMPARE_DIR / 'stinky-cheese-ours.webp'
    cmp_orig_one = COMPARE_DIR / 'stinky-cheese-one-original.webp'
    cmp_new_one = COMPARE_DIR / 'stinky-cheese-one-ours.webp'

    webp_lossless.save(row_four(orig_3x), str(cmp_orig_row))
    webp_lossless.save(row_four(im_3x), str(cmp_new_row))
    webp_lossless.save(orig_9x, str(cmp_orig_one))
    webp_lossless.save(im_9x, str(cmp_new_one))

    return {
        'source_sha256': sha256_file(src_path),
        'trimmed_size': [trimmed.width, trimmed.height],
        '1x': verify_webp(p1),
        '3x': verify_webp(p3),
        '9x': verify_webp(p9),
        'showcase_before': {
            'file': str(before_path.relative_to(SPIKE)),
            'w': orig_3x.width,
            'h': orig_3x.height,
            'sha256': sha256_file(before_path),
        },
        'compare': {
            str(p.relative_to(SPIKE)): {
                'w': Image.open(p).width,
                'h': Image.open(p).height,
                'sha256': sha256_file(p),
            }
            for p in (cmp_orig_row, cmp_new_row, cmp_orig_one, cmp_new_one)
        },
    }


def slice_three(sheet_path: Path) -> list[tuple[Image.Image, list[int]]]:
    """Clear alpha <= 3 and slice the three separated icons from a 3-up sheet."""
    cleaned = clear_low_alpha(Image.open(sheet_path))
    arr = np.array(cleaned)
    a = arr[:, :, 3]
    col_any = (a > 0).any(axis=0)
    runs: list[tuple[int, int]] = []
    in_run = False
    start = 0
    for x, v in enumerate(col_any):
        if v and not in_run:
            start = x
            in_run = True
        elif not v and in_run:
            runs.append((start, x - 1))
            in_run = False
    if in_run:
        runs.append((start, len(col_any) - 1))
    assert len(runs) == 3, f'{sheet_path.name}: expected 3 x-runs, found {runs}'
    for i in range(2):
        gap = runs[i + 1][0] - runs[i][1] - 1
        assert gap >= 150, f'{sheet_path.name}: suspiciously narrow gap {gap} px between runs {i} and {i + 1}'
    out = []
    for x0, x1 in runs:
        ys = np.where((a[:, x0:x1 + 1] > 0).any(axis=1))[0]
        y0, y1 = int(ys.min()), int(ys.max())
        box = [x0, y0, x1 + 1, y1 + 1]
        out.append((cleaned.crop(tuple(box)), box))
    return out


def build_lost_icons() -> dict:
    """Process Job 23 (9 lost item icons) and compose the 3x3 showcase grid."""
    results = {}
    grid_imgs: list[Image.Image] = []
    for sheet_name, ids in LOST_SHEETS:
        sheet_path = LOST_BRIEF / 'drop' / sheet_name
        sheet_sha = sha256_file(sheet_path)
        slices = slice_three(sheet_path)
        for item_id, (crop, box) in zip(ids, slices):
            w, h = crop.size
            if w >= h:
                cw = LOST_CONTENT_MAX
                ch = max(1, round(LOST_CONTENT_MAX * h / w))
            else:
                ch = LOST_CONTENT_MAX
                cw = max(1, round(LOST_CONTENT_MAX * w / h))
            w1, h1 = cw + 2, ch + 2
            im_1x = fit_centered(crop, w1, h1, 1, 1)
            im_3x = fit_centered(crop, w1 * 3, h1 * 3, 3, 3)
            im_9x = fit_centered(crop, w1 * 9, h1 * 9, 9, 9)

            p1 = ICONS_DIR / f'{item_id}.webp'
            p3 = ICONS_DIR / f'{item_id}@3x.webp'
            p9 = PAGE_DIR / f'{item_id}@9x.webp'
            webp_lossless.save(im_1x, str(p1))
            webp_lossless.save(im_3x, str(p3))
            save_page_webp(im_9x, p9)

            grid_imgs.append(im_3x)
            results[item_id] = {
                'sheet': sheet_name,
                'sheet_sha256': sheet_sha,
                'crop_box': box,
                'crop_size': [w, h],
                '1x': verify_webp(p1),
                '3x': verify_webp(p3),
                '9x': verify_webp(p9),
            }

    # Compose 3x3 showcase grid for Made for Groddle (public/assets/made-art/lost-icons.webp).
    cell = 156
    gap = 20
    pad = 16
    gw = pad * 2 + cell * 3 + gap * 2
    gh = pad * 2 + cell * 3 + gap * 2
    grid = Image.new('RGBA', (gw, gh), (0, 0, 0, 0))
    for idx, im in enumerate(grid_imgs):
        r, c = divmod(idx, 3)
        cx = pad + c * (cell + gap) + (cell - im.width) // 2
        cy = pad + r * (cell + gap) + (cell - im.height) // 2
        grid.paste(im, (cx, cy), im)
    grid_path = MADE_DIR / 'lost-icons.webp'
    webp_lossless.save(grid, str(grid_path))

    return {
        'icons': results,
        'showcase_grid': {
            'file': str(grid_path.relative_to(SPIKE)),
            'w': gw,
            'h': gh,
            'sha256': sha256_file(grid_path),
        },
    }


def main() -> None:
    report = {
        'cheese_stinky': build_cheese(),
        'lost_icons': build_lost_icons(),
    }
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
