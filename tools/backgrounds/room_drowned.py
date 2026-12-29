"""3: The Drowned Catacombs. Arches that stand in black water, a cage on its chain, and far off a shaft of pale light."""
import numpy as np
from scenekit import *
from stage import *
from masonry import Paint, noise
from kit import *

CAGE = [  # 19 x 34 hanging iron cage with a skull in it; s iron, h its lit edge, k outline, b bone
    ".........h.........",
    "........hks........",
    "........h.s........",
    "........hks........",
    ".........s.........",
    "........hks........",
    "........h.s........",
    "........hks........",
    "......kkkskkk......",
    "....kkhhhsssskk....",
    "...khhksskssksskk..",
    "..khkk.ks.sk.kkssk.",
    ".khk...ks.sk...kssk",
    ".kh...k.s.s.k...ssk",
    ".khhhhhhsssssssssk.",
    ".kh...k.s.s.k...sk.",
    ".kh...k.s.s.k...sk.",
    ".kh...ttttttt...sk.",
    ".kh..lbbbbbbbr..sk.",
    ".kh..loobbboor..sk.",
    ".kh..loobbboor..sk.",
    ".kh..lbbbobbbr..sk.",
    ".kh...bbbbbbb...sk.",
    ".kh...bobobok...sk.",
    ".kh...k.s.s.k...sk.",
    ".kh..bbabbbbabb.sk.",
    ".khhhhhhsssssssssk.",
    "..kssssssssssssssk.",
    "...kkkkkkkkkkkkkk..",
    "......ks...ks......",
    "......ks...ks......",
    ".......s....s......",
]
CAGE_KEY = {"k": "ink", "s": "dusk", "h": "lav", "b": "bone_d", "t": "bone_d", "l": "bone_d", "r": "bone_d", "a": "ash", "o": "void"}


