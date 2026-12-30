"""2: The Ossuary. Skulls in every wall, and through an arch of skulls a long passage to the one they guard."""
import numpy as np
from scenekit import *
from stage import *
from masonry import Paint, noise
from kit import *


def ossuary():
    st = Stage(*fmt((240, 74), (120, 58)))
    x1, y0, y1 = fmt((78, -74, 92), (58, -52, 132))
    # the way in stands on a landing, so that the passage lies at the height of the eye
    land = fmt(20, 15)
    hw, spring = fmt((27, -13), (25, -4))
    hole = hole2d(0, hw, spring, hw, land)
    st.plane("floor", 1, y1, lambda x, y, z: z < 101)
    st.plane("vault", 1, y0, lambda x, y, z: z < 101)
    st.plane("core", 0, -x1 - 12)
    st.plane("core", 0, x1 + 12)
    # niches: cells cz deep and ch high, all along both walls and beside the arch
    cz, ch, z00, y00 = 14.0, 15.5, 30.0, fmt(-61, -44)

    def niches(u, y, depth, u0):
        a = np.abs((u - u0) % cz - cz / 2) - 4.9
        v = (y - y00) % ch
        b = np.where(v < 6.4, np.sqrt(np.maximum(0, np.abs((u - u0) % cz - cz / 2)) ** 2 + (v - 6.4) ** 2) - 4.9, np.maximum(a, v - 13.0))
        return np.maximum(b, depth - 8.5)
    ledge = fmt(14, 13)
    for s in (-1, 1):
        x0 = s * x1
        f, b = box(x0, x0 + s * 14, y0 - 2, y1, 20, 102)
        st.add("side", ((lambda f, x0, s: lambda x, y, z: np.maximum(f(x, y, z), -np.maximum(niches(z, y, (x - x0) * s, z00), y - ledge)))(f, x0, s), b))
        st.add("ledge", box(x0 - s * 6, x0 + s, ledge, ledge + 4, 20, 100))
    st.add("back", pierced(-x1 - 2, x1 + 2, y0 - 2, y1, 100, 110, hole))
    st.add("frame", band(hole, 0, 2.2, 97.5, 101, (-hw - 9, hw + 9, spring - hw - 9, land)))
    heads = []

    def head(name, x, y, z, r, turn):
        solid, holes = skull(x, y, z, r, turn)
        st.add(name, solid)
        heads.append((name, holes))
    # one in every niche but a few
    n = 0
    for s in (-1, 1):
        for i in range(5):
            for j in range(-1, 5 if TALL else 5):
                z, y = z00 + (i + 0.5) * cz, y00 + j * ch + 8.6
                if y > ledge - 4 or z < fmt(45, 44):    # nearer the eye than that a skull is drawn out of shape
                    continue
                n += 1
                if hash2(np.array([i + 7 * (s > 0)]), np.array([j]), 5)[0] > 0.12:
                    head(f"s{n}", s * (x1 + 3.0), y + 0.4, z, 4.4, -s * 50 + 6 * (n % 3 - 1))
    # the arch is built of them
    m = fmt(11, 11)
    for k in range(m):
        a = np.pi * (k + 0.5) / m
        n += 1
        head(f"s{n}", -np.cos(a) * (hw + 5.6), spring - np.sin(a) * (hw + 5.6), 98, 3.9, 0)
    for s in (-1, 1):
        for j in range(fmt(4, 2)):
            n += 1
            head(f"s{n}", s * (hw + 5.6), spring + 5 + j * 8.2, 98, 3.9, 0)
    st.add("landing", box(-hw - 14, hw + 14, land, y1, 90, 112))
    # steps down to the hall
    k = fmt(5, 8)
    for i in range(k):
        st.add("steps", box(-hw - 14 + i * 0.6, hw + 14 - i * 0.6, land + (y1 - land) * (i + 1) / (k + 1), y1, 90 - (i + 1) * fmt(4.5, 3.2), 92))
    # the passage: an arch every so often, a candle's light between them, and at its end the one they guard
    st.plane("pside", 0, -hw + 2, lambda x, y, z: z > 109)
    st.plane("pside", 0, hw - 2, lambda x, y, z: z > 109)
    st.plane("pfloor", 1, land, lambda x, y, z: z > 100)
    st.plane("pvault", 1, spring - hw + 2, lambda x, y, z: z > 109)
    arches = (136, 170, 214)
    for i, z in enumerate(arches):
        st.add(f"parch{i}", pierced(-40, 40, spring - hw - 8, land + 1, z, z + 7, hole2d(0, hw - 6, spring + 1, hw - 6, land + 2)))
    st.plane("end", 2, 285)
    st.add("shrine", box(-13, 13, land - 9, land + 1, 262, 285))

    P = st.P
    X, Y, Z = P
    st_i = np.floor((Z - 0.01 - (90 - 30 * fmt(4.5, 3.2))) / fmt(4.5, 3.2))
    pt = Paint(st)
    side, back, floor = st.mask("side"), st.mask("back"), st.mask("floor")
    face = side & (np.abs(st.N[0]) > 0.7) & (np.abs(X) < x1 + 1)
    inner = side & ~face
    ws = pt.lay(face, Z + 200 * (X > 0), Y, 41, 2.9, 0.6, (7, 9), (9, 17))
    pt.tone[inner] = 1.4
    wb = pt.lay(back, X, Y, 42, 2.8, 0.7, (6, 9), (9, 17))
    wf = pt.lay(floor, X, Z, 43, 2.8, 0.7, (8, 11), (15, 26))
    pt.lay(st.mask("vault"), X, Z, 44, 2.0, 0.4, (12, 18), (20, 30))
    pt.pieces(st.mask("ledge"), np.floor(Z / 13) + 40 * (X > 0) + 100 * (np.abs(st.N[1]) > 0.5), 45, 3.6, 0.4)
    pt.pieces(st.mask("frame"), np.floor(np.arctan2(Y - spring, X) / 0.25), 46, 3.4, 0.4, flat=False)
    pt.pieces(st.mask("landing", "steps"), np.floor((X + 200) / 13 + (st_i % 2) * 0.5) + 100 * st_i + 9000 * (np.abs(st.N[1]) > 0.5), 47, 3.3, 0.5)
    pt.lay(st.mask("pside"), Z, Y, 48, 2.6, 0.4, (8, 11), (12, 20))
    pt.lay(st.mask("pfloor"), X, Z, 49, 2.8, 0.4, (14, 20), (12, 20))
    for i in range(len(arches)):
        a = st.mask(f"parch{i}")
        pt.pieces(a, np.floor(np.arctan2(Y - spring, X) / 0.35) + 50, 50 + i, 3.0, 0.3)
    pt.tone[st.mask("pvault")] = 2
    pt.tone[st.mask("end")] = 3
    pt.pieces(st.mask("shrine"), 0 * X + (np.abs(st.N[1]) > 0.5), 53, 3.4, 0)
    pt.joints()
    for m_, w, sd in ((face, ws, 61), (back, wb, 62), (floor, wf, 63)):
        pt.wear(m_, w, sd)
    pt.cracks(face | back, fmt(12, 6), 7, fmt((30, 450, 14, 210), (24, 216, 26, 76)))
    pt.moss(face | back | st.mask("ledge"), 64, 0.14, 12, 1)
    for x, y, n, dx in fmt(((163, 14, 13, 1), (317, 14, 13, -1)), ((63, 19, 12, 1), (177, 19, 12, -1))):
        pt.web(x, y, n, dx, 1)
    # bone keeps its own colours
    eyes = []
    for name, holes in heads:
        i = st.mask(name)
        if i.any():
            a, b = holes(X[i], Y[i], Z[i])
            pt.own[i] = IDX["ash"]
            q = np.zeros((H, W), bool)
            q[i] = a
            eyes.append(q)
            r = np.zeros((H, W), bool)
            r[i] = a | b
            pt.own[r] = IDX["void"]
            pt.ex[i] = pt.ey[i] = 0
            pt.joint[i] = False
    pt.protect |= bone_mask(st, heads)
    pt.haze(114, 300, 2.8, 0.75)
    flames = []
    # candles: on the ledges, at the mouth of the passage, and at the foot of the steps
    wax = [((-x1 + 3, ledge, fmt(66, 71)), (9, 12, 7), 1), ((x1 - 3, ledge, fmt(66, 71)), (8, 11, 9), 2),
           ((-hw - 7, land, 93), (7, 10), 3), ((hw + 7, land, 93), (9, 6), 4)]
    if TALL:
        wax += [((-36, y1, 71), (7, 9, 6), 1), ((36, y1, 71), (9, 6, 8), 2)]     # behind the lower cards, as in the crypt
    else:
        wax += [((-64, y1, 69), (8, 11, 6), 1), ((64, y1, 69), (7, 11, 9), 2)]
    lamps = []
    for at, sizes, by in wax:
        flames += candles(pt, st, at, sizes, by)
        lamps.append(((at[0], at[1] - 100 / at[2] * 6 - 6, at[2] - 2), by))
    # the one at the end of the passage
    ex, ey = st.project(0, land - 9, 268)
    pt.put(SKULL11, int(ex) - 5, int(ey) - 10, PALE_KEY, 262, LEAN)
    q = np.zeros((H, W), bool)
    q[int(ey) - 6:int(ey) - 3, int(ex) - 5:int(ex) + 6] = pt.own[int(ey) - 6:int(ey) - 3, int(ex) - 5:int(ex) + 6] == IDX["void"]
    eyes.append(q)
    for s in (-1, 1):
        flames += candles(pt, st, (s * fmt(20, 19), land, 240), (5,), 3 if s < 0 else 4)
    hollow = st.hollow(planes=((1, y1), (1, y0)))
    pt.ambient(0.5, hollow, near=0.35)
    for at, by in lamps:
        low = at[1] > land + 9
        pt.lamp(at, 4.4 if low else 5.8, 44 if low else fmt(64, 58), by, hollow, curve=1.6, jitter=0.2)
    past = st.Z > 109
    pt.lamp((0, land - 26, 250), 6.0, 130, 5, None, wrap=0.4, only=past, curve=1.0)
    pt.lamp((0, land - 18, 192), 3.0, 60, 5, None, wrap=0.4, only=past, curve=1.2)
    pt.lamp((0, land - 18, 124), 2.6, 50, 5, None, wrap=0.4, only=st.Z > 99, curve=1.2)
    pt.sink()
    pt.dim_top()
    return pt, st, flames, {"skulls": eyes}


def bone_mask(st, heads):
    return st.mask(*[h[0] for h in heads])
