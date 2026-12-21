#!/usr/bin/env python3
"""
The Refrigerator and its made styles (ours, idea I489, report #1329; js/refrigerator.js): five
Glitch-style refrigerators drawn by Grok Bot for art job 32 (A Retro Mint base + B-E styles 9401-9404),
cut into the game's base furniture sprite, pack icon, and upgrade art.

Drop: research/art-briefs/refrigerator-styles-2026-12-15/drop/ (A-retro-mint-refrigerator.png ...
E-brass-pipe-coldbox.png; drop/model.txt says how each was made). Every picture carries a faint haze
of nearly see-through pixels outside the piece: alpha under HAZE (10%) goes to 0 before anything is
measured. GPT Image's alpha tops out at 254 on A and B: from OPAQUE up is made fully opaque. Piece A
also carries a faint grey-green smudge in the middle of its flat mint enamel door panels; clean_mint()
gently lifts only those darkened mint-hued interior pixels back to the panel's clean mint gradient while
leaving chrome handles, drop shadows, highlights and outlines untouched.

Each piece is trimmed to its alpha box and scaled so its solid height (from top edge to the bottom of
its feet, alpha >= 128) matches HEIGHT_1X (187 px, Tiny Speck's bag_furniture_cabinet), its own aspect
ratio kept, then written at 1x and @3x lossless WebP. built.json keeps each piece's 1x size, visible
top (tops.mjs visibleTop) and foot offset (BOOKCASE_STYLE_FOOT - shadowBelow so all five sit flush on
the floor baseline), which js/refrigerator.js carries.

  python3 -I tools/refrigerator-styles/build.py            write the files and built.json
  python3 -I tools/refrigerator-styles/build.py --check    exit 1 when a file or an input changed

GRODDLE_REFRIGERATOR_DROP overrides the brief folder (default ~/Documents/glitch-audit/research/...).
Needs numpy and Pillow.
"""
import hashlib
import io
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
PUB = os.path.join(ROOT, 'public')
BRIEF = os.environ.get('GRODDLE_REFRIGERATOR_DROP') or os.path.join(
    os.path.expanduser('~/Documents/glitch-audit/research/art-briefs/refrigerator-styles-2026-12-15'))
DROP = os.path.join(BRIEF, 'drop')
FURN_DIR = 'assets/sprites/furniture'
ICON_DIR = 'assets/sprites/icons'
UPGRADE_DIR = 'assets/sprites/furniture/upgrades/bag_furniture_refrigerator'
BUILT = os.path.join(HERE, 'built.json')

BASE_FILE = 'A-retro-mint-refrigerator.png'
STYLES = (
    ('9401', 'B-cottage-cream-refrigerator.png'),
    ('9402', 'C-wooden-oak-icebox.png'),
    # #1498 (flask: its warm orange wood and crisp lines stood out from Glitch's Firebog furniture): Austin 2026-12-20
    # picked concept C of the softer, mossier explorations (art queue job 35), in place of job 32's D.
    ('9403', '../../firebog-fridge-explore-2026-12-17/drop/C-firebog-coldbox-vine-soft.png'),
    ('9404', 'E-brass-pipe-coldbox.png'),
)

HAZE = 26             # alpha under this (10%) is the drop's haze: cleared
OPAQUE = 220          # A and B sit at 246-254 inside the body: from this up is fully opaque
HEIGHT_1X = 187       # bag_furniture_cabinet's height at 1x
ICON_H_1X = 48        # bag_furniture_cabinet icon height at 1x
BASE_FOOT = -18       # grounded floor-furniture foot without under-foot shadow (same as bookcase-styles)
TOP_ALPHA = 128       # tools/furniture-upgrades/tops.mjs TOP_ALPHA
MIDDLE = (0.3, 0.7)   # tools/furniture-upgrades/tops.mjs MIDDLE


def sha(b):
    return hashlib.sha256(b).hexdigest()


def blur_mask(m, radius):
    im_m = Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8), 'L')
    return np.array(im_m.filter(ImageFilter.GaussianBlur(radius)), dtype=np.float32) / 255.0


