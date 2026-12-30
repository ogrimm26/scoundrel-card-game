#!/usr/bin/env python3
"""The backs of the cards, the empty seat, and what light, dust and fire do to the cards on the table.

The front's own sibling: same ramps, same goldwork, same light (make_cards.py), so a card is one object on both sides.
Run: python3 -I tools/cards/make_table.py src/assets/cards [PREVIEW_DIR]

A back fits every card size because it is made of parts (cards.css and fx.css put them together, all at 2x):
  back_frame    9-slice, 12px corners, like the fronts, set with the house's ruby
  back_field    12x12, the diapered cloth, repeated round the middle
  back_medal    53x77, a rose window with a skull in its eye and two blades behind it
  back_lean     27x77, the same with the card half turned away
  card_edge     7x25, a card seen edge on: 12px ends and a plain middle
The empty seat, open to the scene:
  seat_web  31x31, a cobweb for a corner      spider  9x7
On the table (sheets are one row of frames):
  trail_down    24x44, streaks behind a falling card, repeated across      trail_left  44x24, behind one that bolts
  dust          4 frames of 26x15, kicked up at a card's left foot, and in the second row at its right
  sheen         96x160, one stepped band of light, slid across a face      twinkle  5 frames of 11x11, on a jewel
  ace_flare     6 frames of 45x52, the crest's flame when an ace is turned up
  fire          4 frames of 32x20 stacked, flames along the top rail, repeated across
  embers        9x48, sparks that climb a side rail, repeated downwards
  skull_armed   3 frames of 24x24, the skull on the foot of a deadly fight      pool_armed  45x96, the light behind it
"""
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_cards as mc                                                  # noqa: E402
from make_cards import Art, GOLD, EBONY, GEMS, FACE, INK, goldwork, frame  # noqa: E402

BONE = {"v": "f6eedb", "b": "dccfb6", "u": "a08f8c"}                     # the skeletons' own
FX = ["241530", "3a2347", "59406a", "5b4a72", "8a78a0", "b9a9cc", "dccfb6", "f6eedb", "fffaf0", "4a1a2c", "74283b",
      "9c3d4c", "c8424f", "f2907f", "5d5a73", "a08f8c"]                  # FX_PALETTE in src/fx.js
mc.ALLOWED |= {mc.rgba(h) for h in [*FX, *BONE.values(), "2f3a5e", "52668f", "97aecd", "dfebf8", "4a2a2c", "7d4a38"]}   # ... steel and oak
RUBY, VIOLET = GEMS["heart"], FACE["spade"]


def back_frame():
    return frame("heart")


def back_field():
    """A lattice of lozenges with a small four-leaved flower in each, all in the violet dusk, two steps deep."""
    n = 12
    a = Art(n, n)
    for y in range(n):
        for x in range(n):
            d = abs(x - 5.5) + abs(y - 5.5)
            c = VIOLET[2]
            if d == 6:
                c = VIOLET[3]
            elif d == 7 and (y > 5.5):
                c = VIOLET[1]
            a.put(x, y, c)
    for x, y in ((5, 4), (6, 4), (4, 5), (4, 6), (7, 5), (7, 6), (5, 7), (6, 7)):
        a.put(x, y, VIOLET[4] if x + y < 11 else VIOLET[3])
    return a


SKULL = [
    "..kkkkkkk..",
    ".kvvvvvvbk.",
    "kvvvvvvvbbk",
    "kvvvvvvvbbk",
    "kvkkkvkkkbk",
    "kvkekvkekbk",
    "kvkkkvkkkbk",
    "kbvvkkkvbuk",
    ".kkvvvvbkk.",
    "..kvkvkbk..",
    "..kbkbkuk..",
    "...kkkkk...",
]
FLEUR = [
    "....#....",
    "...###...",
    "...###...",
    ".#.###.#.",
    "##.###.##",
    "##.###.##",
    ".#######.",
    "..-----..",
    "...###...",
]
CUSP = ["#..", "##.", "o##", "##.", "#.."]
STEEL = ["2f3a5e", "52668f", "97aecd", "dfebf8"]
MEDAL_W, MEDAL_H = 53, 77


