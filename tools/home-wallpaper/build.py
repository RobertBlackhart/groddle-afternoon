#!/usr/bin/env python3.11
"""House wallpaper, floor and ceiling art as WebP at 2x and 3x (register rows G7 / G6).

The original client drew a house interior from three SWF bundles in tinyspeck/glitch-locations
(CC0, glitch-location-swfs/):
- home_wallpaper.swf: every wallpaper / floor / ceiling piece and its 50 x 50 swatch, one embedded
  SWF per class (`home_wallpaper_<piece>` loads `home_wallpaper_<piece>_dataClass`);
- home_groddle.swf: the groddle frame style (house cross-section, end walls), wall / floor / ceiling
  shadows, attic and basement pieces, the entry door;
- home_tower.swf: tower framing, the elevator signpost and the bare tower base.
GameServerJS says which piece goes where (inc_data_homes.js configs, locations/inc_homes.js and
locations/tower.js placed sizes). The client stretched each piece's SWF stage onto its placed
w x h, so every piece is rendered once with FFDec (zoom 4) and resampled (Lanczos) onto 2x and
3x its placed size. Two corrections to that render, each recorded in the piece's plan row:
- `blends`: a blended child inside a blended sprite is drawn the way Flash drew it, where FFDec
  draws it black (resolve_nested_blends; Marble Floor); a nested blend it cannot place refuses the build.
- `underlay`: a bitmap the published SWF lost is drawn under the render from Tiny Speck's FLA in
  glitch-locations/source (UNDERLAYS; Unfinished Flooring's swatch).

Outputs
- public/assets/homes/wallpaper/<piece>@2x.webp, and <piece>@3x.webp where the 3x render adds
  detail over the 2x file upscaled (most pieces are bitmaps drawn at 1x; their 3x would only be
  bigger). textures.js reads the resolution from the file name.
- public/js/home-wallpaper-art.js (generated): placed size and 3x flag per piece, and the piece
  map of every shipped wallpaper / floor / ceiling config: the visible ones, and the hidden ones
  the remake unhides (G400, configs.mjs UNHIDDEN_FINISHES).
- tools/home-wallpaper/plan.json: inputs, metrics and output hashes per piece.

Usage (python3.11 has numpy + Pillow; FFDec needs Java 21; cwebp 1.6; node for the GSJS configs):
  python3.11 -I tools/home-wallpaper/build.py --work <scratch dir> [--force] [--only a,b]
  python3.11 -I tools/home-wallpaper/build.py --check       (no rendering; exit 1 on a problem)
  python3.11 -I tools/home-wallpaper/build.py --edges       (joining edges that fade; exit 1 on any)
Glitch-locations and GameServerJS are data only: SWFs are read by FFDec, configs are evaluated in an
empty node vm, nothing from either is executed otherwise.
"""
import argparse, csv, hashlib, json, os, re, shutil, struct, subprocess, sys, time

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SPIKE = os.path.dirname(os.path.dirname(HERE))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(SPIKE, 'tools', 'icon-hires'))
import swfinfo  # noqa: E402
sys.path.insert(0, os.path.join(SPIKE, 'tools', 'swf-bitmaps'))
import bitmaps  # noqa: E402  (bitmaps._fla_entries reads an FLA's files from its zip local headers)

PUBLIC = os.path.join(SPIKE, 'public')
OUT = os.path.join(PUBLIC, 'assets', 'homes', 'wallpaper')
JS = os.path.join(PUBLIC, 'js', 'home-wallpaper-art.js')
PLAN = os.path.join(HERE, 'plan.json')
LOCATIONS = os.environ.get('GLITCH_LOCATIONS') or os.path.expanduser(
    '~/Documents/glitch-audit/research/audio-hunt/raw/glitch-locations/glitch-location-swfs')
SOURCE = os.environ.get('GLITCH_LOCATIONS_SOURCE') or os.path.join(os.path.dirname(LOCATIONS), 'source')
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import ffdec  # noqa: E402  (tools/ffdec.py: the tools' one FFDec, Java and render setting)
FFDEC = ffdec.FFDEC
BUNDLES = ('home_wallpaper', 'home_groddle', 'home_tower')

SETTINGS = {
    'version': 2,
    'zoom': 4,             # FFDec zoom of the one render both sizes come from
    'quality': 84,         # cwebp lossy quality (sharp_yuv, method 4, lossless alpha)
    'lossless_over': 4.5,  # mean premultiplied error (0-255) over visible pixels above which lossless is used
    'min_gain': 6.0,       # 3x render vs 2x upscaled: 99th percentile difference to ship the 3x file
}

