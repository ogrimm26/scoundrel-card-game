#!/usr/bin/env python3
"""Scoundrel weapon cards (diamonds 2 to 10) and HUD weapon icons.
Every pixel comes from the skeleton palette (grunt rig + tiers EXTRA), drawn from hand-written grids.
Card art is a 48x48 sprite on the same canvas and scale as the skeletons; HUD icons are 16x16 bodies
outlined in ink by code, like the UI kit's icons.
Rank map: 2-3 dagger, 4-6 sword (the soldiers' longsword), 7-8 spear, 9-10 greatsword.
Within a weapon, each rank ADDS a detail: first a crimson tassel, then glowing runes."""
import sys

import numpy as np

sys.dont_write_bytecode = True
# The skeletons' palette, dark to light within each material.
SKELETON = [("clear", "000000"), ("ink", "1b0f22"), ("plum_dk", "241530"), ("plum_md", "3a2347"), ("plum_lt", "59406a"),
            ("violet_dk", "5b4a72"), ("violet_md", "8a78a0"), ("violet_lt", "b9a9cc"),
            ("cloak_dk", "4a1a2c"), ("cloak_md", "74283b"), ("cloak_lt", "9c3d4c"),
            ("bone_dk", "a08f8c"), ("bone_md", "dccfb6"), ("bone_lt", "f6eedb"),
            ("steel_dk", "5d5a73"), ("steel_md", "9896ad"), ("steel_lt", "dcdbe8"), ("glint", "fffaf0"),
            ("mist_lt", "ece3ea"), ("mist_md", "dccfe0"), ("ember_md", "c8424f"), ("ember_lt", "f2907f"),
            ("night", "0e0913"), ("stone_dk", "1a1022"), ("stone_md", "2a1a33"),
            ("wood_dk", "4a2c2e"), ("wood_md", "6e4438"), ("wood_lt", "96664c")]

# The shared skeleton palette plus one colour of our own: a saturated "arcane" violet for the enchanted blades
# on 6 and 10 (the user asked for a brighter violet on 22 Dec 2026; every violet in the shared palette is greyish).
# Then the reliquary's metals (22 Dec 2026): a cooler, wider steel ramp and the cards' aged gold for every fitting.
PALETTE = SKELETON + [("arcane", "a874f0"), ("arcane_dk", "4b2c86"), ("arcane_hi", "dcc6ff"),   # the spade jewel's ramp
                       ("ice_deep", "2f3a5e"), ("ice_dk", "52668f"), ("ice_md", "97aecd"), ("ice_lt", "dfebf8"),
                       ("gold_dk", "5a3c2c"), ("gold_md", "8e6a34"), ("gold_lt", "cba352"), ("gold_hi", "f6e3a4"),
                       ("oak_dk", "4a2a2c"), ("oak_md", "7d4a38"), ("oak_lt", "b27a50")]
P = {n: i for i, (n, _) in enumerate(PALETTE)}
RGB = np.array([list(bytes.fromhex(h)) for _, h in PALETTE], np.uint8)
FLAT = RGB.flatten().tolist() + [0] * (768 - RGB.size)
N = 48
KEY = {"k": "ink", "L": "ice_lt", "S": "ice_md", "D": "ice_dk", "d": "ice_deep", "x": "glint",
       "Y": "gold_hi", "G": "gold_lt", "g": "gold_md", "h": "gold_dk",
       "V": "violet_lt", "v": "violet_md", "u": "violet_dk",
       "R": "cloak_lt", "r": "cloak_md", "c": "cloak_dk",
       "E": "ember_lt", "e": "ember_md", "W": "oak_lt", "w": "oak_md", "o": "oak_dk",
       "m": "mist_lt", "p": "plum_dk", "q": "plum_lt"}

RANKS = {2: ("dagger", 0), 3: ("dagger", 1), 4: ("sword", 0), 5: ("sword", 1), 6: ("sword", 2),
         7: ("spear", 0), 8: ("spear", 1), 9: ("greatsword", 0), 10: ("greatsword", 1)}
NAMES = {"dagger": "DAGGER", "sword": "SWORD", "spear": "SPEAR", "greatsword": "GREATSWORD"}


