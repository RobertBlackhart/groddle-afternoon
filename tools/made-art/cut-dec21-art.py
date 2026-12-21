#!/usr/bin/env python3
"""Cut and export the accepted 2026-12-21 art queue pictures.

Job 36 (light-switch-front-2026-12-19, #1583/#1539/#1662): the Light Switch's plate seen straight on, Off and On.
  Both came on flat magenta (#FF00FF, a JPEG turned PNG), A at 1024 x 2048 and B at 1408 x 2816. B is scaled to A,
  both are keyed off the magenta (alpha from how magenta a pixel is, then the magenta unmixed from its colour), and
  both are cut with ONE box (the union of the two plates), so the plate does not shift when the switch flips. Fitted
  into the apartment switch's own frame (84 x 168 at 3x, the plate 150 px tall like its 9..159), so it hangs where
  the old one did: public/assets/homes/light-switch/switch_front_{off,on}@{3x,2x}.webp.

Job 37 (bog-sac-powder-2026-12-20, I554): Bog Sac Powder's jar icon, replacing the interim recolour.
  Came on flat magenta, which showed through the glass neck above the powder. The same unmix turns that band into
  pale see-through glass. Fitted like Fertilidust's icon (the jar 117 px tall, standing on the bottom of the 120 px
  frame, centred): public/assets/sprites/icons/bog_sac_powder{,@3x}.webp.

Usage (from the game repo root):
    python3 tools/made-art/cut-dec21-art.py
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
SPIKE = HERE.parents[1]
PUB = SPIKE / 'public'
BRIEFS = Path.home() / 'Documents/glitch-audit/research/art-briefs'

sys.path.insert(0, str(SPIKE / 'tools'))
import webp_lossless  # noqa: E402

# How magenta a pixel is: min(R, B) - G. Pure #FF00FF is 255; the art's greys, creams and teals are <= 0.
FULL = 225  # at or above: background, alpha 0
SOLID = 25  # at or below: the art, alpha 1


def key_magenta(img: Image.Image) -> Image.Image:
    a = np.asarray(img.convert('RGB'), dtype=np.float64)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g
    alpha = np.clip((FULL - m) / (FULL - SOLID), 0.0, 1.0)
    # Unmix: pixel = alpha * colour + (1 - alpha) * magenta.
    mag = np.array([255.0, 0.0, 255.0])
    safe = np.where(alpha > 0, alpha, 1.0)[..., None]
    col = (a - (1.0 - alpha)[..., None] * mag) / safe
    col = np.clip(col, 0, 255)
    col[alpha <= 0] = 0
    out = np.dstack([col, alpha * 255.0]).round().astype(np.uint8)
    o = Image.fromarray(out, 'RGBA')
    # Clear JPEG haze: alpha <= 3 is nothing.
    arr = np.array(o)
    arr[arr[..., 3] <= 3] = 0
    return Image.fromarray(arr, 'RGBA')


def clear_glass(img: Image.Image, inset: int = 5) -> Image.Image:
    """Inside the jar (inset px from its outline), see-through pixels are glass over magenta: give them the pale
    cyan-white of Tiny Speck's powder-jar glass at their own lightness, so no lilac is left in the neck."""
    from PIL import ImageFilter
    arr = np.array(img, dtype=np.float64)
    solid = Image.fromarray(((arr[..., 3] > 0) * 255).astype(np.uint8))
    inner = np.asarray(solid.filter(ImageFilter.MinFilter(inset * 2 + 1))) > 0
    lilac = np.minimum(arr[..., 0], arr[..., 2]) - arr[..., 1] > 8
    glass = inner & ((arr[..., 3] < 250) | lilac)
    lum = arr[..., :3] @ np.array([0.299, 0.587, 0.114])
    tint = np.array([0.94, 1.0, 1.0])
    arr[glass, :3] = np.clip(lum[glass][:, None] * (tint / (tint @ np.array([0.299, 0.587, 0.114]))), 0, 255)
    print('glass pixels', int(glass.sum()))
    return Image.fromarray(arr.round().astype(np.uint8), 'RGBA')


def shrink(img: Image.Image, size: tuple[int, int]) -> Image.Image:
    """Resize with premultiplied alpha, so no dark or magenta fringe comes back at the edges."""
    return img.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')


def place(img: Image.Image, frame: tuple[int, int], box_h: int, top: int | None = None, bottom: int | None = None) -> Image.Image:
    """Scale img (already trimmed) to box_h tall and put it centred across the frame, at top or ending at bottom."""
    w = max(1, round(img.width * box_h / img.height))
    s = shrink(img, (w, box_h))
    out = Image.new('RGBA', frame, (0, 0, 0, 0))
    x = (frame[0] - w) // 2
    y = top if top is not None else frame[1] - bottom - box_h
    out.alpha_composite(s, (x, y))
    return out


def save(img: Image.Image, rel: str) -> None:
    dst = PUB / rel
    dst.parent.mkdir(parents=True, exist_ok=True)
    webp_lossless.save(img, str(dst))
    print(f'wrote {rel} {img.size}')


def light_switch() -> None:
    drop = BRIEFS / 'light-switch-front-2026-12-19/drop'
    off = Image.open(drop / 'A-switch-front-off.png').convert('RGB')
    on = Image.open(drop / 'B-switch-front-on.png').convert('RGB').resize(off.size, Image.LANCZOS)
    off, on = key_magenta(off), key_magenta(on)
    boxes = [i.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox() for i in (off, on)]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    print('switch plates', boxes, 'cut', box)
    for name, img in (('off', off), ('on', on)):
        cut = img.crop(box)
        three = place(cut, (84, 168), 150, top=9)
        save(three, f'assets/homes/light-switch/switch_front_{name}@3x.webp')
        save(shrink(three, (56, 112)), f'assets/homes/light-switch/switch_front_{name}@2x.webp')


def bog_sac_powder() -> None:
    src = BRIEFS / 'bog-sac-powder-2026-12-20/drop/A-bog-sac-powder.png'
    jar = clear_glass(key_magenta(Image.open(src)))
    box = jar.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    print('jar', box)
    three = place(jar.crop(box), (120, 120), 117, bottom=0)
    save(three, 'assets/sprites/icons/bog_sac_powder@3x.webp')
    save(shrink(three, (40, 40)), 'assets/sprites/icons/bog_sac_powder.webp')


if __name__ == '__main__':
    light_switch()
    bog_sac_powder()
