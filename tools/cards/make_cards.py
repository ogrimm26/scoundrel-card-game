#!/usr/bin/env python3
"""Card faces and frames for Scoundrel: the gilded reliquary.

Every card is a dark reliquary: an ebony frame with chased gold corners and a suit crest, and inside it a
gothic alcove in the suit's own dusk tint, with a pool of light on the back wall and a stone step to stand on.
Run: python3 -I tools/cards/make_cards.py src/assets/cards [PREVIEW_DIR]

All shapes are masks or functions on whole art pixels, coloured only from the ramps below (checked on save).
The light is from the upper left: bevel() gives any gold or gem mask its lit and shaded edges, so a part can
be mirrored freely and still be lit from the same side.

Layers (cards.css puts them together; everything is centred on the card or anchored to its middle row):
  frame_SUIT   9-slice, 12px corners, plain 1px middle (border-image, drawn 12px deep over the 7px border)
  crest_SUIT   19x13, on the middle of the top rail          foot_SUIT  15x9, on the middle of the bottom rail
  arch_SUIT    97x40, wall with the arch cut out, from the top of the face
  jamb_SUIT    97x16,the same wall below the springing, repeated downwards
  pool_SUIT    65x80, light on the back wall, around the middle of the card
  floor_SUIT   97x64, the step the figure stands on, from FLOOR_TOP below the middle
"""
import math
import os
import sys

import numpy as np
from PIL import Image

# ---------------------------------------------------------------- ramps, dark to light
GOLD = ["2e1c20", "5a3c2c", "8e6a34", "cba352", "f6e3a4"]          # aged brass: umber to pale gold
EBONY = ["1b0f22", "211527", "2f1f38", "453050"]                   # the reliquary's dark wood; [0] is the shared ink
GEMS = {                                                           # deep, body, light
    "spade": ["4b2c86", "a874f0", "dcc6ff"],                       # amethyst (the arcane violet)
    "club": ["1f4f4c", "4a9a86", "a9dfc4"],                        # verdigris
    "heart": ["74283b", "c8424f", "f2907f"],                       # ruby (crimson, scarlet, ember)
    "diamond": ["3b5488", "7fa9dc", "dff0ff"],                     # ice, the steel's own blue
}
FACE = {                                                           # shadow, back wall, dusk (the face), lit, pool
    "spade": ["1d1129", "2b1a38", "3a2347", "4a2f5a", "5d3f70"],
    "club": ["121826", "1c2436", "283249", "37445f", "4a5b78"],
    "heart": ["261020", "36182f", "482140", "5c2d50", "733d62"],
    "diamond": ["161330", "221d43", "302a58", "403a70", "514b86"],
}
SUITS = ("spade", "club", "heart", "diamond")
CLEAR = (0, 0, 0, 0)


def rgba(h):
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


ALLOWED = {rgba(h) for ramp in [GOLD, EBONY, *GEMS.values(), *FACE.values()] for h in ramp}
INK = EBONY[0]