def blades(a, cx, cy):
    """Two crossed swords behind the window: points up, pommels down. p runs along a blade, q across it."""
    for turn in (-1, 1):                                                 # the one that points up left goes under
        cells = {}
        for x in range(a.w):
            for y in range(a.h):
                dx, dy = (x - cx) * turn, y - cy
                p, q = (dx - dy) / 2, dx + dy
                up = q * turn < 0                                       # the edge that faces up and left
                if 0 < p <= 25 and abs(q) <= min(2, 25 - p):
                    cells[x, y] = STEEL[1] if q == 0 else STEEL[3] if (q < 0 if turn > 0 else q > 0) else STEEL[2]
                elif -18 <= p <= -17 and abs(q) <= 6:
                    cells[x, y] = GOLD[3] if p > -17.4 else GOLD[2] if abs(q) < 5 else GOLD[1]
                elif -22 <= p < -18 and abs(q) <= 1:
                    cells[x, y] = "7d4a38" if int(p * 2) % 3 else "4a2a2c"
                elif -24.5 <= p < -22 and abs(q) <= 2:
                    cells[x, y] = GOLD[3] if p > -23.4 and up else GOLD[2]
        for x, y in cells:
            for d in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                if (x + d[0], y + d[1]) not in cells:
                    a.put(x + d[0], y + d[1], INK)
        for q, col in cells.items():
            a.put(*q, col)


def medal():
    """A rose window of eight violet panes with the skull in its eye, a fleur above and below, blades behind."""
    a = Art(MEDAL_W, MEDAL_H)
    cx, cy = MEDAL_W // 2, MEDAL_H // 2
    blades(a, cx, cy)
    for rows, x, y in ((FLEUR, cx - 4, cy - 29), (FLEUR[::-1], cx - 4, cy + 21), (CUSP, cx + 21, cy - 2), ([r[::-1] for r in CUSP], cx - 23, cy - 2)):
        for p, col in goldwork(rows, RUBY, x, y).items():
            a.put(*p, col)
    for y in range(a.h):
        for x in range(a.w):
            dx, dy = x - cx, y - cy
            r = math.hypot(dx, dy)
            if r > 21.4:
                continue
            f = -(dx + dy) / ((r or 1) * math.sqrt(2))                   # how squarely this side of a ring faces the light
            if r > 20.4 or 17.4 < r <= 18.4:
                col = INK
            elif r > 18.4:
                col = GOLD[4] if f > 0.94 else GOLD[3] if f > 0.3 else GOLD[2] if f > -0.35 else GOLD[1]
                if r <= 19.4:
                    col = GOLD[2] if f > 0.3 else GOLD[1] if f > -0.35 else GOLD[2]
            else:
                col = VIOLET[0]
                t = (math.atan2(dy, dx) / (math.pi / 4) + 8) % 1       # 0..1 across a pane, a spoke at 0
                off = abs(t - 0.5) * math.pi / 4 * r                    # sideways from the pane's middle
                on = abs(((t + 0.5) % 1) - 0.5) * math.pi / 4 * r       # ... and from the spoke
                head = 13.2
                half = 3.4 if r <= head else math.sqrt(max(0, 3.6 ** 2 - (r - head) ** 2))
                wide = min(half, 0.31 * r - 0.4)
                if off <= wide and r <= 16.9:
                    col = GEMS["spade"][0]
                    if f > 0.2 and off <= wide - 1 and r > 12:
                        col = "59406a"
                    if r > 15.4:
                        col = "8a78a0" if f > 0.2 else "5b4a72"
                elif on < 1.3 and r > 14.4:
                    col = RUBY[1] if r <= 16.6 else VIOLET[0]
                elif on < 0.75:
                    col = GOLD[2] if f > -0.3 else GOLD[1]
                if r <= 9.6:
                    col = INK
                if 7.4 < r <= 9:
                    col = GOLD[3] if f > 0.35 else GOLD[2] if f > -0.35 else GOLD[1]
                if r <= 7.4:
                    col = EBONY[1]
            a.put(x, y, col)
    for y, row in enumerate(SKULL):
        for x, ch in enumerate(row):
            if ch != ".":
                a.put(cx - 5 + x, cy - 6 + y, INK if ch == "k" else RUBY[1] if ch == "e" else BONE[ch])
    return a