def grid(rows):
    w = max(len(r) for r in rows)
    return [r.ljust(w, ".") for r in rows]


def stamp(a, rows, x0, y0):
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            if ch not in " .":
                a[y0 + r, x0 + c] = P[KEY[ch]]


def outline(a):
    f = np.pad(a > 0, 1)
    near = f[:-2, 1:-1] | f[2:, 1:-1] | f[1:-1, :-2] | f[1:-1, 2:]
    out = a.copy()
    out[near & (a == 0)] = P["ink"]
    return out


# ------------------------------------------------------------------ card weapons (diagonal, tip to the upper right)
# Every weapon is built along a 45-degree axis through its hilt crossing H: axis(i) = (hx + i, hy - i), i > 0 toward
# the tip, i < 0 toward the pommel. A part at step i is a horizontal run of pixels centred on the axis ("profile",
# with `ridge` the index that sits on the axis), lit on the left (upper-left) and shaded on the right, like the
# kit's sword icon and the skeletons' held dagger and longsword. The guard is a two-pixel line across the axis.
KEY["U"] = "violet_dk"
BIG = 96


class Build:
    def __init__(self):
        self.a = np.zeros((BIG, BIG), np.uint8)
        self.hx = self.hy = BIG // 2
        self.blade = set()          # pixels the shine may brighten
        self.runes = []             # axis steps that carry a rune core
        self.points = {}
        self.glow = set()           # axis points whose blade gets a violet glow outline

    def axis(self, i):
        return self.hx + i, self.hy - i

    def put(self, x, y, ch):
        self.a[y, x] = P[KEY[ch]]

    def run(self, i, profile, ridge, blade=False):
        ax, ay = self.axis(i)
        for j, ch in enumerate(profile):
            if ch != ".":
                self.put(ax - ridge + j, ay, ch)
                if blade and ch in "xLSDd":
                    self.blade.add((ax - ridge + j, ay))

    def guard(self, g, top="G", side="g", ends=("Y", "h")):
        for k in range(-g, g + 1):
            x, y = self.hx + k, self.hy + k
            self.put(x, y, top)
            self.put(x + 1, y, side)
        self.put(self.hx - g, self.hy - g, ends[0])
        self.put(self.hx + g, self.hy + g, ends[1])
        self.put(self.hx + g + 1, self.hy + g, ends[1])
        self.points["guard_end"] = (self.hx + g + 1, self.hy + g)


# Steel, by width: a lit left bevel, a dark cut just right of the ridge, and a thin reflected edge on the right.
# The first steps stand in the guard's shade; the last ones, nearest the light, catch it on the edge.
STEEL = {3: "LSD", 5: "LLSdD", 7: "LLLSdDD"}
STEEL_SHADE = {3: "SDd", 5: "SSDdd", 7: "LSSDddD"}
STEEL_LIGHT = {3: "xLD", 5: "xLSdD", 7: "xLLSdDD"}


def steel(i, w, n):
    return (STEEL_SHADE if i <= 2 else STEEL_LIGHT if i > n * 0.55 else STEEL)[w]