def clean_mint(img):
    """Remove the faint GPT Image center smudge on A's flat mint enamel door panels using hue separation."""
    sub = np.array(img, dtype=np.float32)
    sh, sw = sub.shape[:2]
    sr, sg, sb = sub[:, :, 0], sub[:, :, 1], sub[:, :, 2]
    yy, xx = np.mgrid[0:sh, 0:sw]
    xn, yn = xx / sw, yy / sh

    in_door = (
        ((xn > 0.16) & (xn < 0.85) & (yn > 0.13) & (yn < 0.305))
        | ((xn > 0.16) & (xn < 0.85) & (yn > 0.41) & (yn < 0.825))
    )
    target_r = 154.0 - 9.0 * yn
    target_g = 195.0 - 9.0 * yn
    target_b = 172.0 - 9.0 * yn

    is_mint_paint = ((sg - sr) > 20) & ((sg - sb) > 10) & (sr > 105) & (sg > 138) & (sr < 170)
    is_smudge = in_door & is_mint_paint & (sg < target_g)

    mask = np.clip(blur_mask(is_smudge.astype(np.float32), 14) * 1.5, 0.0, 1.0)
    hue_gate = blur_mask((((sg - sr) > 20) & (sr < 170) & (sg > 132)).astype(np.float32), 2.5)
    mask = mask * hue_gate

    sub[:, :, 0] = np.where(sr < target_r, sr * (1 - mask) + target_r * mask, sr)
    sub[:, :, 1] = np.where(sg < target_g, sg * (1 - mask) + target_g * mask, sg)
    sub[:, :, 2] = np.where(sb < target_b, sb * (1 - mask) + target_b * mask, sb)
    return Image.fromarray(np.clip(sub, 0, 255).astype(np.uint8), 'RGBA')


def load(name, is_mint=False):
    """A drop picture with its haze cleared and near-opaque body made opaque, trimmed to its alpha box."""
    im = np.array(Image.open(os.path.join(DROP, name)).convert('RGBA'))
    a = im[:, :, 3]
    im[a < HAZE] = 0
    a[a >= OPAQUE] = 255
    img = Image.fromarray(im)
    box = img.getbbox()
    cropped = img.crop(box)
    if is_mint:
        cropped = clean_mint(cropped)
    return cropped, box