def lean():
    """The emblem on a card half turned away: every second column of it, and a skull drawn narrow to match."""
    m, w = medal(), 27
    a = Art(w, m.h)
    for x in range(w):
        q = MEDAL_W // 2 + (x - w // 2) * 2 - (1 if x > w // 2 else -1 if x < w // 2 else 0)
        for y in range(m.h):
            if (q, y) in m.px:
                a.put(x, y, m.px[q, y])
    cx, cy = w // 2, m.h // 2
    for y in range(cy - 6, cy + 7):
        for x in range(cx - 4, cx + 5):
            a.put(x, y, EBONY[1])
    for y, row in enumerate(["..kkk..", ".kvvbk.", "kvvvbbk", "kvvvbbk", "kkkvkkk", "kekvkek", "kkkvkkk", "kbvkvuk", ".kvvbk.", ".kvkbk.", ".kbkuk.", "..kkk.."]):
        for x, ch in enumerate(row):
            if ch != ".":
                a.put(cx - 3 + x, cy - 6 + y, INK if ch == "k" else RUBY[1] if ch == "e" else BONE[ch])
    return a


def edge():
    a = Art(7, 25)
    for y in range(25):
        for x, c in enumerate((INK, GOLD[3], GOLD[4], "fffaf0", GOLD[4], GOLD[2], INK)):
            a.put(x, y, c)
    for y in (0, 24):
        a.rect(0, y, 6, y, INK)
        a.put(0, y, None), a.put(6, y, None)
    for y in (5, 6, 18, 19):                                             # the corners' mounts, a step darker
        a.put(1, y, GOLD[2]), a.put(5, y, GOLD[1]), a.put(2, y, GOLD[3]), a.put(4, y, GOLD[3])
    return a


# ---------------------------------------------------------------- the empty seat
def seat_web():
    """A cobweb across the upper left corner: spokes from the corner and sagging threads between them."""
    n = 31
    a = Art(n, n)
    spokes = [0.06, 0.40, 0.80, 1.18, 1.51]
    long = [30, 27, 25, 27, 30]
    pts = set()
    for t, l in zip(spokes, long):
        for k in range(l * 2):
            pts.add((round(math.cos(t) * k / 2), round(math.sin(t) * k / 2)))
    for ring in (8, 14, 20, 26):
        for (t0, l0), (t1, l1) in zip(zip(spokes, long), zip(spokes[1:], long[1:])):
            if ring > min(l0, l1):
                continue
            for k in range(41):
                f = k / 40
                sag = 1 - 0.55 * f * (1 - f)
                t = t0 + (t1 - t0) * f
                pts.add((round(math.cos(t) * ring * sag), round(math.sin(t) * ring * sag)))
    for x, y in pts:
        a.put(x, y, EBONY[3] if math.hypot(x, y) < 21 else EBONY[2])
    return a


def spider():
    """She comes down on a thread to see whether anyone is left."""
    a = Art(9, 7)
    for y, row in enumerate(["....t....", "l..bbb..l", ".l.bbb.l.", "..lbbbl..", "ll.beb.ll", "..l.b.l..", ".l.....l."]):
        for x, ch in enumerate(row):
            if ch != ".":
                a.put(x, y, {"t": EBONY[3], "b": EBONY[3], "l": EBONY[2], "e": "9c3d4c"}[ch])
    a.put(3, 4, "9c3d4c"), a.put(5, 4, "9c3d4c"), a.put(4, 4, EBONY[3]), a.put(3, 1, "59406a"), a.put(4, 1, "59406a")
    return a


# ---------------------------------------------------------------- in motion
def trail(turned):
    """Speed streaks: a few strong ones and a few thin, solid where the card has just been, broken up further back."""
    lines = [(1, 1, 24, 0), (4, 2, 40, 1), (9, 1, 17, 0), (12, 1, 33, 2), (15, 3, 44, 1), (21, 1, 28, 0)]   # place, width, length, tones
    tones = [("8a78a0", "59406a"), ("fffaf0", "b9a9cc"), ("b9a9cc", "5b4a72")]
    a = Art(44, 24) if turned else Art(24, 44)
    for at, wide, length, tone in lines:
        for w in range(wide):
            for k in range(length - (w % 2) * 5):
                if k > length * 0.7 and k % 5 > 2:
                    continue
                c = tones[tone][0 if k < length * 0.5 else 1]
                a.put(*((k, at + w) if turned else (at + w, 43 - k)), c)
    return a