class Art:
    def __init__(self, w, h):
        self.w, self.h, self.px = w, h, {}

    def put(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            if c is None:
                self.px.pop((x, y), None)
            else:
                self.px[x, y] = c

    def rect(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.put(x, y, c)

    def image(self):
        im = Image.new("RGBA", (self.w, self.h), CLEAR)
        for (x, y), c in self.px.items():
            im.putpixel((x, y), rgba(c))
        return im


# ---------------------------------------------------------------- goldwork
def bevel(cells, ramp, lo, mid, hi):
    """Colour a set of cells as a raised part: lit on edges open to the up or left, shaded to the down or right."""
    out = {}
    for x, y in cells:
        lit = ((x, y - 1) not in cells) + ((x - 1, y) not in cells)
        shade = ((x, y + 1) not in cells) + ((x + 1, y) not in cells)
        out[x, y] = ramp[hi if lit > shade else lo if shade > lit else mid]
    return out


def goldwork(rows, gem, ox=0, oy=0, outline=True):
    """rows: '#' gold, 'o' gem (or painted by hand: 'i' light, 'o' body, 'x' deep), '-' a chased groove, '*' a glint, '.' nothing. Returns {(x, y): hex}."""
    solid = {(x, y) for y, r in enumerate(rows) for x, ch in enumerate(r) if ch in "#iox-*"}
    stone = {(x, y) for y, r in enumerate(rows) for x, ch in enumerate(r) if ch in "iox"}
    painted = any(ch in "ix" for r in rows for ch in r)
    out = bevel(solid, GOLD, 1, 2, 3)
    for x, y in solid - stone:                      # the setting: gold that faces the stone turns away from the light
        if (x + 1, y) in stone or (x, y + 1) in stone:
            out[x, y] = GOLD[2] if out[x, y] != GOLD[3] else GOLD[3]
        if (x - 1, y) in stone or (x, y - 1) in stone:
            out[x, y] = GOLD[1] if out[x, y] == GOLD[1] else GOLD[2]
    for (x, y), c in bevel(stone, gem, 0, 1, 1).items():
        out[x, y] = c
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch == "-":
                out[x, y] = GOLD[0]
            if painted and ch in "xoi":
                out[x, y] = gem["xoi".index(ch)]
            if ch == "*":
                out[x, y] = GOLD[4]
    if stone and not painted:                       # one light on the stone, upper left
        y = min(q for _, q in stone)
        out[min(p for p, q in stone if q == y), y] = gem[2]
    if outline:
        for x, y in solid:
            for d in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                p = (x + d[0], y + d[1])
                if p not in solid:
                    out[p] = INK
    return {(x + ox, y + oy): c for (x, y), c in out.items()}


# The top left corner; the others are this one turned over, with the light kept in the same place.
CORNER_HALF = [                     # the upper right half; the lower left mirrors it across the diagonal
    "............",
    "..######.##.",
    "  #########.",
    "   ooo#-###.",
    "    oo##..#.",
    "     o#.....",
    "      #.....",
    "       #....",
    "        ....",
    "         ...",
    "          ..",
    "           .",
]
CORNER = ["".join(CORNER_HALF[min(x, y)][max(x, y)] for x in range(12)) for y in range(12)]
CORNER_GLINTS = {"tl": [(2, 1), (3, 1), (1, 2), (1, 3), (9, 1), (1, 9)], "tr": [(9, 1), (2, 1)], "bl": [(1, 9), (1, 2)], "br": []}

CRESTS = {
    "spade": [
        "........#........",
        ".......#i#.......",
        "......#iio#......",
        ".....#iiooo#.....",
        "##..#iiooooo#..##",
        "###-iioooooox-###",
        "###-iooooooxx-###",
        ".##.-oo-o-xx-.##.",
        ".....--ooo--.....",
        "......-ooo-......",
        ".....-ooxxx-.....",
    ],
    "club": [
        ".......###.......",
        "......#iio#......",
        ".....#iioox#.....",
        ".....#oooxx#.....",
        "##..###oox###..##",
        "####iio#o#iio####",
        "####iooooooox####",
        ".###oox#x#oxx###.",
        "....####x####....",
        "......##x##......",
        "......#####......",
    ],
    "heart": [
        "....###...###....",
        "...#iio#.#oox#...",
        "...#iooo#ooox#...",
        "...#oooooooxx#...",
        "##.#oooooooxx#.##",
        "####xooooooxx####",
        "#####xooooxx#####",
        ".##.##xooxx##.##.",
        ".....##xox##.....",
        "......##x##......",
        ".......###.......",
    ],
    "diamond": [
        "........#........",
        ".......###.......",
        "......##i##......",
        ".....##ioo##.....",
        "##..##iiioo##..##",
        "#####iiioooo#####",
        "####.#oooxx#.####",
        ".##..##oxx##..##.",
        "......##x##......",
        ".......###.......",
        "........#........",
    ],
}
FOOT = [
    "......#......",
    ".....###.....",
    "##..##o##..##",
    "#####ooo#####",
    ".##.##o##.##.",
    ".....###.....",
    "......#......",
]


def frame(suit):
    n = 12
    a = Art(2 * n + 1, 2 * n + 1)
    m = a.w - 1
    # rings: top, left, bottom, right
    rings = [
        (INK,) * 4,
        (GOLD[2], GOLD[2], GOLD[1], GOLD[1]),
        (EBONY[3], EBONY[3], EBONY[1], EBONY[1]),
        (EBONY[2],) * 4,
        (EBONY[1], EBONY[1], EBONY[3], EBONY[3]),
        (GOLD[0], GOLD[0], GOLD[1], GOLD[1]),
        (INK,) * 4,
    ]
    for k, (t, l, b, r) in enumerate(rings):
        for i in range(k, m - k + 1):
            a.put(i, k, t), a.put(i, m - k, b)
        for i in range(k + 1, m - k):
            a.put(k, i, l), a.put(m - k, i, r)
    rows = CORNER
    assert all(rows[y][x] == rows[x][y] for y in range(n) for x in range(n)), "corner is not symmetric"
    for name, fx, fy in (("tl", 0, 0), ("tr", 1, 0), ("bl", 0, 1), ("br", 1, 1)):
        g = [r[::-1] if fx else r for r in (rows[::-1] if fy else rows)]
        part = goldwork(g, GEMS[suit])
        for (x, y), c in part.items():
            if 0 <= x < n and 0 <= y < n:
                a.put(x + (n + 1) * fx, y + (n + 1) * fy, c)
        for x, y in CORNER_GLINTS[name]:
            a.put(x + (n + 1) * fx, y + (n + 1) * fy, GOLD[4])
        cx, cy = m * fx, m * fy
        a.put(cx, cy, None)
        a.put(cx + (1 - 2 * fx), cy + (1 - 2 * fy), INK)
    return a


def seat():
    """The frame of an empty seat: the same frame with its gold gone dark and its stones taken out."""
    a = frame("spade")
    dark = {c: d for c, d in zip(GOLD, (INK, EBONY[1], EBONY[2], EBONY[3], EBONY[3]))}
    dark.update({c: EBONY[0] for c in GEMS["spade"]})
    for p, c in a.px.items():
        a.px[p] = dark.get(c, c)
    return a


def crest(suit):
    a = Art(19, 13)
    for (x, y), c in goldwork(CRESTS[suit], GEMS[suit], 1, 1).items():
        a.put(x, y, c)
    return a


def foot(suit):
    a = Art(15, 9)
    for (x, y), c in goldwork(FOOT, GEMS[suit], 1, 1).items():
        a.put(x, y, c)
    return a


# ---------------------------------------------------------------- the alcove
W, MID, HALF = 97, 48, 15           # layer width, its middle column, half the opening (2*HALF + 1 wide)
ARCH_H, APEX, SPRING = 40, 6, 32


def opening(suit, y):
    """Half width of the opening at row y (from the top of the face), or -1 above the arch."""
    if y >= SPRING:
        return HALF
    if y < APEX:
        return -1
    h = SPRING - APEX
    t = (SPRING - y)                                 # height above the springing
    r = (h * h + HALF * HALF) / (2 * HALF)
    lancet = math.sqrt(max(0, r * r - t * t)) - (r - HALF)
    if suit == "spade":                              # lancet
        v = lancet
    elif suit == "club":                             # trefoil: a round top lobe and two side lobes
        top = 8 ** 2 - (y - (APEX + 8)) ** 2
        side = 9 ** 2 - (y - (SPRING - 5)) ** 2
        v = max(math.sqrt(top) if top > 0 else -1, 6 + math.sqrt(side) if side > 0 else -1)
    elif suit == "heart":                            # ogee: a round arch drawn up to a point
        s = t / h
        v = HALF * math.sqrt(max(0, 1 - (s / 0.86) ** 2)) if s < 0.62 else HALF * 0.695 * ((1 - s) / 0.38) ** 1.5
    else:                                            # a straight gable
        v = min(HALF, 1 + (y - APEX) * 0.8)
    return int(min(HALF, max(0, v)) + 0.5)


def in_open(suit, x, y):
    return abs(x - MID) <= opening(suit, y)


def dist_open(suit, x, y):
    """Steps from the opening, 1 for the first wall pixel."""
    for d in range(1, 6):
        for dx in range(-d, d + 1):
            for dy in range(-d, d + 1):
                if max(abs(dx), abs(dy)) + min(abs(dx), abs(dy)) * 0.5 <= d and y + dy >= 0 and in_open(suit, x + dx, y + dy):
                    return d
    return 9


def wall(suit, y0, h):
    f = FACE[suit]
    a = Art(W, h)
    for y in range(h):
        yy = y + y0
        for x in range(W):
            if in_open(suit, x, yy):
                continue
            left = x < MID
            d = dist_open(suit, x, yy)
            c = f[2]
            row = yy // 8                            # quiet ashlar, joints one step down
            if yy % 8 == 7 or (abs(x - MID) + (6 if row % 2 else 0)) % 12 == 5 and abs(x - MID) > HALF:
                c = f[1]
            block = d <= 5 and yy in (SPRING, SPRING + 1, SPRING + 2)   # the impost the arch springs from
            if block:
                c = f[0] if yy == SPRING + 2 or d == 5 else f[4] if yy == SPRING else f[3]
            elif d == 1:
                c = f[0]
            elif d == 2:
                c = f[3] if not left else f[2]       # the far side of the splay faces the light
            elif d == 3:
                c = f[4] if not left else f[3]
            elif d == 4:
                c = f[1]
            a.put(x, y, c)
    return a


def pool(suit):
    """Light on the back wall. Each stone catches it a little more or less than its neighbours, so the edge of
    the pool steps along the courses; the joints are one step darker than their stone."""
    f = FACE[suit]
    top = 3 if suit in ("heart", "diamond") else 4   # glass, gilt and the violet glow need a darker wall behind them
    a = Art(65, 80)
    cx, cy = 32, 37
    tones = {}
    for y in range(a.h):
        row = (y + 4) // 8
        shift = 6 if row % 2 else 0
        for x in range(a.w):
            col = (x - cx + shift + 66) // 12
            joint = (y + 4) % 8 == 7 or (x - cx + shift + 66) % 12 == 11
            jitter = ((row * 7 + col * 5 + row * col * 3) % 5 - 2) * 0.05
            d = math.hypot((x - cx) / 17, (y - cy) / 30.5) + jitter
            tone = 4 if d < 0.52 else 3 if d < 0.78 else 2 if d < 1.02 else 0
            tones[x, y] = max(min(tone, top) - joint, 1) if tone else 0
    settle(tones, 9)
    for (x, y), tone in tones.items():
        if tone:
            a.put(x, y, f[tone])
    return a


def settle(tones, least):
    """Merge every patch smaller than `least` pixels into the tone it touches most, so no crumbs are left."""
    for _ in range(4):
        seen, changed = set(), False
        for start in sorted(tones):
            if start in seen:
                continue
            patch, edge, todo = {start}, [], [start]
            while todo:
                x, y = todo.pop()
                for p in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if p not in tones or p in patch:
                        continue
                    if tones[p] == tones[start]:
                        patch.add(p)
                        todo.append(p)
                    else:
                        edge.append(tones[p])
            seen |= patch
            if len(patch) < least and edge:
                new = max(sorted(set(edge)), key=edge.count)
                for p in patch:
                    tones[p] = new
                changed = True
        if not changed:
            return


FLOOR_H = 64
LIP = 15                            # rows of floor before the step's edge


def floor(suit):
    f = FACE[suit]
    a = Art(W, FLOOR_H)
    for y in range(FLOOR_H):
        for x in range(W):
            dx = x - MID
            if y < LIP:                              # floor, seen from a little above
                if y < 3 and abs(dx) > HALF + y:
                    continue                          # the floor starts inside the alcove, the wall stands on it
                c = f[2]
                if y == 0:
                    c = f[0]
                elif y == 1:
                    c = f[1]
                lit = (dx / 17.3) ** 2 + ((y - 9) / 4.3) ** 2 <= 1
                hot = (dx / 11.3) ** 2 + ((y - 9) / 2.4) ** 2 <= 1
                if lit:
                    c = f[3]
                if hot:
                    c = f[4]
            else:
                k = y - LIP
                if k == 0:
                    c = f[4] if abs(dx) < 19 else f[3]
                elif k == 1:
                    c = f[2]
                elif k == 2:
                    c = f[0]
                elif k > 15:                          # plain plinth stone under the arcade
                    c = f[0] if k == 16 else f[1] if (k - 16) % 8 == 0 or (dx + (6 if (k - 16) // 8 % 2 else 0)) % 12 == 5 else f[2]
                else:
                    # blind arcade along the riser
                    u = abs(((dx + 4) % 8) - 4)
                    kk = k - 3
                    c = f[2] if suit == "diamond" else f[1]   # quieter where the card's price stands on it
                    if kk >= 1 and (u <= 2 and kk >= 3 or u <= 1 and kk >= 2 or u == 0) and kk < 12:
                        c = f[0]
                    elif u == 4 and suit == "diamond":
                        c = f[1]
            a.put(x, y, c)
    for side in (-1, 1):                              # the bases of the two jambs, standing on the floor
        for y, half, c in ((0, 2, f[4]), (1, 2, f[3]), (2, 3, f[4]), (3, 3, f[2]), (4, 3, f[0])):
            for x in range(-half, half + 1):
                a.put(MID + side * (HALF + 3) + x, y, c)
    return a


# ---------------------------------------------------------------- output
def save(art, path):
    im = art.image()
    cols = sorted({p for p in im.get_flattened_data() if p[3]})
    bad = [c for c in cols if c not in ALLOWED]
    assert not bad, (path, bad)
    q = Image.new("P", im.size)
    q.putpalette([0, 0, 0] + [v for c in cols for v in c[:3]])
    index = {c: i + 1 for i, c in enumerate(cols)}
    q.putdata([index[p] if p[3] else 0 for p in im.get_flattened_data()])
    q.save(path, optimize=True, transparency=0)


def main(out, prev=None):
    os.makedirs(out, exist_ok=True)
    for suit in SUITS:
        parts = {"frame": frame(suit), "crest": crest(suit), "foot": foot(suit), "arch": wall(suit, 0, ARCH_H),
                 "jamb": wall(suit, ARCH_H, 16), "pool": pool(suit), "floor": floor(suit)}
        for name, art in parts.items():
            save(art, os.path.join(out, f"{name}_{suit}.png"))
            if prev:
                os.makedirs(prev, exist_ok=True)
                im = art.image()
                im.resize((im.width * 8, im.height * 8), Image.NEAREST).save(os.path.join(prev, f"{name}_{suit}.png"))
    save(seat(), os.path.join(out, "frame_seat.png"))
    print("cards ok", len(SUITS) * 7 + 1)


if __name__ == "__main__":
    main(*sys.argv[1:3])