# Bitmaps a published piece lost, from Tiny Speck's CC0 FLA in glitch-locations/source (FLA, library
# file, sha256 of its bytes). Each is drawn under the SWF's own render, stretched to its stage.
# starter_crappy_floor_swatch (Unfinished Flooring, the default floor): the SWF keeps the swatch's
# mask and its shading gradient (FLA layer 3, 0 to 14% black), but the masked layer under them is
# empty, so the swatch shipped fully transparent; the FLA's library still holds the 50 x 50 PNG
# (externalFileCRC32 2199263596, the file as imported).
UNDERLAYS = {
    'starter_crappy_floor_swatch': ('wallpaper/starter_crappy_floor_swatch.fla', 'LIBRARY/starter_crappy_floor_swatch.png',
                                    '84427c3b49751dd7eba8ace33531eec67c2741f45aee887ddfc32715d9dc0363'),
}

# Placed sizes (w, h) by config field: locations/inc_homes.js homes_rebuild_floor.
WALL_FIELDS = {
    'wall': (150, 300), 'wall_2': (150, 300), 'wall_3': (150, 300), 'wall_4': (150, 300),
    'wall_5': (150, 300), 'wall_6': (150, 300), 'wall_left': (150, 300), 'wall_right': (150, 300),
    'wall_single': (150, 300), 'left': (150, 458), 'right': (150, 458), 'swatch': (50, 50),
    # The ground floor's open left end of a house-right home (inc_homes.js homes_rebuild_floor
    # 'left-open': the wallpaper's left_open piece, 150 x 393, where the back yard comes in).
    'left_open': (150, 393),
}
FLOOR_FIELDS = {'main': (150, 108), 'left': (150, 108), 'right': (150, 108), 'swatch': (50, 50),
                **{f'main_{i}': (150, 108) for i in range(2, 7)}}
CEILING_FIELDS = {'main': (150, 63), 'left': (150, 63), 'right': (150, 63), 'swatch': (50, 50),
                  **{f'main_{i}': (150, 63) for i in range(2, 7)}}

# The house shell around the swatches: inc_homes.js (groddle frame style, homes_interior_frames)
# and tower.js (tower_build_floor, tower_build_expansion, tower_build_elevator).
SHELL = {
    'home_groddle': {
        'wallpaper_back_shadow_tile': (150, 300),
        'wallpaper_back_shadow_left': (150, 300),
        'wallpaper_back_shadow_right': (150, 300),
        'wallpaper_end_shadow': (133, 458),
        'ceiling_shadow_left': (300, 50),
        'floor_shadow_left_open': (300, 108),
        # the left-open end (homes_rebuild_floor): divider shadow and the frame_open post
        # (homes_interior_frames.groddle frame_open_deco 17 x 245)
        'wallpaper_divider_shadow': (133, 393),
        'crosssection_divider_end_groddle1': (17, 245),
        'floor_shadow_right': (300, 108),
        'crosssection_horizontal_1500px_groddle1': (1500, 17),
        'crosssection_endwall_groddle1': (17, 492),
        'attic_end_left': (150, 208),
        'attic_tile': (150, 208),
        'attic_end_right': (150, 208),
        'crosssection_ground_end_left_groddle1': (150, 58),
        'crosssection_ground_tile_groddle1': (150, 58),
        'crosssection_ground_end_right_groddle1': (150, 58),
        'door_asset_entry_basic': (75, 236),
    },
    'home_tower': {
        'crosssection_tower_horizontal_1200px': (1200, 28),
        'crosssection_tower_base_horizontal_1177px': (1177, 28),
        'signpost_asset_elevator_tower': (180, 514),
        'towerbase_wallpaper_wall': (150, 300),
        'towerbase_wallpaper_wall_2': (150, 300),
        'towerbase_wallpaper_right': (150, 458),
        'towerbase_floor': (1177, 108),
        'towerbase_ceiling': (1177, 50),
    },
}


# Edges where a piece meets another piece in a room (js/home-wallpaper.js roomPieces): L / R are
# its first / last column, T / B its top / bottom row. Wallpaper runs meet each other side by side,
# the floor under them and the ceiling over them; floor and ceiling runs meet side by side; a
# floor's `left` piece starts the run at the room's end, so only its inner side meets the next tile.
# End caps, left_open, swatches and shadows meet nothing edge to edge (the caps reach under the
# back wall by END_SEAM). Shell runs: attic and basement rows, the tower base's two walls, the
# 1500 px frame strip the house repeats.
SHELL_JOINS = {
    'attic_end_left': 'R', 'attic_tile': 'LR', 'attic_end_right': 'L',
    'crosssection_ground_end_left_groddle1': 'R', 'crosssection_ground_tile_groddle1': 'LR',
    'crosssection_ground_end_right_groddle1': 'L',
    'crosssection_horizontal_1500px_groddle1': 'LR',
    'towerbase_wallpaper_wall': 'LR', 'towerbase_wallpaper_wall_2': 'LR',
}