def drowned():
    st = Stage(*fmt((240, 80), (120, 46)))
    x1, y0, wy = fmt((86, -90, 19), (56, -60, 13))         # wy: where the water stands
    seabed = 400
    st.plane("side", 0, -x1, lambda x, y, z: z < 130)
    st.plane("side", 0, x1, lambda x, y, z: z < 130)
    st.plane("vault", 1, y0, lambda x, y, z: z < 131)
    # the far wall is broken open, and light falls through it on the water
    hw, spring, r = fmt((34, -14, 40), (27, -10, 33))
    hole = hole2d(0, hw, spring, r, seabed)
    st.add("back", pierced(-x1 - 4, x1 + 4, y0 - 4, seabed, 130, 140, hole))
    st.add("ring", band(hole, 0, 7, 126, 131, (-hw - 9, hw + 9, spring - apex(hw, r) - 9, seabed)))
    st.plane("hall", 0, -hw - 30, lambda x, y, z: z > 139)
    st.plane("hall", 0, hw + 30, lambda x, y, z: z > 139)
    f2 = hole2d(0, fmt(46, 40), -24, fmt(54, 48), seabed)
    st.add("farwall", pierced(-90, 90, -200, seabed, 236, 246, f2))
    st.plane("mist", 2, 400)
    # ribs over the water, each on its two piers
    piers = fmt((106, 78, 54), (104, 80, 60))
    for i, z in enumerate(piers):
        w = x1 - fmt(17, 13)
        cap = fmt(-34, -22) - i * 1.5
        rh = hole2d(0, w, cap, w * 1.22, seabed)
        st.add(f"rib{i}", band(rh, 0, 7, z - 4, z + 4, (-x1, x1, cap - apex(w, w * 1.22) - 9, cap)))
        for s in (-1, 1):
            cx = s * (w + 4)
            prof = [(cap - 1, 6.4), (cap + 2, 6.4), (cap + 2.1, 5.2), (cap + 5, 4.2), (cap + 5.1, 5), (cap + 6.5, 5), (cap + 6.6, 3.9), (wy - 6, 3.9), (wy - 5.9, 5), (wy - 3, 5.6), (wy - 2.9, 6.6), (wy + 40, 6.6)]
            st.add(f"pier{i}", turned(cx, z, prof))
    # roots have come through the vault
    r = np.random.RandomState(3)
    for k in range(fmt(9, 6)):
        x, z = r.uniform(-x1 * 0.9, x1 * 0.9), r.uniform(58, 120)
        if abs(x) < 16:
            continue
        pts = [(x, y0 - 2, z)]
        for _ in range(r.randint(4, 7)):
            a, b, c = pts[-1]
            pts.append((a + r.uniform(-3.5, 3.5), b + r.uniform(5, 9), c))
        st.add("root", tube(pts, 0.9))
    torches = [(s * (x1 - fmt(24, 20.5)), fmt(-14, -9), fmt(66, 70)) for s in (-1, 1)]
    P = st.P
    X, Y, Z = P
    pt = Paint(st)
    side, back = st.mask("side"), st.mask("back")
    ws = pt.lay(side, Z + 200 * (X > 0), Y, 71, 2.9, 0.7, (7, 10), (12, 22))
    wb = pt.lay(back, X, Y, 72, 2.7, 0.6, (7, 10), (11, 20))
    pt.lay(st.mask("vault"), X, Z, 73, 2.1, 0.5, (12, 18), (18, 30))
    pt.pieces(st.mask("ring"), np.where(Y < spring, np.floor((np.arctan2(Y - spring, X) + np.pi) / (np.pi / 11)), 40 + np.floor((Y - spring) / 10) * 2 + (X > 0)), 74, 3.2, 0.5)
    pt.lay(st.mask("hall"), Z + 300 * (X > 0), Y, 75, 2.6, 0.4, (12, 18), (24, 40))
    pt.lay(st.mask("farwall"), X, Y, 76, 2.6, 0.3, (16, 22), (26, 44))
    pt.tone[st.mask("mist")] = 6
    for i, z in enumerate(piers):
        cap = fmt(-34, -22) - i * 1.5
        pt.pieces(st.mask(f"rib{i}"), np.floor(np.arctan2(Y - cap, X) / 0.17) + 100 + 200 * (np.abs(st.N[2]) < 0.6), 80 + i, 3.1, 0.5)
        pt.pieces(st.mask(f"pier{i}"), np.where(Y < cap + 5, 0, np.where(Y < cap + 6.5, 1, np.where(Y > wy - 6, 2, 3 + np.floor((Y - cap) / 13)))) + 100 * (X > 0), 85 + i, 3.4, 0.2, flat=False)
    pt.pieces(st.mask("root"), 0 * X + 1, 89, 2.6, 0, flat=False)
    pt.joints()
    pt.wear(side, ws, 91)
    pt.wear(back, wb, 92)
    pt.streaks(side | back, 93, 0.07)
    growing = side | back | st.mask("ring", *[f"rib{i}" for i in range(3)], *[f"pier{i}" for i in range(3)])
    pt.moss(growing, 94, 0.30, 9, 3)
    wet = growing & (Y > wy - 5 + noise(st.xs, st.ys, 6, 95) * 4)   # the tide mark
    pt.tone = np.where(wet & ~pt.joint, np.maximum(pt.tone - 1, 2), pt.tone)
    for t in torches:
        pt.even(t, 20)
    flames = [flame(st, "torch", t, i + 1) for i, t in enumerate(torches)]
    for t in torches:
        x, y = st.project(*t)
        pt.put(SCONCE, int(round(x)) - 4, int(round(y)) + 4, SCONCE_KEY, t[2], LEAN)
    pt.haze(112, 260, 2.8, 0.9)
    hollow = st.hollow(planes=((0, -x1), (0, x1), (1, y0)))
    pt.ambient(0.5, hollow, near=0.3)
    for i, t in enumerate(torches):
        pt.lamp(t, 7.0, 84, i + 1, hollow, curve=1.7, jitter=0.2)
    pt.lamp((0, -46, 300), 6.4, 330, 5, None, wrap=0.35, skip=("farwall",), only=(Z > 108) & ~st.mask("farwall"), curve=1.0, whole=0.3, relief=0.3, jitter=0)
    pt.lamp((0, -20, 170), 2.6, 120, 5, None, wrap=0.3, only=Z < 131, curve=1.0)
    m = st.mask("mist")
    # the mist is palest where the shaft of light stands, and slim far pillars stand before it
    glare = np.sqrt((X * 0.9) ** 2 + ((Y + fmt(96, 60)) * 0.6) ** 2)
    pt.level[m], pt.owner[m] = np.where(glare < 44, 5, np.where(glare < 88, 4, 3))[m] + 0.2, 5
    pillar = m & (np.abs((np.abs(X) + 6) % 34 - 17) < 3.4) & (np.abs(X) > 20)
    pt.level[pillar] -= 1
    # the cage hangs in the open middle; its chain runs up into the dark
    cx, cy = int(st.cx) - 9, fmt(26, 21)
    for y in range(0, cy):
        link = y % 4
        pt.own[y, cx + 9] = IDX["dusk" if link < 2 else "lav"]
        if link in (1, 2):
            pt.own[y, cx + 8] = IDX["lav"]
        pt.protect[y, cx + 7:cx + 11] = True
        pt.level[y, cx + 8:cx + 10], pt.owner[y, cx + 8:cx + 10] = 1.2, 0
    pt.put(CAGE, cx, cy, CAGE_KEY, 62, LEAN)
    rows = np.array([list(r) for r in CAGE])
    part = (slice(cy, cy + rows.shape[0]), slice(cx, cx + rows.shape[1]))
    on = rows != "."
    # it is lit from both sides, so its edges are bright and its middle dark
    i = np.arange(rows.shape[1])[None, :] - 9
    glow = 1.7 + 2.2 * (np.abs(i) / 9.0) ** 1.5 + np.where(rows == "h", 0.8, 0)
    pt.level[part] = np.where(on, np.broadcast_to(glow, rows.shape), pt.level[part])
    pt.owner[part] = np.where(on, np.where(i < 0, 1, 2), pt.owner[part])
    mirror(pt, st, wy)
    flames += floats(pt, st, fmt(((150, 188, 1), (322, 181, 2), (206, 206, 3), (394, 214, 4), (76, 222, 3)), ((44, 210, 1), (118, 150, 3), (194, 209, 2), (100, 211, 4))))
    pt.sink()
    pt.dim_top()
    return pt, st, flames, {"cage": (cx, cy)}


