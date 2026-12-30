"""4: The Bone Chapel. Late light comes through a tall window and lies in coloured panes on the pews and the floor."""
import numpy as np
from scenekit import *
from stage import *
from masonry import Paint, noise
from kit import *

STAND = [  # 17 x 30 iron candle stand; its three candles are put on it. h lit edge, s iron, k dark
    "hss...hss...hss..",
    ".hk...hss...kh...",
    ".hs....hk...sh...",
    "..hs...hk..sh....",
    "...hhs.hk.shh....",
    ".....hhhksh......",
    "......hhsk.......",
    ".......hk........",
    ".......hk........",
    "......hhsk.......",
    ".......hk........",
    ".......hk........",
]


def chapel():
    st = Stage(*fmt((240, 72), (120, 58)))
    x1, y0, y1 = fmt((108, -74, 98), (60, -52, 132))
    st.plane("side", 0, -x1, lambda x, y, z: z < 101)
    st.plane("side", 0, x1, lambda x, y, z: z < 101)
    st.plane("floor", 1, y1, lambda x, y, z: z < 101)
    st.plane("vault", 1, y0, lambda x, y, z: z < 101)
    # the window: two lights under one arch, with a rose over them
    hw, spring, r, sill = fmt((33, 0, 38, 50), (31, 2, 35, 48))
    hole = hole2d(0, hw, spring, r, sill)
    top = spring - apex(hw, r)
    st.add("back", pierced(-x1 - 4, x1 + 4, y0 - 4, y1 + 2, 100, 112, hole))
    area = (-hw - 14, hw + 14, top - 14, sill + 1)
    st.add("ring", band(hole, 0, 5, 96, 101, area))
    st.add("hood", moulding(hole, 7.5, 2.2, 5.5, 100, area))
    st.add("sill", box(-hw - 9, hw + 9, sill, sill + 6, 93, 101))
    roc = top + 17.5
    rr = 13
    lw = hw / 2 - 1.2
    lights = [hole2d(s * hw / 2, lw, spring + 12, lw * 1.3, sill) for s in (-1, 1)]
    rose = lambda x, y: np.sqrt(x ** 2 + (y - roc) ** 2) - rr
    def opened(x, y):
        a, b, c = lights[0](x, y), lights[1](x, y), rose(x, y)
        between = np.maximum(np.maximum(np.maximum(2.2 - a, 2.2 - b), 2.2 - c), hole(x, y) + 1.4)   # the odd corners round them are glazed as well
        return np.minimum(np.minimum(np.minimum(a, b), c), between)
    frame, fb = box(-hw - 1, hw + 1, top - 1, sill + 1, 104, 107)
    st.add("tracery", ((lambda x, y, z: np.maximum(frame(x, y, z), -opened(x, y))), fb))
    st.plane("glass", 2, 107.2)
    # piers on the side walls that carry the vault
    cap = fmt(-28, -16)
    zs = fmt((93, 66, 44), (92, 52))
    for i, z in enumerate(zs):
        for s in (-1, 1):
            cx = s * (x1 - 1.5)
            prof = [(cap - 6, 7), (cap - 3, 7), (cap - 2.9, 5.8), (cap, 4.6), (cap + .1, 5.6), (cap + 2, 5.6), (cap + 2.1, 4.2), (y1 - 10, 4.2), (y1 - 9.9, 5.8), (y1 - 5, 6.4), (y1 - 4.9, 7.4), (y1, 7.4)]
            st.add(f"pier{i}", turned(cx, z, prof))
        w = x1 - 7
        st.add(f"rib{i}", band(hole2d(0, w, cap - 6, w * 1.22, y1), 0, 6, z - 3.5, z + 3.5, (-x1, x1, cap - 100, cap - 6)))
    # pews, one behind the other on both sides of the aisle
    yf = y1
    pews = fmt((92, 84, 75, 65, 54), (93, 86, 78, 69))
    aisle = fmt(20, 13)
    for i, z in enumerate(pews):
        for s in (-1, 1):
            a, b = s * aisle, s * (x1 - fmt(16, 9))
            st.add("pew", box(a, b, yf - 17, yf - 1, z, z + 1.6))
            st.add("rail", box(a - s, b, yf - 19, yf - 16.4, z - 0.8, z + 2.4))
            st.add("seat", box(a, b, yf - 8, yf - 6, z - 5, z + 1))
            st.add("end", box(a - s * 1.6, a, yf - 18, yf, z - 5.4, z + 2.2))
    stands = [(s * (x1 - fmt(30, 15)), fmt(-8, 9), fmt(82, 80)) for s in (-1, 1)]
    for t in stands:
        st.add("stand", rod((t[0], t[1] + 4, t[2]), (t[0], y1, t[2]), 0.9))
        st.add("stand", box(t[0] - 5.5, t[0] + 5.5, t[1] + 2.4, t[1] + 4, t[2] - 1, t[2] + 1), seen=False)

    X, Y, Z = st.P
    pt = Paint(st)
    side, back, floor = st.mask("side"), st.mask("back"), st.mask("floor")
    ws = pt.lay(side, Z + 200 * (X > 0), Y, 111, 2.9, 0.6, (8, 11), (13, 24))
    wb = pt.lay(back, X, Y, 112, 2.9, 0.7, (7, 10), (12, 20))
    wf = pt.lay(floor, X, Z, 113, 2.8, 0.5, (8, 12), (14, 22))
    pt.lay(st.mask("vault"), X, Z, 114, 2.0, 0.5, (12, 18), (20, 30))
    around = lambda n: np.where(Y < spring, np.floor((np.arctan2(Y - spring, X) + np.pi) / (np.pi / n)), 60 + np.floor((Y - spring) / 9) * 2 + (X > 0))
    pt.pieces(st.mask("ring"), around(11), 115, 3.4, 0.4)
    pt.pieces(st.mask("hood"), around(5), 116, 3.2, 0.2, flat=False)
    pt.pieces(st.mask("sill"), np.floor((X + 200) / 14) + 100 * (np.abs(st.N[1]) > 0.5), 117, 3.6, 0.3)
    pt.pieces(st.mask("tracery"), 0 * X + 1, 118, 2.0, 0, flat=False)
    for i in range(len(zs)):
        pt.pieces(st.mask(f"pier{i}"), np.where(Y < cap + .1, 0, np.where(Y < cap + 2.1, 1, np.where(Y > y1 - 10, 2, 3 + np.floor((Y - cap) / 16)))) + 100 * (X > 0), 120 + i, 3.4, 0.2, flat=False)
        pt.pieces(st.mask(f"rib{i}"), np.floor(np.arctan2(Y - cap + 6, X) / 0.16) + 200 * (np.abs(st.N[2]) < 0.6), 130 + i, 3.0, 0.4)
    wood = st.mask("pew", "rail", "seat", "end")
    pt.pieces(st.mask("pew"), np.floor((np.abs(X) - aisle) / 27) + 100 * np.floor(Z / 3) + 20 * (X > 0), 141, 2.9, 0.3)
    pt.pieces(st.mask("rail", "end"), np.floor(Z / 3) + 100 * (X > 0) + 1000 * (np.abs(st.N[1]) > 0.5) + 5000 * st.mask("end"), 142, 3.8, 0.1, flat=False)
    pt.pieces(st.mask("seat"), np.floor(Z / 3) + 100 * (np.abs(st.N[1]) > 0.5), 143, 3.1, 0.1)
    pt.joints()
    for m, w, sd in ((side, ws, 151), (back, wb, 152), (floor, wf, 153)):
        pt.wear(m, w, sd)
    pt.streaks(side | back, 154, 0.04)
    pt.cracks(side | back, fmt(12, 6), 10, fmt((30, 450, 14, 160), (24, 216, 28, 76)))
    for x, y, n, dx in fmt(((141, 24, 12, 1), (339, 24, 12, -1)), ((66, 30, 10, 1), (174, 30, 10, -1))):
        pt.web(x, y, n, dx, 1)
    iron = st.mask("stand")
    pt.own[iron] = IDX["dusk"]

    # ---- glass ----
    glass = st.mask("glass")
    xs, ys = st.xs, st.ys
    gx, gy = st.project(0, roc, 107.2)
    wcx, k = st.cx, st.D / 107.2
    gu = np.floor((xs - wcx + 200) / 8).astype(int)
    gv = np.floor((ys + (xs - wcx) * 0.6) / 8).astype(int)
    gw = np.floor((ys - (xs - wcx) * 0.6) / 8).astype(int)
    lead = outline_by_id(np.where(glass, gv * 1000 + gw, -1)) & glass
    hue, other = hash2(gv, gw, 11), hash2(gv * 7, gw, 12)
    col = np.where(hue < 0.42, IDX["face"], np.where(hue < 0.66, IDX["plum"], np.where(hue < 0.85, IDX["blood"], IDX["stone"])))
    col = np.where(other > 0.86, IDX["crim"], col)
    # the rose: eight petals round a small skull
    ang, d = np.arctan2(ys - gy, xs - gx), np.sqrt((xs - gx) ** 2 + (ys - gy) ** 2)
    inrose = glass & (d < rr * k + 1)
    petal = np.floor((ang + np.pi) / (np.pi / 6)).astype(int)
    col = np.where(inrose, np.where(petal % 2 == 0, IDX["blood"], IDX["plum"]), col)
    odd = glass & ~inrose & (np.minimum(lights[0](X, Y), lights[1](X, Y)) > 1)
    col = np.where(odd, IDX["shade"], col)
    lead = np.where(odd, False, lead)
    rl = inrose & (outline_by_id(np.where(inrose, petal, -1)))
    lead = np.where(inrose, rl, lead)
    pt.own = np.where(glass, np.where(lead, IDX["ink"], col), pt.own)
    marks = {"glass": glass & ~lead & ~inrose, "panes": (gu, gv, gw)}

    pt.protect |= glass
    kx, ky = st.project(0, top - 2, 95)
    pt.put(SKULL11, int(kx) - 5, int(ky) - 7, PALE_KEY, 94, LEAN)
    # a skull on the end of each pew, over the aisle
    for z in pews:
        for s in (-1, 1):
            x, y = st.project(s * (aisle - 0.8), yf - 19, z - 1.6)
            if 0 < x < W and y < H - 8:
                pt.put(SKULL7, int(round(x)) - 3, int(round(y)) - 6, BONE_KEY, z - 2, LEAN)
    flames = []
    for i, t in enumerate(stands):
        x, y = (int(round(v)) for v in st.project(*t))
        pt.put(STAND, x - 7, y + 3, {"h": "lav", "s": "dusk", "k": "face"}, t[2], {"h": (0, -0.8)})
        for dx, n in ((-6, 7), (0, 9), (6, 6)):
            pt.put(["www", "tbr"] + ["lbr"] * (n - 2), x + dx - 1, y + 3 - n, {"w": "bone", "t": "bone_d", "l": "bone_d", "b": "bone_d", "r": "ash"}, t[2], {"l": (-0.6, 0), "r": (0.6, 0)})
            flames.append(wick(x + dx, y + 3 - n, i + 1))
    hollow = st.hollow(planes=((0, -x1), (0, x1), (1, y1), (1, y0)))
    pt.ambient(0.5, hollow, near=0.3)
    for i, t in enumerate(stands):
        pt.lamp((t[0] * 0.96, t[1] - 9, t[2] - 4), 6.0, fmt(74, 62), i + 1, hollow, curve=1.6, jitter=0.2)
    # what the window gives: a glow round its stone, and the sun, which comes down through it in one slant beam
    pt.lamp((0, spring + 6, 95), 4.4, 58, 5, hollow, wrap=0.55, skip=("tracery",), only=st.mask("back", "ring", "hood", "sill"), curve=1.0)
    pt.lamp((0, spring + 10, 130), 5.0, 80, 5, None, wrap=0.6, skip=("tracery", "glass"), only=st.mask("ring", "back") & (Z > 96.5), curve=0.8)
    way = fmt((-0.5, 2.5, -1.0), (-0.12, 4.9, -1.0))      # upright it falls straight down the aisle, where the strip between the cards shows it
    sun(pt, st, opened, way, wood | floor | side | st.mask(*[f"pier{i}" for i in range(len(zs))], "stand"), hollow)
    pt.level[glass] = np.where(lead, 1, 3.4 + other * 2.6)[glass]
    pt.level[odd] = 1.6
    pt.owner[glass] = 5
    beams(pt, st, opened, way)
    pt.sink()
    pt.dim_top()
    return pt, st, flames, marks


