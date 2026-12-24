#!/usr/bin/env python3
"""Scoundrel opening screen: AT THE GATE.   python3 -I make.py [OUTDIR]   -> the layers and layout.json.
Whole pixels, fixed palette, no randomness (a small integer hash stands in for it)."""
import json, math, os, sys
import numpy as np
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))
VIO = ['0a0610', '120a18', '1b0f22', '241530', '3a2347', '59406a']
BLU = ['10192d', '172942', '23405f', '2f5c92', '3c7cbe', '5a9edc', '94c8f2', 'eaf7ff']
EXTRA = ('5b4a72 8a78a0 b9a9cc 4a1a2c 74283b 9c3d4c c8424f f2907f a08f8c dccfb6 f6eedb fffaf0 9896ad dcdbe8').split()
PAL = VIO + BLU + EXTRA
IDX = {c: i for i, c in enumerate(PAL)}
RGB = np.array([[int(c[i:i + 2], 16) for i in (0, 2, 4)] + [255] for c in PAL] + [[0, 0, 0, 0]], np.uint8)
INK = '0a0610'


def hsh(*k):
    n = 2166136261
    for v in k:
        n = ((n ^ (int(v) & 0xffff)) * 16777619) & 0xffffffff
        n ^= n >> 13
    return (n * 2654435761 & 0xffffffff) / 2 ** 32