def blade(b, n, w, taper):
    """n body steps w pixels wide, then the taper profiles toward the tip (each centred on its own ridge)."""
    for i in range(1, n + 1):
        b.run(i, steel(i, w, n), w // 2, blade=True)
    for k, prof in enumerate(taper):
        b.run(n + 1 + k, prof, len(prof) // 2, blade=True)
    b.points["tip"] = b.axis(n + len(taper))


def blob(b, i, rows):
    """A small rounded part (pommel) centred on axis step i."""
    cx, cy = b.axis(i)
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            if ch != ".":
                b.put(cx - 1 + c, cy - 1 + r, ch)


POMMEL = [".Gg.",
          "GYGg",
          "GGgh",
          ".gh."]
JEWEL_POMMEL = [".Gg.",               # a ruby in a gold ring
                "GEeg",
                "Geeh",
                ".gh."]


def grip(b, lo, hi, wires):
    """Crimson leather, lit on the left, bound with turns of gold wire at the steps in `wires`."""
    for t in range(lo, hi + 1):
        b.run(-t, "Ggc" if t in wires else "Rrc", 1)


def draw_dagger(b):
    widths = [5, 5, 5, 5, 5, 5, 5, 5, 5, 3, 3, 3]                   # leaf: wide body, narrowing
    for i, w in enumerate(widths, start=1):
        b.run(i, steel(i, w, len(widths)), w // 2, blade=True)
    b.run(len(widths) + 1, "L", 0, blade=True)
    b.points["tip"] = b.axis(len(widths) + 1)
    b.guard(4)
    grip(b, 1, 4, (1,))
    blob(b, -6, POMMEL)


def draw_sword(b):
    blade(b, 19, 5, ["xLD", "L"])
    b.guard(6)
    for x, y, ch in ((0, 0, "E"), (1, 0, "e")):                        # the guard gem
        b.put(b.hx + x, b.hy + y, ch)
    grip(b, 1, 6, (3, 6))
    blob(b, -8, POMMEL)


def draw_spear(b):
    for t in range(1, 24):                     # shaft down to the butt, two gold bands under the socket, a leather hold
        b.run(-t, "GGg" if t in (3, 4) else "Rrc" if 11 <= t <= 15 else "Ggc" if t in (10, 16) else "Wwo", 1)
    b.run(-24, "GGg", 1)
    b.run(-25, "gg", 0)
    b.guard(2, ends=("Y", "h"))
    b.points["socket"] = b.points["guard_end"]
    for i, prof in enumerate(["SD", "LSD", "LSD", "LLSdD", "LLSdD", "LLLSdDD", "xLLSdDD", "xLLSdDD",
                              "xLSdD", "xLSdD", "xLD", "xLD", "L"], start=1):
        ridge = len(prof) // 2 if prof != "SD" else 0
        b.run(i, prof, ridge, blade=True)
    b.points["tip"] = b.axis(13)


def draw_greatsword(b):
    blade(b, 19, 7, ["xLSdD", "xLD", "L"])
    b.guard(7)
    for k in range(-7, 7):                     # second, darker guard row: the tyrant's two-row guard
        b.put(b.hx + k, b.hy + k + 1, "h")
    for x, y, ch in ((0, 0, "E"), (1, 0, "e"), (0, 1, "e")):           # a ruby where the guard crosses
        b.put(b.hx + x, b.hy + y, ch)
    grip(b, 2, 8, (2, 5, 8))
    blob(b, -10, JEWEL_POMMEL)


DRAW = {"dagger": draw_dagger, "sword": draw_sword, "spear": draw_spear, "greatsword": draw_greatsword}


def has_runes(kind, level):
    return level >= 2 or (kind == "greatsword" and level >= 1)   # 10, the deck's best weapon, gets both


def has_tassel(kind, level):
    return level >= 1


TASSEL = [".O.",                  # bone cord and knot, so it reads apart from the crimson grip
          "OOO",
          "ERr",
          "RRr",
          "ERr",
          "RRr",
          "R.r"]
KEY["O"] = "bone_md"

RUNE_SPAN = {"sword": (3, 16), "greatsword": (3, 18)}
TOP, BOTTOM = 4, 42             # tip no higher than row 4 (room for the sparkle), weapon no lower than row 42


def build(rank, glow=1, tassel=(0, 0)):
    """tassel: how far its middle and its fringe have swung (pixels to the right), or None to leave it off."""
    kind, level = RANKS[rank]
    b = Build()
    DRAW[kind](b)
    if has_runes(kind, level):
        # enchanted blade: a dark channel just right of the ridge with violet rune marks in it, and
        # (in sprite()) a violet glow in place of the ink outline along the span
        lo, hi = RUNE_SPAN[kind]
        for i in range(lo, hi + 1):
            x, y = b.axis(i)
            b.a[y, x + 1] = P["ice_deep"]
            b.glow.add((x, y))
        for i in range(lo + 2, hi - 1, 3):
            x, y = b.axis(i)
            b.a[y, x + 1] = P["glint"] if glow == 2 else P["arcane"]
    if has_tassel(kind, level) and tassel is not None:
        ex, ey = b.points["guard_end"]
        for r, row in enumerate(TASSEL):
            for c, ch in enumerate(row):
                if ch != ".":
                    b.a[ey + 1 + r, ex - 1 + c + (0 if r < 2 else tassel[0] if r < 4 else tassel[1])] = P[KEY[ch]]
    return kind, b


TOP_RANK = {"dagger": 3, "sword": 6, "spear": 8, "greatsword": 10}


def placement(rank):
    """Shift that puts the weapon in the middle of the 48px box, centred across and between rows TOP and
    BOTTOM. Every rank of a weapon uses the same shift (that of its most decorated rank), so a higher rank
    only adds details and never moves the weapon."""
    _, b = build(TOP_RANK[RANKS[rank][0]])
    ys, xs = np.nonzero(b.a)
    w, h = xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
    assert h <= BOTTOM - TOP + 1 and w <= 44, (rank, w, h)
    dx = (N - w) // 2 - xs.min()
    dy = TOP + (BOTTOM - TOP + 1 - h) // 2 - ys.min()
    return dx, dy


def weapon_layer(rank, glow=1, tassel=(0, 0)):
    kind, b = build(rank, glow, tassel)
    dx, dy = placement(rank)
    a = np.zeros((N, N), np.uint8)
    ys, xs = np.nonzero(b.a)
    a[ys + dy, xs + dx] = b.a[ys, xs]
    return a


def blade_pixels(rank):
    _, b = build(rank)
    dx, dy = placement(rank)
    return {(x + dx, y + dy) for x, y in b.blade}


def tip(rank):
    _, b = build(rank)
    dx, dy = placement(rank)
    x, y = b.points["tip"]
    return x + dx, y + dy


SHADOW_W = {"dagger": 13, "sword": 17, "spear": 23, "greatsword": 21}


def shadow_row(kind):
    """Two rows under the lowest point of the weapon's most decorated rank, tassel included."""
    ys = np.nonzero(weapon_layer(TOP_RANK[kind]).any(1))[0]
    y = max(int(ys.max()) + 3, 44)             # never higher than the lit floor of the card
    assert y <= N - 2, (kind, y)
    return y


def shadow(kind, up=0):
    s = np.zeros((N, N), np.uint8)
    w = SHADOW_W[kind] - 2 * up                # the higher it hangs, the smaller
    y0 = shadow_row(kind)
    for y, ww in ((y0, w), (y0 + 1, w - 4)):
        s[y, 24 - ww // 2:24 - ww // 2 + ww] = P["plum_dk"]
    return s


def glow_cells(rank):
    """Blade pixels within the rune span (glow outline goes around these)."""
    _, b = build(rank)
    dx, dy = placement(rank)
    pts = set()
    for x, y in b.glow:
        for xx in range(x - 4, x + 5):
            if (xx, y) in b.blade:
                pts.add((xx + dx, y + dy))
    return pts


def sprite(rank, glow=1, tassel=(0, 0)):
    a = weapon_layer(rank, glow, tassel)
    out = outline(a)
    kind, level = RANKS[rank]
    if has_runes(kind, level):
        colour = P["arcane"]
        for x, y in glow_cells(rank):
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if out[ny, nx] == P["ink"] and a[ny, nx] == 0:
                    out[ny, nx] = colour
    return out


def with_shadow(spr, kind, up=0):
    out = spr.copy()
    sh = shadow(kind, up)
    free = (out == 0) & (sh > 0)
    out[free] = sh[free]
    return out


def still(rank, glow=1):
    return with_shadow(sprite(rank, glow), RANKS[rank][0])


# The hover: how high it hangs (pixels) and for how long (ms), then again. Slow at both ends, like something that breathes.
# In the game the sprite moves by a CSS transform and the shadow is its own sheet, so the shine can play at any height.
FLOAT = [0, 1, 2, 3, 2, 1]
FLOAT_MS = [480, 170, 200, 560, 210, 180]


# ------------------------------------------------------------------ what moves on a hanging weapon: the tassel and the runes
TRIM_FRAMES = 16                               # two hovers
MOTES = {6: ((4, 22, 19, -1), (10, 37, 15, 1)), 10: ((3, 21, 19, -1), (9, 38, 15, 1))}   # first frame, where from, which way


def trim_frames(rank):
    """Lies over the sprite without its tassel, so the shine can sweep the blade while the tassel swings on. The tassel
    follows the hover late, its fringe last. A light runs up the runes, and now and then a mote drifts off the blade."""
    kind, level = RANKS[rank]
    runes, tassel = has_runes(kind, level), has_tassel(kind, level)
    if not runes and not tassel:
        return []
    base = sprite(rank, tassel=None)
    dx, dy = placement(rank)
    _, b = build(rank)
    lo, hi = RUNE_SPAN.get(kind, (0, 0))
    glow = glow_cells(rank) if runes else ()
    out = []
    for f in range(TRIM_FRAMES):
        t = 2 * np.pi * f / (TRIM_FRAMES / 2)
        swing = 1.25 if f < TRIM_FRAMES / 2 else 0.9          # the second swing is a little shorter
        full = sprite(rank, tassel=(round(0.8 * swing * np.sin(t)), round(1.6 * swing * np.sin(t - 0.9))) if tassel else None)
        if runes:
            at = lo + (hi + 6 - lo) * f / 9                   # the light's place along the blade, past its end for the rest
            for i in range(lo + 2, hi - 1, 3):
                x, y = b.axis(i)
                if abs(i - at) < 2.2:
                    full[y + dy, x + 1 + dx] = P["glint"]
                elif 0 < at - i < 6:
                    full[y + dy, x + 1 + dx] = P["arcane_hi"]
            for x, y in glow:
                i = ((x - b.hx - dx) - (y - b.hy - dy)) / 2
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if full[ny, nx] == P["arcane"] and (nx, ny) not in glow and abs(i - at) < 2.6:
                        full[ny, nx] = P["arcane_hi"]
            for start, x, y, way in MOTES[rank]:
                k = f - start
                if 0 <= k < 6:
                    mx, my = x + way * (0, 1, 1, 2, 2, 1)[k], y - k - (k > 2)
                    for ox, oy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)) if k == 1 else ((0, 0),):
                        if full[my + oy, mx + ox] == 0:
                            full[my + oy, mx + ox] = P["arcane_hi" if (ox, oy) == (0, 0) and k < 4 else "arcane" if k < 5 else "arcane_dk"]
        out.append(np.where((full != base) & (full > 0), full, 0).astype(np.uint8))
    return out


def glint_frames(rank):
    """Shine, sprite only (no shadow, no tassel): light catches the pommel and runs up the whole weapon, a broad band with a
    thin one after it. At the tip it breaks into a star, which dies in a small x."""
    lighter = {P[a]: P[b] for a, b in (("ice_deep", "ice_md"), ("ice_dk", "ice_lt"), ("ice_md", "glint"), ("ice_lt", "glint"),
               ("gold_dk", "gold_lt"), ("gold_md", "gold_hi"), ("gold_lt", "gold_hi"), ("gold_hi", "glint"),
               ("cloak_md", "cloak_lt"), ("cloak_lt", "ember_md"), ("ember_md", "ember_lt"), ("ember_lt", "glint"),
               ("oak_dk", "oak_md"), ("oak_md", "oak_lt"), ("oak_lt", "gold_hi"))}
    kind, level = RANKS[rank]
    base = sprite(rank, 2 if has_runes(kind, level) else 1, tassel=None)
    px = [(int(x), int(y)) for y, x in zip(*np.nonzero(base)) if base[y, x] in lighter]
    c = [x - y for x, y in px]                 # distance along the weapon
    lo, hi = min(c), max(c)
    steps = 10 if hi - lo > 60 else 9 if hi - lo > 40 else 8
    frames, durs = [], []
    for k in range(steps):
        f = base.copy()
        b0 = lo - 2 + (hi - 2 - lo) * k / (steps - 1)
        for (x, y), cc in zip(px, c):
            if b0 <= cc < b0 + 5 or b0 - 5 <= cc < b0 - 3:
                f[y, x] = lighter[f[y, x]]
        frames.append(f); durs.append(36)
    tx, ty = tip(rank)
    assert ty >= 4 and tx <= N - 4, (rank, tx, ty)
    cx, cy = tx + 1, ty - 1

    def flare(points, ms):
        f = base.copy()
        f[ty, tx] = P["glint"]
        for (dx, dy), colour in points.items():
            x, y = cx + dx, cy + dy
            if 0 <= x < N and 0 <= y < N and f[y, x] in (0, P["ink"]) or (dx, dy) == (0, 0):
                f[y, x] = P[colour]
        frames.append(f); durs.append(ms)
    cross = lambda n: {(d * a, d * b): "glint" if d < n or n < 3 else "ice_lt" for d in range(n + 1) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))}
    flare({**cross(3), **{(a, b): "ice_lt" for a in (-1, 1) for b in (-1, 1)}}, 70)
    flare(cross(2), 90)
    flare({(0, 0): "glint", **{(a, b): "ice_lt" for a in (-1, 1) for b in (-1, 1)}}, 90)
    flare({(0, 0): "ice_lt"}, 70)
    return frames, durs