def joining_edges(maps):
    """{piece: 'LRTB' subset}: the edges of each shipped piece that meet another piece."""
    out = {}

    def join(piece, edges):
        out[piece] = ''.join(sorted(set(out.get(piece, '')) | set(edges)))

    for kind, rows in maps.items():
        for row in rows.values():
            for field, val in row.items():
                piece, _, flag = val.partition(',')
                if kind == 'walls' and field not in ('left', 'right', 'left_open', 'swatch'):
                    join(piece, 'LRTB')
                elif kind == 'floors' and field.startswith('main'):
                    join(piece, 'LRT')
                elif kind == 'floors' and field == 'left':
                    join(piece, 'L' if flag == 'FLIP' else 'R')
                elif kind == 'ceilings' and field.startswith('main'):
                    join(piece, 'LRB')
    for piece, edges in SHELL_JOINS.items():
        join(piece, edges)
    return out


EDGE_SLACK = 3      # alpha steps an edge pixel may sit under the art inward before it is filled
SEAM_DEFICIT = 1.0  # mean alpha steps a joining edge line may sit under the art inward (capped at 250)


def edge_deficit(edge_alpha, ref_alpha):
    """How far an edge line falls short of the line `depth` pixels inward, in mean alpha steps.
    Textured art (hell floors) varies by a few steps pixel to pixel; a fade (#508) covers the line."""
    return float(np.maximum(0, np.minimum(ref_alpha, 250) - edge_alpha).mean())


def edge_lines(a, side):
    """A view of the RGBA array `a` with the `side` edge as line 0 and lines running inward."""
    if side == 'L':
        return a.transpose(1, 0, 2)
    if side == 'R':
        return a.transpose(1, 0, 2)[::-1]
    return a if side == 'T' else a[::-1]


def bleed_edges(img, edges, depth):
    """A piece whose art stops a hair short of its stage (a stage of 150.05 px, a last column
    the resample half covers) fades out in its outermost pixels; laid edge to edge, the room's
    dark backdrop shows through as a hairline (#508). On each joining edge, every pixel in the
    run of outer pixels (at most `depth`, 2 placed px) more transparent than the art `depth`
    pixels inward is laid over that inward pixel, as if the art went on under its faded edge.
    Only lines that fall short as a whole (edge_deficit over SEAM_DEFICIT) are touched; opaque
    edges and art that is transparent all the way in (holes, shapes) are left alone."""
    if not edges:
        return img, ''
    a = np.array(img).astype(np.float32)
    done = ''
    for side in edges:
        v = edge_lines(a, side)
        if v.shape[0] <= depth:
            continue
        ref = v[depth].copy()
        if edge_deficit(v[0][:, 3], ref[:, 3]) <= SEAM_DEFICIT:
            continue
        run = np.ones(ref.shape[0], bool)
        for k in range(depth):
            line = v[k]
            run &= line[:, 3] < ref[:, 3] - EDGE_SLACK
            if not run.any():
                break
            fa = line[run, 3:4] / 255.0
            ra = ref[run, 3:4] / 255.0
            oa = fa + ra * (1 - fa)
            line[run, :3] = (line[run, :3] * fa + ref[run, :3] * ra * (1 - fa)) / oa
            line[run, 3] = oa[:, 0] * 255.0
            if side not in done:
                done += side
    if not done:
        return img, ''
    return Image.fromarray(np.clip(np.round(a), 0, 255).astype(np.uint8), 'RGBA'), done


def weak_edges(path, edges, depth):
    """[(side, deficit, mean alpha % of the edge line)] for joining edges of a shipped file that
    fall short of the art `depth` pixels inward (the check bleed_edges makes)."""
    a = np.asarray(Image.open(path).convert('RGBA')).astype(np.int32)
    out = []
    for side in edges:
        v = edge_lines(a, side)
        if v.shape[0] <= depth:
            continue
        deficit = edge_deficit(v[0][:, 3], v[depth][:, 3])
        if deficit > SEAM_DEFICIT:
            out.append((side, round(deficit, 1), round(float(v[0][:, 3].mean()) / 2.55, 1)))
    return out


def sha(data):
    return hashlib.sha256(data).hexdigest()


# ---------- blend modes FFDec draws wrong ----------

BLEND_NAMES = {0: 'normal', 1: 'normal', 2: 'layer', 3: 'multiply', 4: 'screen', 5: 'lighten', 6: 'darken',
               7: 'difference', 8: 'add', 9: 'subtract', 10: 'invert', 11: 'alpha', 12: 'erase', 13: 'overlay',
               14: 'hardlight'}
SHAPE_TAGS = (2, 22, 32, 83)


def _filters_end(b, p):
    """Offset just past a PlaceObject3 FILTERLIST starting at p."""
    n = b[p]
    p += 1
    for _ in range(n):
        fid = b[p]
        p += 1
        if fid == 0: p += 23                  # drop shadow
        elif fid == 1: p += 9                 # blur
        elif fid == 2: p += 15                # glow
        elif fid == 3: p += 27                # bevel
        elif fid in (4, 7): p += 1 + 5 * b[p] + 19   # gradient glow / bevel
        elif fid == 5: p += 2 + 8 + 4 * b[p] * b[p + 1] + 4 + 1   # convolution
        elif fid == 6: p += 80                # colour matrix
        else: raise ValueError(f'filter {fid}')
    return p