def visible_top(img):
    """tops.mjs visibleTop: the median first row with alpha >= TOP_ALPHA over the middle columns, in img px."""
    a = np.array(img)[:, :, 3]
    h, w = a.shape
    rows = []
    for x in range(int(np.floor(w * MIDDLE[0])), int(np.ceil(w * MIDDLE[1]))):
        col = np.nonzero(a[:, x] >= TOP_ALPHA)[0]
        if col.size:
            rows.append(int(col[0]))
    rows.sort()
    return rows[len(rows) // 2] if rows else None


def solid_vertical_bounds(img):
    """Top and bottom row (inclusive) with alpha >= TOP_ALPHA."""
    a = np.array(img)[:, :, 3]
    ys = np.nonzero((a >= TOP_ALPHA).any(axis=1))[0]
    return int(ys[0]), int(ys[-1])


def webp(img):
    buf = io.BytesIO()
    img.save(buf, 'WEBP', lossless=True, quality=100, method=6, exact=False)
    return buf.getvalue()


def render_piece(name, is_mint=False):
    img, box = load(name, is_mint=is_mint)
    s_top, s_bot = solid_vertical_bounds(img)
    solid_h = max(1, s_bot - s_top + 1)
    scale = HEIGHT_1X / solid_h
    w1 = max(1, round(img.width * scale))
    h1 = max(1, round(img.height * scale))
    one = img.resize((w1, h1), Image.LANCZOS)
    three = img.resize((w1 * 3, h1 * 3), Image.LANCZOS)
    t3 = visible_top(three)
    top1 = 0 if t3 is None else t3 // 3
    _, b3 = solid_vertical_bounds(three)
    shadow_below_1x = round((three.height - 1 - b3) / 3)
    foot1 = BASE_FOOT - shadow_below_1x
    return img, box, one, three, w1, h1, top1, foot1


def build():
    files, meta = {}, {}

    # Base sprite (A) + pack icon
    img, box, one, three, w1, h1, top1, foot1 = render_piece(BASE_FILE, is_mint=True)
    base_1x = f'{FURN_DIR}/bag_furniture_refrigerator.webp'
    base_3x = f'{FURN_DIR}/bag_furniture_refrigerator@3x.webp'
    files[base_1x] = (webp(one), one.size)
    files[base_3x] = (webp(three), three.size)

    iw1 = max(1, round(img.width * ICON_H_1X / img.height))
    icon1 = img.resize((iw1, ICON_H_1X), Image.LANCZOS)
    icon3 = img.resize((iw1 * 3, ICON_H_1X * 3), Image.LANCZOS)
    icon_1x = f'{ICON_DIR}/bag_furniture_refrigerator.webp'
    icon_3x = f'{ICON_DIR}/bag_furniture_refrigerator@3x.webp'
    files[icon_1x] = (webp(icon1), icon1.size)
    files[icon_3x] = (webp(icon3), icon3.size)

    meta['base'] = {
        'drop': f'drop/{BASE_FILE}',
        'srcBox': [int(v) for v in box],
        'w': w1,
        'h': h1,
        'top': top1,
        'foot': foot1,
        'iconSize': [iw1, ICON_H_1X],
        'files': [base_1x, base_3x, icon_1x, icon_3x],
    }

    # Style upgrades (B-E: 9401-9404)
    for uid, name in STYLES:
        _, box, one, three, w1, h1, top1, foot1 = render_piece(name, is_mint=False)
        p1 = f'{UPGRADE_DIR}/{uid}.webp'
        p3 = f'{UPGRADE_DIR}/{uid}@3x.webp'
        files[p1] = (webp(one), one.size)
        files[p3] = (webp(three), three.size)
        meta[uid] = {
            'drop': f'drop/{name}',
            'srcBox': [int(v) for v in box],
            'w': w1,
            'h': h1,
            'top': top1,
            'foot': foot1,
            'files': [p1, p3],
        }

    return files, meta


def inputs():
    out = {}
    for f in (BASE_FILE, *(n for _, n in STYLES)):
        with open(os.path.join(DROP, f), 'rb') as fh:
            out[f'drop/{f}'] = sha(fh.read())
    with open(__file__, 'rb') as fh:
        out['tool'] = sha(fh.read())
    return out


def main():
    if '--check' in sys.argv:
        try:
            built = json.load(open(BUILT))
        except FileNotFoundError:
            print('refrigerator-styles: built.json missing')
            return 1
        bad = []
        for rel, row in built['files'].items():
            p = os.path.join(PUB, rel)
            if not os.path.exists(p) or sha(open(p, 'rb').read()) != row['sha256']:
                bad.append(rel)
        if os.path.isdir(DROP):
            for k, v in inputs().items():
                if built['inputs'].get(k) != v:
                    bad.append(f'input {k}')
        else:
            print('refrigerator-styles: drop folder not here; checked the files only')
        if bad:
            print('refrigerator-styles: out of date:', ', '.join(bad))
            return 1
        print(f'refrigerator-styles: {len(built["files"])} files up to date')
        return 0

    files, meta = build()
    for rel, (b, _) in files.items():
        dst = os.path.join(PUB, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with open(dst, 'wb') as fh:
            fh.write(b)
    with open(BUILT, 'w') as fh:
        json.dump({
            'about': 'Written by tools/refrigerator-styles/build.py. Do not edit: rerun it. inputs: the drop pictures and the tool; '
                     'files: each output, its size in px and sha256; pieces: each style\'s drop picture, its alpha box there '
                     '[x0, y0, x1, y1), its 1x size, its visible top in 1x px from the art\'s top edge, its foot offset, and its files.',
            'inputs': inputs(),
            'files': {rel: {'size': list(size), 'sha256': sha(b)} for rel, (b, size) in sorted(files.items())},
            'pieces': meta,
        }, fh, indent=1)
        fh.write('\n')
    print(f'refrigerator-styles: wrote {len(files)} files')
    for uid, m in meta.items():
        print(f'  {uid}: {m["w"]} x {m["h"]}, top {m["top"]}, foot {m["foot"]}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
