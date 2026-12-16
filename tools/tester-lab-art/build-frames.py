#!/usr/bin/env python3.11
"""Render the 7 Andra and 5 Firebog cross-section interior frame SWFs for The Testers' Lab Tier 3.

    python3.11 -I tools/tester-lab-art/build-frames.py [--force]

Sources (tinyspeck/glitch-locations, CC0):
    research/audio-hunt/raw/glitch-locations/source/original_homes/
        crosssection_*_andra1.swf   (7 files)
        crosssection_*_firebog1.swf (5 files)

Outputs (2x WebP stretched cleanly to their exact SWF stage size, matching tools/home-wallpaper/build.py):
    public/assets/homes/frames/andra/<name>@2x.webp
    public/assets/homes/frames/firebog/<name>@2x.webp
"""
import argparse
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SPIKE = os.path.normpath(os.path.join(HERE, '../..'))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(SPIKE, 'tools'))
import ffdec  # noqa: E402
sys.path.insert(0, os.path.join(SPIKE, 'tools/icon-hires'))
import swfinfo  # noqa: E402

SRC_DIR = os.environ.get('GLITCH_ORIGINAL_HOMES') or os.path.expanduser(
    '~/Documents/glitch-audit/research/audio-hunt/raw/glitch-locations/source/original_homes'
)
OUT_ROOT = os.path.join(SPIKE, 'public/assets/homes/frames')

FRAMES = {
    'andra': (
        'crosssection_bottom_horizontal_150px_andra1',
        'crosssection_bottom_horizontal_500px_andra1',
        'crosssection_top_horizontal_150px_andra1',
        'crosssection_top_horizontal_500px_andra1',
        'crosssection_endwall_andra1',
        'crosssection_divider_andra1',
        'crosssection_divider_end_andra1',
    ),
    'firebog': (
        'crosssection_bottom_horizontal_500px_firebog1',
        'crosssection_top_horizontal_500px_firebog1',
        'crosssection_endwall_firebog1',
        'crosssection_divider_firebog1',
        'crosssection_divider_end_firebog1',
    ),
}

ZOOM = 4
OUT_SCALE = 2
QUALITY = 86


def render_one(style, name, work_dir, force=False):
    swf = os.path.join(SRC_DIR, f'{name}.swf')
    if not os.path.exists(swf):
        raise FileNotFoundError(swf)
    out_dir = os.path.join(OUT_ROOT, style)
    os.makedirs(out_dir, exist_ok=True)
    out_webp = os.path.join(out_dir, f'{name}@2x.webp')
    info = swfinfo.read(swf)
    sw, sh = int(round(info['stage'][0])), int(round(info['stage'][1]))
    if os.path.exists(out_webp) and not force:
        print(f'  skip {style}/{name}@2x.webp ({sw}x{sh})')
        return (sw, sh)

    export_dir = os.path.join(work_dir, style, name)
    os.makedirs(export_dir, exist_ok=True)
    res = ffdec.run([
        '-zoom', str(ZOOM),
        '-ignorebackground',
        '-select', '1',
        '-format', 'frame:png',
        '-export', 'frame', export_dir, swf,
    ], capture_output=True, text=True)
    png = os.path.join(export_dir, '1.png')
    if res.returncode != 0 or not os.path.exists(png):
        raise RuntimeError(f'FFDec failed for {name}: {res.stderr}\n{res.stdout}')

    img = Image.open(png).convert('RGBA')
    target_w = sw * OUT_SCALE
    target_h = sh * OUT_SCALE
    if img.size != (target_w, target_h):
        img = img.resize((target_w, target_h), Image.Resampling.LANCZOS)
    scaled_png = os.path.join(export_dir, f'{name}@2x.png')
    img.save(scaled_png)

    cwebp = shutil.which('cwebp')
    if cwebp:
        enc = subprocess.run([
            cwebp, '-quiet', '-q', str(QUALITY), '-m', '4', '-sharp_yuv',
            '-alpha_q', '100', scaled_png, '-o', out_webp,
        ], capture_output=True, text=True)
        if enc.returncode != 0:
            raise RuntimeError(f'cwebp failed for {name}: {enc.stderr}')
    else:
        img.save(out_webp, format='WEBP', quality=QUALITY, method=4)

    print(f'  built {style}/{name}@2x.webp ({sw}x{sh} -> {target_w}x{target_h})')
    return (sw, sh)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--force', action='store_true')
    args = ap.parse_args()
    with tempfile.TemporaryDirectory(prefix='tlab-frames-') as work:
        for style, names in FRAMES.items():
            for name in names:
                render_one(style, name, work, force=args.force)
    print('ok: rendered 7 andra + 5 firebog frame assets')


if __name__ == '__main__':
    main()
