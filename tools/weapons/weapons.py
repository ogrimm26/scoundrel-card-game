#!/usr/bin/env python3
"""The nine weapons (diamonds 2 to 10): their cards, what moves on them, and their icons for the dock.

Nine weapons, no two of one shape. The kind of each is the game's (fights, sounds and vibration go by it); within a kind the
higher rank is a finer weapon, and takes up more of its card:
   2 bone knife      a chipped iron blade in somebody's shin bone          dagger
   3 stiletto        a needle with a jade in its hilt, a ribbon in its ring
   4 falchion        an old militia blade, broad, nicked, honest           sword
   5 knight's sword  polished and fullered, gold and ruby, a sword knot
   6 rune sword      a leaf of dark steel, a crescent guard, runes alight in its fuller
   7 boar spear      a slim leaf over a gold bar and a ruby, a long oak shaft   spear
   8 partisan        a broad head between two horns, ebony and gold, a pennon under it
   9 flamberge       a blade like a flame, with a second small guard above the first       greatsword
  10 evensong        the deck's best: as broad as a door, bat's wings for a guard, runes and amethysts
The parts and the light are in forge.py. Card art is a 48x48 sprite, tip to the upper right; icons are 16x16, drawn by hand."""
import math
import sys
from functools import lru_cache

import numpy as np

sys.dont_write_bytecode = True
from forge import (CARD, LIGHTER, NAME, P, RAMP, ball, blade, cell, fullered, grain, ground, knots, lone, outline, plate,  # noqa: E402
                   point, ridged, ring, settle, strike, tube, wound)

N = 48
RANKS = {2: "dagger", 3: "dagger", 4: "sword", 5: "sword", 6: "sword", 7: "spear", 8: "spear", 9: "greatsword", 10: "greatsword"}
KINDS = ("dagger", "sword", "spear", "greatsword")


# ------------------------------------------------------------------ runes: small upright pictures, cut into the fuller
SMALL = ("#.#/##./#..", ".#./#.#/#.#", "##./.#./.##", "#.#/.##/.#.")
LARGE = ("#.#/##./#../#..", ".#./#.#/.#./#.#", "##./.#./.#./.##", "#.#/#.#/.#./.#.")