def sheet(frames, down=False):
    w, h = frames[0].w, frames[0].h
    a = Art(w if down else w * len(frames), h * len(frames) if down else h)
    for i, f in enumerate(frames):
        for (x, y), c in f.px.items():
            a.put(x + (0 if down else i * w), y + (i * h if down else 0), c)
    return a


def dust_frames(right):
    """Dust thrown out along the floor: a low burst, two rolling clouds, then crumbs."""
    w, h = 26, 15
    puffs = [                                                            # (x from the card, height, radius) per frame
        [(3, 2, 3.4), (7, 1.5, 2.6), (0, 3, 2.6)],
        [(7, 3, 4.4), (13, 2.5, 3.4), (1, 2, 2.6), (17, 1, 1.6)],
        [(11, 4.5, 3.8), (18, 4, 2.9), (5, 2.5, 2.0), (23, 2, 1.2)],
        [(14, 7, 2.2), (21, 6, 1.7), (7, 4, 1.2), (24, 3, 0.8), (18, 9, 0.8)],
    ]
    out = []
    for i, blobs in enumerate(puffs):
        a = Art(w, h)
        for x in range(w):
            for y in range(h):
                best = None
                for bx, by, r in blobs:
                    px = bx + 1 if right else w - 2 - bx
                    dx, dy = x - px, y - (h - 2 - by)
                    d = math.hypot(dx, dy * 1.15)
                    if d <= r:
                        f = -(dx + 1.4 * dy) / (r * 1.7)
                        c = "dccfb6" if f > 0.45 and i < 3 else "a08f8c" if f > -0.35 else "5d5a73"
                        if i >= 2 and d < r * 0.5 and r > 1.5:           # they open up as they thin
                            continue
                        if i == 3 and (x + y) % 2 and r > 1:
                            continue
                        best = c
                if best:
                    a.put(x, y, best)
        out.append(a)
    return out


def dust():
    a = Art(26 * 4, 30)
    for right in (0, 1):
        for i, f in enumerate(dust_frames(right)):
            for (x, y), c in f.px.items():
                a.put(x + 26 * i, y + 15 * right, c)
    return a


SHEEN_W, SHEEN_H = 96, 160


def sheen():
    """One slanting band of light, a step across for every two down: a broad bar and a thin one after it."""
    a = Art(SHEEN_W, SHEEN_H)
    for y in range(SHEEN_H):
        x = (SHEEN_H - 1 - y) // 2
        for k, c in enumerate(("b9a9cc", "fffaf0", "fffaf0", "fffaf0", "fffaf0", "b9a9cc", None, None, "dcc6ff", "b9a9cc")):
            if c:
                a.put(x + k, y, c)
    return a


def twinkle():
    rows = [
        ["...........", "...........", "...........", "...........", ".....i.....", "....iwi....", ".....i.....", "...........", "...........", "...........", "..........."],
        ["...........", "...........", ".....l.....", ".....i.....", ".....w.....", "..liwwwil..", ".....w.....", ".....i.....", ".....l.....", "...........", "..........."],
        [".....l.....", ".....i.....", ".....w.....", "...l.w.l...", "....iwi....", "liwwwwwwwil", "....iwi....", "...l.w.l...", ".....w.....", ".....i.....", ".....l....."],
        ["...........", "..l.....l..", ".....i.....", ".....i.....", "....l.l....", "..ii.w.ii..", "....l.l....", ".....i.....", ".....i.....", "..l.....l..", "..........."],
        ["...........", "...........", ".....l.....", "...........", "...........", "..l..i..l..", "...........", "...........", ".....l.....", "...........", "..........."],
    ]
    key = {"w": "fffaf0", "i": "dcc6ff", "l": "b9a9cc"}
    out = []
    for r in rows:
        a = Art(11, 11)
        for y, row in enumerate(r):
            for x, ch in enumerate(row):
                if ch != ".":
                    a.put(x, y, key[ch])
        out.append(a)
    return sheet(out)


def tongue(a, cx, base, height, half, lean, tones):
    """One flame: full at the foot, drawn out to a bent point. tones: outside to core, each a little smaller than the last."""
    for i, c in enumerate(tones):
        hh, ww, bend = height * (1 - i * 0.24), half * (1 - i * 0.27), lean * (1 - i * 0.24) ** 2
        for y in range(int(hh) + 1):
            t = y / max(1, hh)                                           # 0 at the foot, 1 at the point
            w = ww * (1 - t) ** 1.2 * (1 + 1.25 * t) * (0.86 if y == 0 else 1)
            mid = cx + bend * t * t - bend * 0.45 * math.sin(math.pi * t)
            for x in range(math.floor(mid - w), math.ceil(mid + w) + 1):
                if abs(x - mid) <= max(w, 0.5):
                    a.put(x, base - y - i, c)


