"""5: The Tyrant's Throne. It stands on its dais against a round window as red as a blood moon, a crown of blades behind it."""
import numpy as np
from scenekit import *
from stage import *
from masonry import Paint, noise
from kit import *

SKULL17 = [  # the great skull over the throne, 17 x 15, with two of its horns. k: its sockets, which scene-life.js lights
    "h...............h",
    "hh...ttttttt...hh",
    ".hh.tbbbbbbbt.hh.",
    "..htbbbbbbbbbth..",
    "...lbbbbbbbbbr...",
    "..lbbbbbbbbbbbr..",
    "..lbkkkbbbkkkbr..",
    "..lkkkkkbkkkkkr..",
    "..lkkkkkbkkkkkr..",
    "..sbkkkbbbkkkbs..",
    "...sbbbbnbbbbs...",
    "....sbbnnnbbs....",
    ".....bbbbbbb.....",
    ".....bnbnbnb.....",
    "......u.u.u......",
]
SKULL17_KEY = {"t": "bone", "l": "bone_d", "r": "bone_d", "b": "bone_d", "s": "ash", "u": "ash", "k": "void", "n": "ink", "h": "ash"}
BOWL = ["tttttttttttttt", "kbbbbbbbbbbbbk", ".lbbkbbbbkbbr.", "..lbbbbbbbbr..", "...klbbbbrk...", ".....kbbk....."]
BOWL_KEY = {"t": "lav", "b": "face", "l": "dusk", "r": "dusk", "k": "ink"}