def carve(glyphs, first, step):
    """Glyph i has its middle first + i*step diagonal steps up the blade. {pixel: glyph}"""
    cut = {}
    for i, g in enumerate(glyphs):
        rows, k = g.split("/"), first + i * step
        for r, row in enumerate(rows):
            for c, ch in enumerate(row):
                if ch == "#":
                    cut[k + c - (len(row) - 1) // 2, -k + r - (len(rows) - 1) // 2] = i
    return cut


def beside(cut):
    return {(x + dx, y + dy): i for (x, y), i in cut.items() for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if (x + dx, y + dy) not in cut}


def alight(cut):
    """The fuller of an enchanted blade: runes cut into the dark of it, with light in them that stains the steel beside."""
    near = beside(cut)
    first = {}
    for (x, y), i in sorted(cut.items(), key=lambda q: (q[0][1], q[0][0])):
        first.setdefault(i, (x, y))

    def ends(u, v):
        q = cell(u, v)
        return ("arcane_hi" if q in first.values() else "arcane") if q in cut else "arcane_dk" if q in near else "ice_deep"
    return ends


# ------------------------------------------------------------------ the nine: parts from the top down, and what hangs on them
def bone_knife():
    edge = point(28, .8, (2, 4), (8, 5), (16, 6.4), (22, 5), (28, 2))
    sec, right = ground(edge, {9: 2, 10: 3, 11: 2, 18: 1, 19: 2}, {(3, -2), (4, -2), (8, -8), (9, -8)}, shade=6, sheen=(11, 15))
    return dict(tip=27, butt=-23, parts=[
        tube("hide", [(-1, -4.5, 2.2), (-1, 4.5, 2.2)], mid=2.2),
        blade(knots((2, 4), (15, 4), (19, 2.2), (25, 1), (27, 1), (28, 0)), right, 2, 28, sec),
        tube("hide", [(-5, 0, 3.4), (-10, 0, 3.2)], wound("hide", 4, 1)),
        ball("bone", -20, -3.6, 3.4, mid=2.2, gain=1.3), ball("bone", -20, 3.6, 3.4, mid=1.8, gain=1.3),
        tube("bone", [(-3, 0, 3), (-12, 0, 2.6), (-19, 0, 3)], mid=1.9, gain=1.5)])


def stiletto():
    side = point(38, .1, (3, 3), (5, 3), (6, 2), (38, 2))
    return dict(tip=38, butt=-26, cloth="ribbon", tie=(-24, 1), parts=[
        ball("jade", 0, 0, 2.4, sides=6, table=.4),
        ball("gold", 1, -9, 2.4), ball("gold", 1, 9, 2.4),
        tube("gold", [(0, -8, 1.4), (-.5, -3, 2), (0, 0, 3.6), (-.5, 3, 2), (0, 8, 1.4)], mid=2.6, gain=2),
        blade(side, side, 2, 38, ridged("steel", shade=6)),
        ball("gold", -16, 0, 2.2),
        tube("dusk", [(-2, 0, 2), (-8, 0, 2.7), (-15, 0, 1.8)], wound("dusk", 5, 1, wire="gold", groove=1.2)),
        ring("gold", -22, 0, 4.6, 1.9)])


def falchion():
    edge = point(48, 1.3, (3, 4), (13, 5), (27, 9), (35, 9), (41, 7), (48, 5))
    sec, right = ground(edge, {16: 2, 17: 2, 28: 2, 29: 3, 30: 2}, {(5, -2), (6, -2), (6, -3)}, fuller=(6, 31), sheen=(29, 41))
    return dict(tip=48, butt=-24, parts=[
        tube("iron", [(5, -11, 2.4), (0, -7, 1.8), (0, 7, 1.8), (-5, 11, 2.4)], mid=1.9, gain=2),
        blade(knots((3, 3), (27, 4), (33, 5), (38, 4), (47, 0), (48, 0)), right, 2, 48, sec),
        tube("hide", [(-2, 0, 2.6), (-16, 0, 2.6)], wound("hide", 4, -1)),
        ball("iron", -20, 0, 4.4, mid=1.8, gain=1.8, skin=lambda du, dv, n, w: "plum_md" if math.hypot(du, dv) < 1.1 else None)])


def knights_sword():
    side = point(54, .55, (3, 5), (40, 4), (54, 4))
    return dict(tip=54, butt=-24, cloth="knot", tie=(-1, 10), parts=[
        ball("ruby", 0, 0, 2.9, sides=6, table=.4),
        tube("gold", [(4, -15, 2.7), (0, -11, 2), (0, 0, 2.6), (0, 11, 2), (4, 15, 2.7)], mid=2.6, gain=2.2),
        blade(side, side, 2, 54, fullered("steel", 2, 1, until=37, bands=[(20, 9, 1), (45, 8, 1)])),
        tube("crimson", [(-2, 0, 2.6), (-8, 0, 3), (-13, 0, 2.2)], wound("crimson", 5, 1, wire="gold", groove=1.2)),
        ball("ruby", -19, 0, 2.2, sides=4, table=.3),
        ball("gold", -19, 0, 4.8, mid=2.6)])


def rune_sword():
    side = point(57, .65, (3, 6), (9, 5), (18, 5), (34, 8), (41, 8), (57, 8))
    cut = carve(SMALL, 6, 4)
    return dict(tip=57, butt=-23, cut=cut, gem=(0, 0, 3.4), parts=[
        ball("amethyst", 0, 0, 3.4, mid=2.4, sides=6, table=.45),
        tube("gold", [(11, -15, 1), (5, -14, 1.8), (1, -10, 2.4), (-1, 0, 2.8), (1, 10, 2.4), (5, 14, 1.8), (11, 15, 1)], mid=2.6, gain=2.2),
        blade(side, side, 2, 57, fullered("dark", 2, 3, until=42, bands=[(22, 8, 1), (47, 8, 1)], ends=alight(cut))),
        ball("amethyst", -20, 0, 2.6, mid=2.4, sides=6, table=.4),
        ball("gold", -19, 0, 4.4, mid=2.6),
        tube("dusk", [(-3, 0, 2.6), (-14, 0, 2.6)], wound("dusk", 5, 1, wire="gold", groove=1.2))])


def boar_spear():
    side = point(31, .4, (3, 2), (6, 4), (12, 6), (17, 6), (31, 6))
    return dict(tip=31, butt=-55, parts=[
        ball("ruby", 0, 0, 2.6, sides=6, table=.4),
        tube("gold", [(4, -11, 1.4), (0, -5, 2.2), (0, 0, 3.4), (0, 5, 2.2), (4, 11, 1.4)], mid=2.6, gain=2.2),
        blade(side, side, 2, 31, ridged("steel", shade=6, bands=[(18, 6, 1)])),
        tube("gold", [(-9, 0, 2.6), (0, 0, 3)], mid=2.7),
        tube("gold", [(-55, 0, 1), (-50, 0, 2.8), (-47, 0, 2.4)], mid=2.6),
        tube("oak", [(-48, 0, 2.1), (4, 0, 2.1)], grain("oak", [(-15, -14, "gold"), (-23, -21, "gold"), (-37, -35, "gold")],
                                                        (-34, -24, wound("crimson", 4, 1))))])


def partisan():
    side = point(37, .45, (4, 3), (8, 7), (13, 8.5), (37, 8.5))
    horn = [tube("steel", [(4, 3 * s, 2.2), (8, 10 * s, 2.3), (12, 14 * s, 1.9), (19, 15 * s, .9)], mid=2.1, gain=1.5) for s in (-1, 1)]
    return dict(tip=37, butt=-49, cloth="pennon", tie=(-8, 3), lash=(-8, -18), parts=[
        ball("gold", 0, 0, 3.8, mid=2.6),
        blade(side, side, 2, 37, ridged("steel", shade=5, bands=[(15, 6, 1), (27, 5, 1)])), *horn,
        tube("gold", [(-7, 0, 2.6), (3, 0, 3)], mid=2.7),
        ball("gold", -46, 0, 3.2, mid=2.6),
        tube("ebony", [(-46, 0, 2.2), (4, 0, 2.2)], grain("ebony", [(-21, -19, "gold"), (-30, -29, "gold"), (-38, -37, "gold")]))])


def flamberge():
    turn, base = 2 * math.pi / 15, point(62, .5, (2, 5), (13, 5), (16, 10), (30, 9), (62, 6))
    wave = lambda u: 1.45 * math.sin((u - 16) * turn) if 16 < u < 58 else 0

    def sec(u, v, dl, dr, w):
        low, m = -.9 if u < 18 else 0, v - wave(u)
        if not w.fine:
            return w.tone("steel", 0, -1 if v < 0 else 1, 2.1 + low / 2, 1.3)
        lean = math.cos((u - 16) * turn) if 16 < u < 58 else 0          # each wave turns its flank to the light and away again
        if dl < 2:
            return w.tone("steel", 0, -1, 2.35 + low + .7 * lean, 1.0)
        if dr < 3:
            return w.tone("steel", 0, 1, (2.4 if dr < 1 else 1.4) + low / 2 - .5 * lean, .9)
        if abs(m) < 2 and m > -1:                                       # the fuller waves with it: a dark line, a lit one
            return w.tone("steel", 0, 0, 0 if m < 1 else 3 + low, 1)
        return w.tone("steel", 0, -.6 if m < 0 else .8, (2.2 if m < 0 else 1.9) + low + .5 * lean, .9)
    return dict(tip=62, butt=-24, parts=[
        ball("gold", 0, 0, 3.6, mid=2.6),
        ball("iron", 5, -20, 3), ball("iron", 5, 20, 3),
        tube("iron", [(4, -18, 2), (0, -8, 2.4), (0, 8, 2.4), (4, 18, 2)], gain=2),
        plate("steel", [(12, 4), (13, 11), (19, 15), (18, 6)], bevel=1.5),
        blade(lambda u: base(u) - wave(u), lambda u: base(u) + wave(u), 14, 62, sec),
        tube("crimson", [(2, 0, 4.4), (13, 0, 4.4)], wound("crimson", 4, 1)),
        ball("iron", -19, 0, 4.2, mid=2.2, sides=8, table=.4),
        tube("bone", [(-2, 0, 2.8), (-9, 0, 3.2), (-15, 0, 2.6)],
             lambda u, v, n, w: w.tone("crimson" if (u + v) % 8 < 4 else "bone", 0, n[1], 2, 1.5))])


def evensong():
    side = point(63, .72, (3, 6), (8, 6), (10, 12), (15, 10), (44, 11), (63, 11))
    cut = carve(LARGE, 10, 5)
    bones = lambda s: [tube("gold", [(0, 4 * s, 2.8), (8, 10 * s, 2.1), (17, 14 * s, 1.5), (26, 15 * s, .8)], mid=2.7, gain=2),
                       tube("gold", [(9, 12 * s, .8), (15, 23 * s, .6)], mid=2.2, gain=1.6),
                       tube("gold", [(5, 9 * s, .8), (2, 22 * s, .6)], mid=2.2, gain=1.6)]
    skin = plate("crimson", [(-3, 2), (8, 9), (26, 15), (19, 16.5), (16, 18.5), (15, 23), (11.5, 18), (7, 17.5), (2, 22), (1.5, 15), (-3, 11)], bevel=1.4, mid=1.3, gain=1.2)
    return dict(tip=63, butt=-24, cut=cut, gem=(0, 0, 4.4), parts=[
        ball("amethyst", 0, 0, 4.4, mid=2.4, sides=8, table=.45),
        ball("gold", 0, 0, 6, mid=2.6),
        *bones(-1), *bones(1), skin,
        tube("gold", [(5, 0, 4.4), (15, 0, 1)], mid=2.4, gain=2),
        blade(side, side, 2, 63, fullered("steel", 3, 4, until=52, shade=12, bands=[(24, 10, 1), (54, 9, 1)], ends=alight(cut))),
        ball("amethyst", -20, 0, 2.6, mid=2.4, sides=6, table=.4),
        ball("gold", -19, 0, 4.4, mid=2.6),
        tube("dusk", [(-4, 0, 3), (-15, 0, 2.8)], wound("dusk", 5, 1, wire="gold", groove=1.2))])


FORGE = {2: bone_knife, 3: stiletto, 4: falchion, 5: knights_sword, 6: rune_sword, 7: boar_spear, 8: partisan, 9: flamberge, 10: evensong}
WEAPON = {rank: make() for rank, make in FORGE.items()}
has_runes = lambda rank: "cut" in WEAPON[rank]
has_cloth = lambda rank: "cloth" in WEAPON[rank]
ACCENTS = tuple(P[c] for c in ("glint", "arcane", "arcane_hi", "arcane_dk", "oak_md"))     # these may stand alone: glints, runes, rust


# ------------------------------------------------------------------ cloth: hangs from its tie, straight down whatever the weapon does
def ribbon(t):
    """Two silk tails through the ring, one longer than the other."""
    out = {}
    for tail, (x0, long, late) in enumerate(((1, 7, .9), (-1, 10, 0))):
        for r in range(long):
            x = x0 + round(.13 * r * math.sin(t - late - r * .4)) + (tail == 0 and r > 2)
            for c in (0, 1):
                if r < long - 1 or c != tail:                     # cut slantwise
                    out[x + c, r] = "cloak_md" if c else "ember_md" if math.cos(t - late - r * .5) > .2 else "cloak_lt"
    return out


def knot(t):
    """A sword knot: a gold cord and its slide, and a full crimson tassel that swings after them."""
    out = {(0, 0): "gold_md", (0, 1): "gold_lt", (0, 2): "gold_md"}
    a, b = round(.8 * math.sin(t)), round(1.7 * math.sin(t - .9))
    for c in range(-1, 2):
        out[c, 3] = ("gold_hi", "gold_lt", "gold_md")[c + 1]
        out[c, 4] = "cloak_md"
    for r in range(5, 10):
        for c in range(-1, 2 if r < 6 else 3):
            out[c + (0 if r < 6 else a if r < 8 else b), r] = ("ember_md", "cloak_lt", "cloak_lt" if r < 8 else "cloak_md", "cloak_dk")[c + 1]
    return out


def pennon(t):
    """A swallow-tailed pennon, tied along the shaft right under the head (lash: from where to where): a wave runs out along it, and it lifts and sinks with that."""
    out = {}
    for i in range(64):                                           # finer than the pixels, so that the wave leaves no gaps
        k = i / 4
        lift, up = k * .3 + min(1, k / 4) * 1.4 * math.sin(t - k * .6), math.cos(t - k * .6)
        for j in range(25):
            r = j / 4
            if k <= 9.5 + abs(r - 3) * 2.2:
                hem = r < 1 or r >= 5.25
                out[round(1 - r + k), round(r + lift)] = (("gold_hi" if up > .6 else "gold_lt" if up > -.3 else "gold_md") if hem
                                                         else "ember_md" if up > .3 else "cloak_lt" if up > -.45 else "cloak_md")
    return out


CLOTH = {"ribbon": ribbon, "knot": knot, "pennon": pennon}


def cloth(rank, t):
    """{pixel from the crossing: colour}"""
    x, y = cell(*WEAPON[rank]["tie"])
    return {(x + dx, y + 1 + dy): c for (dx, dy), c in CLOTH[WEAPON[rank]["cloth"]](t).items()}


# ------------------------------------------------------------------ the card
BIG, MID = 128, 64
TOP, BOTTOM = 1, 45


@lru_cache(None)
def body(rank):
    """The bare weapon on a wide canvas with its crossing at (MID, MID), and which part each pixel belongs to."""
    parts = WEAPON[rank]["parts"]
    places = [(x, y, x - y, x + y - 2 * MID) for y in range(BIG) for x in range(BIG)]
    a, who = strike(parts, places, (BIG, BIG), CARD)
    return settle(a, who, ACCENTS), who


@lru_cache(None)
def placement(rank):
    """Shift that puts the weapon in the middle of the 48px box, between rows TOP and BOTTOM; what hangs
    on it may reach two rows lower."""
    ys, xs = np.nonzero(body(rank)[0])
    low = max([int(ys.max())] + [MID + y - 2 for t in range(8) for _, y in (cloth(rank, t * math.pi / 4) if has_cloth(rank) else ())])
    w, h = xs.max() - xs.min() + 3, low - ys.min() + 3
    assert h <= BOTTOM - TOP + 2 and w <= N, (rank, w, h)
    return (N - w) // 2 + 1 - int(xs.min()), TOP + (BOTTOM - TOP + 1 - h) // 2 + 1 - int(ys.min())


def spot(rank, u, v):
    x, y = cell(u, v)
    dx, dy = placement(rank)
    return MID + x + dx, MID + y + dy


def sprite(rank, t=None):
    """The weapon as it hangs on its card, with its cloth at a moment t of its swing, or without it."""
    a = np.zeros((N, N), np.uint8)
    dx, dy = placement(rank)
    if t is not None and has_cloth(rank):
        for (x, y), c in cloth(rank, t).items():
            a[MID + y + dy, MID + x + dx] = P[c]
        a = outline(a)
    b = body(rank)[0]
    ys, xs = np.nonzero(b)
    own = np.zeros((N, N), np.uint8)
    own[ys + dy, xs + dx] = b[ys, xs]
    own = outline(own)
    return np.where(own > 0, own, a)


def presence(rank):
    """How much of its card the weapon takes up: how far it reaches across it, and then how many pixels it fills, cloth and all."""
    a = sprite(rank, 0)
    ys, xs = np.nonzero(sprite(rank))
    return int(xs.max() - xs.min() + ys.max() - ys.min()), int((a > 0).sum())


def tip(rank):
    return spot(rank, WEAPON[rank]["tip"], 0)


SHADOW_W = {2: 13, 3: 13, 4: 17, 5: 19, 6: 21, 7: 21, 8: 25, 9: 27, 10: 31}


def shadow(rank, up=0):
    """Its shadow on the floor under it: dark in the middle, a paler rim. The higher it hangs, the smaller. Under an enchanted
    blade the floor beside the shadow holds a little of its light."""
    s = np.zeros((N, N), np.uint8)
    w = SHADOW_W[rank] - 2 * up
    rows = [(44, w - 8, w - 14), (45, w, w - 6), (46, w - 4, w - 12)]
    if has_runes(rank):
        for y, ww in ((44, w), (45, w + 8), (46, w + 4)):
            s[y, 24 - ww // 2:24 - ww // 2 + ww] = P["arcane_dk"]
    for y, ww, core in rows:
        s[y, 24 - ww // 2:24 - ww // 2 + ww] = P["wall_md"]
        if core > 0:
            s[y, 24 - core // 2:24 - core // 2 + core] = P["wall_dk"]
    return s


def with_shadow(spr, rank, up=0):
    return np.where(spr > 0, spr, shadow(rank, up))


# The hover: how high it hangs (pixels) and for how long (ms), then again. Slow at both ends, like something that breathes.
# In the game the sprite moves by a CSS transform and the shadow is its own sheet, so the shine can play at any height.
FLOAT = [0, 1, 2, 3, 2, 1]
FLOAT_MS = [480, 170, 200, 560, 210, 180]


# ------------------------------------------------------------------ what moves on a hanging weapon
TRIM_FRAMES = 32                               # two hovers
SWING = 8                                      # frames of one swing of the cloth
MOTES = {6: ((6, 8, -3, -1), (19, 17, 4, 1)), 10: ((3, 9, -6, -1), (12, 19, 6, 1), (22, 13, -5, -1))}   # first frame, u/2, v, which way


def breathe(rank, a, f):
    """The runes light up one after another from the hilt to the tip, burn, and sink back; the gem in the hilt lights first."""
    dx, dy = placement(rank)
    cut, (gu, gv, gr) = WEAPON[rank]["cut"], WEAPON[rank]["gem"]
    at = f / TRIM_FRAMES * 10 - 1.5                              # which glyph the light has reached; -1 is the gem

    def heat(i):
        k = at - i
        return 2 if 0 <= k < .9 else 1 if .9 <= k < 2.4 else 0
    for (x, y), i in beside(cut).items():
        if a[MID + y + dy, MID + x + dx] == P["arcane_dk"] and heat(i) == 2:
            a[MID + y + dy, MID + x + dx] = P["arcane"]
    for (x, y), i in cut.items():
        if heat(i):
            a[MID + y + dy, MID + x + dx] = P["glint" if heat(i) == 2 else "arcane_hi"]
    if heat(-1) == 2:
        for y in range(BIG):
            for x in range(BIG):
                if math.hypot(x - y - gu, x + y - 2 * MID - gv) <= gr and a[y + dy if 0 <= y + dy < N else 0, x + dx if 0 <= x + dx < N else 0]:
                    n = NAME[a[y + dy, x + dx]]
                    if n in RAMP["amethyst"]:
                        a[y + dy, x + dx] = P[RAMP["amethyst"][min(4, RAMP["amethyst"].index(n) + (2 if n == "arcane_dk" else 1))]]
    for start, k, v, way in MOTES[rank]:                         # now and then a spark drifts off the blade
        j = f - start
        if 0 <= j < 9:
            x, y = spot(rank, 2 * k, v * 2)
            x, y = x + way * (0, 1, 1, 2, 2, 2, 1, 1, 0)[j], y - j
            for ox, oy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)) if j in (1, 2) else ((0, 0),):
                if 0 <= y + oy < N and 0 <= x + ox < N and a[y + oy, x + ox] == 0:
                    a[y + oy, x + ox] = P["arcane_hi" if (ox, oy) == (0, 0) and j < 6 else "arcane" if j < 7 else "arcane_dk"]


def trim_frames(rank):
    """Lies over the bare weapon, so that the shine can sweep the blade while the cloth swings on and the runes breathe."""
    if not has_cloth(rank) and not has_runes(rank):
        return []
    base, out = sprite(rank), []
    for f in range(TRIM_FRAMES):
        full = sprite(rank, 2 * math.pi * f / SWING) if has_cloth(rank) else base.copy()
        if has_runes(rank):
            breathe(rank, full, f)
        out.append(np.where((full != base) & (full > 0), full, 0).astype(np.uint8))
    return out


def edges(rank):
    """The blade's two real edges on the card: {pixel: u}, the one in the light and the one in the shade."""
    a, who = body(rank)
    steel = {i for i, part in enumerate(WEAPON[rank]["parts"]) if part.__qualname__.startswith("blade.")}
    on = np.isin(who, list(steel))
    lit, dim = {}, {}
    for y, x in zip(*np.nonzero(on)):
        if not on[y - 1, x] and a[y - 1, x] == 0 or not on[y, x - 1] and a[y, x - 1] == 0:
            lit[int(x), int(y)] = int(x - y)
        elif not on[y + 1, x] and a[y + 1, x] == 0 or not on[y, x + 1] and a[y, x + 1] == 0:
            dim[int(x), int(y)] = int(x - y)
    return lit, dim


SHINE_MS, STAR_MS = 36, (70, 90, 90, 70)
PAD = 4                                        # a shine's cell is this much larger on every side: the star needs the room


def glint_frames(rank):
    """The shine. Light wakes in the pommel, catches each fitting as it passes, and runs up the edge as a long bright line, with
    a broad bar across the blade under it, a thin one after that, and a cold echo on the far edge. At the tip it breaks into
    a star."""
    base = np.pad(sprite(rank), PAD)
    dx, dy = (d + PAD for d in placement(rank))
    lit, dim = edges(rank)
    ys, xs = np.nonzero(body(rank)[0])
    px = [(int(x), int(y), int(x - y)) for x, y in zip(xs, ys)]
    lo, hi = min(c for *_, c in px), WEAPON[rank]["tip"]
    steps = 8 if hi - lo < 60 else 9 if hi - lo < 80 else 10
    brighter = lambda c: P[LIGHTER.get(NAME[c], NAME[c])]
    frames, durs = [], []
    for k in range(steps):
        f = base.copy()
        at = lo + 2 + (hi + 8 - lo) * k / (steps - 1)
        for x, y, c in px:
            q, back = (y + dy, x + dx), at - c
            if (x, y) in lit and -2 <= back <= 18:
                f[q] = P["glint"]
            elif (x, y) in dim and 6 <= back <= 16:
                f[q] = P["ice_lt"]
            elif 0 <= back <= 7:
                f[q] = brighter(brighter(f[q]))
            elif 11 <= back <= 13:
                f[q] = brighter(f[q])
        frames.append(f)
        durs.append(SHINE_MS)
    tx, ty = (q + PAD for q in tip(rank))

    def flare(points, ms):
        f = base.copy()
        for (ox, oy), colour in points.items():
            if 0 <= ty + oy < f.shape[0] and 0 <= tx + ox < f.shape[1]:
                f[ty + oy, tx + ox] = P[colour]
        frames.append(f)
        durs.append(ms)
    arms = lambda n, faint: {(d * a, d * b): "ice_lt" if d > n - faint else "glint" for d in range(n + 1) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))}
    cross = lambda c: {(a, b): c for a in (-1, 1) for b in (-1, 1)}
    flare({**arms(4, 1), **cross("glint")}, STAR_MS[0])
    flare({**arms(3, 1), **cross("ice_lt")}, STAR_MS[1])
    flare({(0, 0): "glint", **cross("ice_lt")}, STAR_MS[2])
    flare({(0, 0): "glint"}, STAR_MS[3])
    return frames, durs


