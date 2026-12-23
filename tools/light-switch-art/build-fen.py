"""The Fen apartments' light switch, off and on (#1755, Austin 2026-12-23: "The brown switch looks very flat and
plain ... more in-line with Glitch's design styling"). Its wood is cut from two of Tiny Speck's own CC0 pieces that
stand in those rooms, and its lever is the front plate's (made after Tiny Speck's apartment switch) in pale wood:
  assets/decos/groddle/door_asset_bottletree_exit.webp    the planks (the plate)
  assets/decos/groddle/bottletree_body2.webp              the bark (the frame)
  assets/homes/light-switch/switch_front_<state>@3x.webp  the lever
Ours: the board's shape, its edges' light and shade, the slot, the lever's colour.

Writes (lossless WebP), 28 x 56 as the front plate is:
  public/assets/homes/light-switch/switch_fen_off@2x.webp, @3x.webp, switch_fen_on@2x.webp, @3x.webp

Run from the game repo root:
  python3 tools/light-switch-art/build-fen.py           write them
  python3 tools/light-switch-art/build-fen.py --check   exit 1 when a file is not what this draws
"""
import os
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
DECOS = os.path.join(ROOT, 'public/assets/decos/groddle')
OUT = os.path.join(ROOT, 'public/assets/homes/light-switch')
W, H, UP = 84, 168, 8  # the @3x picture, and how much finer its edges are drawn

# The front plate's lever in its @3x picture, off and on.
LEVER = {
    'on': [(31.7, 66), (34.8, 57.6), (49, 57.6), (51, 66.5), (47.8, 83), (47.4, 92.5), (36.2, 92.5), (35.4, 83)],
    'off': [(31.6, 101), (35.8, 84), (36, 77), (47, 77), (47, 84), (50.6, 101), (49, 110), (33.4, 110)],
}


def mask(draw):
    m = Image.new('L', (W * UP, H * UP), 0)
    draw(ImageDraw.Draw(m))
    return m.resize((W, H), Image.LANCZOS)


def poly(points):
    return mask(lambda d: d.polygon([(x * UP, y * UP) for x, y in points], fill=255))


def board(x0, y0, x1, y1, r):
    """A hand-cut board: a rounded rectangle whose sides bow a little, as the door's do."""
    pts = []
    for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        pts += [(cx + r * np.cos(np.radians(a0 + a)), cy + r * np.sin(np.radians(a0 + a))) for a in range(0, 91, 6)]
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    hw, hh = (x1 - x0) / 2, (y1 - y0) / 2
    return [(x + 1.6 * np.sign(x - mx) * (1 - ((y - my) / hh) ** 2) + 0.5 * np.sin(y / 17), y + 1.0 * np.sign(y - my) * (1 - ((x - mx) / hw) ** 2)) for x, y in pts]


def tint(img, m, colour, alpha):
    img.paste(Image.new('RGB', (W, H), colour), (0, 0), m.point(lambda v: int(v * alpha)))


def rim(m, dx, dy, blur=0.6):
    """The band of a shape's edge that faces away from (dx, dy)."""
    return ImageChops.subtract(m, ImageChops.offset(m, dx, dy)).filter(ImageFilter.GaussianBlur(blur))


def texture(name, box, size, bright=1.0, turn=False):
    t = Image.open(os.path.join(DECOS, name)).convert('RGB').crop(box)
    if turn:
        t = t.transpose(Image.ROTATE_90)
    return ImageEnhance.Brightness(t.resize(size, Image.LANCZOS)).enhance(bright)


def draw_switch(on):
    img = Image.new('RGB', (W, H), (40, 20, 10))
    outer = poly(board(7, 19, 77, 149, 15))
    inner = poly(board(16, 28, 68, 140, 9))
    # The frame: bark, lit from the upper left.
    img.paste(texture('bottletree_body2.webp', (380, 420, 380 + 252, 420 + 504), (W, H), 1.12), (0, 0), outer)
    tint(img, rim(outer, 3, 3), (222, 164, 92), 0.75)
    tint(img, rim(outer, -3, -4), (48, 22, 8), 0.7)
    # The plank set into it.
    img.paste(texture('door_asset_bottletree_exit.webp', (203, 304, 203 + 48, 304 + 112), (58, 116), 1.5), (13, 26), inner.crop((13, 26, 71, 142)))
    tint(img, ImageChops.multiply(inner, rim(inner, 4, 5, 1.6)), (18, 6, 2), 0.75)
    tint(img, ImageChops.multiply(outer, ImageChops.subtract(ImageChops.offset(inner, 1, 2), inner)), (224, 168, 98), 0.6)
    # The slot, its lower lip catching the light, and the lever in it, up while the lights are on.
    slot = poly(board(33, 61, 51, 107, 3))
    tint(img, ImageChops.offset(slot, 1, 2), (166, 92, 50), 0.8)
    tint(img, slot, (24, 10, 5), 1)
    lever = LEVER['on' if on else 'off']
    front = Image.open(os.path.join(OUT, f"switch_front_{'on' if on else 'off'}@3x.webp")).convert('L')
    a = poly(lever)
    tone = np.clip((np.asarray(front, float) - 95) / 135, 0, 1)[..., None]
    dark, mid, light = (np.array(c, float) for c in ((112, 62, 26), (206, 146, 78), (250, 214, 146)))
    wood = np.where(tone < 0.55, dark + (mid - dark) * tone / 0.55, mid + (light - mid) * (tone - 0.55) / 0.45)
    grain = np.asarray(texture('bottletree_body2.webp', (380, 420, 380 + 168, 420 + 336), (W, H)).convert('L'), float)[..., None]
    wood = Image.fromarray(np.clip(wood * (0.8 + 0.2 * grain / grain.mean()), 0, 255).astype('uint8'))
    # A little larger than the front plate's, about the slot's middle, as the board is stouter.
    grow = lambda im: im.resize((round(W * 1.18), round(H * 1.18)), Image.LANCZOS).crop((8, 15, 8 + W, 15 + H))
    a, wood = grow(a), grow(wood)
    shade = ImageChops.multiply(ImageChops.offset(a, 6, 7).filter(ImageFilter.GaussianBlur(1.6)), inner)
    tint(img, shade, (14, 5, 2), 0.6)
    tint(img, a.filter(ImageFilter.MaxFilter(3)), (56, 26, 10), 0.8)
    img.paste(wood, (0, 0), a)
    out = img.convert('RGBA')
    out.putalpha(outer)
    return out


def main():
    check, stale = '--check' in sys.argv, []
    for state in ('off', 'on'):
        art = draw_switch(state == 'on')
        for scale in (3, 2):
            path = os.path.join(OUT, f'switch_fen_{state}@{scale}x.webp')
            pic = art if scale == 3 else art.resize((56, 112), Image.LANCZOS)
            if not check:
                pic.save(path, lossless=True, exact=False)
            elif not os.path.exists(path) or ImageChops.difference(Image.open(path).convert('RGBA').convert('RGBa'), pic.convert('RGBa')).getbbox():
                stale.append(os.path.relpath(path, ROOT))
    if stale:
        sys.exit('stale: ' + ', '.join(stale) + ' (run python3 tools/light-switch-art/build-fen.py)')


if __name__ == '__main__':
    main()