def throne():
    st = Stage(*fmt((240, 76), (120, 58)))
    x1, y0, y1 = fmt((104, -78, 96), (60, -52, 132))
    st.plane("side", 0, -x1, lambda x, y, z: z < 101)
    st.plane("side", 0, x1, lambda x, y, z: z < 101)
    st.plane("floor", 1, y1, lambda x, y, z: z < 101)
    st.plane("vault", 1, y0, lambda x, y, z: z < 101)
    # the round window
    wy, wr = fmt((-30, 34), (-5, 40))
    disc = lambda x, y: np.sqrt(x ** 2 + (y - wy) ** 2) - wr
    st.add("back", pierced(-x1 - 4, x1 + 4, y0 - 4, y1 + 2, 100, 110, disc))
    st.add("ring", band(disc, 0, 4.5, 97, 101, (-wr - 6, wr + 6, wy - wr - 6, wy + wr + 6)))
    st.plane("moon", 2, 106)
    # the dais: broad steps with a carpet up the middle
    top = fmt(26, 34)
    n = fmt(6, 9)
    zf = lambda i: 97 - (n - i) * fmt(5.2, 2.4) - fmt(12, 9)
    half = lambda i: fmt(66, 47) - (n - i) * fmt(-2.5, -1.0)
    for i in range(n):
        yy = y1 - (y1 - top) * (i + 1) / n
        st.add("steps", box(-half(i), half(i), yy, y1 + 1, zf(i), 101))
        st.add("carpet", box(-10.5, 10.5, yy - 0.5, y1 + 1, zf(i) - 0.6, 101))
    # the throne
    tz = 92
    hb = fmt(15, 13.5)
    bt = fmt(-24, -9)                              # where the back's shoulders are
    back = hole2d(0, hb, bt, hb * 1.12, top - 1)
    st.add("tback", ((lambda x, y, z: np.maximum(back(x, y), np.abs(z - tz) - 2.4)), (-hb, hb, bt - hb * 1.2, top, tz - 2.4, tz + 2.4)))
    st.add("tframe", band(lambda x, y: back(x, y) + 3.2, 0, 3.4, tz - 4.4, tz + 1, (-hb - 1, hb + 1, bt - hb * 1.3, top)))
    st.add("seat", box(-hb - 3, hb + 3, top - 9, top - 4, tz - 15, tz, 0.8))
    for s in (-1, 1):
        st.add("arm", rod((s * (hb + 2.5), top - 17, tz - 14), (s * (hb + 2.5), top - 17, tz), 2.1))
        st.add("arm", rod((s * (hb + 2.5), top - 17, tz - 13), (s * (hb + 2.5), top - 1, tz - 13), 1.8))
        st.add("knob", ball(s * (hb + 2.5), top - 18.5, tz - 15.5, 3.4))
    # blades set in a fan behind it
    m = 9
    for k in range(m):
        a = np.pi * (0.04 + 0.92 * k / (m - 1))
        r = fmt(50, 39) + (4 if k % 2 == 0 else -4)
        c = (0, fmt(-14, 4), tz + 3.6)
        tip = (c[0] - np.cos(a) * r, c[1] - np.sin(a) * r)
        st.add("blade", blade(c, tip, tz + 3.6, 1.5))
    # braziers beside it
    braz = [(s * fmt(56, 42), fmt(-22, 0), fmt(84, 86)) for s in (-1, 1)]
    for b in braz:
        st.add("bowl", ball(b[0], b[1] + 6, b[2], 6.5, 1, 0.55, 1), seen=False)
        st.add("post", rod((b[0], b[1] + 8, b[2]), (b[0], y1, b[2]), 1.2))
    # columns, and between them the banners
    cap = fmt(-34, -20)
    for i, z in enumerate(fmt((94, 60), (95, 58))):
        for s in (-1, 1):
            prof = [(cap - 6, 6.6), (cap - 3, 6.6), (cap - 2.9, 5.4), (cap, 4.4), (cap + .1, 5.4), (cap + 2, 5.4), (cap + 2.1, 4), (y1 - 10, 4), (y1 - 9.9, 5.4), (y1 - 5, 6), (y1 - 4.9, 7), (y1, 7)]
            st.add(f"pier{i}", turned(s * (x1 - 2), z, prof))
        w = x1 - 7
        st.add(f"rib{i}", band(hole2d(0, w, cap - 6, w * 1.2, y1), 0, 6, z - 3.5, z + 3.5, (-x1, x1, cap - 100, cap - 6)))
    bz, by_ = fmt((66, 87), (66, 85)), fmt((-38, 30), (-27, 46))
    for s in (-1, 1):
        st.add("banner", box(s * (x1 - 1.6), s * x1, by_[0], by_[1] + 4, *bz))
        st.add("pole", rod((s * (x1 - 2.4), by_[0], bz[0] - 2), (s * (x1 - 2.4), by_[0], bz[1] + 2), 0.8))

    X, Y, Z = st.P
    pt = Paint(st)
    side, wall, floor = st.mask("side"), st.mask("back"), st.mask("floor")
    ws = pt.lay(side, Z + 200 * (X > 0), Y, 211, 2.8, 0.6, (8, 11), (13, 24))
    wb = pt.lay(wall, X, Y, 212, 2.8, 0.6, (7, 10), (12, 20))
    wf = pt.lay(floor, X, Z, 213, 2.7, 0.5, (8, 12), (14, 24))
    pt.lay(st.mask("vault"), X, Z, 214, 1.9, 0.4, (12, 18), (20, 30))
    pt.pieces(st.mask("ring"), np.floor((np.arctan2(Y - wy, X) + np.pi) / (np.pi / 9)), 215, 3.3, 0.4)
    step_i = np.zeros((H, W))
    for i in range(n):
        yy = y1 - (y1 - top) * (i + 1) / n
        step_i = np.where(Y >= yy - 1 - 0.01, np.maximum(step_i, n - i), step_i)
    up = np.abs(st.N[1]) > 0.5
    pt.pieces(st.mask("steps"), np.floor((X + 300) / fmt(27, 21) + (step_i % 3) * 0.37) + 60 * step_i + 5000 * up, 216, 3.1, 0.4)
    for i in range(2):
        pt.pieces(st.mask(f"pier{i}"), np.where(Y < cap + .1, 0, np.where(Y < cap + 2.1, 1, np.where(Y > y1 - 10, 2, 3 + np.floor((Y - cap) / 16)))) + 100 * (X > 0), 220 + i, 3.3, 0.2, flat=False)
        pt.pieces(st.mask(f"rib{i}"), np.floor(np.arctan2(Y - cap + 6, X) / 0.16) + 200 * (np.abs(st.N[2]) < 0.6), 230 + i, 2.9, 0.4)
    pt.joints()
    for m_, w, sd in ((side, ws, 251), (wall, wb, 252), (floor, wf, 253)):
        pt.wear(m_, w, sd)
    pt.streaks(side | wall, 254, 0.03)
    pt.cracks(side | wall | st.mask("steps"), fmt(16, 9), 9, fmt((30, 450, 14, 216), (24, 216, 28, 214)))

    # ---- cloth, bone and steel ----
    carpet = st.mask("carpet")
    pt.own[carpet] = IDX["blood"]
    pt.own[carpet & (np.abs(np.abs(X) - 8.6) < 0.8)] = IDX["gold"]
    pt.own[carpet & (np.abs(X) > 9.6)] = IDX["wine"]
    ban = st.mask("banner")
    u, v = (Z - bz[0]) / (bz[1] - bz[0]), (Y - by_[0]) / (by_[1] - by_[0])
    u = np.where(X < 0, u, 1 - u)
    tail = 1 - 0.10 * np.abs(((u * 3) % 1) - 0.5) * 2 - 0.04 * hash2(np.floor(u * 9), 0 * u, 5)
    gone = ban & (v > tail)
    fold = np.sin(u * np.pi * 5 + v * 1.6)
    pt.own[ban] = IDX["wine"]
    pt.own[ban & ((u < 0.09) | (u > 0.91))] = IDX["blood"]
    pt.own[ban & (np.abs(v - 0.08) < 0.018)] = IDX["gold"]
    pt.ex = np.where(ban, fold * 0.9, pt.ex)
    eu, ev = np.floor((u - 0.5) * 17 + 5.5).astype(int), np.floor((v - 0.40) * 34 + 5.5).astype(int)
    ok = ban & (eu >= 0) & (eu < 11) & (ev >= 0) & (ev < 11)
    emb = np.array([[c not in ".k" for c in r] for r in SKULL11])
    pt.own[ok & emb[np.clip(ev, 0, 10), np.clip(eu, 0, 10)]] = IDX["gold"]
    pt.own[gone] = IDX["void"]
    st.what[gone] = 0
    pt.own[st.mask("tframe", "arm")] = IDX["ash"]
    bones = st.mask("tframe") & (np.floor(np.where(Y < bt, np.arctan2(Y - bt, X) * 16, Y) / 1.05).astype(int) % 7 == 0)   # long bones, end to end
    pt.own[bones] = IDX["ink"]
    pt.own[st.mask("knob")] = IDX["bone_d"]
    seatm, tb = st.mask("seat"), st.mask("tback")
    pt.own[seatm] = np.where(np.floor(X[seatm] / 1.1).astype(int) % 5 == 0, IDX["ink"], IDX["ash"])
    pt.own[seatm & (np.abs(st.N[1]) > 0.5)] = IDX["blood"]
    pt.own[tb] = IDX["wine"]
    # the back is quilted
    qa, qb = (X * 1.0 + (Y - top)) / 7.0, (X * 1.0 - (Y - top)) / 7.0
    but = tb & (np.minimum(qa % 1, qb % 1) < 0.16)
    pt.own[but] = IDX["ink"]
    pt.ex = np.where(tb & ~but, ((qa % 1 + qb % 1) - 1) * 0.7, pt.ex)
    pt.ey = np.where(tb & ~but, ((qa % 1 - qb % 1)) * 0.7, pt.ey)
    pt.own[st.mask("blade")] = IDX["dusk"]
    pt.own[st.mask("post", "pole")] = IDX["dusk"]
    # ---- the window ----
    moon = st.mask("moon")
    d = np.sqrt(X ** 2 + (Y - wy) ** 2) / wr
    ang = np.arctan2(Y - wy, X)
    spoke = np.abs((ang / (np.pi / 6)) % 1 - 0.5) > 0.5 - 0.055 / np.maximum(d, 0.12)
    rims = np.abs(d - 0.62) < 0.03
    lead = moon & (spoke & (d > 0.25) | rims)
    pane = hash2(np.floor(ang / (np.pi / 6)), np.where(d > 0.62, 1, 0) + 0 * X, 9)
    pt.own = np.where(moon, np.where(lead, IDX["ink"], np.where(d > 0.62, np.where(pane > 0.5, IDX["crim"], IDX["blood"]), IDX["crim"])), pt.own)
    pt.protect |= moon | tb | ban
    flames = []
    for i, b in enumerate(braz):
        x, y = (int(round(v_)) for v_ in st.project(*b))
        pt.put(BOWL, x - 7, y + 4, BOWL_KEY, b[2], LEAN)
        flames.append(flame(st, "brazier", b, i + 1))
    tx, ty = st.project(0, bt - hb * 0.62, tz - 5)
    sx, sy = int(tx) - 8, int(ty) - 9
    pt.put(SKULL17, sx, sy, SKULL17_KEY, tz - 6, {**LEAN, "h": (0, -0.6), "s": (0, 0.7)})
    # candles on skulls at the foot of the dais
    feet = [(s * fmt(78, 41), y1, fmt(70, 72)) for s in (-1, 1)]     # upright, behind the lower cards
    lamps = []
    for i, f in enumerate(feet):
        flames += heap(pt, st, f, i + 3, i)
        lamps.append((f[0], f[1] - 15, f[2] - 3))
    hollow = st.hollow(planes=((0, -x1), (0, x1), (1, y1), (1, y0)))
    pt.ambient(0.45, hollow, near=0.12)
    for i, b in enumerate(braz):
        pt.lamp((b[0], b[1] - 4, b[2] - 2), 6.4, fmt(104, 86), i + 1, hollow, curve=1.6, jitter=0.2)
    for i, f in enumerate(lamps):
        pt.lamp(f, 5.0, 54, i + 3, hollow, curve=1.6)
    # the window burns behind the throne: it edges the blades and lies on the steps
    pt.lamp((0, wy, 112), 3.0, 70, 5, None, wrap=0.2, skip=("back", "ring"), only=st.mask("ring", "back", "blade", "tframe", "arm", "knob"), curve=1.0)
    pt.lamp((0, wy + 40, 60), 3.0, 120, 5, None, wrap=0.3, only=st.mask("carpet", "steps", "floor"), curve=1.0, skip=("seat", "arm", "knob", "tback", "tframe", "blade"), whole=0.3)
    pt.level[moon] = np.where(lead, 1.0, 3.3 + 0.9 * (1 - d) + (pane - 0.5) * 0.9)[moon]
    pt.owner[moon] = 5
    pt.level[ban] *= 0.72                              # cloth drinks light
    great = (slice(sy, sy + 15), slice(sx, sx + 17))    # and the skull over it all has a little of its own
    pt.level[great] += np.where(pt.st.Z[great] == tz - 6, 1.3, 0)
    for f in feet:                                     # their own candles shine down on the skulls
        x, y = (int(round(v_)) for v_ in st.project(*f))
        spot = (slice(y - 9, y + 1), slice(x - 8, x + 9))
        pt.level[spot] += np.where((pt.own[spot] >= 0) & (st.Z[spot] == f[2]), 2.2, 0)
    pt.sink()
    pt.dim_top()
    sockets = np.zeros((H, W), bool)
    sockets[great] = np.array([[c == "k" for c in r] for r in SKULL17])
    return pt, st, flames, {"tyrant": sockets, "banners": ban & ~gone & np.isin(pt.own, [IDX["wine"], IDX["blood"]])}