def check(rank):
    """Stray pixels: a colour that none of the eight neighbours shares, other than the marks that are meant to stand alone."""
    keep = ACCENTS + tuple(P[c] for c in ("ember_md", "ember_lt", "jade_lt", "gold_hi", "gold_lt", "gold_md", "cloak_md", "cloak_lt"))
    return [(rank, x, y, NAME[sprite(rank)[y, x]]) for x, y, _ in lone(sprite(rank), keep)]


# ------------------------------------------------------------------ icons for the dock: 16x16, each its own picture of its own weapon
KEY = {"L": "ice_lt", "S": "ice_md", "D": "ice_dk", "d": "ice_deep", "x": "glint", "I": "steel_lt", "i": "steel_md", "j": "steel_dk",
       "Y": "gold_hi", "G": "gold_lt", "g": "gold_md", "h": "gold_dk", "W": "oak_lt", "w": "oak_md", "o": "oak_dk",
       "B": "bone_lt", "b": "bone_md", "n": "bone_dk", "e": "ember_md", "E": "ember_lt", "R": "cloak_lt", "r": "cloak_md", "c": "cloak_dk",
       "H": "arcane_hi", "V": "arcane", "v": "arcane_dk", "J": "jade_lt", "q": "jade_md", "P": "violet_md", "p": "plum_lt"}