def _place(b, code, q):
    """A PlaceObject2 (26) / PlaceObject3 (70) whose data starts at q: depth, char, matrix
    (a, b, c, d, tx, ty in px), clip depth, blend mode and the offset of the blend byte."""
    f1 = b[q]
    f2 = b[q + 1] if code == 70 else 0
    p = q + (2 if code == 70 else 1)
    rec = {'depth': struct.unpack_from('<H', b, p)[0], 'char': None, 'm': (1, 0, 0, 1, 0, 0),
           'clip': None, 'blend': 'normal', 'blend_at': None, 'filters': bool(f2 & 0x01)}
    p += 2
    if code == 70 and (f2 & 0x08 or (f2 & 0x10 and f1 & 0x02)):
        p = b.index(0, p) + 1
    if f1 & 0x02:
        rec['char'] = struct.unpack_from('<H', b, p)[0]
        p += 2
    if f1 & 0x04:
        r = swfinfo._Bits(b, p)
        sg = lambda n: (lambda v: v - (1 << n) if n and v >> (n - 1) else v)(r.u(n))
        sx = sy = 1.0
        r0 = r1 = 0.0
        if r.u(1):
            n = r.u(5); sx, sy = sg(n) / 65536, sg(n) / 65536
        if r.u(1):
            n = r.u(5); r0, r1 = sg(n) / 65536, sg(n) / 65536
        n = r.u(5)
        tx, ty = sg(n) / 20, sg(n) / 20
        rec['m'] = (sx, r0, r1, sy, tx, ty)
        p = r.end()
    if f1 & 0x08:
        r = swfinfo._Bits(b, p)
        ha, hm, n = r.u(1), r.u(1), r.u(4)
        r.u(4 * n * (ha + hm))
        p = r.end()
    if f1 & 0x10: p += 2
    if f1 & 0x20: p = b.index(0, p) + 1
    if f1 & 0x40:
        rec['clip'] = struct.unpack_from('<H', b, p)[0]
        p += 2
    if code == 70:
        if f2 & 0x01:
            p = _filters_end(b, p)
        if f2 & 0x02:
            rec['blend'] = BLEND_NAMES.get(b[p], str(b[p]))
            rec['blend_at'] = p
    return rec


def _rect(b, p):
    nb = b[p] >> 3
    r = swfinfo._Bits(b, p)
    r.u(5)
    v = []
    for _ in range(4):
        x = r.u(nb)
        v.append((x - (1 << nb) if nb and x >> (nb - 1) else x) / 20)
    return v[0], v[2], v[1], v[3]   # x0, y0, x1, y1


def swf_display(body):
    """(bounds {shape id: (x0, y0, x1, y1)}, sprites {sprite id: [placement]}, root [placement])
    of an uncompressed SWF body (first frame only: the wallpaper pieces are one-frame SWFs)."""
    bounds, sprites, root = {}, {}, []

    def walk(start, end, into):
        done = False
        for code, q, ln in _top_tags(body, start, end):
            if code in SHAPE_TAGS:
                bounds[struct.unpack_from('<H', body, q)[0]] = _rect(body, q + 2)
            elif code == 39:
                kids = []
                walk(q + 4, q + ln, kids)
                sprites[struct.unpack_from('<H', body, q)[0]] = kids
            elif code in (26, 70) and not done and body[q] & 0x02:
                into.append(_place(body, code, q))
            elif code == 1:
                done = True

    walk(swfinfo.rect_len(body) + 4, len(body), root)
    return bounds, sprites, root


def _top_tags(body, start, end):
    """(code, data offset, length) of the tags in body[start:end], not descending into sprites."""
    p = start
    while p < end:
        h = struct.unpack_from('<H', body, p)[0]
        p += 2
        code, ln = h >> 6, h & 0x3f
        if ln == 0x3f:
            ln = struct.unpack_from('<I', body, p)[0]
            p += 4
        yield code, p, ln
        if code == 0:
            return
        p += ln


def char_bounds(cid, bounds, sprites, seen=()):
    """Bounding box of character `cid` (a shape, or a sprite's drawn children), None if unknown."""
    if cid in bounds:
        return bounds[cid]
    if cid not in sprites or cid in seen:
        return None
    box = None
    for k in sprites[cid]:
        if k['clip']:
            continue
        kb = char_bounds(k['char'], bounds, sprites, seen + (cid,))
        if kb is None:
            return None
        kb = _moved(kb, k['m'])
        box = kb if box is None else (min(box[0], kb[0]), min(box[1], kb[1]), max(box[2], kb[2]), max(box[3], kb[3]))
    return box


