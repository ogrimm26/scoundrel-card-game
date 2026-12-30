"""1: The Crypt Gate. A portcullis between two torches, and behind its bars a stair that climbs into pale mist."""
import numpy as np
from scenekit import *
from stage import *
from masonry import Paint, noise
from kit import *


def crypt_gate():
    st = Stage(*fmt((240, 72), (120, 58)))
    mid = st.cx
    x1, y0, y1 = fmt((104, -72, 100), (58, -52, 132))
    # the shell of the hall
    st.plane("side", 0, -x1, lambda x, y, z: z < 100)
    st.plane("side", 0, x1, lambda x, y, z: z < 100)
    st.plane("floor", 1, y1, lambda x, y, z: z < 101)
    st.plane("vault", 1, y0, lambda x, y, z: z < 101)
    hw, spring, r = fmt((40, 8, 46), (33, 9, 38))
    hole = hole2d(0, hw, spring, r, y1 + 1)
    top = spring - apex(hw, r)
    st.add("back", pierced(-x1 - 4, x1 + 4, y0 - 4, y1 + 2, 100, 109, hole))
    ringb = (-hw - 14, hw + 14, top - 14, y1)
    st.add("ring", band(hole, 0, 8, 95.5, 101, ringb))
    st.add("hood", moulding(hole, 9.5, 2.0, 5.5, 100, ringb))
    # what lies behind: a stair up to a far door that stands open on the mist
    st.plane("inner", 0, -hw - 1, lambda x, y, z: z > 108)
    st.plane("inner", 0, hw + 1, lambda x, y, z: z > 108)
    st.plane("innervault", 1, -80, lambda x, y, z: z > 108)
    n = 11
    for i in range(n):
        yy = y1 - 6 - (y1 - 20) * i / (n - 1)
        st.add("stair", box(-hw - 1, hw + 1, yy, yy + 60, 114 + i * 9, 420))
    far = hole2d(0, 26, -12, 30, 60)
    st.add("farwall", pierced(-60, 60, -90, 60, 262, 275, far))
    st.add("farring", band(far, 0, 7, 258, 264, (-36, 36, -60, 60)))
    st.plane("mist", 2, 420)
    # the portcullis, its bars on whole pixels
    z = 104.5
    k = z / 100
    bars = fmt([-31, -21, -11, -1, 9, 19, 29], [-27, -17, -6, 4, 15, 25])
    for b in bars:
        st.add("bar", box(b * k, (b + 2) * k, top - 4, y1 - 4, z - 1, z + 1))
    for h in fmt((-22, 14, 50, 86), (-24, 14, 38, 62, 86, 110)):
        st.add("cross", box(-hw - 2, hw + 2, h * k, (h + 2) * k, z - 2, z))
    # columns in the far corners that carry the vault; the torches stand before them, so their shadows fall on the gate's wall
    zc, cap = 90, fmt(-24, -16)
    for s in (-1, 1):
        cx = s * (x1 - 5)
        prof = [(cap - 7, 7.4), (cap - 4, 7.2), (cap - 3.9, 6.2), (cap, 4.8), (cap + .1, 5.8), (cap + 2, 5.8), (cap + 2.1, 4.4), (y1 - 9, 4.4), (y1 - 8.9, 6), (y1 - 5, 6.4), (y1 - 4.9, 7.4), (y1, 7.4)]
        st.add("column", turned(cx, zc, prof))
        st.add("abacus", box(cx - 8, cx + 8, cap - 10, cap - 6.8, zc - 8, zc + 8))
    rh = hole2d(0, x1 - 10, cap - 10, (x1 - 10) * 1.2, y1)
    st.add("rib", band(rh, 0, 7, zc - 4, zc + 4, (-x1, x1, y0 - 60, cap - 10)))
    if not TALL:   # and two that stand close by, dark against the light
        for s in (-1, 1):
            st.add("near", turned(s * (x1 - 3), 47, [(-60, 5.6), (-30, 5.6), (-29.9, 4.8), (-27, 4), (y1 - 9, 4), (y1 - 8.9, 5.6), (y1, 6.4)]))
    # a step before the gate
    st.add("step", box(-hw - 14, hw + 14, y1 - 7, y1 + 1, 88, 100))

    torches = [(s * (x1 - 6.5), fmt(-6, 1), 71) for s in (-1, 1)]
    for t in torches:
        st.add("sconce", box(t[0] - 2, t[0] + 2, t[1] + 3.5, t[1] + 6, 69, 73), seen=False)
    wax = [(s * fmt(72, 33), y1, fmt(80, 72)) for s in (-1, 1)]   # upright they stand behind the lower cards: only their light is seen between the rows

    pt = Paint(st)
    X, Y, Z = st.P
    side, back, floor = st.mask("side"), st.mask("back"), st.mask("floor")
    ws = pt.lay(side, Z, Y, 11, 3.0, 0.7, (8, 12), (12, 24))
    wb = pt.lay(back, X, Y, 12, 2.9, 0.8, (7, 10), (11, 20))
    wf = pt.lay(floor, X, Z, 13, 2.8, 0.8, (9, 13), (18, 30))
    pt.lay(st.mask("vault"), X, Z, 14, 1.9, 0.6, (12, 18), (20, 30))
    ang = np.arctan2(Y - spring, X)
    vous = np.where(Y < spring, np.floor((ang + np.pi) / (np.pi / 13)), 40 + np.floor((Y - spring) / 11) * 2 + (X > 0))
    pt.pieces(st.mask("ring"), vous, 15, 3.6, 0.5)
    pt.pieces(st.mask("hood"), np.where(Y < spring, np.floor((ang + np.pi) / (np.pi / 7)), 40 + np.floor((Y - spring) / 23) * 2 + (X > 0)), 16, 3.2, 0.3, flat=False)
    ra = np.arctan2(Y - cap + 10, X)
    pt.pieces(st.mask("rib"), np.floor(ra / 0.16) + 100, 17, 3.0, 0.5)
    pt.pieces(st.mask("column"), np.where(Y < cap + .1, 0, np.where(Y < cap + 2.1, 3, np.where(Y > y1 - 9, 1, 4 + np.floor((Y - cap) / 17)))) + 100 * (X > 0), 18, 3.5, 0.2, flat=False)
    pt.pieces(st.mask("near"), np.floor((Y + 100) / 15) + 100 * (X > 0), 25, 3.2, 0.2, flat=False)
    pt.pieces(st.mask("abacus"), (X > 0) + 2 * (st.N[1] > 0.5), 24, 3.6, 0.1, flat=False)
    pt.pieces(st.mask("step"), np.floor((X + 200) / 17) + 100 * (np.abs(st.N[1]) > 0.5), 19, 3.3, 0.5)
    pt.lay(st.mask("inner"), Z, Y, 20, 2.4, 0.5, (9, 14), (16, 30))
    pt.pieces(st.mask("stair"), np.floor(-st.N[1] + 0.5) + 2 * np.floor(Y / 11.2), 21, 2.6, 0.2)
    pt.lay(st.mask("farwall"), X, Y, 22, 2.5, 0.4, (12, 18), (20, 40))
    pt.pieces(st.mask("farring"), 1 + 0 * X, 23, 3.0, 0)
    pt.tone[st.mask("mist")] = 6
    pt.tone[st.mask("bar", "cross")] = 1
    pt.joints()
    for m, w in ((side, ws), (back, wb), (floor, wf)):
        pt.wear(m, w, 31)
    for t in torches:
        pt.even(t, 24)
    pt.streaks(side | back, 32)
    pt.moss(side | back | st.mask("hood", "abacus", "step"), 33, 0.24, 11)
    pt.cracks(side | back, fmt(14, 7), 5, fmt((30, 450, 18, 200), (24, 216, 28, 76)))
    pt.cracks(floor, 5, 6, fmt((110, 370, 178, 216), (40, 200, 196, 214)), (6, 12))
    for x, y, n, dx in fmt(((139, 30, 13, -1), (341, 30, 13, 1)), ((69, 30, 10, 1), (171, 30, 10, -1))):
        pt.web(x, y, n, dx, 1)
    kx, ky = st.project(0, top - 4, 96)
    pt.put(SKULL11, int(kx) - 5, int(ky) - 6, PALE_KEY, 94, LEAN)
    for t in torches:
        x, y = st.project(*t)
        pt.put(SCONCE, int(round(x)) - 4, int(round(y)) + 4, SCONCE_KEY, t[2], LEAN)
    flames = [flame(st, "torch", t, i + 1) for i, t in enumerate(torches)]
    for i, t in enumerate(wax):
        flames += candles(pt, st, t, (6, 9, 7) if i else (8, 10, 5), i + 3)
    pt.haze(112, 230, 2.8, 0.92)
    hollow = st.hollow(planes=((0, -x1), (0, x1), (1, y1), (1, y0)))
    pt.ambient(0.55, hollow, near=0.3)
    for i, t in enumerate(torches):
        pt.lamp(t, 7.0, fmt(98, 84), i + 1, hollow, curve=fmt(1.8, 1.9), jitter=0.2)
    for i, t in enumerate(wax):
        pt.lamp((t[0], t[1] - 9, t[2] - 3), 4.6, 46, i + 3, hollow, curve=1.6)
    # the arch is what the eye should come to, so both torches reach it
    for i, t in enumerate(torches):
        pt.lamp(t, fmt(3.2, 1.2), fmt(130, 100), i + 1, hollow, curve=1.0, only=st.mask("ring", "hood"), skip=("column", "abacus"))
    # the mist behind the gate shines on the stair, through the bars and on to the floor
    pt.lamp((0, -40, 285), 5.6, 300, 5, None, wrap=0.35, skip=("farwall", "farring"), only=(st.Z > 99) & ~st.mask("farwall", "bar", "cross"), curve=1.0, whole=0.2, relief=0.2, jitter=0)
    pt.lamp((0, 10, 190), 3.2, 180, 5, None, wrap=0.3, only=floor | st.mask("step"), curve=0.8, whole=0.2)
    m = st.mask("mist")
    pt.level[m], pt.owner[m] = 5, 5
    pt.sink()
    pt.dim_top()
    # where a pair of eyes can look out between two bars, off the bright door
    gaps = [int(mid) + (a + 2 + b) // 2 - 2 for a, b in zip(bars, bars[1:])]
    return pt, st, flames, {"gate": [[x, *fmt((66, 76), (64, 74))] for x in (gaps[0], gaps[1], gaps[-2], gaps[-1])]}