ICON = {
    2: ("..............",
        "...........I..",
        "..........Iii.",
        ".........Iiij.",
        "........IiiI..",
        ".......IiiI...",
        ".....w.iijI...",
        ".....WwiiI....",
        "......wwi.....",
        "....BowWw.....",
        "..BBbbo.w.....",
        "..Bbbb........",
        "...bBb........",
        "...nbn........"),
    3: (".............x",
        "............LS",
        "...........LS.",
        "..........LS..",
        ".........LS...",
        "........LS....",
        "....G..LS.....",
        "....gGLS......",
        ".....GJ.......",
        ".....PqG......",
        "..GG.p.gG.....",
        ".G..g...g.....",
        ".g..g.........",
        "..gg.........."),
    4: ("...........II.",
        ".........IIIi.",
        "........IIIiI.",
        ".......IIiiI..",
        "......IIiiiI..",
        "......IjiiI...",
        "..I..IjiiI....",
        "..i.IjiiI.....",
        "..iiIjiI......",
        "...jiii.......",
        "....wjii......",
        "...wo..iij....",
        ".Iio....jj....",
        ".ij..........."),
    5: ("............Lx",
        "...........LSS",
        "..........LdD.",
        ".........LdS..",
        "........LdS...",
        ".......LdS....",
        ".YG...LdS.....",
        ".GgG.LdS......",
        "...gGES.......",
        "....Eeg.......",
        "...Re.gGg.....",
        ".YGr...gGG....",
        ".Ggh....gg....",
        "..h..........."),
    6: ("............SL",
        "..........SSSS",
        ".........SvVD.",
        "........SvVvD.",
        "........SVvDD.",
        "...G...SvVD...",
        "..G...SvVvD...",
        "..G...SVvD....",
        "..Gg.SvVD.....",
        "...gGHvD..G...",
        "....VVg..Gg...",
        ".YGPvgGGGg....",
        ".HVg...gg.....",
        ".gVh.........."),
    7: (".............x",
        "...........LLS",
        "..........LLDS",
        "..........LDS.",
        "......G..LDS..",
        ".......GGDS...",
        ".......YeG....",
        ".......WgGG...",
        "......Ww..G...",
        ".....RR.......",
        "....Rr........",
        "...Ww.........",
        ".YGw..........",
        ".Gg..........."),
    8: (".............x",
        "...........LLS",
        ".......S..LLDD",
        ".......S.LLDD.",
        ".......SSLDD..",
        "........GDS...",
        ".......GgSSSS.",
        "......PgReeG..",
        ".....Pp.RReeRG",
        "....Pp..gRReG.",
        "...Pp....gGg..",
        "..Pp..........",
        ".YG...........",
        ".Gg..........."),
    9: ("..........LLLx",
        ".........LSdS.",
        ".........LdSD.",
        ".......LLSdS..",
        "......LSdSD...",
        "......LdSD....",
        ".II.LLSdS.....",
        ".jiLRdSD......",
        "...iRr........",
        "...YGr........",
        "..eYgii.......",
        ".BRb..iI......",
        "IIbe...ii.....",
        "ijR..........."),
    10: ("..........LLLx",
         ".........LLSLL",
         "........LLvVSD",
         ".......LLvVvSD",
         "......LLvVvSD.",
         ".GRG.LLvVvSD..",
         ".GRrGLSVvSD...",
         "..GrGGSvSD....",
         "...grYYSD..GG.",
         "..GgGHVgGGGR..",
         "....GVVgrrG...",
         ".YGp.hgrrRG...",
         ".HVg...gGg....",
         ".gVh..........")}