def blade(a, b, z, w):
    """A sword's blade, flat to the eye: from a to a point at b."""
    a, b = np.array(a[:2], float), np.array(b, float)
    ln = np.hypot(*(b - a))
    dx, dy = (b - a) / ln

    def f(x, y, z_):
        along, off = (x - a[0]) * dx + (y - a[1]) * dy, np.abs(-(x - a[0]) * dy + (y - a[1]) * dx)
        half = w * np.clip((ln - along) / (ln * 0.16), 0, 1)
        return np.maximum(np.maximum(off - half, np.abs(z_ - z) - 0.7 * (1.4 - off / w)), np.maximum(-along, along - ln)) * 0.7
    lo, hi = np.minimum(a, b) - w, np.maximum(a, b) + w
    return f, (lo[0], hi[0], lo[1], hi[1], z - 1.2, z + 1.2)


HEAP = ["......tr.........", "......lr..tr.....", "......lr..lr.....", ".....tttttlr.....", "....lbbbbbttt....", "....lkkbkkbbbr...", "....lkkbkkkbkr...", "..ttttbkbttttbr..", ".lbbbbbklbbbbbr..", ".lkkbkkblkkbkkbr.", ".lkkbkkblkkbkkbr.", "..bbkbbs.bbkbbs..", "..bkbkb...bkbkb.."]


def heap(pt, st, at, by, flip):
    """A few skulls in a heap, with two candles grown on to them."""
    rows = [r[::-1].translate(str.maketrans("lr", "rl")) for r in HEAP] if flip else HEAP
    x, y = (int(round(v)) for v in st.project(*at))
    x0, y0 = x - 8, y - len(rows) + 1
    pt.put(rows, x0, y0, {"t": "bone_d", "l": "ash", "r": "ash", "b": "ash", "k": "void", "s": "shade"}, at[2], LEAN)
    tops = [(i, j) for j, r in enumerate(rows[:3]) for i in range(len(r) - 1) if r[i:i + 2] in ("tr", "tl", "lt", "rt")]
    return [wick(x0 + i + (1 if flip else 0), y0 + j, by) for i, j in tops]