def rgba(a, scale=1):
    im = np.zeros(a.shape + (4,), np.uint8)
    im[..., :3] = RGB[a]
    im[..., 3] = (a > 0) * 255
    if scale > 1:
        im = np.kron(im, np.ones((scale, scale, 1), np.uint8))
    return im


# ------------------------------------------------------------------ HUD icons (16x16, diagonal like the kit)
def diag_icon(hx, hy, n, profile, g, grip, grip_cols, pommel, guard_cols=("G", "g")):
    """Blade up-right from the crossing (hx, hy): row hy-i holds `profile` starting at x = hx+i.
    A two-pixel guard crosses it; the grip runs down-left to the pommel. All inside 1..14."""
    a = np.zeros((16, 16), np.uint8)

    def put(x, y, c):
        assert 1 <= x <= 14 and 1 <= y <= 14, (x, y)
        a[y, x] = P[KEY[c]]
    for i in range(1, n + 1):
        prof = profile if i < n else profile[:2]
        for j, c in enumerate(prof):
            put(hx + i + j, hy - i, c)
    put(hx + n + 1, hy - n - 1, "x")
    for k in range(-g, g + 1):
        put(hx + k, hy + k, guard_cols[0])
        put(hx + k + 1, hy + k, guard_cols[1])
    for t in range(1, grip + 1):
        for j, c in enumerate(grip_cols):
            put(hx - t + j, hy + t + 1, c)
    px, py = hx - grip, hy + grip + 2
    for j, c in enumerate(pommel):
        put(px - 1 + j, py, c)
    return a