def icon(rank):
    a = np.zeros((16, 16), np.uint8)
    for y, row in enumerate(ICON[rank], 1):
        for x, ch in enumerate(row, 1):
            if ch != ".":
                a[y, x] = P[KEY[ch]]
    return outline(a)


def put_away(a):
    """The dark shape of it in its sheath."""
    return np.where(a == P["ink"], P["ink"], np.where(a > 0, P["violet_dk"], 0)).astype(np.uint8)


# Wear on the icon, for each weapon at 1 to 3: nicks in the edge and then a scratch. It stays the same weapon, only used.
# "Spent", when it can strike nothing more, also takes the light off the steel, the gold and the runes.
STEEL = {P[c] for c in RAMP["steel"] + ["steel_lt", "steel_md", "steel_dk"]}
DULL = {"glint": "ice_lt", "ice_lt": "ice_md", "ice_md": "ice_dk", "ice_dk": "ice_deep", "steel_lt": "steel_md", "steel_md": "steel_dk",
        "gold_hi": "gold_lt", "gold_lt": "gold_md", "gold_md": "gold_dk", "oak_lt": "oak_md", "ember_lt": "cloak_lt", "ember_md": "cloak_md",
        "cloak_lt": "cloak_md", "cloak_md": "cloak_dk", "bone_lt": "bone_md", "bone_md": "bone_dk",
        "jade_lt": "jade_md", "jade_md": "jade_dk", "arcane_hi": "arcane", "arcane": "arcane_dk"}


