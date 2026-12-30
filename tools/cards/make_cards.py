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
  arch_SUIT    97x40, wall with the arch cut out and the arch's shadow in it, from the top of the face
  jamb_SUIT    97x16,the same wall below the springing, repeated downwards
  pool_SUIT    45x96, the back wall and the light on it, around the middle of the card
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
DEEP = {"spade": "130b1d", "club": "0b101a", "heart": "190a16", "diamond": "0e0b22"}   # where no light comes: under the arch, in joints
SUITS = ("spade", "club", "heart", "diamond")
CLEAR = (0, 0, 0, 0)


def rgba(h):
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


ALLOWED = {rgba(h) for ramp in [GOLD, EBONY, *GEMS.values(), *FACE.values(), DEEP.values(), ["8a78a0"]] for h in ramp}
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
# A niche cut into a thick wall and seen from straight ahead, a little from above. From the outside in: the wall, a carved
# roll round the arch, the reveal (the thickness of the wall: dark where it turns from the light, lit where it faces it), and
# the back wall, on which the arch throws its shadow down and to the right. T gives the tones of a suit, dark to light.
W, MID, HALF = 97, 48, 19           # layer width, its middle column, half the opening (2*HALF + 1 wide)
ARCH_H, APEX, SPRING = 40, 7, 32
ROLL, REVEAL = 4, 5                 # art pixels of carved roll outside the opening, and of wall thickness inside it
THROW = {"spade": (4, 4), "club": (4, 4), "heart": (4, 6), "diamond": (4, 6)}   # how far the arch's shadow falls on the back wall
FLAME = {"spade": "8a78a0", "club": "8a78a0"}   # what a monster's own flame, right above its arch, puts on the stone next to it


def tones(suit):
    return [DEEP[suit], *FACE[suit]]


def opening(suit, y):
    """Half width of the opening at height y (from the top of the face), or -1 above the arch."""
    if y >= SPRING:
        return HALF
    if y < APEX:
        return -1
    h = SPRING - APEX
    t = SPRING - y                                   # height above the springing
    r = (h * h + HALF * HALF) / (2 * HALF)
    if suit == "spade":                              # lancet
        return math.sqrt(max(0, r * r - t * t)) - (r - HALF)
    if suit == "club":                               # trefoil: a round top lobe and two side lobes
        top = 10.5 ** 2 - (y - (APEX + 10.5)) ** 2
        side = 10.5 ** 2 - (y - (SPRING - 5)) ** 2
        return max(math.sqrt(top) if top > 0 else 0, HALF - 10.5 + math.sqrt(side) if side > 0 else 0)
    if suit == "heart":                              # ogee: a round arch drawn up to a point
        s = t / h
        return HALF * math.sqrt(max(0, 1 - (s / 0.86) ** 2)) if s < 0.62 else HALF * 0.675 * ((1 - s) / 0.38) ** 1.5
    return min(HALF, 0.5 + (y - APEX) * 0.85)        # a straight gable


in_open = lambda suit, x, y: abs(x - MID) <= opening(suit, y) + 0.5
_LINES = {}


def edge(suit, x, y):
    """How far (x, y) is from the line of the opening, and the way out of it: (d, nx, ny). d is below 0 inside."""
    if suit not in _LINES:
        half = [(opening(suit, APEX + k / 8) + 0.5, APEX + k / 8) for k in range(8 * 160)]
        half = [(p * k / 8, APEX) for p in (half[0][0],) for k in range(8)] + half
        _LINES[suit] = np.array([(MID + side * v, q) for v, q in half for side in (-1, 1)])
    line = _LINES[suit]
    d2 = (line[:, 0] - x) ** 2 + (line[:, 1] - y) ** 2
    k = int(d2.argmin())
    d = math.sqrt(d2[k]) or 1e-6
    inside = in_open(suit, x, y)
    way = (1 if inside else -1) / d
    return -d if inside else d, (line[k, 0] - x) * way, (line[k, 1] - y) * way


LIGHT = (-0.71, -0.71)                               # towards the light: up and to the left
facing = lambda nx, ny: nx * LIGHT[0] + ny * LIGHT[1]