FLOAT = [  # half a skull adrift, a candle grown on to its crown
    "....tr....",
    "....lr....",
    "....lr....",
    "..tttttt..",
    ".lbbbbbbr.",
    "lbbbbbbbbr",
    "lkkbbbkkbr",
    "lkkbbbkkbr",
    "sbbbkkbbbs",
]


def floats(pt, st, at):
    """Skulls that drift with a light on them, and the light they lay on the water round them."""
    out = []
    n = lambda a, b, s: float(hash2(np.array([a]), np.array([b]), s)[0])
    for x, y, by in at:
        for j in range(-3, 13):
            half = (13 + 26 * (1 - abs(j - 2) / 11)) if j > -3 else 9
            i = -int(half)
            while i < half:
                run = 2 + int(n(i + x, j, 11) * 7)
                hold = n(i * 3 + x, j * 5, 12)
                e = 1 - np.sqrt((i / 34.0) ** 2 + (j / 12.0) ** 2)
                if e > 0.05 and hold < 0.35 + 0.5 * e and (j + 40) % 3 != 1:
                    for q in range(i, min(int(half), i + run)):
                        if 0 <= x + q < W and 0 <= y + j < H and pt.water[y + j, x + q]:
                            pt.own[y + j, x + q] = IDX["stone" if e > 0.55 else "shade"]
                            pt.level[y + j, x + q], pt.owner[y + j, x + q] = 0.9 + 4.2 * e, 6
                i += run + 1 + int(n(i, j + y, 13) * (3 + 6 * (1 - e)))
        x0, y0 = x - 5, y - 9
        pt.put(FLOAT, x0, y0, {"t": "bone_d", "l": "bone_d", "r": "ash", "b": "ash", "k": "void", "s": "shade"}, None, LEAN)
        for j, row in enumerate(FLOAT):
            for i, ch in enumerate(row):
                if ch != "." and 0 <= x0 + i < W and 0 <= y0 + j < H:
                    pt.level[y0 + j, x0 + i] = max(0.6, 4.6 - j * 0.42 - abs(i - 4.5) * 0.3) if ch not in "k" else 0
                    pt.owner[y0 + j, x0 + i] = by
        out.append(wick(x, y0, by))
    return out