def ace_flare():
    """The crest's own violet flame, flaring up: a white flash, a tall blaze with a tongue to each side, then wisps."""
    w, h, cx, base = 45, 52, 22, 49
    out = []
    violet = ("59406a", "8a78a0", "b9a9cc", "fffaf0")
    for i in range(6):
        a = Art(w, h)
        if i == 0:
            tongue(a, cx, base, 17, 9, 0, violet[1:])
        if i == 1:
            tongue(a, cx - 10, base, 25, 4.4, -5, violet[:3])
            tongue(a, cx + 10, base, 29, 4.4, 5, violet[:3])
            tongue(a, cx, base, 45, 8.5, 4, violet)
        if i == 2:
            tongue(a, cx - 11, base - 2, 29, 3.8, -7, violet[:3])
            tongue(a, cx + 11, base - 3, 24, 3.8, 7, violet[:3])
            tongue(a, cx, base, 49, 7.5, -6, violet)
        if i == 3:
            tongue(a, cx - 12, base - 14, 13, 2, -4, violet[:2])
            tongue(a, cx + 13, base - 12, 11, 2, 4, violet[:2])
            tongue(a, cx, base, 38, 6.5, 6, violet)
        if i == 4:
            tongue(a, cx, base, 28, 5.5, -4, violet)
        if i == 5:
            tongue(a, cx, base, 19, 5, 2, violet[1:])
        specks = {1: [(-15, 24, 2), (16, 27, 2), (-6, 46, 1), (9, 44, 2)], 2: [(-19, 30, 2), (20, 33, 2), (-9, 44, 2), (12, 47, 1), (-17, 16, 1)],
                  3: [(-20, 38, 1), (20, 41, 1), (-3, 45, 2), (6, 40, 2), (-12, 30, 2), (13, 26, 1)], 4: [(3, 44, 1), (-5, 38, 2), (7, 33, 1), (-14, 40, 1)], 5: [(-2, 46, 1), (4, 36, 1), (-6, 29, 1)]}
        for x, y, n in specks.get(i, []):
            a.rect(cx + x, base - y, cx + x + n - 1, base - y + n - 1, "b9a9cc" if n > 1 else "8a78a0")
        out.append(a)
    return sheet(out)


HOT = ("74283b", "c8424f", "f2907f", "fffaf0")


def fire():
    """Flames along a rail, four frames that loop. Each tongue has its own beat, so the row never breathes as one."""
    w, h, base = 32, 20, 19
    beat = [0.5, 1.0, 0.78, 0.4]
    tongues = [(2, 12, 2.6, 0), (8, 17, 3.4, 2), (14, 10, 2.4, 1), (19, 15, 3.2, 3), (25, 11, 2.6, 0), (29, 14, 2.6, 2)]
    out = []
    for i in range(4):
        a = Art(w, h)
        for x in range(w):
            a.put(x, base, HOT[1]), a.put(x, base - 1, HOT[0])
        for x, tall, half, phase in tongues:
            k = (i + phase) % 4
            t = Art(w * 3, h)
            tongue(t, x + w, base, tall * beat[k], half, (2, -2, -3, 2)[k], HOT[:3])
            for (px, py), c in t.px.items():
                a.put(px % w, py, c)
        for k, (x, y) in enumerate(((5, 5), (17, 3), (27, 6), (11, 7))):  # sparks that leave the points
            if (i + k) % 4 < 2:
                a.put(x, y - (i + k) % 4, HOT[2] if (i + k) % 4 == 0 else HOT[1])
        out.append(a)
    return sheet(out, down=True)


def embers():
    a = Art(9, 48)
    for x, y, long, c in ((4, 2, 4, 2), (1, 9, 2, 1), (6, 14, 3, 2), (3, 21, 5, 1), (7, 27, 2, 2), (2, 33, 4, 2), (5, 40, 3, 1), (8, 45, 1, 1)):
        for k in range(long):
            a.put(x, y + k, HOT[c] if k < 2 else HOT[1] if k < 3 else HOT[0])
        if c == 2 and long > 2:
            a.put(x, y, HOT[3])
    return a