def _overlap(p, q):
    return min(p[2], q[2]) - max(p[0], q[0]) > 0.01 and min(p[3], q[3]) - max(p[1], q[1]) > 0.01


def resolve_nested_blends(body):
    """A sprite placed with a blend mode (multiply, overlay...) is drawn on its own transparent
    layer first, then blended down as one. A child inside it that has a blend mode of its own
    blends with that layer: where nothing of the layer is under the child yet (no earlier sibling
    overlaps it), Flash blends against transparent and the child draws as it is (the blend mixes
    in by the backdrop's alpha, which is 0). FFDec draws such a child black instead (overlay over
    nothing), and the black then multiplies down: Marble Floor rendered near-black, a multiply
    layer of overlay-blended marble bitmaps over the white marble base (marble_floor and
    marble_floor_left, the only nested blends in home_wallpaper.swf).
    Returns (patched body or None, notes): those children's blend set to normal, which is what
    Flash drew. A blended child over an earlier sibling, or one with filters, is not handled:
    SystemExit, so a new piece of that shape is never shipped from FFDec's guess."""
    bounds, sprites, root = swf_display(body)
    out = bytearray(body)
    notes = []

    def visit(places, owner):
        for pl in places:
            if pl['char'] not in sprites:
                continue
            kids = sprites[pl['char']]
            if pl['blend'] not in ('normal', 'layer'):
                fixed = []
                for k in kids:
                    if k['blend'] in ('normal', 'layer') or k['clip']:
                        continue
                    if k['filters']:
                        raise SystemExit(f'{owner}: sprite {pl["char"]} ({pl["blend"]}) holds a {k["blend"]} child with filters')
                    kb = char_bounds(k['char'], bounds, sprites)
                    under = [s for s in kids if not s['clip'] and s['depth'] < k['depth']]
                    for s in under:
                        sb = char_bounds(s['char'], bounds, sprites)
                        if kb is None or sb is None or _overlap(_moved(kb, k['m']), _moved(sb, s['m'])):
                            raise SystemExit(f'{owner}: sprite {pl["char"]} ({pl["blend"]}) holds a {k["blend"]} child '
                                             f'(char {k["char"]}) over another: a nested blend build.py does not handle')
                    out[k['blend_at']] = 1
                    fixed.append(k['blend'])
                if fixed:
                    notes.append(f'sprite {pl["char"]} ({pl["blend"]}): {len(fixed)} {"/".join(sorted(set(fixed)))} '
                                 'children over its empty layer drawn normal')
            visit(kids, owner)

    visit(root, 'root')
    return (bytes(out) if notes else None), notes


def _moved(box, m):
    a, b_, c, d, tx, ty = m
    xs = [a * x + c * y + tx for x in (box[0], box[2]) for y in (box[1], box[3])]
    ys = [b_ * x + d * y + ty for x in (box[0], box[2]) for y in (box[1], box[3])]
    return min(xs), min(ys), max(xs), max(ys)


def run_ffdec(*args):
    r = ffdec.run(args, heap='4g', capture_output=True, text=True)
    return r.returncode


def wait_for_load(max_load):
    while os.getloadavg()[0] > max_load:
        print(f'  load {os.getloadavg()[0]:.1f} > {max_load}, waiting', flush=True)
        time.sleep(30)


# ---------- inputs ----------