def spear_icon():
    rows = ["................",
            "..............x.",
            ".............LS.",
            "............LLSD",
            "...........LLSD.",
            "............Gg..",
            "...........G....",
            "..........W.....",
            ".........W......",
            "........W.......",
            ".......W........",
            "......W.........",
            ".....W..........",
            "....W...........",
            "...W............",
            "................"]
    rows = [r[1:] + "." for r in rows]          # keep a column free on the right for the outline
    a = np.zeros((16, 16), np.uint8)
    stamp(a, rows, 0, 0)
    return a


def icon(kind):
    if kind == "dagger":
        a = diag_icon(6, 10, 5, "LLSD", 1, 1, "rr", "GG")
    elif kind == "sword":
        a = diag_icon(5, 10, 7, "LSD", 2, 2, "Rr", "GG")
    elif kind == "greatsword":
        a = diag_icon(4, 10, 7, "LLSD", 3, 2, "Rr", "EE")
    else:
        a = spear_icon()
    return outline(a)


ICONS = ("dagger", "sword", "spear", "greatsword")


# Wear on the icon: nicks in the edge, (x, y, side it opens to), and one scratch, for each weapon at 1 to 3. It stays the
# same weapon, only used. "Spent", when it can strike nothing more, also takes the light off the steel and the gold.
NICKS = {"dagger": (((12, 7, 1),), ((12, 7, 1), (10, 6, -1)), ((12, 7, 1), (10, 6, -1), (10, 9, 1))),
         "sword": (((11, 6, 1),), ((11, 6, 1), (11, 4, -1)), ((11, 6, 1), (11, 4, -1), (9, 8, 1))),
         "spear": (((13, 4, 1),), ((13, 4, 1), (11, 3, -1)), ((13, 4, 1), (11, 3, -1))),
         "greatsword": (((11, 6, 1),), ((11, 6, 1), (10, 4, -1)), ((11, 6, 1), (10, 4, -1), (9, 8, 1)))}