class Cv:
    def __init__(s, w, h, ox=0, oy=0):
        s.w, s.h, s.ox, s.oy = w, h, ox, oy
        s.a = np.full((h, w), -1, int)

    def px(s, x, y, c):
        x += s.ox; y += s.oy
        if 0 <= x < s.w and 0 <= y < s.h and c is not None:
            s.a[y, x] = IDX[c]

    def get(s, x, y):
        x += s.ox; y += s.oy
        return PAL[s.a[y, x]] if 0 <= x < s.w and 0 <= y < s.h and s.a[y, x] >= 0 else None

    def hl(s, x0, x1, y, c):
        for x in range(x0, x1 + 1):
            s.px(x, y, c)

    def rect(s, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            s.hl(x0, x1, y, c)

    def art(s, x, y, rows, key, flip=False):
        for j, r in enumerate(rows):
            for i, ch in enumerate(r[::-1] if flip else r):
                if ch in key:
                    s.px(x + i, y + j, key[ch])

    def poly(s, pts, c):
        """even-odd fill on pixel centres"""
        for y in range(math.floor(min(p[1] for p in pts)), math.ceil(max(p[1] for p in pts))):
            v, xs = y + .5, []
            for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
                if (y0 <= v) != (y1 <= v): xs.append(x0 + (v - y0) * (x1 - x0) / (y1 - y0))
            xs.sort()
            for l, r in zip(xs[::2], xs[1::2]): s.hl(math.ceil(l - .5), math.ceil(r - .5) - 1, y, c)

    def disc(s, cx, cy, r, c, clip=None):
        for y in range(-int(r) - 1 + cy, cy + int(r) + 2):
            d = r * r + r * .8 - (y - cy) ** 2
            if d >= 0:
                w = math.sqrt(d)
                for x in range(math.ceil(cx - w), math.floor(cx + w) + 1):
                    if clip is None or clip(x, y):
                        s.px(x, y, c)

    def img(s):
        return Image.fromarray(RGB[s.a], 'RGBA')


def lerp(a, b, t):
    return a + (b - a) * t


def stroke(cv, pts, w0, w1, c):
    n = 160
    for i in range(n + 1):
        t = i / n
        q = [tuple(p) for p in pts]
        while len(q) > 1:
            q = [(lerp(a[0], b[0], t), lerp(a[1], b[1], t)) for a, b in zip(q, q[1:])]
        w = max(1, int(round(lerp(w0, w1, t))))
        x, y = int(round(q[0][0] - (w - 1) / 2)), int(round(q[0][1] - (w - 1) / 2))
        cv.rect(x, y, x + w - 1, y + w - 1, c)


# ---------------------------------------------------------------- light


TORCH = ((73, 180), (167, 180))
FLICK = (0, 2.5, 1, -1.5)


def torchlight(x, y, f):
    """0 dark .. 4 bright, on standing stone"""
    v = 0
    for i, (tx, ty) in enumerate(TORCH):
        r = 50 + FLICK[(f + 2 * i) % 4]
        d = math.hypot(x - tx, (y - ty) * .92)
        v += 4.7 * max(0, 1 - d / r)
    return min(4, int(v))


LAMPS = {'tall': ((54, 266, 1), (189, 296, -1)), 'wide': ((40, 249, 1), (199, 252, -1))}     # foot x, y, side of the arm
LAMP = ()


def lamplight(x, y, f):
    v = 0
    for i, (lx, ly, d) in enumerate(LAMP):
        v = max(v, 3.3 + .05 * FLICK[(f + i) % 4] - math.hypot(x - lx - 6 * d, (y - ly) * 1.9) / 9.5)
    return v


def groundlight(x, y, f):
    """blue on the ground: out of the gate, plus a pool round each brazier and lamp"""
    r = 1 + .025 * FLICK[f]
    d = math.hypot((x - 120) / (1 + max(0, y - 214) / 120), (y - 208) * .62) / r
    v = 6.2 - d / 10.5
    for i, (tx, ty) in enumerate(TORCH):
        v = max(v, 3.6 - math.hypot(x - tx, (y - 224) * 1.8) / 9)
    return max(0, min(5, int(max(v, lamplight(x, y, f)))))


def grasslight(x, y, f):
    d = math.hypot((x - 120) * .8, (y - 212) * 1.25) - .7 * FLICK[f]
    v = 5.2 - d / 13
    for tx, ty in TORCH:
        v = max(v, 3.2 - math.hypot(x - tx, (y - 236) * 2.2) / 13)
    return max(0, min(4, int(max(v, lamplight(x, y, f)))))


def turf(x, y, f):
    """the same light on rough grass: the edge breaks up into tufts, with a checker between two tones"""
    d = math.hypot((x - 120) * .82, (y - 214) * 1.15) - .4 * FLICK[f]
    v = 4.7 - d / 15
    for tx, ty in TORCH:
        v = max(v, 2.9 - math.hypot(x - tx, (y - 236) * 2.1) / 14)
    v = max(v, lamplight(x, y, f) - .3)
    v += (hsh(81, (x + 300) // 5, y // 2) - .5) * .5 + (hsh(82, (x + 300) // 13, y // 5) - .5) * .7
    k = int(max(0, v))
    if v > 0 and v - k > .62 and (x + y) % 2: k += 1
    return min(4, k)


def tone(base, lv, joint, h, top=False):
    if lv >= 1:
        if joint:
            return BLU[lv - 1]
        if top and lv >= 2 and h < .5:
            return BLU[lv + 1]
        if h > .86 and lv > 1:
            return BLU[lv - 1]
        return BLU[lv]
    if joint:
        return VIO[max(0, base - 1)] if h < .55 else VIO[base]
    return VIO[min(4, base + 1)] if h < .07 else VIO[base]


def body(cv, top, bot, yt, yb, moon, f, ch=7, cw=11, bulge=4, seed=0, round_=True, base=3, rim_to=999, lit=True, least=0):
    """a standing piece of masonry; top/bot = (left, right) columns, moon = side of the rim light"""
    for y in range(yt, yb + 1):
        t = (y - yt) / max(1, yb - yt)
        l, r = int(round(lerp(top[0], bot[0], t))), int(round(lerp(top[1], bot[1], t)))
        hw, c = (r - l + 1) / 2, (l + r + 1) / 2
        k = bulge * (1 - .75 * t)
        for x in range(l, r + 1):
            u = (x + .5 - c) / hw
            if round_:
                R = hw * 1.35
                s, cu = math.asin(u) * R / (math.pi / 2), math.sqrt(1 - u * u)
            else:
                R, s, cu = 0, x - 120, 1 - u * u
            v = y + k * cu
            co = math.floor(v / ch)
            off = (co % 2) * cw / 2 + 2 * hsh(seed, co)
            st = math.floor((s + off) / cw)
            fv, fs = v - co * ch, s + off - st * cw
            h = hsh(seed, co, st, 7)
            sx = (st + .5) * cw - off
            if round_:
                uu = math.sin(max(-1, min(1, sx / R)) * math.pi / 2)
                wx, wy = c + uu * hw, (co + .5) * ch - k * math.sqrt(1 - uu * uu)
            else:
                wx, wy = sx + 120, (co + .5) * ch - k * cu
            lv = max(least, torchlight(wx, wy, f)) if lit else 0
            b = base
            if round_:
                q = u * moon
                b = base + (1 if q > .45 else 0) - (1 if q < -.35 else 0)
            joint = fv < 1 or fs < 1
            col = tone(b, lv, joint, h, 1 <= fv < 2)
            if moon and y < rim_to and lv < 2:
                e = (r - x) if moon > 0 else (x - l)
                if e == 0:
                    col = '8a78a0' if fv >= 1 else '5b4a72'
                elif e == 1 and fv >= 1 and h < .5:
                    col = '5b4a72'
            cv.px(x, y, col)


def roof(cv, cx, half, yb, h, bend, moon, seed, pw=1.35, arch=4, inner=None, rim='b9a9cc'):
    """witch hat seen from below: the eave bows up in the middle and shows its dark underside"""
    def edge(y):
        t = max(0, min(1, (y - (yb - h)) / h))
        w = max(.8, half * t ** pw)
        c = cx + bend * (1 - t) ** 2
        return c - w, c + w
    # underside
    for x in range(math.ceil(cx - half), math.floor(cx + half) + 1):
        u = (x + .5 - cx) / (half + .5)
        e = yb + arch * (1 - math.sqrt(max(0, 1 - u * u)))
        for y in range(int(e) - 1, int(e + 3.2 * math.sqrt(max(0, 1 - u * u)) + .5) + 1):
            cv.px(x, y, INK)
    cols = {}
    for y in range(yb - h, yb + arch + 1):
        l, r = edge(min(y, yb))
        if y > yb:
            l, r = cx - half, cx + half
        L, Rr = math.floor(l + .5), max(math.floor(l + .5) + 1, math.floor(r + .5) - 1)
        c, hw = (L + Rr + 1) / 2, (Rr - L + 1) / 2
        for x in range(L, Rr + 1):
            u = (x + .5 - c) / hw
            cu = math.sqrt(max(0, 1 - u * u))
            if y > yb + arch * (1 - cu) + .3:
                continue
            q = u * moon
            t = (y - (yb - h)) / h
            b = 4 if q > .3 else 3 if q > -.45 else 2
            # rows of scalloped tiles, bowed like the eave
            v = (y - (yb - h)) + arch * cu * t
            rowh = 6
            co = math.floor(v / rowh)
            fv = v - co * rowh
            tw = 6
            s = math.asin(max(-1, min(1, u))) / (math.pi / 2) * hw * 1.3 + (co % 2) * tw / 2 + 100 * tw
            st, fs = divmod(s, tw)
            hh = hsh(seed, co, st)
            col = VIO[b]
            if hw > 4 and co > 0:
                if fv < 1:
                    col = VIO[b - 1]
                elif fs < 1 and fv >= 1 and fv < 4 and hh < .8:
                    col = VIO[b - 1]
                elif hh < .16 and q > -.3 and fv >= 4:
                    col = VIO[min(5, b + 1)]
            cols[(x, y)] = (col, x - L, Rr - x)
    for (x, y), (col, a, b) in cols.items():
        e = b if moon > 0 else a
        if e == 0:
            col = rim if y % 6 else '8a78a0'
        elif e == 1 and y % 6:
            col = '8a78a0' if y % 6 < 4 else '59406a'
        elif e in (2, 3) and a + b > 14 and y % 6 > 1:
            col = '59406a'
        if (x, y + 1) not in cols and e > 1:       # thin eave board
            col = VIO[4] if (x + .5 - cx) * moon > -half * .4 else VIO[3]
        cv.px(x, y, col)


WINDOWS = []


def window(cv, x, y, w, h, f, deep=True):
    """rect opening, stone hood with a little point, sill"""
    lv = torchlight(x + w / 2, y + h / 2, f)
    hood = BLU[min(5, lv + 1)] if lv >= 1 else '59406a'
    dark = BLU[lv - 1] if lv >= 1 else VIO[2]
    cv.rect(x - 1, y - 1, x + w, y + h - 1, dark)
    cv.hl(x - 1, x + w, y - 1, hood)
    cv.hl(x, x + w - 1, y - 2, hood)
    cv.hl(x - 1, x + w, y + h, hood)
    cv.rect(x, y, x + w - 1, y + h - 1, INK)
    if f == 0:
        WINDOWS.append([x + cv.ox, y + cv.oy, w, h])


def flag(cv, x, y, f, pole=10, n=13):
    for k in range(pole):
        cv.px(x, y + k, '8a78a0' if k else 'b9a9cc')
    for i in range(n):
        a = [0, 1, 1, 0, -1, -1][int((i * .55 - f * 1.5) % 6)] * (1 if i > 2 else 0)
        hh = round(lerp(8, 3, i / (n - 1)))
        for k in range(hh):
            yy = y + 1 + a + k + (8 - hh) // 2
            fold = (i * .55 - f * 1.5) % 6
            c = 'c8424f' if fold < 3 else '9c3d4c'
            if k == hh - 1:
                c = '74283b'
            cv.px(x + 1 + i, yy, c)


def banner(cv, x, y, w, h, f, seed):
    """hanging red cloth with a small bone skull, torn foot"""
    cv.hl(x - 2, x + w + 1, y - 1, '59406a'); cv.hl(x - 2, x + w + 1, y, INK)
    for i in range(w):
        foot = h - (abs(i - (w - 1) / 2) < w * .22) * 3 - int(3 * hsh(seed, i // 2)) + (1 if (i // 3 + f) % 4 == 0 else 0)
        for k in range(1, foot):
            c = '9c3d4c' if 2 <= i < w - 3 else '74283b'
            if i in (1, w - 2):
                c = 'c8424f' if i == 1 else '4a1a2c'
            if k == foot - 1:
                c = '4a1a2c'
            cv.px(x + i, y + k, c)
    sk = ('.###.', '#####', '#o#o#', '#####', '.#.#.')
    cv.art(x + w // 2 - 2, y + 7, sk, {'#': 'dccfb6', 'o': '4a1a2c'})


GX, FOOT = 120, 214
AR, ATOP = 29, 149          # opening half width, top


def in_arch(x, y, r, top):
    """slightly pointed arch opening"""
    u = abs(x + .5 - GX)
    if u >= r or y > FOOT:
        return False
    v = (top + r * 1.08 - (y + .5)) / (r * 1.08)
    return v <= 0 or u < r * max(0, 1 - v ** 2.1) ** .56


VPX, VPY = 120, 196                 # where the passage runs to, and where the screen zooms in
BX, BY, BW, BH = GX - AR + 3, ATOP + 4, 2 * (AR - 3), FOOT - ATOP - 3


def in_hole(x, y):
    return in_arch(x, y, AR - 3, ATOP + 4)


def gate(cv, f):
    # voussoirs: a ring of wedge stones
    for y in range(ATOP - 12, FOOT + 1):
        for x in range(GX - 40, GX + 40):
            if in_arch(x, y, AR + 9, ATOP - 9) and not in_arch(x, y, AR, ATOP):
                cy = ATOP + AR + 1
                if y < cy:
                    a = math.atan2(cy - y, x + .5 - GX) / math.pi * 13
                    k = math.floor(a); fr = a - k
                    joint = fr < .13
                    m = (k + .5) / 13 * math.pi
                    wx, wy = GX + math.cos(m) * (AR + 5), cy - math.sin(m) * (AR + 5)
                else:
                    k = 100 + (y - cy) // 8 + (50 if x > GX else 0); joint = (y - cy) % 8 == 0
                    wx, wy = GX + (AR + 4) * (1 if x > GX else -1), cy + ((y - cy) // 8 + .5) * 8
                lv = max(1, torchlight(wx, wy, f))
                rimout = not in_arch(x, y, AR + 8, ATOP - 8)
                rimin = in_arch(x, y, AR + 1, ATOP - 1)
                h = hsh(3, k)
                c = BLU[lv - 1] if joint or rimout else BLU[min(5, lv + 1)] if rimin else BLU[lv + (1 if h < .3 else 0)]
                cv.px(x, y, c)
    # the thickness of the wall, then nothing: room and bars show through
    for y in range(ATOP, FOOT + 1):
        for x in range(GX - AR, GX + AR):
            if in_hole(x, y):
                cv.a[y + cv.oy, x + cv.ox] = -1
            elif in_arch(x, y, AR, ATOP):
                c = BLU[1] if x < GX else BLU[0]
                if y > FOOT - 26: c = BLU[3] if y > FOOT - 14 else BLU[2]
                if (y - ATOP - AR) % 8 == 1 and y > ATOP + AR: c = BLU[0]
                cv.px(x, y, c)
    cv.hl(GX - AR, GX + AR - 1, FOOT + 1, INK)
    # keystone skull
    sk = ('..#######..', '.#########.', '###########', '##oo###oo##', '##oo###oo##', '#####o#####', '.#########.',
          '..#.#.#.#..')
    cv.art(GX - 5, ATOP - 11, ['.' + 'k' * 9 + '.'] + ['k' * 11] * 8 + ['.' + 'k' * 9 + '.'], {'k': '10192d'})
    cv.art(GX - 5, ATOP - 10, sk, {'#': 'b9a9cc', 'o': INK})
    cv.hl(GX - 3, GX + 2, ATOP - 10, 'dcdbe8'); cv.hl(GX - 4, GX, ATOP - 9, 'dcdbe8')


def hole_f(x, y):
    u = abs(x - GX)
    if u >= AR - 3 or y > FOOT + 1: return False
    r = AR - 3
    v = (ATOP + 4 + r * 1.08 - y) / (r * 1.08)
    return v <= 0 or u < r * max(0, 1 - v ** 2.1) ** .56


def room():
    """the first room, seen from its doorstep: a vaulted passage going down by steps, two torches, a dark end"""
    cv = Cv(BW, BH, -BX, -BY)
    D = 44                                          # art px of depth for one more unit of distance
    lamps = [(GX - 24, 180, .62 * D), (GX + 24, 180, .62 * D)]
    spring = ATOP + 4 + 28
    treads = (1, 1.42, 1.72, 2.08, 2.55, 3.2)       # where each step begins
    for y in range(BY, BY + BH):
        for x in range(BX, BX + BW):
            dx, dy = x + .5 - VPX, y + .5 - VPY
            lo, hi = 0, 60
            for _ in range(24):
                m = (lo + hi) / 2
                if hole_f(VPX + dx * m, VPY + dy * m): lo = m
                else: hi = m
            z = max(1, lo)
            bx, by = VPX + dx * z, VPY + dy * z
            Z = (z - 1) * D
            if z > 4.6:
                cv.px(x, y, INK); continue
            lv = 0
            for lx, ly, lz in lamps:
                lv += 4.6 * max(0, 1 - math.sqrt((bx - lx) ** 2 + (by - ly) ** 2 + (Z - lz) ** 2) / 52)
            if by >= FOOT + .6:                     # floor and steps
                i = max(k for k, t in enumerate(treads) if z >= t)
                edge = i + 1 < len(treads) and y == math.floor(VPY + (FOOT + 1 - VPY) / treads[i + 1])
                g = 3.9 - 1.0 * i - abs(bx - GX) / 22
                c = max(0, min(5, int(g + .5)))
                if edge: c = min(6, c + 2 if i < 3 else c + 1)
                elif i == 0 and (abs((bx - GX) % 17) < .8): c -= 1
                cv.px(x, y, BLU[max(0, c)] if g > -.6 else BLU[0] if z < 3.4 else INK); continue
            if by > spring: s, wall = (by - spring) / 7.5 + 40, True
            else: s, wall = math.atan2(spring - by, bx - GX) / math.pi * 11, False
            co = math.floor(s)
            q = Z / 15 + (co % 2) * .5 + .3 * hsh(91, co)
            st = math.floor(q)
            h = hsh(92, co, st, bx > GX)
            rib = .30 < (z - 1) % 1.15 < .47 and z < 4       # stone ribs carry the vault
            joint = z < 1.8 and ((s - co) * (7.5 if wall else 8) < .9 * z or (q - st) * 15 < 1.1 * z)
            k = int(max(0, min(4.6, lv + (h - .5) * (.7 if z < 1.9 else 0))))
            if rib: k = min(5, k + 1)
            elif joint: k -= 1
            cv.px(x, y, BLU[max(0, k)] if z < 3.9 else INK)
    # the torches
    for x in (GX - 15, GX + 14):
        y = 185
        cv.art(x - 2, y - 7, ('..1..', '..2..', '.121.', '.232.', '12421', '13431', '.242.', '#####', '.###.', '..#..'),
               {'1': '3c7cbe', '2': '5a9edc', '3': '94c8f2', '4': 'eaf7ff', '#': INK})
    return cv


def bars():
    """the portcullis let all the way down; the game draws it BARS_UP rows higher and slides it up to open"""
    cv = Cv(BW, BH, -BX, -BY)
    for x in range(GX - 24, GX + 25, 8):
        for y in range(BY, FOOT + 1):
            for i in (-1, 0, 1):
                if y > FOOT - 3 and i: continue
                lit = i == (1 if x < GX else -1)
                cv.px(x + i, y, ('3c7cbe' if y > FOOT - 26 else '2f5c92' if y > FOOT - 44 else '23405f') if lit else INK)
    for y0 in (BY + 5, BY + 20, BY + 35, BY + 50):
        for x in range(BX, BX + BW):
            cv.px(x, y0, INK); cv.px(x, y0 + 1, INK)
            r = (x - GX + 24) % 8
            if r in (2, 3, 4, 5, 6): cv.px(x, y0 - 1, '2f5c92' if y0 > BY + 12 else '23405f')
            if r == 0: cv.px(x, y0, '2f5c92')       # rivets
    return cv


BARS_UP = 16


def merlons(cv, x0, x1, y, w, gap, h, f, moon=0, seed=1):
    x = x0
    for xx in range(x0 - 2, x1 + 3):            # a dark breath between the parapet and what stands behind it
        up = (xx - x0) % (w + gap)
        for yy in range(y - 1 if up <= w or up == w + gap - 1 else y + 1, y + h):
            if cv.get(xx, yy): cv.px(xx, yy, '120a18')
    while x + w - 1 <= x1:
        for j in range(h):
            for i in range(w):
                lv = torchlight(x + w / 2, y, f)
                c = tone(3, lv, False, hsh(seed, x))
                if j == 0: c = '59406a' if lv < 2 else BLU[lv + 1]
                if moon and (i == w - 1 if moon > 0 else i == 0) and lv < 2: c = '8a78a0'
                cv.px(x + i, y + j, c)
        x += w + gap


def corbels(cv, x0, x1, y, f):
    """the parapet leans out over us: a row of little arches with shadow under them"""
    for x in range(x0, x1 + 1):
        p = (x - x0) % 8
        for j in range(7):
            lv = 0
            solid = p in (0, 7) or j == 0 or (j == 1 and p in (1, 6)) if j < 5 else p in (0, 7) and j < 6
            cv.px(x, y + j, tone(3, lv, False, .5) if solid else VIO[0 if j < 4 else 1] if lv < 2 else BLU[0])


def flame(cv, cx, base, f, h=30, w=8.2, ph=0):
    p = f * math.pi / 2 + ph
    H = h + (0, 2, -1, 1)[(f + int(ph)) % 4]
    def tongue(cx, H, w, c, sway, lift=0):
        for k in range(H):
            t = k / H
            ww = w * (math.sin(math.pi * min(1, (t * .86 + .2))) ** .8) * (1 - t * .35)
            off = sway * math.sin(t * 3.6 - p) * t * 1.5
            l, r = round(cx + off - ww), round(cx + off + ww) - 1
            if r < l: r = l
            cv.hl(l, r, base - lift - k, c)
    side = 1 if f % 2 else -1
    tongue(cx - side * 4, int(H * .62), w * .62, '2f5c92', 1.6)
    tongue(cx, H, w, '2f5c92', 2.4)
    tongue(cx, int(H * .84), w * .82, '3c7cbe', 2.2)
    tongue(cx + side * 3, int(H * .5), w * .5, '3c7cbe', 1.6)
    tongue(cx, int(H * .66), w * .64, '5a9edc', 1.8)
    tongue(cx, int(H * .5), w * .5, '94c8f2', 1.4)
    tongue(cx, int(H * .32), w * .34, 'eaf7ff', .8)
    for dx, dy, c in (((-6, 34, '5a9edc'), (5, 26, '3c7cbe')), ((6, 31, '94c8f2'), (-6, 24, '3c7cbe')),
                      ((5, 37, '3c7cbe'), (-7, 28, '5a9edc')), ((-4, 38, '3c7cbe'), (7, 29, '94c8f2')))[(f + int(ph)) % 4]:
        cv.rect(cx + dx, base - dy, cx + dx, base - dy + 1, c)


def brazier(cv, cx, f, ph, inner):
    """iron bowl on a worn stone post; inner = side toward the gate"""
    y0, y1 = 202, 236
    for y in range(y0, y1 + 1):
        w = 7 if y > y0 + 3 else 9
        if y > y1 - 5: w = 10
        for x in range(cx - w, cx + w):
            u = (x + .5 - cx) / w * inner
            j = (y - y0 - 4) % 9 == 0 or y == y1 - 5 or y == y0 + 3
            lv = 3 if y < y0 + 4 else 2
            if u > .5: lv += 1
            if u < -.35: lv -= 1
            if y > y0 + 16: lv = max(1, lv - 1) if u < .5 else lv
            c = BLU[max(0, lv - (1 if j else 0))]
            if y == y0 or y == y1 - 4: c = BLU[min(5, lv + 1)]
            cv.px(x, y, c)
    bowl = ('#....................#', '##..................##', '######################', '.####################.', '..##################..',
            '....##############....', '.......########.......', '........######........', '.......########.......')
    flame(cv, cx, 193, f, ph=ph)
    cv.art(cx - 11, 192, bowl, {'#': INK})
    cv.hl(cx - 9, cx + 8, 194, '5a9edc')
    cv.hl(cx - 9, cx - 5, 195, '2f5c92'); cv.hl(cx + 4, cx + 8, 195, '2f5c92')
    cv.hl(cx - 6, cx + 5, 197, '23405f')
    cv.hl(cx - 7, cx + 6, 201, '3c7cbe')


def steps(cv, f):
    y = FOOT + 1
    hw = 39
    for i in range(5):
        th, rh = (2, 3) if i < 2 else (3, 3)
        for x in range(GX - hw, GX + hw):
            u = (x + .5 - GX) / hw
            sag = 1 if abs(u + .06 * (i % 2)) < .42 else 0
            chip = hsh(11, i, (x + 3 * i) // 4)
            for j in range(th + rh):
                yy = y + j
                block = math.floor((x - GX + 400 + i * 9) / 17)
                fs = (x - GX + 400 + i * 9) % 17
                bx = block * 17 + 8 - 400 - i * 9 + GX
                g = groundlight(x, yy, f)
                if j < th + sag:
                    c = BLU[min(6, g + 1)] if g else VIO[4]
                    if j == 0 and g >= 1: c = BLU[min(6, g + 2)]
                    if chip < .1 and j == 0 and abs(u) > .3: c = BLU[max(0, g - 1)] if g else VIO[3]
                else:
                    g2 = max(0, groundlight(bx, yy, f) - 2)
                    c = BLU[g2] if g else VIO[2]
                    if fs == 0: c = VIO[1]
                    if j == th + rh - 1: c = VIO[1]
                cv.px(x, yy, c)
        y += th + rh
        hw += 5
    return y


def ground_y(x):
    return 214 + int(((x - 120) / 120) ** 2 * 14)


def path_edges(y, form):
    if form == 'tall':
        t = (y - 243) / 233
        return 78 - 42 * t, 162 + 42 * t
    t = (y - 243) / 233
    k = 420 * t * t
    return 78 - 60 * t - k, 162 + 34 * t - k


def horizon(x, form):
    if form == 'tall' or x > 40:
        return ground_y(x)
    return ground_y(40) + round(13 * (1 - math.cos(min(1, (40 - x) / 150) * math.pi)) / 2) + round(3 * math.sin((40 - x) / 37))


def land(cv, f, form):
    x0, x1 = -cv.ox, cv.w - cv.ox
    yb = cv.h - cv.oy
    tall = form == 'tall'
    for x in range(x0, x1):
        gy = horizon(x, form)
        fold = 292 + round(7 * math.sin(x / 29 + 1)) if tall else 999
        fold2 = 366 + round(6 * math.sin(x / 24 + 4)) if tall else 999
        for y in range(gy, yb):
            g = turf(x, y, f)
            base = '120a18' if y >= fold2 else '1b0f22'
            if fold <= y < fold + 2 or fold2 <= y < fold2 + 2: base = '241530'
            c = [base, '10192d', '172942', '23405f', '23405f'][g]
            if y - gy < 2: c = BLU[g + 1] if g > 1 else '3a2347'
            cv.px(x, y, c)
    # grass in loose drifts
    for i in range(96 if tall else 80):
        x, y = x0 + int(hsh(61, i) * (x1 - x0)), 224 + int(hsh(62, i) ** 1.05 * (yb - 226))
        if y < horizon(x, form) + 8 or (y < 250 and abs(x - 118) < 74): continue
        a, b = path_edges(max(238, y), form)
        if a - 9 < x < b + 3: continue
        g = turf(x + 2, y, f)
        tuft(cv, x, y, BLU[g + 1] if g else '3a2347' if y < 366 else '241530', i)
    # path: courses of worn flagstones, larger as they come nearer
    y, i = 240, 0
    while y < yb:
        rh = int(6 + i * 1.7)
        n = 5
        cuts = [0] + [(k + (hsh(21, i, k) - .5) * .5) / n for k in range(1, n)] + [1]
        for yy in range(y, min(yb, y + rh)):
            l, r = path_edges(yy, form)
            for k in range(n):
                a, b = round(lerp(l, r, cuts[k])), round(lerp(l, r, cuts[k + 1])) - 1
                if k == 0: a += round(3 * hsh(22, i))
                if k == n - 1: b -= round(3 * hsh(23, i))
                cxs = (a + b) / 2
                g = groundlight(cxs, y + rh * .5, 0)      # whole slabs must not blink with the flames
                h = hsh(24, i, k)
                far = y > 372
                for x in range(a, b + 1):
                    jx = x == b or yy == y + rh - 1
                    corner = (x in (a, b - 1)) and yy in (y, y + rh - 2)
                    if g:
                        c = BLU[g] if h > .25 else BLU[max(0, g - 1)]
                        if yy == y and h > .4: c = BLU[g + 1]
                        if jx or corner: c = BLU[max(0, g - 2)] if g > 1 else '1b0f22'
                    else:
                        c = '3a2347' if h > (.75 if far else .45) else '241530'
                        if yy == y and h > .6: c = '59406a'
                        elif yy == y and far: c = '3a2347'
                        if jx or corner: c = '120a18' if far else '1b0f22'
                    cv.px(x, yy, c)
                # a crack here and there
                if hsh(25, i, k) < .16 and rh > 9 and y < yy < y + rh * .6:
                    xx = a + int((b - a) * (.3 + .4 * hsh(26, i, k))) + int(2.2 * math.sin(yy * (.5 + .6 * hsh(29, i, k)) + 3 * hsh(30, i, k)))
                    cv.px(xx, yy, BLU[max(0, g - 2)] if g > 1 else '1b0f22')
        y += rh
        i += 1
    # the grass creeps over its edges; loose stones lie beside it
    y, i = 252, 0
    while y < yb + 4:
        for s in (0, 1):
            e = path_edges(y, form)[s]
            h = hsh(27, i, s)
            x = round(e + (h - .5) * 8)
            g = turf(x, y, f)
            if h < .72:
                tuft(cv, x - 2, y, BLU[g + 1] if g else '3a2347', i + s)
            else:
                pebble(cv, x + (5 if s else -9), y, g, i)
        y += 5 + int(4 * hsh(28, i)); i += 1


def pebble(cv, x, y, g, k):
    a, b, c = (BLU[g + 1], BLU[g], BLU[g - 1]) if g else ('59406a', '3a2347', '241530')
    cv.art(x, y - 3, (('.aa..', 'abbb.', 'bbbbc', '.ccc.') if k % 2 else ('.aaa..', 'abbbb.', 'bbbbcc', '.cccc.')), {'a': a, 'b': b, 'c': c})


def rock(cv, x, y, w, h, side, lv, seed=0):
    """a lump of the hill, foot on row y: three planes and an ink foot; side = where the light is"""
    P = [(0, 1), (.06, .5), (.25, .12), (.52, 0), (.8, .2), (.95, .55), (1, 1)]
    P = [(x + w * (a if side < 0 else 1 - a), y - h + 1 + h * (b + (.16 * (hsh(5, seed, i) - .5) if 0 < i < 6 else 0))) for i, (a, b) in enumerate(P)]
    hi, mid, lo = (BLU[min(5, lv + 1)], BLU[lv], BLU[max(0, lv - 1)]) if lv else ('3a2347', '241530', '1b0f22')
    cv.poly([(a + (.6 if a > x + w / 2 else -.6), b - .9) for a, b in P], INK)
    cv.poly(P, lo)
    m = (x + w * (.45 if side < 0 else .55), y + 1)
    cv.poly([P[0], P[1], P[2], P[3], m], mid)
    cv.poly([P[1], P[2], P[3], (x + w * (.36 if side < 0 else .64), y - h * .55)], hi)
    cv.hl(x, x + w - 1, y + 1, INK)


def stone_in(kind, u, v, w, h):
    """u = columns from the middle, v = rows from the top"""
    a = abs(u)
    if kind == 'cross':
        arm = w * .19
        return a < arm or (h * .2 <= v < h * .2 + arm * 1.9 and a < w / 2)
    if kind == 'gable': return a < w / 2 and v >= (a - 1) * .9
    if kind == 'broken': return a < w / 2 and v >= 3 + 1.6 * math.sin(u * 1.1) + u * .5
    return a < w / 2 and (v >= w * .4 or (w * .4 - v) ** 2 / (w * .4) ** 2 + a ** 2 / (w * .5) ** 2 < 1.04)


def grave(cv, kind, x, y, w, h, side, lean=0., f=0, bright=2):
    """a headstone, middle of its foot at (x, y); side = where the gate's light comes from"""
    rim = ('59406a', '2f5c92', '3c7cbe')[bright]
    top = ('59406a', '3c7cbe', '5a9edc')[bright]
    I = lambda i, j: 0 <= j < h and stone_in(kind, i - (w - 1) / 2, j, w, h)
    for j in range(h):
        dx = round(lean * (h - j) / h) - w // 2
        for i in range(-1, w + 1):
            if not I(i, j):
                if I(i - 1, j) or I(i + 1, j) or I(i, j + 1): cv.px(x + i + dx, y - h + j + 1, '120a18')
                continue
            e = next(k for k in range(1, w + 2) if not I(i + k * side, j))
            c = '3a2347' if e <= w * .62 else '241530'
            if e == 1: c = rim
            elif e == 2 and bright and h > 11: c = '23405f'
            if not I(i, j - 1) and e < w * .8: c = top
            cv.px(x + i + dx, y - h + j + 1, c)
    lx = x + round(lean * .5)
    if kind != 'cross' and h > 12:
        k = (y * 7 + x) % 2
        if k: cv.art(lx - 3, y - h + round(w * .36) + 1, ('..##..', '######', '..##..', '..##..', '..##..'), {'#': '1b0f22'})
        else: cv.hl(lx - 3, lx + 2, y - h // 2 - 1, '1b0f22'); cv.hl(lx - 3, lx, y - h // 2 + 1, '1b0f22')
    cv.hl(x - w // 2 - 2, x + w // 2 + 1, y + 1, '120a18')
    g = turf(x, y, f)
    c = BLU[g + 1] if g else '3a2347'
    tuft(cv, x - w // 2 - 3, y + 1, c, 2); tuft(cv, x + w // 2 - 2, y + 1, c, 0)


def lamppost(cv, x, y, d, f, i):
    """a leaning post with a small blue light on a crook"""
    H = 24
    P, Q = [(x, y), (x - d * 2, y - 9), (x + d * 1, y - 17), (x, y - H)], [(x, y - H), (x + d * 2, y - H - 6), (x + d * 9, y - H - 5), (x + d * 9, y - H + 1)]
    stroke(cv, P, 4, 4, INK); stroke(cv, Q, 3, 3, INK)
    stroke(cv, P, 2, 2, '241530'); stroke(cv, Q, 1, 1, '3a2347')
    for k in range(3, H - 4):                                       # the side toward its own light
        c = [xx for xx in range(x - 8, x + 9) if cv.get(xx, y - k) == '241530']
        if c and k > 5: cv.px(max(c) if d > 0 else min(c), y - k, '3a2347' if k < 12 else '23405f')
    lx, ly = x + d * 9 - 4, y - H + 1
    cv.art(lx, ly, ('...kkk...', '..kpppk..', '.kpppssk.', 'kkkkkkkkk', '.keeeeek.', '.keeeeek.', '.keeeeek.', '.keeeeek.', '.keeeeek.', 'kkkkkkkkk', '.kpppsk..', '..kkkk...'),
           dict(k=INK, p='5b4a72', s='3a2347', e='2f5c92'))
    fl = (('.b.', 'bcb', 'cwc', 'cwc'), ('b..', 'bcb', 'cwc', 'bwc'), ('.b.', '.cb', 'bwc', 'cwc'), ('..b', 'bcb', 'cwb', 'cwc'))[(f + 2 * i) % 4]
    cv.art(lx + 3, ly + 5, fl, dict(b='5a9edc', c='94c8f2', w='eaf7ff'))
    cv.hl(x - 3, x + 3, y + 1, '120a18')
    g = turf(x, y, f)
    tuft(cv, x - 4, y + 1, BLU[g + 1] if g else '3a2347', 2)


def tuft(cv, x, y, c, k=0):
    rows = (('..#..', '#.#.#', '.###.'), ('.#...#', '.##.#.', '#.###.', '.####.'), ('#..#', '.##.'))[k % 3]
    cv.art(x, y - len(rows) + 1, rows, {'#': c})


def bat(cv, x, y, f, c):
    up = ('##.........##', '.###.#.#.###.', '..#########..', '...#######...', '.....###.....', '......#......')
    mid = ('.....#.#.....', '.###########.', '#############', '##..#####..##', '#.....#.....#')
    dn = ('.....#.#.....', '....#####....', '..#########..', '.####.#.####.', '.##...#...##.', '.#.........#.')
    r = (up, mid, dn, mid)[f]
    cv.art(x, y + (0, 0, -1, 0)[f], r, {'#': c})


def castle(cv, f, up=0):
    cv.oy += up
    # tall right tower, flared head
    body(cv, (158, 173), (156, 176), 112, 186, -1, f, ch=6, cw=9, seed=5, base=2, rim_to=168, lit=False)
    body(cv, (153, 178), (155, 176), 92, 111, -1, f, ch=6, cw=9, seed=6, base=2)
    corbel_ring(cv, 153, 178, 111)
    roof(cv, 166, 17, 90, 36, 7, -1, 31)
    # keep
    body(cv, (91, 125), (89, 128), 114, 150, 1, f, ch=7, cw=10, seed=7, base=2)
    body(cv, (86, 130), (88, 128), 92, 113, 1, f, ch=7, cw=10, seed=8, base=2)
    corbel_ring(cv, 86, 130, 113)
    roof(cv, 108.5, 27, 90, 43, -13, 1, 32, pw=1.4, arch=5)
    window(cv, 97, 99, 4, 7, f); window(cv, 113, 99, 4, 7, f)
    if not up: window(cv, 105, 121, 4, 6, f)
    window(cv, 104, 75, 3, 5, f)
    window(cv, 164, 98, 4, 6, f); window(cv, 165, 119, 3, 6, f)
    cv.oy -= up
    # a low wall runs back from the gatehouse to the small tower
    body(cv, (158, 178), (158, 178), 172, 215, 0, f, ch=7, cw=11, bulge=0, seed=19, round_=False, base=2, least=0)
    cv.hl(158, 178, 171, '59406a')
    # curtain wall over the gate
    body(cv, (72, 160), (72, 160), 137, 215, 0, f, ch=8, cw=13, bulge=0, seed=9, round_=False, base=3, least=1)
    for y in range(144, 216): cv.px(161, y, INK); cv.px(162, y, INK)
    merlons(cv, 82, 162, 129, 9, 5, 8, f)
    corbels(cv, 80, 161, 137, f)
    # left tower: squat, close to us
    body(cv, (54, 80), (50, 82), 126, 217, 1, f, ch=8, cw=12, seed=10, bulge=5, rim_to=134, base=2)
    body(cv, (50, 84), (53, 81), 118, 131, 1, f, ch=7, cw=12, seed=12, bulge=5, base=2)
    corbel_ring(cv, 50, 84, 131)
    roof(cv, 67, 22, 116, 36, -8, 1, 33, arch=5)
    window(cv, 65, 121, 4, 6, f)
    window(cv, 64, 142, 4, 8, f)
    # small low tower on the right, standing by itself
    body(cv, (171, 188), (168, 190), 161, 218, -1, f, ch=7, cw=10, seed=13, bulge=4, rim_to=170, base=2)
    roof(cv, 179.5, 15, 156, 28, 5, -1, 34, pw=1.2, arch=4)
    window(cv, 180, 167, 4, 7, f)
    window(cv, 181, 191, 3, 6, f)
    banner(cv, 54, 158, 11, 29, f, 1)
    gate(cv, f)
    flag(cv, 59, 72, f)
    flag(cv, 172, 45 + up, (f + 1) % 4)


def corbel_ring(cv, l, r, y):
    c, hw = (l + r + 1) / 2, (r - l + 1) / 2
    for x in range(l, r + 1):
        u = (x + .5 - c) / hw
        e = y - round(2.5 * math.sqrt(1 - u * u))
        cv.px(x, e + 1, VIO[1]); cv.px(x, e + 2, VIO[0])
        if (x - l) % 4 < 2: cv.px(x, e + 3, VIO[0])


def pine(cv, x, y, h, w, c, tiers=3):
    for k in range(h):
        t = (k + 1) / h
        q = (t * tiers) % 1 or 1
        ww = max(0, w * (t * .62 + .38 * q * (.4 + .6 * t)) - .3)
        cv.hl(math.floor(x - ww + .5), math.floor(x + 1 + ww + .5), y - h + 1 + k, c)


def sky(form):
    up = UP[form]
    w, h = SIZE[form]
    ox, oy = OFF[form]
    cv = Cv(w, h, 0, 0)
    bands = [(0, '241530'), (58 + oy, '3a2347'), (150 + oy, '59406a'), (h, None)]
    for (y0, c), (y1, d) in zip(bands, bands[1:]):
        cv.rect(0, y0, w - 1, y1 - 1, c)
        if d:
            for y in (y1 - 2, y1 - 1):
                for x in range(y % 2, w, 2):
                    cv.px(x, y, d)
    for i in range(46 if form == 'tall' else 80):
        x, y = int(hsh(41, i) * w), int(hsh(42, i) * (150 + oy))
        k = hsh(43, i)
        if 40 < x - ox < 204 and y - oy > 44: continue
        c = '8a78a0' if k < .6 else 'b9a9cc'
        cv.px(x, y, c)
        if k > .86:
            for d in ((1, 0), (-1, 0), (0, 1), (0, -1)): cv.px(x + d[0], y + d[1], '59406a')
            cv.px(x, y, 'f6eedb')
    cv.ox, cv.oy = ox, oy
    mx, my, R = MOON
    my += up
    cv.disc(mx, my, R + 13, '3a2347')
    for y in range(my - R - 16, my + R + 17):
        for x in range(mx - R - 16, mx + R + 17):
            d = math.hypot(x - mx, y - my)
            if R + 11.5 < d < R + 14 and (x + y) % 2: cv.px(x, y, '3a2347')
    cv.disc(mx, my, R + 6, '59406a')
    cv.disc(mx, my, R, 'b9a9cc')
    cv.disc(mx - 2, my - 2, R - 1, 'dcdbe8', lambda x, y: (x - mx) ** 2 + (y - my) ** 2 <= R * R)
    cv.disc(mx - 6, my - 6, R - 9, 'f6eedb')
    for x, y, r, c in ((mx + 7, my - 24, 4, 'dcdbe8'), (mx - 3, my - 13, 2, 'dcdbe8'), (mx + 2, my + 3, 6, 'dcdbe8'), (mx - 9, my + 15, 3, 'dcdbe8'),
                       (mx + 21, my - 8, 4, 'b9a9cc'), (mx + 13, my + 21, 5, 'b9a9cc'), (mx - 3, my + 28, 2, 'b9a9cc')):
        cv.disc(x, y, r, c)
    # far hills and pines
    cv.ox = cv.oy = 0
    for x in range(w):
        xx = x - ox
        y1 = 176 + oy + int(9 * math.sin(xx / 31 + 1) + 5 * math.sin(xx / 13))
        cv.rect(x, y1, x, h - 1, '3a2347')
        y2 = 196 + oy + int(6 * math.sin(xx / 23 + 3))
        cv.rect(x, y2, x, h - 1, '241530')
    spots = ((6, 30), (14, 22), (38, 26), (200, 24), (209, 32), (229, 22)) if form == 'tall' else ((8, 26), (20, 34), (31, 24), (92, 22), (102, 30), (176, 28), (186, 20), (432, 26), (443, 34), (468, 24))
    for x, hh in spots:
        pine(cv, x, 206 + oy, hh, hh * .24, '241530')
    return cv


CLOUD0 = {'tall': (225, 287), 'wide': (878, 404)}        # so that the moon is clear when the screen opens


def clouds(form):
    """long low clouds: heaped in the middle, lit along the top by the moon, frayed at both ends"""
    w, h = SIZE[form]
    w *= 2
    cv = Cv(w, h)
    oy = OFF[form][1]
    n = 6 if form == 'tall' else 11
    for i in range(n):
        x = int((i + .5 * hsh(51, i)) * w / n) + CLOUD0[form][i % 2]
        y = (oy + 74 if i % 2 else oy + 107) + int(hsh(52, i) * 9)
        L = 44 + int(hsh(53, i) * 34)
        H = []
        for k in range(L):
            t = (k + .5) / L
            q = 0
            for b in range(5):                      # humps
                c0, r = .2 + .15 * b + .06 * (hsh(54, i, b) - .5), .09 + .05 * hsh(55, i, b)
                q = max(q, (3 + 5 * hsh(56, i, b)) * math.sqrt(max(0, 1 - ((t - c0) / r) ** 2)))
            H.append(int(round(q)))
        for k in range(L):
            edge = min(k, L - 1 - k)
            lo = 2 if edge > 9 else 1 if edge > 3 else 0
            if hsh(57, i, k // 7) < .4 and edge > 9: lo = 3
            for j in range(-H[k], lo + 1): cv.px((x + k) % w, y + j, '241530')
            if H[k]: cv.px((x + k) % w, y - H[k], '5b4a72')
            elif edge > 5 and hsh(58, i, k // 4) < .7: cv.px((x + k) % w, y, '5b4a72')
        for d in (-3, -2, -1, L, L + 1, L + 2): cv.px((x + d) % w, y + (1 if d in (-3, L + 2) else 0), '241530')
    return cv


def tree(cv, x, y, h, c, m=1, w=9):
    def S(p, a, b):
        stroke(cv, [(x + m * u * h / 34, y - v * h / 34) for u, v in p], a, b, c)
    S([(0, -2), (1, 10), (-3, 16), (0, 24)], w, w * .4)
    S([(0, 24), (2, 31), (9, 35), (10, 28)], w * .4, 1)
    S([(-1, 20), (-4, 30), (-12, 36), (-12, 27)], w * .4, 1)
    S([(0, 13), (5, 17), (12, 24), (15, 15)], w * .45, 1)
    S([(-1, 12), (-7, 14), (-12, 22), (-15, 13)], w * .45, 1)
    S([(0, 1), (4, -1), (8, -3)], w * .6, 2)
    S([(0, 1), (-4, -1), (-8, -3)], w * .6, 2)


def fence(cv, x0, x1, y, foot, seed):
    """crooked iron railings: every bar leans its own way, one has dropped out"""
    sag = lambda x: round(2.5 * math.sin((x + 9 * seed) / 10))
    for r in (10, 38):
        for x in range(x0, x1 + 1):
            cv.px(x, y + r + sag(x), '3a2347'); cv.px(x, y + r + 1 + sag(x), INK); cv.px(x, y + r + 2 + sag(x), INK)
    for k, x in enumerate(range(x0 + 3, x1, 7)):
        if k == 3: continue
        top = y + int(5 * hsh(seed, k)); lean = (hsh(seed, k, 1) - .5) * 3.4
        at = lambda yy: x + round(lean * (foot - yy) / (foot - top))
        for yy in range(top + 4, foot): cv.rect(at(yy), yy, at(yy) + 1, yy, INK)
        for yy in range(top + 5, foot - 6): cv.px(at(yy) + (1 if seed == 1 else 0), yy, '241530')
        cv.art(at(top) - 1, top, ('.##.', '####', '####', '.##.', '.##.'), {'#': INK})
        cv.px(at(top), top + 1, '59406a'); cv.px(at(top) + 1, top + 1, '3a2347')


def post(cv, x, y, foot, inner):
    """gate post with a skull on top"""
    cv.rect(x - 7, y, x + 7, y + 3, INK)
    cv.rect(x - 5, y + 4, x + 5, foot - 8, INK)
    cv.rect(x - 7, foot - 8, x + 7, foot, INK)
    e = 5 * inner
    cv.rect(x + e, y + 5, x + e, foot - 10, '3a2347')
    cv.hl(x - 6, x + 6, y, '3a2347'); cv.hl(x - 6, x + 6, foot - 8, '241530')
    for k in range(y + 16, foot - 10, 13): cv.hl(x - 5, x + 5, k, '1b0f22'); cv.px(x + e, k, INK)
    sk = ('..#####..', '.#######.', '#########', '#oo###oo#', '#oo###oo#', '####o####', '.#######.', '..#.#.#..')
    cv.art(x - 5, y - 9, ('...#####...', '..#######..', '.#########.') + ('###########',) * 4 + ('.#########.', '..#######..'), {'#': INK})
    cv.art(x - 4, y - 8, sk, {'#': '8a78a0', 'o': INK})
    cv.hl(x - 2, x + 2, y - 8, 'b9a9cc'); cv.hl(x - 3, x + 2, y - 7, 'b9a9cc')


def front(form):
    """nearest grass, tall in the corners and gone where the path runs"""
    w, h = SIZE[form]
    cv = Cv(w, h)
    ox, oy = OFF[form]
    if form == 'tall':
        fence(cv, 0, 34, 350, 402, 1); fence(cv, 206, 239, 354, 406, 2)
        post(cv, 40, 344, 402, 1); post(cv, 200, 348, 406, -1)
        # grass round their feet
        for x in range(w):
            if 50 < x < 190: continue
            y0 = (403 if x < 120 else 407) + round(1.5 * math.sin(x / 7))
            k, q = divmod(x, 6)
            b = max(0, 3 + int(6 * hsh(75, k)) - 3 * abs(q - int(1 + 4 * hsh(76, k))))
            for y in range(y0 - b, y0 + 2): cv.px(x, y, '120a18')
        floor = lambda x: 500 - int(62 * max(0, (abs(x - 120) - 78) / 42) ** .7)
    else:
        floor = lambda x: 263 - int(16 * max(0, (90 - x) / 90) + 16 * max(0, (x - 380) / 100)) + int(24 * max(0, min(1, (78 - abs(x - 302)) / 34)))
    for x in range(w):
        y0 = floor(x) + round(2 * math.sin(x / 11))
        k, q = divmod(x, 9)
        peak, lean = 3 + int(9 * hsh(71, k)), int(2 + 5 * hsh(72, k))
        blade = max(0, peak - 3 * abs(q - lean)) + max(0, 4 - 3 * abs((x + 4) % 9 - 4))
        for y in range(min(h, y0 - blade), h): cv.px(x, y, INK)
    return cv


# ---------------------------------------------------------------- the two who are home
CW, CH = 30, 26                     # one frame of the cat; its feet stand on the last row
CATX = GX - 5                       # left column of the frame


def eyes(cv, x, y, tall=0, gap=6):
    for ex in (x, x + gap):
        cv.rect(ex, y, ex + 3, y + 4 + tall, 'eaf7ff')
        for a, b in ((0, 0), (3, 0), (0, 4 + tall), (3, 4 + tall)): cv.px(ex + a, y + b, '5a9edc')


def cat(k):
    cv = Cv(CW, CH)
    F = CH - 1
    X = 8                           # left column of the sitting body
    head = ('.#..........#.', '.##........##.', '.###......###.', '.############.', '##############', '##############', '##############',
            '##############', '##############', '##############', '.############.')
    trunk = ('..##########..', '.############.', '.############.', '##############', '##############', '##############')
    tails = {0: ((14, 0), (16, 0), (17, 1), (18, 3), (18, 5), (17, 6)), 1: ((14, 0), (16, 0), (18, 1), (19, 3), (19, 5), (20, 7)),
             2: ((14, 0), (16, 0), (18, 0), (20, 1), (21, 3), (20, 4)), 3: ((14, 0), (16, 0), (17, 1), (18, 3), (18, 5), (17, 6))}
    if k <= 4:
        up = 2 if k == 4 else 0
        t = tails.get(k, ((13, 1), (16, 3), (17, 6), (16, 9), (16, 12), (17, 14)))
        for (a, b), (c, d) in zip(t, t[1:]):
            n = max(abs(a - c), abs(b - d), 1)
            for i in range(n + 1):
                x, y = round(lerp(a, c, i / n)), round(lerp(b, d, i / n))
                if k == 4 and y > 0: cv.rect(X + x - 1, F - y, X + x + 1 + y % 2, F - y, INK)       # puffed up
                else: cv.rect(X + x - 1, F - y - 1, X + x, F - y, INK)
        for j, r in enumerate(trunk): cv.art(X, F - 5 + j, (r,), {'#': INK})
        if up: cv.rect(X + 2, F - 7, X + 11, F - 5, INK)
        y = F - 16 - up
        cv.art(X, y, head, {'#': INK})
        if up:
            cv.px(X + 1, y - 1, INK); cv.px(X + 12, y - 1, INK); cv.px(X + 2, y, INK); cv.px(X + 11, y, INK)
        cv.px(X + 2, y + 2, '74283b'); cv.px(X + 11, y + 2, '74283b')
        if k == 3:
            for ex in (2, 8): cv.hl(X + ex, X + ex + 3, y + 7, '94c8f2'); cv.px(X + ex, y + 6, '5a9edc'); cv.px(X + ex + 3, y + 6, '5a9edc')
        elif k == 4:
            for ex in (1, 8):
                cv.rect(X + ex, y + 4, X + ex + 4, y + 9, 'eaf7ff')
                for a, b in ((0, 4), (4, 4), (0, 9), (4, 9)): cv.px(X + ex + a, y + b, '5a9edc')
                cv.rect(X + ex + 1, y + 5, X + ex + 3, y + 8, INK); cv.px(X + ex + 1, y + 5, 'eaf7ff')
        else:
            eyes(cv, X + 2, y + 5)
            for ex in (2, 8): cv.rect(X + ex + 1, y + 6, X + ex + 2, y + 8, INK); cv.px(X + ex + 1, y + 6, 'eaf7ff')
        cv.hl(X + 2, X + 11, F - 5 - up, '9c3d4c'); cv.px(X + 7, F - 4 - up, 'dccfb6'); cv.px(X + 6, F - 4 - up, 'dccfb6')       # a collar with a bone bell
        cv.px(X + 4, F, '23405f'); cv.px(X + 9, F, '23405f')
    else:
        # it turns, shows its back and goes down the steps
        rows, x, y = {
            5: (('.........................', '..#....#.................', '..##..##.............##..', '.########............###.', '##########............###', '#eee######............###', '#ewo######...........###.',
                 '#eoo#######.........###..', '##########rr#######.###..', '.#########r############..', '..#####################..', '....##################...', '....##################...', '....#################....',
                 '....#####....#######.....', '....###.##...###.###.....', '....###.##...###..##.....', '...###..##..###..###.....'), 1, F),
            6: (('.........##', '..........#', '.........##', '.#....#..##', '.##..##.##.', '.######.##.', '########.##', '########.##', '########.##', '.######.##.', '.rrrrrr###.', '.########..', '##########.',
                 '##########.', '##########.', '##########.', '.###..###..', '.###..###..'), 6, F - 3),
            7: (('.......#.', '........#', '.#..#..##', '.####.##.', '######.#.', '######.##', '.####.##.', '.rrrr##..', '.######..', '.######..', '########.'), 4, F - 9),
            8: (('......#', '#....##', '######.', '######.'), 3, F - 13)}[k]
        cv.art(x, y - len(rows) + 1, rows, {'#': INK, 'r': '9c3d4c', 'e': 'eaf7ff', 'w': 'eaf7ff', 'o': INK})
        if k == 8: cv.px(4, F - 14, '94c8f2'); cv.px(7, F - 14, '94c8f2')       # one last look back
    return cv


GRUNT = '''
...........bb...............
..........bidb..............
........bbidddbb............
......bbiiddddidbb..........
.....biidddbbdddidb.........
....biddbbbgcbbbdddb........
...bidbbgggccggcbbddb.......
..bidbggccccccccgcbddb......
.bidbgccnncccccccccbddb.....
.bidbgcnccccccccccebdhb.....
.bibgcccccccccccccccbhb.....
.bibgccffccccccffccebhb.....
bidbgcffmfccccfmffcebddb....
bddbgcffffccccffffcebdhb....
.bibgcfkffcccckfffcebhb.....
.bibccffffccccffffcebhb.....
.bidbcccccccccccccebdhb.....
.bdddbcccccffccccebddhb.....
..bdddbgccccccccebddhb......
...bddbcekekekeebdhb........
...bbddbbbbbbbbbbdhbb.......
..biibdhddddddddhhbidb......
..biddbbdhhhhhhhbbbdhb......
.biddhbbbbbbbbbbbddbddb.....
bidddhbbbbbbbbbbbddbdddb....
biddhbbbbbbbbbbbbbddbdhb....
biddhbbbbbbbbbbbbbddbbhb....
bdhhbbbbbbbbbbbbbbbdbbhb....
bdhhbbbbbbbbbbbbbbbdbbhb....
'''.strip('\n').split('\n')
GW, GH = 28, 32                     # one frame of the guard
GUARDX, GUARDY = GX + 9, 106


def guard(k):
    """a grunt on watch: the moon behind it lights the edge of the hood, the parapet hides the rest"""
    cv = Cv(GW, GH, -GUARDX, -GUARDY)
    x0 = GX + 10
    dy = {0: 0, 1: 0, 2: 1, 3: 1, 4: 0, 5: 1, 6: 16}[k]
    top = 108 + dy
    key = {'b': '1b0f22', 'c': 'dccfb6', 'd': '74283b', 'e': 'a08f8c', 'f': '241530', 'g': 'f6eedb', 'h': '4a1a2c', 'i': '9c3d4c', 'k': '3a2347', 'm': 'b9a9cc', 'n': 'fffaf0'}
    look = 1 if k == 5 else 0
    G = GRUNT
    at = lambda i, j: G[j][i] if 0 <= j < len(G) and 0 <= i < len(G[j]) else '.'
    for j in range(len(G)):
        for i in range(28):
            ch = at(i, j)
            if ch == '.': continue
            c = key[ch]
            face = 6 <= j <= 19
            if ch in 'fmk' and face and j < 19 or (ch == 'f' and j == 17): c = 'dccfb6'       # eyes are drawn below
            if ch in 'id' and j < 21:                       # moonlight comes over the hood's shoulder
                above = at(i, j - 1) == 'b' and at(i, j - 2) == '.'
                if above or (at(i - 1, j) == 'b' and at(i - 2, j) == '.' and j < 12) or (at(i + 1, j) == 'b' and at(i + 2, j) == '.' and j < 12):
                    c = 'f2907f' if j < 8 else 'c8424f'
            cv.px(x0 + i, top + j, c)
    # eyes and nose
    ey = top + 11 + 2 * look
    if k == 4:
        for ex in (7, 15): cv.hl(x0 + ex, x0 + ex + 3, ey + 3, '241530')
    else:
        for ex in (6, 14):
            cv.rect(x0 + ex, ey + 1, x0 + ex + 3, ey + 4, '241530'); cv.hl(x0 + ex + 1, x0 + ex + 2, ey, '241530')
            gx, gy = (2, 1) if not look else (1, 3)
            cv.px(x0 + ex + gx, ey + gy, 'b9a9cc')
            if look: cv.px(x0 + ex + gx + 1, ey + gy, 'b9a9cc')
    ny = top + 17 + look
    cv.hl(x0 + 11, x0 + 12, ny, '241530')
    # the parapet stands before it
    for y in range(GUARDY, GUARDY + GH):
        for x in range(GUARDX, GUARDX + GW):
            solid = (x - 82) % 14 < 9
            if y >= (129 if solid else 137) or (k == 6 and y >= 131): cv.a[y - GUARDY, x - GUARDX] = -1
    # finger bones over the edge
    for hx in (GX + 18, GX + 23):
        cv.art(hx - 1, 127 if k != 6 else 128, ('.bbbb.', 'bgcgcb', 'bcecec', 'bcbcbb', '.b.b..') if k != 6 else ('.bbbb.', 'bgcgcb', 'bcbcbb', '.b.b..'), {'b': '1b0f22', 'g': 'f6eedb', 'c': 'dccfb6', 'e': 'a08f8c'})
    return cv


# ---------------------------------------------------------------- logo
LETTER = dict(
    S=(15, [[(5, 0), (12, 0), (15, 3), (15, 9), (11, 5), (7, 5), (5, 7), (5, 10), (8, 13), (10, 13), (15, 18), (15, 24), (9, 30), (6, 30),
             (0, 24), (0, 19), (5, 24), (8, 25), (10, 23), (10, 20), (7, 17), (5, 17), (0, 12), (0, 5)]], []),
    C=(13, [[(4, 0), (10, 0), (13, 3), (13, 9), (9, 5), (6, 5), (5, 6), (5, 22), (8, 25), (13, 20), (13, 24), (7, 30), (5, 30), (0, 25), (0, 4)]], []),
    O=(14, [[(6, 0), (8, 0), (14, 6), (14, 24), (8, 30), (6, 30), (0, 24), (0, 6)]], [[(5, 8), (7, 6), (9, 8), (9, 22), (7, 24), (5, 22)]]),
    U=(14, [[(0, 3), (3, 0), (5, 2), (5, 21), (8, 24), (9, 23), (9, 3), (12, 0), (14, 2), (14, 28), (12, 30), (9, 27), (6, 30), (4, 30), (0, 26)]], []),
    N=(14, [[(0, 3), (3, 0), (5, 2), (5, 5), (10, 0), (14, 4), (14, 27), (11, 30), (9, 28), (9, 8), (8, 7), (5, 10), (5, 27), (2, 30), (0, 28)]], []),
    D=(14, [[(0, 0), (8, 0), (14, 6), (14, 24), (8, 30), (0, 30), (2, 27), (2, 3)]], [[(7, 5), (10, 8), (10, 22), (7, 25)]]),
    R=(14, [[(0, 0), (9, 0), (13, 4), (13, 11), (10, 14), (14, 18), (14, 28), (12, 30), (9, 27), (9, 19), (7, 17), (7, 27), (4, 30), (0, 30), (2, 27), (2, 3)]],
       [[(7, 5), (8, 5), (9, 6), (9, 11), (7, 13)]]),
    E=(13, [[(0, 0), (11, 0), (13, 2), (13, 8), (10, 5), (7, 5), (7, 12), (9, 12), (11, 10), (11, 19), (9, 17), (7, 17), (7, 25), (9, 25), (13, 21), (13, 27),
             (10, 30), (0, 30), (2, 27), (2, 3)]], []),
    L=(14, [[(0, 0), (9, 0), (7, 3), (7, 25), (9, 25), (14, 20), (14, 27), (11, 30), (0, 30), (2, 27), (2, 3)]], []))
DRIP = {(0, 6): 5, (0, 9): 2, (1, 5): 7, (2, 6): 4, (3, 4): 3, (3, 11): 6, (4, 2): 2, (4, 10): 4, (5, 4): 7, (5, 8): 3, (6, 3): 3, (6, 11): 6,
         (7, 4): 5, (7, 9): 2, (8, 5): 3, (8, 10): 8}


def word(glint=None):
    LW, LH = 144, 46
    face = np.zeros((LH, LW), bool)
    x, top = 1, 2
    cv = Cv(LW, LH)
    wave = np.zeros((LH, LW), bool)
    for i, ch in enumerate('SCOUNDREL'):
        w, outs, holes = LETTER[ch]
        g = Cv(LW, LH)
        for p in outs:
            g.poly([(x + a, top + b) for a, b in p], 'f6eedb')
        for p in holes:
            o = Cv(LW, LH)
            o.poly([(x + a, top + b) for a, b in p], INK)
            g.a[o.a >= 0] = -1
        cv.a[g.a >= 0] = g.a[g.a >= 0]
        for (gi, dx), n in DRIP.items():
            if gi != i:
                continue
            cx = x + dx
            ys = [y for y in range(LH) if g.a[y, cx] >= 0]
            y0 = max(ys)
            for k in range(1, n + 1):
                cv.px(cx, y0 + k, 'c8424f')
                if k < n * .55 or k in (n - 1,) and n > 4:
                    cv.px(cx - 1, y0 + k, 'c8424f')
        x += w + 2
    m = cv.a >= 0
    a = cv.a
    for y in range(LH):
        for xx in range(LW):
            if not m[y, xx]:
                continue
            v = y - top
            dip = 24 + (0, 0, 1, 1, 2, 1, 1, 0, -1, -1, 0)[xx % 11]
            c = 'f6eedb' if v < 14 else 'dccfb6'
            if v >= dip:
                c = 'c8424f' if v < dip + 4 or v > 30 else '9c3d4c'
            lft, up = not m[y, xx - 1], not m[y - 1, xx]
            if v < 14 and (lft or up):
                c = 'fffaf0'
            elif 14 <= v < dip and not m[y, min(LW - 1, xx + 1)]:
                c = 'a08f8c'
            elif v == dip:
                c = '74283b' if not lft else c
            if glint is not None and v < dip and 0 <= (xx + y - glint) < 7:
                c = '94c8f2' if xx + y - glint in (0, 6) else 'eaf7ff'
            if glint is not None and v >= dip and 0 <= (xx + y - glint) < 4:
                c = 'f2907f'
            a[y, xx] = IDX[c]
    sh = np.zeros_like(m)
    sh[1:, 1:] |= m[:-1, :-1]
    sh[2:, 1:] |= m[:-2, :-1]
    sh &= ~m
    # a drop shadow only on letters, not on drips
    for y in range(LH):
        for xx in range(LW):
            if sh[y, xx]:
                a[y, xx] = IDX['74283b' if y < top + 31 else '4a1a2c']
    s = a >= 0
    big = np.zeros_like(s)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            big |= np.roll(np.roll(s, dy, 0), dx, 1)
    a[big & ~s] = IDX[INK]
    return cv


SIZE = {'tall': (240, 480), 'wide': (480, 270)}
OFF = {'tall': (0, 6), 'wide': (202, -4)}
UP = {'tall': 0, 'wide': 8}
MOON = (141, 88, 35)


def scene(form, f):
    global LAMP
    LAMP = LAMPS[form]
    cv = Cv(*SIZE[form], *OFF[form])
    tree(cv, 22, 236, 84, INK, -1, 7)
    tree(cv, 219, 236, 66, INK, 1, 6)
    castle(cv, f, UP[form])
    land(cv, f, form)
    # the castle grows out of the rock
    for x in range(48, 193):
        if cv.get(x, ground_y(x) - 1) and not 74 < x < 166: cv.hl(x, x, ground_y(x), INK); cv.hl(x, x, ground_y(x) + 1, INK)
    for i, (x, y, w, h, s, lv) in enumerate(((43, 221, 10, 7, 1, 0), (50, 224, 13, 11, 1, 2), (58, 227, 9, 6, 1, 3), (177, 227, 9, 7, -1, 3), (184, 223, 12, 11, -1, 2), (193, 221, 7, 5, -1, 0))):
        rock(cv, x, y, w, h, s, lv, i)
    for x, y, k in ((41, 222, 1), (47, 226, 0), (55, 229, 2), (176, 228, 2), (187, 226, 0), (197, 223, 1)):
        g = turf(x, y, f)
        tuft(cv, x, y, BLU[g + 1] if g else '3a2347', k)
    if form == 'wide':
        grave(cv, 'round', 24, 249, 12, 14, 1, -2, f); grave(cv, 'gable', 216, 244, 10, 11, -1, 1, f, 1); grave(cv, 'cross', -48, 244, 11, 14, 1, 1, f, 0)
        grave(cv, 'broken', -8, 240, 10, 8, 1, 0, f, 1)
    else:
        grave(cv, 'round', 32, 256, 12, 14, 1, -2, f); grave(cv, 'broken', 201, 254, 11, 9, -1, 1, f)
        grave(cv, 'cross', 25, 291, 13, 17, 1, 2, f, 1); grave(cv, 'gable', 211, 288, 13, 16, -1, 2, f, 1)
        grave(cv, 'round', 46, 322, 15, 18, 1, 2, f, 1); grave(cv, 'cross', 219, 326, 13, 18, -1, -2, f, 0); grave(cv, 'broken', 229, 347, 14, 11, -1, 0, f, 0)
        grave(cv, 'gable', 18, 336, 14, 17, 1, -1, f, 0)
    steps(cv, f)
    brazier(cv, 73, f, 0, 1)
    brazier(cv, 167, f, 2, -1)
    for i, (x, y, d) in enumerate(LAMP): lamppost(cv, x, y, d, f, i)
    for i, (x, y) in enumerate(((30, 90), (208, 92), (22, 52), (214, 54)) if form == 'tall' else ((-150, 26), (-52, 40), (16, 34), (232, 50), (-96, 92))):
        k = (f + i) % 4
        if k < 3: cv.px(x, y, ('8a78a0', 'f6eedb', '8a78a0')[k])
        if k == 1:
            for d in ((1, 0), (-1, 0), (0, 1), (0, -1)): cv.px(x + d[0], y + d[1], '8a78a0')
    bat(cv, 136, 66 + UP[form], f, INK)
    return cv


def save(im, name):
    a = np.array(im)
    flat = a.reshape(-1, 4)
    cols, inv = np.unique(flat, axis=0, return_inverse=True)
    q = Image.fromarray(inv.reshape(a.shape[:2]).astype(np.uint8), 'P')
    q.putpalette(cols[:, :3].tobytes())
    kw = {'transparency': 0} if cols[0][3] == 0 else {}
    q.save(os.path.join(OUT, name), optimize=True, **kw)


def strip(ims, down=False):
    w, h = ims[0].size
    st = Image.new('RGBA', (w, h * len(ims)) if down else (w * len(ims), h))
    for i, im in enumerate(ims): st.paste(im, (0, i * h) if down else (i * w, 0))
    return st


def main():
    os.makedirs(OUT, exist_ok=True)
    forms = ('tall', 'wide')
    at = lambda x, y: {k: [x + OFF[k][0], y + OFF[k][1]] for k in forms}
    lay = {'logoY': 4, 'logoWidth': 144, 'gate': at(VPX, VPY), 'windows': {}, 'box': {k: v + [BW, BH] for k, v in at(BX, BY).items()}, 'barsY': BARS_UP,
           'cat': {**at(CATX, FOOT - CH + 1), 'w': CW, 'h': CH, 'frames': 9}, 'guard': {**at(GUARDX, GUARDY), 'w': GW, 'h': GH, 'frames': 7},
           'flames': {k: [[x + OFF[k][0], 188 + OFF[k][1]] for x, _ in TORCH] for k in forms}}
    for form in forms:
        WINDOWS.clear()
        save(sky(form).img(), f'sky_{form}.png')
        save(clouds(form).img(), f'clouds_{form}.png')
        save(strip([scene(form, f).img() for f in range(4)], True), f'castle_{form}.png')
        save(room().img(), f'room_{form}.png')
        save(bars().img(), f'bars_{form}.png')
        save(front(form).img(), f'front_{form}.png')
        lay['windows'][form] = [list(v) for v in WINDOWS]
    save(strip([cat(k).img() for k in range(9)]), 'cat.png')
    save(strip([guard(k).img() for k in range(7)]), 'guard.png')
    save(strip([word(g).img() for g in (None, 4, 30, 56, 82, 108, 134, 160)]), 'logo.png')
    json.dump(lay, open(os.path.join(OUT, 'layout.json'), 'w'))


if __name__ == '__main__':
    main()