def mirror(pt, st, wy):
    """The water: what stands over it, upside down, darker, and broken into dashes that grow as it comes nearer. What it does not
    mirror stays the void, which is how atmosphere.js knows open water."""
    y_at = lambda z: st.cy + wy * st.D / z
    with np.errstate(divide="ignore"):
        zw = np.where(st.ys > st.cy + 0.6, wy * st.D / np.maximum(st.ys - st.cy, 0.6), 1e9)
    water = zw < st.Z
    xs, ys = np.arange(W), np.arange(H)
    pic, lvl = pt.picture(), pt.level.copy()
    out, olvl = pic.copy(), lvl.copy()
    for y in range(H):
        row = water[y]
        if not row.any():
            continue
        near = np.clip((y - st.cy) / (H * 0.45), 0, 1)
        # the mirrored row: a point at height h over the water at depth z shows at the same distance under the line where it stands
        for x in np.nonzero(row)[0]:
            size = 2 + int(near * 5)
            band_ = y // max(1, size // 2 + 1)
            wob = hash2(np.array([band_]), np.array([x // (size * 5)]), 7)[0]
            shift = int(round((wob - 0.5) * (1.5 + near * 9)))
            xx = min(max(x + shift, 0), W - 1)
            # look down the column for the foot of whatever stands there
            foot = np.nonzero(water[:, xx])[0]
            f0 = foot[0] if foot.size else y
            yy = 2 * f0 - y - 1 + int(round((wob - 0.5) * near * 6))
            gap = hash2(np.array([y]), np.array([(x + int(wob * 40)) // (3 + size * 2)]), 8)[0] < 0.16 + near * 0.42
            if yy < 0 or gap:
                out[y, x], olvl[y, x] = IDX["void"], 0
                continue
            c = pic[yy, xx]
            out[y, x] = c
            olvl[y, x] = max(0, lvl[yy, xx] * (0.72 - near * 0.2) - 0.3)
    # what is only void or dim in the mirror is open water
    dark = water & (olvl < 0.7)
    out = np.where(dark, IDX["void"], out)
    pt.own = np.where(water, out, pt.own)
    pt.level = np.where(water, np.where(dark, 0, olvl), pt.level)
    pt.owner = np.where(water, 6, pt.owner)
    pt.ex[water] = pt.ey[water] = 0
    pt.water = water
    # the swell: long thin lines that only just show, wider apart as they come nearer
    for y in range(H):
        near = np.clip((y - st.cy) / (H * 0.5), 0, 1)
        if not water[y].any() or hash2(np.array([y]), np.array([3]), 21)[0] > fmt(0.36, 0.5):
            continue
        x = int(-20 * hash2(np.array([y]), np.array([4]), 22)[0])
        while x < W:
            a, b = (hash2(np.array([y]), np.array([x + k]), 23)[0] for k in (0, 999))
            run, rest = int(3 + a * (6 + near * 22)), int(8 + b * (20 + near * 60))
            m = np.zeros((H, W), bool)
            m[y, max(0, x):max(0, x + run)] = True
            m &= water & (pt.own == IDX["void"])
            pt.own[m], pt.level[m], pt.owner[m] = IDX["ink"], 1.3 + a * 0.9, 6
            x += run + rest