SCRATCH = {"dagger": (9, 8), "sword": (8, 8), "spear": (7, 9), "greatsword": (8, 7)}
DULL = {"glint": "ice_lt", "ice_lt": "ice_md", "ice_md": "ice_dk", "ice_dk": "ice_deep", "gold_hi": "gold_lt", "gold_lt": "gold_md",
        "gold_md": "gold_dk", "oak_lt": "oak_md", "ember_lt": "cloak_lt", "cloak_lt": "cloak_md", "cloak_md": "cloak_dk"}


def worn_icon(kind, level, spent=False):
    a = icon(kind)
    for x, y, side in NICKS[kind][level - 1]:
        assert a[y, x] and a[y, x + side] == P["ink"], (kind, x, y)
        a[y, x], a[y, x + side] = P["ink"], 0
    if level > 1:
        x, y = SCRATCH[kind]
        assert a[y, x] not in (0, P["ink"]), (kind, x, y)
        a[y, x] = P["oak_md" if kind == "spear" else "ice_dk"]
    if level > 2:                              # the point has lost its glint
        a[a == P["glint"]] = P["ice_md"]
    if spent:
        a = np.where(a > 0, np.array([P[DULL.get(n, n)] for n, _ in PALETTE])[a], 0).astype(np.uint8)
    return a