def gsjs_configs():
    out = subprocess.run(['node', os.path.join(HERE, 'configs.mjs')], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def bundle_bins(work, bundle):
    """{class name (lower case, bundle prefix stripped): bytes of its embedded SWF}."""
    src = os.path.join(LOCATIONS, bundle + '.swf')
    dst = os.path.join(work, 'bundles', bundle)
    sym = os.path.join(dst, 'sym', 'symbols.csv')
    if not os.path.exists(sym):
        run_ffdec('-export', 'symbolClass', os.path.join(dst, 'sym'), src)
        run_ffdec('-export', 'binaryData', os.path.join(dst, 'bin'), src)
    ids = {}
    for row in csv.reader(open(sym), delimiter=';'):
        if len(row) == 2:
            ids[row[1]] = row[0]
    files = {}
    for name in os.listdir(os.path.join(dst, 'bin')):
        files[name.split('_')[0].split('.')[0]] = os.path.join(dst, 'bin', name)
    out = {}
    prefix = bundle + '_'
    for cls, cid in ids.items():
        if not cls.endswith('_dataClass') or cid not in files:
            continue
        key = cls[len(prefix):-len('_dataClass')].lower()
        out[key] = files[cid]
    return out


def wanted_pieces(cfg):
    """{piece: {'bundle', 'size'}} and the piece map per shipped config (configs.mjs `shown`)."""
    pieces = {}
    maps = {}

    def want(bundle, piece, size, tiles=False):
        old = pieces.get(piece)
        if old and old['size'] != list(size):
            raise SystemExit(f'{piece}: placed at {old["size"]} and {list(size)}')
        pieces[piece] = {'bundle': bundle, 'size': list(size), 'tiles': tiles or bool(old and old.get('tiles'))}

    for kind, fields in (('walls', WALL_FIELDS), ('floors', FLOOR_FIELDS), ('ceilings', CEILING_FIELDS)):
        maps[kind] = {}
        for key, conf in cfg[kind].items():
            if not conf.get('shown'):
                continue
            row = {}
            for field, size in fields.items():
                val = conf.get(field)
                if not isinstance(val, str) or not val:
                    continue
                piece = val.split(',')[0].lower()
                # Pieces laid edge to edge: walls, floor and ceiling runs (not end caps or swatches).
                want('home_wallpaper', piece, size, tiles=field not in ('left', 'right', 'left_open', 'swatch') or kind != 'walls' and field != 'swatch')
                row[field] = piece + (',FLIP' if ',FLIP' in val else '')
            maps[kind][key] = row
    for bundle, rows in SHELL.items():
        for piece, size in rows.items():
            want(bundle, piece, size)
    return pieces, maps


# ---------- images ----------

def premult(a):
    a = a.astype(np.float32)
    return a[..., :3] * (a[..., 3:4] / 255.0), a[..., 3]


def visible_error(a, b):
    pa, aa = premult(np.asarray(a))
    pb, ab = premult(np.asarray(b))
    vis = (aa > 8) | (ab > 8)
    err = np.maximum(np.abs(pa - pb).max(axis=2), np.abs(aa - ab))
    return err[vis]


def seal_edges(img, depth):
    """Tiles that are opaque inside but fade out in their last pixel or two (art that stops a
    hair short of the stage edge, a stage of 150.05 px) show seams when laid side by side. Fill
    each edge from the nearest opaque pixel inward, up to `depth` pixels; leaves shaped pieces
    (end caps, shadows, swatches with a gap) alone."""
    a = np.array(img)
    al = a[..., 3]
    inner = al[depth:-depth, depth:-depth]
    if inner.size == 0 or (inner >= 250).mean() < 0.995:
        return img, False
    h, w = al.shape
    changed = False
    for side in ('l', 'r', 't', 'b'):
        for k in range(depth):
            if side == 'l': idx, src = (slice(None), k), (slice(None), depth)
            elif side == 'r': idx, src = (slice(None), w - 1 - k), (slice(None), w - 1 - depth)
            elif side == 't': idx, src = (k, slice(None)), (depth, slice(None))
            else: idx, src = (h - 1 - k, slice(None)), (h - 1 - depth, slice(None))
            line = a[idx]
            weak = line[..., 3] < 250
            if weak.any():
                line[weak] = a[src][weak]
                a[idx] = line
                changed = True
    return Image.fromarray(a), changed


def gain_3x(img3, img2):
    up = img2.resize(img3.size, Image.BICUBIC)
    err = visible_error(img3, up)
    return round(float(np.percentile(err, 99)), 1) if err.size else 0.0


def cwebp(src_png, dst, lossless=False):
    args = ['cwebp', '-quiet', '-metadata', 'none']
    if lossless:
        args += ['-lossless', '-z', '6']
    else:
        args += ['-q', str(SETTINGS['quality']), '-m', '4', '-sharp_yuv', '-alpha_q', '100', '-alpha_filter', 'best']
    subprocess.run(args + [src_png, '-o', dst], check=True)


def encode(img, dst, tmp):
    png = os.path.join(tmp, os.path.basename(dst) + '.png')
    img.save(png, compress_level=1)
    cwebp(png, dst)
    back = Image.open(dst)
    back.load()
    err = visible_error(img, back.convert('RGBA'))
    mean = round(float(err.mean()), 2) if err.size else 0.0
    lossless = mean > SETTINGS['lossless_over']
    if lossless:
        cwebp(png, dst, lossless=True)
    os.remove(png)
    return lossless, mean


# ---------- build ----------

def render_all(work, todo):
    """todo [(piece, swf path)] -> {piece: render png}; one JVM for the batch."""
    z = SETTINGS['zoom']
    src = os.path.join(work, f'src-z{z}')
    out = os.path.join(work, f'out-z{z}')
    shutil.rmtree(src, ignore_errors=True)
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(src)
    for piece, path in todo:
        os.symlink(path, os.path.join(src, piece + '.swf'))
    run_ffdec('-zoom', z, '-ignorebackground', '-select', 1, '-format', 'frame:png', '-export', 'frame', out, src)
    found = {}
    for piece, _ in todo:
        p = os.path.join(out, piece + '.swf', '1.png')
        if os.path.exists(p):
            found[piece] = p
    return found, [src, out]


def underlay(piece):
    """(PIL RGBA, sha16) of the FLA bitmap drawn under `piece`, or (None, None)."""
    if piece not in UNDERLAYS:
        return None, None
    fla, name, want = UNDERLAYS[piece]
    data = bitmaps._fla_entries(os.path.join(SOURCE, fla)).get(name)
    if data is None or sha(data) != want:
        raise SystemExit(f'{piece}: {name} in {fla} is missing or not the file UNDERLAYS names')
    from io import BytesIO
    return Image.open(BytesIO(data)).convert('RGBA'), want[:16]


def build(args):
    cfg = gsjs_configs()
    pieces, maps = wanted_pieces(cfg)
    joins = joining_edges(maps)
    work = os.path.abspath(args.work)
    os.makedirs(work, exist_ok=True)
    bins = {b: bundle_bins(work, b) for b in BUNDLES}
    plan = json.load(open(PLAN)) if os.path.exists(PLAN) else {'pieces': {}}
    if plan.get('settings') != SETTINGS:
        plan = {'pieces': {}}
    only = set(args.only.split(',')) if args.only else None
    missing = []
    todo = []
    for piece in sorted(pieces):
        meta = pieces[piece]
        path = bins[meta['bundle']].get(piece)
        if not path:
            missing.append(piece)
            continue
        data = open(path, 'rb').read()
        meta['swf_sha'] = sha(data)[:16]
        meta['stage'] = swfinfo.read(path)['stage']
        meta['frames'] = swfinfo.read(path)['frames']
        patched, notes = resolve_nested_blends(swfinfo.swf_body(path)[0])
        if patched:
            meta['blends'] = '; '.join(notes)
            path = os.path.join(work, 'blends', piece + '.swf')
            os.makedirs(os.path.dirname(path), exist_ok=True)
            ver = open(bins[meta['bundle']][piece], 'rb').read()[3]
            open(path, 'wb').write(b'FWS' + bytes([ver]) + struct.pack('<I', len(patched) + 8) + patched)
        if piece in UNDERLAYS:
            meta['underlay'] = underlay(piece)[1]
        old = plan['pieces'].get(piece)
        if only and piece not in only:
            if old:
                continue
        if not args.force and old and old.get('swf_sha') == meta['swf_sha'] and old.get('size') == meta['size'] \
                and old.get('blends') == meta.get('blends') and old.get('underlay') == meta.get('underlay') \
                and os.path.exists(os.path.join(OUT, piece + '@2x.webp')):
            continue
        todo.append((piece, path))
    if missing:
        raise SystemExit('pieces not in their bundle: ' + ', '.join(missing))
    os.makedirs(OUT, exist_ok=True)
    old_rows = dict(plan['pieces'])
    tmp = os.path.join(work, 'tmp')
    os.makedirs(tmp, exist_ok=True)
    print(f'{len(pieces)} pieces, {len(todo)} to render', flush=True)
    for start in range(0, len(todo), args.batch):
        wait_for_load(args.max_load)
        batch = todo[start:start + args.batch]
        found, scratch = render_all(work, batch)
        for piece, _ in batch:
            meta = pieces[piece]
            if piece not in found:
                raise SystemExit(f'FFDec rendered nothing for {piece}')
            render = Image.open(found[piece]).convert('RGBA')
            z = SETTINGS['zoom']
            sw, sh = meta['stage']
            box = (0, 0, min(render.width, round(sw * z)), min(render.height, round(sh * z)))
            under, _ = underlay(piece)
            if under is not None:
                base = Image.new('RGBA', render.size)
                base.paste(under.resize((round(sw * z), round(sh * z)), Image.LANCZOS), (0, 0))
                render = Image.alpha_composite(base, render)
            w, h = meta['size']
            img2 = render.resize((w * 2, h * 2), Image.LANCZOS, box=box)
            img3 = render.resize((w * 3, h * 3), Image.LANCZOS, box=box)
            sealed = False
            if meta.get('tiles'):
                img2, sealed = seal_edges(img2, 4)
                img3, _ = seal_edges(img3, 6)
            img2, bled2 = bleed_edges(img2, joins.get(piece, ''), 4)
            img3, bled3 = bleed_edges(img3, joins.get(piece, ''), 6)
            gain = gain_3x(img3, img2)
            row = {**meta, 'gain_3x': gain, 'sealed': sealed}
            if bled2 or bled3:
                row['bled'] = ''.join(sorted(set(bled2 + bled3)))
            d2 = os.path.join(OUT, piece + '@2x.webp')
            d3 = os.path.join(OUT, piece + '@3x.webp')
            row['lossless_2x'], row['err_2x'] = encode(img2, d2, tmp)
            row['bytes_2x'] = os.path.getsize(d2)
            row['sha_2x'] = sha(open(d2, 'rb').read())[:16]
            # A piece that shipped a 3x file keeps it (issue #3, lane smooth2: the MSAA re-render has
            # no seams, so some 3x renders "add" less over the 2x file than the seamed ones did).
            had3 = bool((old_rows.get(piece) or {}).get('sha_3x'))
            if (gain >= SETTINGS['min_gain'] or had3) and w * h > 50 * 50:
                row['lossless_3x'], row['err_3x'] = encode(img3, d3, tmp)
                row['bytes_3x'] = os.path.getsize(d3)
                row['sha_3x'] = sha(open(d3, 'rb').read())[:16]
            elif os.path.exists(d3):
                os.remove(d3)
            plan['pieces'][piece] = row
        for p in scratch:
            shutil.rmtree(p, ignore_errors=True)
        print(f'  {min(start + args.batch, len(todo))}/{len(todo)}', flush=True)
    # drop pieces no longer wanted
    for piece in list(plan['pieces']):
        if piece not in pieces:
            del plan['pieces'][piece]
    for name in os.listdir(OUT):
        piece = re.sub(r'@[23]x\.webp$', '', name)
        if piece not in pieces:
            os.remove(os.path.join(OUT, name))
    plan['settings'] = SETTINGS
    plan['maps'] = maps
    json.dump(plan, open(PLAN, 'w'), indent=1, sort_keys=True)
    write_js(plan)
    shutil.rmtree(tmp, ignore_errors=True)
    report(plan)


def js_text(plan):
    sizes = {p: [r['size'][0], r['size'][1], 1 if 'sha_3x' in r else 0] for p, r in sorted(plan['pieces'].items())}
    body = [
        '// Generated by tools/home-wallpaper/build.py from Tiny Speck\'s home_wallpaper.swf, home_groddle.swf and',
        '// home_tower.swf (tinyspeck/glitch-locations, CC0) and GameServerJS inc_data_homes.js. Do not edit.',
        '',
        '/** piece -> [placed w, placed h, has a 3x file]. Files: assets/homes/wallpaper/<piece>@2x.webp / @3x.webp. */',
        'export const WALLPAPER_PIECES = Object.freeze(' + json.dumps(sizes, separators=(',', ':')) + ');',
        '',
        '/** Shipped configs (visible, and G400 unhidden): field -> piece (",FLIP" = drawn mirrored), inc_data_homes.js. */',
        'export const WALLPAPER_MAPS = Object.freeze(' + json.dumps(plan['maps'], separators=(',', ':'), sort_keys=True) + ');',
        '',
    ]
    return '\n'.join(body)


def write_js(plan):
    open(JS, 'w').write(js_text(plan))


def report(plan):
    rows = plan['pieces'].values()
    n3 = sum(1 for r in rows if 'sha_3x' in r)
    b2 = sum(r['bytes_2x'] for r in rows)
    b3 = sum(r.get('bytes_3x', 0) for r in rows)
    print(f'{len(plan["pieces"])} pieces, {n3} with 3x; {b2 / 1e6:.1f} MB at 2x, {b3 / 1e6:.1f} MB at 3x')


def check():
    if not os.path.exists(PLAN):
        print('no plan.json')
        return 1
    plan = json.load(open(PLAN))
    bad = 0
    for piece, r in plan['pieces'].items():
        for tag in ('2x', '3x'):
            if f'sha_{tag}' not in r:
                continue
            p = os.path.join(OUT, f'{piece}@{tag}.webp')
            if not os.path.exists(p) or sha(open(p, 'rb').read())[:16] != r[f'sha_{tag}']:
                print('stale or missing', p)
                bad += 1
    js = open(JS).read() if os.path.exists(JS) else ''
    if js != js_text(plan):
        print('js/home-wallpaper-art.js is stale')
        bad += 1
    report(plan)
    return 1 if bad else 0


def edges_report():
    """Print every joining edge of a shipped piece that fades under the art beside it; exit 1 on any."""
    plan = json.load(open(PLAN))
    bad = 0
    for piece, edges in sorted(joining_edges(plan['maps']).items()):
        for tag, depth in (('2x', 4), ('3x', 6)):
            p = os.path.join(OUT, f'{piece}@{tag}.webp')
            if not os.path.exists(p):
                continue
            for side, deficit, mean in weak_edges(p, edges, depth):
                print(f'{piece} {side} @{tag}: edge line {mean}% opaque, {deficit} alpha steps under the art inward')
                bad += 1
    print(f'{bad} weak joining edges')
    return 1 if bad else 0


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--work')
    a.add_argument('--force', action='store_true')
    a.add_argument('--only')
    a.add_argument('--batch', type=int, default=120)
    a.add_argument('--max-load', type=float, default=40)
    a.add_argument('--check', action='store_true')
    a.add_argument('--edges', action='store_true')
    args = a.parse_args()
    if args.check:
        sys.exit(check())
    if args.edges:
        sys.exit(edges_report())
    if not args.work:
        a.error('--work is required')
    build(args)


if __name__ == '__main__':
    main()