def edge_rows(a):
    """[(row, first, last)] of the blade in an icon, from the tip down: the run of steel in the upper right of each row."""
    out = []
    for y in range(3, 10):
        xs = [x for x in range(15, 15 - y - 3, -1) if a[y, x] not in (0, P["ink"])]
        if xs and a[y, xs[0]] in STEEL:
            x0 = xs[0]
            while a[y, x0 - 1] not in (0, P["ink"]):
                x0 -= 1
            out.append((y, x0, xs[0]))
    return out


def worn_icon(rank, level, spent=False):
    a = icon(rank)
    rows = edge_rows(a)
    for k, side in ((3, 1), (1, -1), (5, 1))[:level]:
        y, x0, x1 = rows[k % len(rows)]              # a spear's head is short
        x = x1 if side > 0 else x0
        if x1 - x0 < 2:                        # a needle is dented, not notched
            a[y, x] = P[DULL[NAME[a[y, x]]]] if NAME[a[y, x]] in DULL else a[y, x]
        else:
            assert a[y, x + side] == P["ink"], (rank, x, y)
            a[y, x], a[y, x + side] = P["ink"], 0
    if level > 1:
        y, x0, x1 = rows[4 % len(rows)]
        x = (x0 + x1) // 2
        a[y, x] = P[DULL.get(NAME[a[y, x]], NAME[a[y, x]])]
    if level > 2:                              # the point has lost its glint
        a[a == P["glint"]] = P["ice_md"]
    if spent:
        a = np.where(a > 0, np.array([P[DULL.get(n, n)] for n in NAME])[a], 0).astype(np.uint8)
    return a