def strays(f, allow=("glint", "ember_lt", "ember_md", "violet_lt", "mist_lt", "arcane", "gold_hi", "gold_lt", "gold_md")):
    """Lone pixels whose colour none of their 8 neighbours share (deliberate highlights excepted)."""
    keep = {P[c] for c in allow} | {0, P["ink"]}
    pad = np.pad(f, 1)
    out = []
    for y, x in zip(*np.nonzero(f)):
        if f[y, x] in keep:
            continue
        nb = pad[y:y + 3, x:x + 3].flatten().tolist()
        nb.pop(4)
        if f[y, x] not in nb:
            out.append((int(x), int(y), PALETTE[f[y, x]][0]))
    return out


def check(rank):
    """Stray pixels on a card sprite (the sword's single crimson guard gem is the held design), plus places where
    the tassel touches the weapon with no ink line between (it is tied only at its top)."""
    kind, level = RANKS[rank]
    bad = []
    gem = None
    if kind == "sword":
        _, b = build(rank)
        dx, dy = placement(rank)
        gem = (b.hx + dx, b.hy + dy)
    for glow in (1, 2):
        bad += [s for s in strays(sprite(rank, glow)) if (s[0], s[1]) != gem]
        bad += [s for s in strays(sprite(rank, glow, tassel=None)) if (s[0], s[1]) != gem]
    if has_tassel(kind, level):
        _, b = build(rank)
        dx, dy = placement(rank)
        ex, ey = b.points["guard_end"]
        tas = np.zeros((N, N), bool)
        for r, row in enumerate(TASSEL):
            for c, ch in enumerate(row):
                if ch != "." and r >= 2:
                    tas[ey + 1 + r + dy, ex - 1 + c + dx] = True
        lay = weapon_layer(rank)
        body = (lay > 0) & ~tas
        near = np.zeros_like(tas)
        near[:, 1:] |= tas[:, :-1]; near[:, :-1] |= tas[:, 1:]; near[1:] |= tas[:-1]; near[:-1] |= tas[1:]
        tags = [(int(x), int(y), "tassel touches") for y, x in zip(*np.nonzero(near & body))
                if not (abs(x - (ex + dx)) <= 1 and y <= ey + dy + 3)]
        bad += tags
    return sorted(set(bad))