def ashlar(x, y, tall=10, wide=18):
    """The outer wall in big quiet blocks, as steps from the wall's own tone: a joint is two darker, the stretch of an upper edge
    that catches the light one lighter. The light falls off block by block towards the sides and the foot of the card."""
    row = y // tall
    u = x - MID + (wide // 2 if row % 2 else 0) + wide * 8 - 4
    n, col = u // wide, u % wide
    if y % tall == tall - 1 or col == wide - 1:
        return -2
    away = abs((n - 8) * wide + 13 - (wide // 2 if row % 2 else 0)) / 40 + abs(row * tall - 22) / 62 + ((n * 7 + row * 5) % 4 - 1.5) * 0.09
    dim = -1 if away > 0.78 else 0
    return dim + (y % tall == 0 and 1 <= col < 4 + (n * 5 + row * 3) % 7 and (n + row) % 3 > 0)


mesh = lambda x, y: (x + y) % 2 - 0.5                # the dither where one tone of light meets the next


def wall(suit, y0, h):
    t = tones(suit)
    a = Art(W, h)
    for y in range(h):
        yy = y + y0
        for x in range(W):
            d, nx, ny = edge(suit, x, yy)
            lit = facing(nx, ny)                      # how squarely the outside of the arch faces the light here
            c = None
            if d > 0:
                c = t[max(1, 3 + ashlar(x, yy) + (suit in FLAME and math.hypot((x - MID) * 0.62, yy - 2) + 4 * mesh(x, yy) < 13))]
                if yy < 2 or yy == 2 and x % 2:       # the frame's own shadow, along the top
                    c = t[1]
                k = int(d)                            # a carved roll of four steps: lit on the shoulder that faces the light
                if k < ROLL:
                    c = t[([1, 3, 4, 5] if lit > 0.5 else [2, 4, 5, 3] if lit > -0.2 else [3, 4, 4, 2] if lit > -0.4 else [5, 4, 3, 2])[k]]
                    if suit in FLAME and lit > -0.2 and (k == 2 if lit <= 0.5 else k == 3) and math.hypot((x - MID) * 0.8, yy) < 15:
                        c = FLAME[suit]
                elif k == ROLL:
                    c = t[2] if lit > -0.1 else t[1]                 # and its shadow on the wall
                elif k == ROLL + 1 and lit < -0.1:
                    c = t[1] if (x + yy) % 2 else t[2]
            else:
                k = int(-d)
                if k < REVEAL:
                    c = t[0]
                    if lit < -0.62:                   # the reveal across from the light
                        c = t[2] if k == REVEAL - 1 or yy % 8 == 7 else t[4]
                    elif lit < -0.3:
                        c = t[1] if k == REVEAL - 1 or yy % 8 == 7 else t[2]
                    elif k == REVEAL - 1:
                        c = t[1]
                else:                                 # the back wall, where the arch throws its shadow on it
                    sx, sy = THROW[suit]
                    if not in_open(suit, x - sx, yy - sy):
                        c = t[1]
                    elif not in_open(suit, x - sx - 1, yy - sy - 2) and (x + yy) % 2:
                        c = t[1]
            if c is not None:
                a.put(x, y, c)
    if y0 == 0:                                       # the imposts the arch springs from
        for side in (-1, 1):
            cx = MID + side * (HALF + 2)
            for k, (half, tone) in enumerate(((4, 5), (4, 3), (3, 4), (3, 1))):
                for x in range(-half, half + 1):
                    a.put(cx + x, SPRING + k, t[tone if x < half else max(1, tone - 2)])
            a.put(cx - 4, SPRING, t[5])
    return a


POOL_W, POOL_H = 45, 96


def pool(suit):
    """Light on the back wall. Every brick is lit along its upper edge and stands between dark joints, and takes the light of its
    own place, so the pool ends along the courses. Over a monster it comes down from the flame on its card, bright above and
    opening downwards. Behind glass and gilt it stays a step darker and stands round the thing itself."""
    t = tones(suit)
    candle = suit not in ("heart", "diamond")
    a = Art(POOL_W, POOL_H)
    cx, cy = POOL_W // 2, POOL_H // 2
    tall, wide = 6, 11
    for y in range(a.h):
        row, v = (y + 2) // tall, (y + 2) % tall
        shift = 5 if row % 2 else 0
        for x in range(a.w):
            u = x - cx + shift + wide * 6 + 5
            col, u = u // wide, u % wide
            bx, by = (col - 6) * wide - shift, row * tall + 1 - cy           # the middle of this brick
            if candle:
                reach = 13 + max(0, by + 34) * 0.16
                f = 1.5 - (abs(bx + 1) / reach) ** 2 * 0.62 - max(0, by - 4) * 0.014 - max(0, -30 - by) * 0.04
            else:
                f = 0.98 - math.hypot((bx + 1) / 17, (by + 5) / 30) ** 2 * 0.62
            f += ((row * 7 + col * 5 + row * col * 3) % 5 - 2) * 0.07
            tone = 5 if f > 1.18 else 4 if f > 0.8 else 3 if f > 0.45 else 2
            if v == tall - 1 or u == wide - 1:
                tone = max(1, tone - 2)
            elif v == 0 and u < wide - 2:
                tone = min(tone + 1, 5 if candle else 4)
            a.put(x, y, t[tone])
    return a


FLOOR_H = 64
BASE, FOOT_ROW, LIP = 3, 8, 15      # rows: the back wall meets the floor, the outer wall does, the step ends


def floor(suit):
    t = tones(suit)
    a = Art(W, FLOOR_H)
    for y in range(FLOOR_H):
        for x in range(W):
            dx = x - MID
            c = None
            if y < LIP:
                inner = HALF - REVEAL + max(0, y - BASE)             # the reveal runs back into the wall
                if y < FOOT_ROW and abs(dx) > min(HALF, inner):
                    continue
                if y < BASE:
                    if abs(dx) > HALF - REVEAL:
                        continue
                    c = t[1] if y else t[1] if (x + y) % 2 else None     # it is dark where the wall comes down
                else:
                    c = t[3]
                    lit = (dx / 21) ** 2 + ((y - 10) / 5.2) ** 2
                    if lit <= 1:
                        c = t[4]
                    if lit <= 0.36:
                        c = t[5]
                    if y == BASE or y == FOOT_ROW and abs(dx) > HALF:
                        c = t[1]
                    elif y == BASE + 1 and (abs(dx) > 6):
                        c = t[2]
                    elif slab(dx, y):
                        c = t[t.index(c) - 1]
            else:
                k = y - LIP
                if k == 0:
                    c = t[5] if abs(dx) < 30 else t[4]
                elif k == 1:
                    c = t[4] if abs(dx) < 26 else t[3]
                elif k == 2:
                    c = t[0]
                elif k < 16:
                    # a blind arcade along the riser, one step deep, so that the price stands on it undisturbed
                    u, kk = abs(((dx + 5) % 10) - 5), k - 3
                    c = t[2]
                    if kk == 0:
                        c = t[1]
                    elif kk < 12 and (u <= 3 and kk >= 4 or u <= 2 and kk >= 3 or u <= 1 and kk >= 2):
                        c = t[1]
                    elif u == 4 and kk > 4 and dx % 10 == 9:
                        c = t[3] if suit == "diamond" else t[2]
                elif k < 20:                          # the lower step, in front of it
                    c = t[1] if k == 16 else t[3] if k == 17 else t[4] if k == 18 else t[0]
                else:
                    c = t[max(1, 3 + ashlar(x, k + 21))]
                    if k == 20:
                        c = t[1]
            if c is not None:
                a.put(x, y, c)
    for side in (-1, 1):                              # the bases of the two shafts
        cx = MID + side * (HALF + 2)
        for y, half, tone in ((2, 2, 5), (3, 3, 3), (4, 3, 5), (5, 4, 4), (6, 4, 3), (7, 4, 2), (8, 4, 0)):
            for x in range(-half, half + 1):
                a.put(cx + x, y, t[tone if x < half or tone < 2 else max(1, tone - 2)])
    crack(a, t)
    return a


def slab(dx, y):
    """The joints of the floor run to one point behind the figure."""
    for k in (-34, -17, 0, 17, 34):
        at = k * (0.72 + 0.28 * (y - BASE) / (LIP - BASE))
        if round(at) == dx and k:
            return True
    return False


CRACK = [(9, 9), (10, 10), (11, 10), (11, 11), (12, 12), (13, 12), (13, 13), (14, 14), (14, 15), (13, 16), (13, 17), (14, 18), (14, 19), (15, 20)]


def crack(a, t):
    """The step has split on the right and lost a bite out of its edge on the left."""
    for x, y in CRACK:
        a.put(MID + 6 + x, y, t[1] if y < LIP else t[0])
        if LIP <= y <= LIP + 1:
            a.put(MID + 7 + x, y, t[5])
    for x, y, c in ((-24, 15, 2), (-23, 15, 1), (-22, 15, 1), (-21, 15, 2), (-24, 16, 1), (-23, 16, 2), (-22, 16, 2), (-21, 16, 1), (-23, 17, 2), (-22, 17, 2), (-23, 14, 5), (-22, 14, 5)):
        a.put(MID + x, y, t[c])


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