def sun(pt, st, opened, way, onto, hollow):
    """Sunlight through the panes. way: where it goes, per unit of depth towards the eye. A point is lit if the line back to the window
    meets glass; there it takes the colour of that pane: the warm ones shine, the red ones lie as wine on the stone."""
    P, N = st.P, st.N
    k = (P[2] - 106)                                   # depth from the window, less than nothing on this side
    gx, gy = P[0] - way[0] * (-k), P[1] - way[1] * (-k)
    hit = onto & (opened(gx, gy) < 0) & (k < 0)
    d = np.array([-way[0], -way[1], -way[2]], np.float32)
    d /= np.sqrt((d ** 2).sum())
    ndl = np.clip(sum(N[i] * d[i] for i in range(3)), 0, 1)
    # everything between the point and the window that stands in the light
    see = st.lit((0, 0, 0), skip=("tracery", "glass", "back", "ring", "hood", "sill"), sun=d * 200)
    f = 6
    a, b = np.floor((gy + gx * 0.6) / f).astype(int), np.floor((gy - gx * 0.6) / f).astype(int)
    edge = np.minimum((gy + gx * 0.6) / f % 1, (gy - gx * 0.6) / f % 1)
    pane = hash2(a, b, 77)
    on = hit & see & (ndl > 0.12)
    e = np.where(on, (2.6 + 1.6 * ndl) * np.where(edge < 0.16, 0.45, 1) * np.where(pane > 0.62, 0.7, 1), 0)
    pt.level += e
    pt.owner = np.where(on & (e > pt.best), 5, pt.owner)
    pt.best = np.maximum(pt.best, e)
    red = on & (pane > 0.62) & (edge >= 0.16) & (pt.own < 0) & ~pt.joint
    pt.own = np.where(red, IDX["wine"], pt.own)


def beams(pt, st, opened, way):
    """The light on its way down, seen from the side: the more of it a line of sight crosses, the paler what lies behind. In whole steps."""
    air = np.zeros((H, W))
    for z in np.linspace(105.5, 40, 66):
        k = 106 - z
        seen = z < st.Z
        air += seen & (opened(st.dx * z - way[0] * k, st.dy * z - way[1] * k) < 0)
    n = np.clip(np.floor(air * 0.20), 0, 2)
    st.beam = n
    pt.tone = np.where((n > 0) & (pt.own < 0), np.maximum(pt.tone, 1 + n * 0.5), pt.tone)
    pt.owner = np.where((n > 0) & (pt.level < 2.2), 5, pt.owner)
    pt.level = np.where(st.mask("glass"), pt.level, pt.level + n * 0.9)
