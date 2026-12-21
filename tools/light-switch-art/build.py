"""The Light Switch's tray and pack icon (report #1539). The piece itself draws the apartment's own switch
(Austin 2026-12-18: "That style of switch doesn't really match the house. The apartment already has one that
works."), seen straight on since #1662: public/assets/homes/light-switch/switch_front_off@3x.webp and
switch_front_on@3x.webp (made for Groddle after Tiny Speck's apartment_room.swf plate, CC0; art queue job 36,
tools/made-art/cut-dec21-art.py). This makes only its icon, from the On plate.

Writes (lossless WebP):
  public/assets/sprites/icons/furniture_light_switch.webp      the icon, 40 px square (1x)
  public/assets/sprites/icons/furniture_light_switch@3x.webp   and 3x
and tools/light-switch-art/built.json (sizes and sha256s).

Run from the game repo root:
  python3 tools/light-switch-art/build.py           write the icons
  python3 tools/light-switch-art/build.py --check   every file is there with the recorded hash
"""
import hashlib
import json
import os
import subprocess
import sys
import tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
PUB = os.path.join(ROOT, 'public')
RECORD = os.path.join(HERE, 'built.json')
SOURCE = 'assets/homes/light-switch/switch_front_on@3x.webp'
ICON = 40
OUT = {
    1: 'assets/sprites/icons/furniture_light_switch.webp',
    3: 'assets/sprites/icons/furniture_light_switch@3x.webp',
}


def sha(b):
    return hashlib.sha256(b).hexdigest()


def webp(img):
    with tempfile.TemporaryDirectory() as d:
        src = os.path.join(d, 'a.png')
        dst = os.path.join(d, 'a.webp')
        img.save(src)
        subprocess.run(['cwebp', '-quiet', '-lossless', '-z', '9', '-exact', '-metadata', 'none', src, '-o', dst], check=True)
        return open(dst, 'rb').read()


def icon(plate, size):
    """The plate centred in a square, a little margin, scaled down in premultiplied colour (no dark rim)."""
    k = (size * 0.92) / max(plate.size)
    w, h = max(1, round(plate.size[0] * k)), max(1, round(plate.size[1] * k))
    small = plate.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.alpha_composite(small, ((size - w) // 2, (size - h) // 2))
    return out


def build():
    src = Image.open(os.path.join(PUB, SOURCE)).convert('RGBA')
    plate = src.crop(src.getbbox())
    record = {
        '_doc': 'Written by tools/light-switch-art/build.py (do not edit): the Light Switch icon, from the apartment switch.',
        'sources': [f'game:{SOURCE} (the front plate made for Groddle after Tiny Speck apartment_room.swf, CC0; #1662, art queue job 36)'],
        'source_sha256': sha(open(os.path.join(PUB, SOURCE), 'rb').read()),
        'files': {},
    }
    for k, rel in OUT.items():
        data = webp(icon(plate, ICON * k))
        open(os.path.join(PUB, rel), 'wb').write(data)
        record['files'][rel] = {'w': ICON * k, 'h': ICON * k, 'sha256': sha(data)}
    with open(RECORD, 'w') as f:
        json.dump(record, f, indent=1)
        f.write('\n')
    print('light switch icon written')


def check():
    record = json.load(open(RECORD))
    bad = [rel for rel, f in record['files'].items() if not os.path.exists(os.path.join(PUB, rel)) or sha(open(os.path.join(PUB, rel), 'rb').read()) != f['sha256']]
    if sha(open(os.path.join(PUB, SOURCE), 'rb').read()) != record['source_sha256']:
        bad.append(SOURCE)
    if bad:
        sys.exit(f'light switch icon out of date: {bad} (run python3 tools/light-switch-art/build.py)')
    print('light switch icon is current')


if __name__ == '__main__':
    check() if '--check' in sys.argv else build()