ARMED = [                                                                # skull_ember.png of tools/ui, so it wakes in its place
    "................", ".....kkkkkk.....", "....kroooork....", "...kroooooork...",
    "..kroooooooork..", "..kroooooooodk..", "..krkkoookkodk..", "..krkkoookkodk..",
    "..kroookooddk...", "...kdoooooodk...", "....kokokodk....", "....kdkokdkk....",
    ".....kkkkkk.....", "................", "................", "................",
]


def skull_armed():
    """The skull of a deadly fight: at rest, swelling hot with a ring of fire about it, and cooling."""
    out = []
    looks = [dict(k=INK, r=HOT[1], o=HOT[2], d="9c3d4c"), dict(k=HOT[0], r=HOT[2], o=HOT[3], d=HOT[1]), dict(k=INK, r=HOT[1], o=HOT[2], d="9c3d4c")]
    for i, look in enumerate(looks):
        a = Art(24, 24)
        for y, row in enumerate(ARMED):
            for x, ch in enumerate(row):
                if ch != ".":
                    a.put(4 + x, 4 + y, look[ch])
        solid = set(a.px)
        rings = {1: ("c8424f", "9c3d4c"), 2: ("9c3d4c",)}.get(i, ())
        for c in rings:
            grown = {(x + dx, y + dy) for x, y in solid for dx, dy in ((0, 1), (0, -1), (1, 0), (-1, 0))} - solid
            for x, y in grown:
                a.put(x, y, c)
            solid |= grown
        out.append(a)
    return sheet(out)


def pool_armed():
    mc.FACE["armed"], mc.DEEP["armed"] = ["1d1129", "36182f", "4a1a2c", "74283b", "9c3d4c"], "1d1129"
    return mc.pool("armed")


def preview(parts, path, w, h, k=4):
    """A whole back at a card's size, to look at."""
    from PIL import Image
    im = Image.new("RGBA", (w, h))
    f = parts["back_field"].image()
    ox, oy = (w - 12) // 2, (h - 12) // 2
    for y in range(oy % 12 - 12, h, 12):
        for x in range(ox % 12 - 12, w, 12):
            im.paste(f, (x, y))
    fr = parts["back_frame"].image()
    n = 12
    for sx, dx, dw in ((0, 0, n), (n, n, w - 2 * n), (n + 1, w - n, n)):
        for sy, dy, dh in ((0, 0, n), (n, n, h - 2 * n), (n + 1, h - n, n)):
            if dw == n and dh == n or (sx == n) != (sy == n):
                p = fr.crop((sx, sy, sx + (1 if sx == n else n), sy + (1 if sy == n else n))).resize((dw, dh), Image.NEAREST)
                im.alpha_composite(p, (dx, dy))
    m = parts["back_medal"].image()
    im.alpha_composite(m, ((w - m.width) // 2, (h - m.height) // 2))
    im.resize((w * k, h * k), Image.NEAREST).save(path)


def main(out, prev=None):
    os.makedirs(out, exist_ok=True)
    parts = {f.__name__: f() for f in (back_frame, back_field, seat_web, spider, dust, sheen, twinkle, ace_flare, fire, embers, skull_armed, pool_armed)}
    parts.update(back_medal=medal(), back_lean=lean(), card_edge=edge(), trail_down=trail(False), trail_left=trail(True))
    for name, art in parts.items():
        path = os.path.join(out, f"{name}.png")
        mc.save(art, path)
        assert os.path.getsize(path) < 4096, path                        # so Vite puts it in the stylesheet: never late, no preload
    if prev:
        os.makedirs(prev, exist_ok=True)
        for name, art in parts.items():
            im = art.image()
            im.resize((im.width * 4, im.height * 4), 0).save(os.path.join(prev, f"{name}.png"))
        preview(parts, os.path.join(prev, "back_85x119.png"), 85, 119, 6)
        preview(parts, os.path.join(prev, "back_69x95.png"), 69, 95, 6)
        preview(parts, os.path.join(prev, "back_1x.png"), 85, 119, 2)
    print("table ok", len(parts))


if __name__ == "__main__":
    main(*sys.argv[1:3])
