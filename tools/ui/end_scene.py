#!/usr/bin/env python3
"""End-of-run picture for Scoundrel: one crooked castle, sunset (row 0, win) and blood moon (row 1, loss).

    python3 -I tools/ui/end_scene.py src/assets/ui [--preview]

Writes end_scene.png: 848 x 160, four 212 x 80 frames per row, and how each picture comes about, frames under each other:
end_dawn.png (win: the sun comes up, its light runs down the castle, the gate opens, banners fall, doves leave) and
end_rise.png (loss: the blood moon climbs behind a black castle until its eyes open). killer_eyes.png lights the sockets of
the skeleton that stands there, over the frames of its idle. Whole pixels, a fixed palette, no randomness.
"""
import math
import os
import sys
from PIL import Image

W, H, N = 212, 80, 4
SKEL_X = 44          # left column of the 48 x 48 skeleton the game draws on the loss
PAL = ('0a0610 120a18 1b0f22 241530 3a2347 59406a 5b4a72 8a78a0 b9a9cc 4a1a2c 74283b 9c3d4c c8424f f2907f '
       'a08f8c dccfb6 f6eedb fffaf0 9896ad dcdbe8 2e1c20 5a3c2c 8e6a34 cba352 f6e3a4 3b5488 7fa9dc dff0ff '
       '4b2c86 a874f0').split()
C = {p: tuple(int(p[i:i + 2], 16) for i in (0, 2, 4)) for p in PAL}

WIN = dict(
    night=False,
    sky=((0, '59406a'), (6, '8a78a0'), (26, 'f2907f'), (38, 'f6e3a4')), sun='fffaf0', halo='f6e3a4',
    far='8a78a0', mid='5b4a72', midpine='59406a',
    hill=('f6e3a4', 'cba352', '8e6a34'), path=('f6eedb', 'dccfb6'),
    front=('8e6a34', '5a3c2c'), tuft='f6e3a4', pine=('59406a', '3a2347'),
    wall=('fffaf0', 'dccfb6', 'a08f8c'), brick=('dccfb6', 'a08f8c', 'dccfb6'), wallshade='a08f8c',
    roof=('f2907f', 'c8424f', '74283b'), tile=('c8424f', '9c3d4c', '4a1a2c'),
    win='3a2347', arch=('fffaf0', 'a08f8c'), pole='5a3c2c', bird='3a2347')
LOSS = dict(
    night=True,
    sky=((0, '241530'), (13, '3a2347'), (39, '59406a')), moon=('f2907f', 'c8424f', '9c3d4c'), halo='4a1a2c',
    far='3a2347', mid='241530', midpine='241530',
    hill=('74283b', '3a2347', '241530'), path=('5b4a72', '59406a'),
    front=('1b0f22', '1b0f22'), tuft='5b4a72', pine=('0a0610', '0a0610'),
    wall=('241530', '1b0f22', '0a0610'), brick=('1b0f22', '241530', '120a18'), wallshade='0a0610',
    roof=('241530', '1b0f22', '0a0610'), tile=('1b0f22', '0a0610', '0a0610'),
    win='0a0610', arch=('3a2347', '241530'), pole='0a0610', bird='0a0610')


class Cv:
    def __init__(s):
        s.a = [[PAL[0]] * W for _ in range(H)]
        s.under = s.a
        s.land = None                  # once the sky is done: where something stands before it

    def px(s, x, y, c):
        if 0 <= x < W and 0 <= y < H:
            s.a[y][x] = c or s.under[y][x]          # None: what was there before the banners
            if s.land is not None:
                s.land[y][x] = True

    def hl(s, x0, x1, y, c):          # inclusive
        for x in range(x0, x1 + 1):
            s.px(x, y, c)

    def rect(s, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            s.hl(x0, x1, y, c)

    def disc(s, cx, cy, r, c, clip=None):
        for y in range(H):
            d = r * r + r * .8 - (y - cy) ** 2
            if d >= 0:
                w = math.sqrt(d)
                for x in range(math.ceil(cx - w), math.floor(cx + w) + 1):
                    if clip is None or clip(x, y):
                        s.px(x, y, c)


def sky(cv, bands):
    """flat bands; the two rows above each step are an ordered checker of the pair"""
    for (y0, c), (y1, d) in zip(bands, bands[1:] + ((H, None),)):
        cv.rect(0, y0, W - 1, y1 - 1, c)
        if d:
            for y in (y1 - 2, y1 - 1):
                for x in range(y % 2, W, 2):
                    cv.px(x, y, d)


def curve(pts):
    """smooth (cosine) height line through points -> int y per column"""
    out = []
    for x in range(W):
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            if x0 <= x <= x1:
                t = (x - x0) / (x1 - x0)
                t = (1 - math.cos(math.pi * t)) / 2
                out.append(int(math.floor(y0 + (y1 - y0) * t + .5)))
                break
    return out


def dome(cx, top, rx, ry):
    out = []
    for x in range(W):
        u = min(1, abs(x + .5 - cx) / rx)
        out.append(int(math.floor(top + ry * (1 - math.sqrt(1 - u * u)) + .5)) if u < 1 else H + 9)
    return out


def land(cv, ys, c, top=None, topw=1, x0=0, x1=W - 1):
    for x in range(x0, x1 + 1):
        for y in range(max(0, ys[x]), H):
            cv.px(x, y, c)
        if top:
            for k in range(topw):
                cv.px(x, ys[x] + k, top)


def roof(cv, cx, base, yb, h, bend, P, courses=(.42, .68), pw=1.35, flip=False, glints=()):
    """witch-hat roof; base = half width at the eave, yb = eave row, bend = sideways drift of the tip.
    flip puts the lit side on the right; glints are (side, first row, last row, colour) along an edge"""
    rows = {}
    for k in range(h):
        t = (k + 1) / h
        w = max(1, base * t ** pw)
        c = cx + bend * (1 - t) ** 2
        l = int(math.floor(c - w + .5))
        r = max(l + 1, int(math.floor(c + w + .5)) - 1)
        n = r - l + 1
        rows[yb - h + 1 + k] = (l, r, max(1, int(n * .25 + .5)), int(n * .36 + .5))
    for y, (l, r, a, b) in rows.items():
        cv.hl(l, r, y, P['roof'][1])
        if flip:
            cv.hl(r - a + 1, r, y, P['roof'][0])
            cv.hl(l, l + b - 1, y, P['roof'][2])
        else:
            cv.hl(l, l + a - 1, y, P['roof'][0])
            cv.hl(r - b + 1, r, y, P['roof'][2])
    for q in courses:                      # sagging courses of tiles
        y0 = yb - h + 1 + int(h * q)
        l0, r0 = rows[y0][:2]
        for x in range(l0 - 3, r0 + 4):
            u = (x - (l0 + r0) / 2) / ((r0 - l0) / 2 + 1)
            y = y0 + (1 if abs(u) < .6 else 0)
            l, r, a, b = rows[y]
            if l + a <= x <= r:
                cv.px(x, y, P['tile'][2 if x > r - b else 1])
    if P['night']:
        for side, y0, y1, c in glints:
            for y in range(y0, y1 + 1):
                l, r = rows[y][:2]
                pl, pr = rows.get(y - 1, (l, r))[:2]
                if side < 0:
                    cv.hl(l, max(l + 1, pl - 1), y, c)
                else:
                    cv.hl(min(r - 1, pr + 1), r, y, c)


def flag(cv, x, y, f, P, cols, d=1, pole=6):
    for k in range(pole):
        cv.px(x, y + k, P['pole'])
    prof = [(0, 0, 0, 1, 1, 1), (0, 0, 1, 1, 1, 0), (0, 1, 1, 1, 0, 0), (0, 1, 1, 0, 0, 1)][f]
    for i in range(6):
        hh = (4, 4, 3, 3, 2, 2)[i]
        for k in range(hh):
            cv.px(x + d * (i + 1), y + prof[i] + k + (4 - hh) // 2, cols[0 if k < hh - 1 or hh < 3 else 1])


def wall(cv, x0, x1, y0, y1, P, lit=None, sh=None, flip=False):
    n = x1 - x0 + 1
    lit = max(1, round(n * .22)) if lit is None else lit
    sh = round(n * .34) if sh is None else sh
    cv.rect(x0, y0, x1, y1, P['wall'][1])
    if flip:
        cv.rect(x1 - lit + 1, y0, x1, y1, P['wall'][0])
        cv.rect(x0, y0, x0 + sh - 1, y1, P['wall'][2])
    else:
        cv.rect(x0, y0, x0 + lit - 1, y1, P['wall'][0])
        cv.rect(x1 - sh + 1, y0, x1, y1, P['wall'][2])


def window(cv, x, y, P, h=4):
    cv.rect(x, y, x + 1, y + h - 1, P['win'])


def eyes(cv, f):
    """the keep's two lit windows: slanted, so the tower under its witch hat looks sly"""
    c = ('f6e3a4', 'f6e3a4', 'cba352', 'f6e3a4')[f]
    for x, inner in ((119, 1), (127, -1)):
        cv.rect(x, 25, x + 3, 27, c)
        cv.hl(x + (2 if inner > 0 else 0), x + (3 if inner > 0 else 1), 25, '0a0610')
        cv.hl(x, x + 3, 28, '8e6a34')


def bricks(cv, spots, P):
    """a few deliberate 3x1 stones; i picks the value of the side they sit on"""
    for x, y, n, i in spots:
        cv.hl(x, x + n - 1, y, P['brick'][i])


GATE_X = 124


def arch(cv, r, top, c0, c1, bottom=66):
    for y in range(top, bottom + 1):
        v = (top + r - y - .5) / r
        w = r if v <= 0 else int(round(r * math.sqrt(max(0, 1 - v * v))))
        cv.hl(GATE_X - w, GATE_X - 1, y, c0)
        cv.hl(GATE_X, GATE_X + w - 1, y, c1)


def gate(cv, P, f, S):
    arch(cv, 8, 48, *P['arch'])
    if P['night'] and not S['lamp']:     # nobody is awake yet
        arch(cv, 7, 49, '0a0610', '0a0610')
    elif P['night']:                       # shut: black bars before a red glow
        arch(cv, 7, 49, '4a1a2c', '4a1a2c')
        arch(cv, 6, 50, '9c3d4c', '9c3d4c')
        arch(cv, 6, 50, 'c8424f', 'c8424f') if f != 2 else arch(cv, 4, 53, 'c8424f', 'c8424f')
        cv.rect(120, 59, 127, 66, 'f2907f')
        if f != 2:
            cv.rect(122, 55, 125, 58, 'f2907f')
        for x in (119, 122, 125, 128):
            cv.rect(x, 50, x, 66, '0a0610')
        for y in (53, 58):
            cv.hl(118, 129, y, '0a0610')
    else:                                # wide open: only the teeth show under the arch
        arch(cv, 6, 50, '8e6a34', '8e6a34')
        arch(cv, 5, 51, 'f6e3a4', 'f6e3a4')
        arch(cv, 3, 56, 'fffaf0', 'fffaf0')
        arch(cv, 6, 50, '5a3c2c', '5a3c2c', 52)
        foot = 54 + S['bars']               # the portcullis, on its way up
        for x in (119, 122, 125, 128):
            cv.rect(x, 53, x, foot, '5a3c2c')
        for y in range(foot - 3, 53, -5):
            arch(cv, 6, 50, '5a3c2c', '5a3c2c', y) if y < 53 else cv.hl(118, 129, y, '5a3c2c')


def banner(cv, x, y, n, f):
    """a long banner on the castle's front: scarlet, a gold bar at its head, swallow-tailed; f lifts one tail"""
    if n < 1:
        return
    cv.hl(x - 1, x + 5, y, 'cba352')
    for k in range(1, n):
        cv.hl(x, x + 4, y + k, 'c8424f')
        cv.px(x + 4, y + k, '9c3d4c')
        cv.px(x + (1 if k % 4 < 2 else 3), y + k, '9c3d4c' if k > 8 else 'c8424f')
    if n > 8:                               # a gold crown on it
        for dx, dy in ((1, 4), (3, 4), (2, 5), (1, 6), (2, 6), (3, 6)):
            cv.px(x + dx, y + dy, 'f6e3a4')
    for dx, up in ((0, 0), (1, 1), (2, 2), (3, 1), (4, 0)):
        for k in range(up + (1 if (dx < 2) == (f in (1, 2)) else 0)):
            cv.px(x + dx, y + n - 1 - k, None)


def castle(cv, P, f, S):
    W0, W1, W2 = P['wall']
    n = P['night']
    # right tower: tall, narrow, flared head
    wall(cv, 142, 149, 34, 64, P)
    wall(cv, 140, 151, 25, 34, P)
    cv.hl(142, 149, 35, W2)
    roof(cv, 146, 8, 25, 18, 5, P, glints=((-1, 11, 17, '9c3d4c'),))
    cv.hl(141, 151, 26, P['wallshade'])
    # low outer tower stepping down the hill
    wall(cv, 153, 161, 51, 74, P)
    roof(cv, 157.5, 7, 51, 13, 3, P, (.6,), glints=((-1, 45, 50, '9c3d4c'),))
    cv.hl(154, 161, 52, P['wallshade'])
    cv.rect(150, 57, 152, 70, W2)
    cv.rect(151, 52, 152, 56, W2)
    # keep, the tallest
    wall(cv, 118, 131, 30, 60, P)
    wall(cv, 116, 133, 21, 30, P)
    cv.hl(118, 131, 31, W2)
    roof(cv, 125, 12, 21, 20, -7, P)
    cv.hl(117, 133, 22, P['wallshade'])
    # left tower, squat
    wall(cv, 101, 112, 38, 66, P, flip=n)
    roof(cv, 107, 9, 38, 17, -4, P, flip=n)
    cv.hl(102, 112, 39, P['wallshade'])
    # front wall with merlons and gate
    wall(cv, 109, 150, 47, 70, P, lit=2, sh=15)
    for x in (109, 114, 119, 128, 133, 138, 143, 148):
        cv.rect(x, 44, x + 2, 46, W0 if x < 112 else (W1 if x < 135 else W2))
    cv.rect(146, 43, 147, 46, W2)
    gate(cv, P, f, S)
    bricks(cv, [(122, 41, 3, 1), (120, 33, 3, 1), (104, 50, 3, 1), (106, 57, 3, 1),
                (111, 52, 3, 1), (133, 50, 3, 1), (133, 57, 3, 1),
                (139, 53, 3, 2), (144, 58, 3, 2), (156, 61, 3, 1)], P)
    if n and S['eyes']:
        eyes(cv, f) if S['eyes'] > 1 else [cv.hl(x, x + 3, 27, 'cba352') for x in (119, 127)]
    elif n:
        pass
    else:
        window(cv, 120, 25, P)
        window(cv, 128, 25, P)
    window(cv, 106, 43, P)
    window(cv, 145, 29, P)
    window(cv, 145, 39, P)
    window(cv, 124, 35, P, 3)
    window(cv, 156, 55, P, 3)
    if n:                                # where the moon catches stone: short runs, broken by joints
        for x, y0, y1, c in ((153, 55, 59, '74283b'), (153, 63, 66, '74283b')):
            cv.rect(x, y0, x, y1, c)
        cv.hl(143, 145, 44, '74283b')


def pine(cv, x, y, h, w, c, lit=None, bend=0, tiers=3):
    """storybook pine: stacked skirts, each one flaring out, on a short trunk"""
    cv.rect(x, y - 1, x + 1, y + 1, c)
    hh = h - 2
    for k in range(hh):
        t = (k + 1) / hh
        s = (t * tiers) % 1 or 1
        ww = max(0, w * (t * .62 + .38 * s * (.4 + .6 * t)) - .3)
        ox = bend * (1 - t) ** 2
        l, r = int(math.floor(x + ox - ww + .5)), int(math.floor(x + 1 + ox + ww + .5))
        yy = y - h + 1 + k
        cv.hl(l, r, yy, c)
        if lit and r - l > 3:
            cv.hl(l, l + (r - l) // 3, yy, lit)


def stroke(cv, pts, w0, w1, c):
    """tapered Bezier stroke, whole pixels"""
    n = 90
    for i in range(n + 1):
        t = i / n
        q = [tuple(p) for p in pts]
        while len(q) > 1:
            q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(q, q[1:])]
        w = max(1, int(round(w0 + (w1 - w0) * t)))
        x, y = int(round(q[0][0] - (w - 1) / 2)), int(round(q[0][1] - (w - 1) / 2))
        cv.rect(x, y, x + w - 1, y + w - 1, c)


def tree(cv, x, y, h, c, m=1):
    """bare tree with curling fingers; m mirrors it"""
    def S(p, a, b):
        stroke(cv, [(x + m * u * h / 34, y - v * h / 34) for u, v in p], a, b, c)
    S([(0, -2), (1, 10), (-3, 16), (0, 24)], 5, 2)
    S([(0, 24), (2, 31), (9, 35), (10, 28)], 2, 1)
    S([(-1, 20), (-4, 30), (-12, 36), (-12, 27)], 2, 1)
    S([(0, 13), (5, 17), (12, 24), (15, 15)], 2, 1)
    S([(-1, 12), (-7, 14), (-12, 22), (-15, 13)], 2, 1)
    S([(0, 0), (3, -1), (5, -2)], 3, 2)
    S([(0, 0), (-3, -1), (-5, -2)], 3, 2)


def thorns(cv, arcs, c):
    for (x0, y0, x1, y1, lift) in arcs:
        p = [(x0, y0), (x0 + (x1 - x0) * .2, y0 - lift), (x0 + (x1 - x0) * .8, y1 - lift), (x1, y1)]
        stroke(cv, p, 2, 2, c)
        for t in (.18, .38, .6, .82):       # barbs, 3 px each, leaning outward
            q = p
            while len(q) > 1:
                q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(q, q[1:])]
            bx, by = int(round(q[0][0])), int(round(q[0][1]))
            s = -1 if t < .5 else 1
            cv.rect(bx, by - 2, bx + 1, by, c)
            cv.px(bx + (s > 0), by - 3, c)


def cloud(cv, x, y, n, c, c2):
    """flat picture-book cloud: two stacked lozenges"""
    cv.hl(x + 6, x + n - 12, y, c)
    cv.hl(x + 4, x + n - 9, y + 1, c)
    cv.hl(x, x + n, y + 2, c)
    cv.hl(x + 2, x + n - 3, y + 3, c2)


def bird(cv, x, y, up, c):
    if up:
        for dx, dy in ((0, 0), (1, 1), (2, 2), (3, 1), (4, 0)):
            cv.px(x + dx, y + dy, c)
        cv.px(x + 2, y + 1, c)
    else:
        cv.hl(x, x + 1, y + 1, c); cv.hl(x + 3, x + 4, y + 1, c)
        cv.hl(x + 1, x + 3, y + 2, c)


def bat(cv, x, y, up, c):
    rows = ('#.......#', '##..#..##', '.#######.', '..#.#.#..') if up else ('....#....', '.#######.', '###.#.###', '#.......#')
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch == '#':
                cv.px(x + i, y + j, c)


# A moment of the picture: where the sun or moon stands, how far the bars still hang, how long the banners are, and so on.
REST = dict(sky=None, sun=38, halo=26, moon=30, bars=0, banners=16, eyes=2, lamp=True, birds=True, flight=None, lit=None, clouds=('f6e3a4', 'f2907f', 'b9a9cc'))

# The colours before the light reaches them, one step and two steps down.
DIM = {k: v for k, v in (r.split(':') for r in (
    'fffaf0:b9a9cc,5b4a72 f6eedb:b9a9cc,5b4a72 dccfb6:8a78a0,59406a a08f8c:5b4a72,3a2347 f6e3a4:8a78a0,59406a cba352:5b4a72,3a2347 8e6a34:59406a,241530 '
    '5a3c2c:3a2347,1b0f22 f2907f:9c3d4c,4a1a2c c8424f:74283b,241530 9c3d4c:4a1a2c,241530 74283b:4a1a2c,1b0f22 4a1a2c:241530,1b0f22 b9a9cc:5b4a72,3a2347 '
    '8a78a0:59406a,3a2347 5b4a72:3a2347,241530 59406a:3a2347,1b0f22 3a2347:241530,120a18').split())}


def daybreak(cv, S):
    """The first sun runs down the hill and the castle: below the line everything is still a step darker, further down two."""
    for y in range(H):
        for x in range(W):
            if not cv.land[y][x]:
                continue
            d = y - (S['lit'] + (x - 76) // 9)       # what faces the sun, on the left, has it first
            step = 0 if d < 0 or (d < 2 and (x + y) % 2) else 1 if d < 13 or (d < 15 and (x + y) % 2) else 2
            if step and cv.a[y][x] in DIM:
                cv.a[y][x] = DIM[cv.a[y][x]].split(',')[step - 1]


def dove(cv, x, y, up):
    rows = (('w...w....', 'vw..vw...', '.vw.vvww.', '..vvvvvwo', '.lvvvvl..', 'll.......') if up else
            ('.........', '.....ww..', 'l.vvvvwo.', '.vvvvvl..', 'vvvlvv...', 'vl..vl...'))
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch != '.':
                cv.px(x + i, y + j, {'v': 'f6eedb', 'w': 'fffaf0', 'l': '8a78a0', 'o': 'c8424f'}[ch])


def draw(P, f, **moment):
    S = {**REST, **moment}
    cv = Cv()
    n = P['night']
    drift = (0, 1, 2, 1)[f]
    sky(cv, S['sky'] or P['sky'])
    if not n:
        if S['halo']:
            cv.disc(76, S['sun'], S['halo'], P['halo'] if S['halo'] > 22 else 'f2907f')
        cv.disc(76, S['sun'], 18, P['sun'] if S['halo'] > 20 else 'f6e3a4')
        top, foot, low = S['clouds']
        cloud(cv, 27 + drift, 10, 32, top, foot)
        cloud(cv, 158 - drift, 12, 40, top, foot)
        cloud(cv, 4 + drift, 26, 40, top, low)
        cloud(cv, 172 - drift, 28, 44, top, low)
    else:
        mx, my = 114, S['moon']
        cv.disc(mx, my, 27, P['halo'])
        cv.disc(mx, my, 23, P['moon'][0])
        cv.disc(mx + 2, my + 2, 23, P['moon'][1], lambda x, y: (x - mx) ** 2 + (y - my) ** 2 <= 23 * 23 + 18)
        for x, y, w, h in ((96, 14, 6, 5), (107, 10, 5, 3), (94, 29, 5, 4), (133, 29, 4, 6)):
            y += my - 30
            cv.rect(x + 1, y, x + w - 2, y + h - 1, P['moon'][2])
            cv.rect(x, y + 1, x + w - 1, y + h - 2, P['moon'][2])
        cloud(cv, 30 + drift, 27, 40, '241530', '241530')
        cloud(cv, 166 - drift, 33, 44, '241530', '241530')
    cv.land = [[False] * W for _ in range(H)]
    far = curve([(0, 48), (38, 58), (90, 43), (134, 60), (184, 46), (211, 52)])
    land(cv, far, P['far'])
    mid = curve([(0, 58), (30, 55), (72, 65), (110, 58), (176, 66), (211, 56)])
    land(cv, mid, P['mid'])
    for x, h, w in ((62, 11, 3), (69, 14, 4), (77, 10, 3)):
        pine(cv, x, mid[x] + 1, h, w, P['midpine'], tiers=2)
    hill = dome(126, 60, 60, 24)
    land(cv, hill, P['hill'][1])
    castle(cv, P, f, S)
    hf = dome(126, 62, 60, 22)
    land(cv, hf, P['hill'][1])
    # shadow side of the round hill
    for y in range(62, H):
        for x in range(124, W):
            if y >= hf[x] and x > 150 - 14 * math.sqrt(max(0, (y - 62) / 18)):
                cv.px(x, y, P['hill'][2])
    for x, y in ((87, 73), (101, 68), (107, 73), (140, 72)):
        for j, row in enumerate(('..#..', '#.#.#', '.###.')):
            for i, ch in enumerate(row):
                if ch == '#':
                    cv.px(x + i, y - 2 + j, P['tuft'])
    # light along the hill's shoulder
    for x in range(68, 101):
        if n and x not in range(84, 98):
            continue
        for y in range(hill[x], max(hill[x], hill[x - 1] - 1) + 1):
            cv.px(x, y, P['hill'][0])
    # path from the gate, with the light that falls out of it
    for y in range(62, H):
        t = (y - 62) / 17
        c = 124 - 16 * t * t + 5 * math.sin(t * math.pi)
        w = 5 + 5 * t
        l, r = int(round(c - w)), int(round(c + w))
        m = int(round(c + w * .35))
        cv.hl(l, r, y, P['path'][0])
        cv.hl(m, r, y, P['path'][1])
        k = y - 62
        e = (3, 3, 2, 1, 0)[min(k, 4)]
        if n and k < 10 and S['lamp']:
            cv.hl(l - e, l - 1, y, '4a1a2c')
            cv.hl(r + 1, r + e, y, '4a1a2c')
            cv.hl(l + max(0, k - 5), r - max(0, k - 5), y, 'c8424f' if k < 2 else '9c3d4c' if k < 5 else '74283b')
        elif not n and k < 8 - S['bars']:
            cv.hl(l - e, l - 1, y, 'f6e3a4')
            cv.hl(r + 1, r + e, y, 'f6e3a4')
            cv.hl(l + max(0, k - 5), r - k // 2, y, 'fffaf0')
    fr = curve([(0, 68), (50, 73), (106, 78), (170, 74), (211, 66)])
    land(cv, fr, P['front'][1], P['front'][0], 1)
    if not n:
        for x, y, h, w in ((8, 72, 36, 8), (26, 74, 27, 6), (43, 75, 19, 5),
                           (172, 76, 24, 5), (187, 74, 34, 7), (204, 70, 26, 6)):
            pine(cv, x, y, h, w, P['pine'][1], P['pine'][0])
    else:
        tree(cv, 36, 75, 25, P['pine'][1], -1)
        tree(cv, 177, 75, 29, P['pine'][1], -1)
        thorns(cv, [(192, 80, 210, 78, 12)], P['pine'][1])
    flag(cv, 103, 16, f, P, ('1b0f22', '0a0610') if n else ('c8424f', '9c3d4c'), 1, 7)
    flag(cv, 151, 3, (f + 1) % 4, P, ('9c3d4c', '74283b') if n else ('c8424f', '9c3d4c'), 1)
    if not n:
        cv.under = [r[:] for r in cv.a]
        banner(cv, 110, 48, S['banners'], f)
        banner(cv, 133, 48, S['banners'], (f + 2) % 4)
    if S['lit'] is not None:
        daybreak(cv, S)
    cv.land = None
    if S['flight'] is not None:
        S['flight'](cv)
    if not S['birds']:
        pass
    elif not n:
        bird(cv, 91, 10, f in (0, 1), P['bird'])
        bird(cv, 101, 6, f in (1, 2), P['bird'])
        bird(cv, 163, 30, f in (0, 3), P['bird'])
    else:
        bat(cv, 66, 17 + (f in (1, 2)), f in (0, 1), P['bird'])
        bat(cv, 160, 17 - (f in (1, 2)), f in (1, 2), P['bird'])
    return cv


# ---------------------------------------------------------------- how the pictures come about
DAWN = 16
SKIES = (((0, '241530'), (12, '3a2347'), (34, '59406a')),
         ((0, '241530'), (6, '3a2347'), (24, '59406a'), (40, '9c3d4c')),
         ((0, '3a2347'), (8, '59406a'), (26, '8a78a0'), (36, 'c8424f'), (44, 'f2907f')),
         ((0, '59406a'), (4, '8a78a0'), (18, 'c8424f'), (28, 'f2907f'), (40, 'f6e3a4')),
         WIN['sky'])


def dawn(k):
    """Frame k of the win: the bats go home, the sun comes up, the bars lift, the banners drop, the doves are let out."""
    def flight(cv):
        if k < 8:                               # bats leave the towers as the light comes
            for i, (x, y, vx, vy) in enumerate(((118, 14, -13, -1), (134, 20, 12, -3), (102, 22, -10, -3), (150, 8, 14, 1))):
                u = k - (i % 3)
                if u >= 0:
                    bat(cv, x + vx * u, y + vy * u + (0, 1, 0, -1)[u % 4], u % 2 == 0, '120a18')
        for i, (vx, vy, late) in enumerate(((-15, -9, 0), (13, -10, 0), (-9, -12, 1), (17, -7, 1), (6, -13, 2), (-20, -6, 2), (-4, -14, 3), (11, -11, 3))):
            u = k - 9 - late                    # doves, out of the gate and over the wall
            if u >= 0:
                dove(cv, 121 + vx * u, 50 + vy * u + (0, -1)[u % 2], (u + i) % 2 == 0)
    return draw(WIN, k % 4,
                sky=SKIES[(0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4)[k]],
                clouds=(('241530', '241530', '3a2347'), ('3a2347', '9c3d4c', '9c3d4c'), ('8a78a0', 'f2907f', 'c8424f'), ('f2907f', 'f6e3a4', 'f6e3a4'), REST['clouds'])[(0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4)[k]],
                sun=(74, 70, 65, 60, 55, 51, 47, 44, 42, 40, 39, 38, 38, 38, 38, 38)[k],
                halo=(0, 0, 20, 21, 22, 23, 24, 25, 27, 28, 27, 26, 26, 26, 26, 26)[k],
                lit=(-12, -8, -2, 5, 13, 22, 32, 43, 56, 72, 99, 99, 99, 99, 99, 99)[k],
                bars=(12, 12, 12, 12, 12, 12, 11, 8, 4, 1, 0, 0, 0, 0, 0, 0)[k],
                banners=(0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 9, 15, 18, 16, 16, 16)[k],
                birds=k > 11, flight=flight)


RISE = 14
GLOOM = (((0, '0a0610'), (16, '120a18'), (44, '1b0f22')), ((0, '120a18'), (12, '1b0f22'), (36, '241530')), ((0, '1b0f22'), (12, '241530'), (39, '3a2347')), LOSS['sky'])


def rise(k):
    """Frame k of the loss: only the moon moves. Then the gate glows, and the castle looks at you."""
    cv = draw(LOSS, k % 4,
              sky=GLOOM[(0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 3)[k]],
              moon=(96, 88, 79, 70, 62, 54, 47, 42, 37, 34, 32, 31, 30, 30)[k],
              lamp=k > 7, eyes=0 if k < 10 else 1 if k < 11 else 2, birds=k > 5)
    if k < 5:                                       # no moon yet to catch the edges
        for row in cv.a:
            row[:] = [{'9c3d4c': '241530', '74283b': '3a2347'}.get(c, c) if k < 4 else c for c in row]
    return cv


def killer_eyes(assets):
    """The sockets of a skeleton's idle, 4 frames by 3 rows: a spark, burning, flaring. Every rank has them in the same
    place, which is checked here, so one sheet serves all."""
    bone = {C[c] for c in ('dccfb6', 'f6eedb', 'a08f8c', 'fffaf0')}
    found = None
    names = ['grunt/dagger_idle', 'grunt/sword_idle'] + [f'skeleton/rank_{r:02d}_idle' for r in range(6, 15)]
    for name in names:
        im = Image.open(os.path.join(assets, name + '.png')).convert('RGBA')
        frames = []
        for k in range(4):
            head = {(x, y): im.getpixel((48 * k + x, y))[:3] for x in range(12, 36) for y in range(8, 24)}
            holes, seen = [], set()
            for p in sorted(head, key=lambda p: (p[1], p[0])):
                if p in seen or head[p] in bone:
                    continue
                seen.add(p)
                todo, clump = [p], [p]
                while todo:
                    x, y = todo.pop()
                    for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                        if q in head and q not in seen and head[q] not in bone:
                            seen.add(q)
                            todo.append(q)
                            clump.append(q)
                if 12 <= len(clump) <= 24:
                    holes.append(clump)
            holes = sorted(holes, key=lambda c: min(c))
            assert len(holes) == 2, (name, k, [len(h) for h in holes])
            frames.append(holes)
        boxes = [[(min(p[0] for p in h), min(p[1] for p in h), max(p[0] for p in h), max(p[1] for p in h)) for h in hs] for hs in frames]
        assert found in (None, boxes), (name, found, boxes)
        found = boxes
    sheet = Image.new('RGBA', (192, 144), (0, 0, 0, 0))
    for k, hs in enumerate(found):
        for x0, y0, x1, y1 in hs:
            for row, cells in enumerate((('....', '....', '.rr.', '.rr.', '....'), ('.rr.', 'reer', 'rwer', 'reer', '.rr.'), ('reer', 'ewwe', 'ewwe', 'ewwe', 'reer'))):
                for j, line in enumerate(cells):
                    for i, ch in enumerate(line):
                        if ch != '.' and x0 + i <= x1 and y0 + j <= y1:
                            sheet.putpixel((48 * k + x0 + i, 48 * row + y0 + j), C[{'r': 'c8424f', 'e': 'f2907f', 'w': 'fffaf0'}[ch]] + (255,))
    return sheet


def tidy(cv, least=3):
    """slivers left where two shapes meet (clumps under 3 px) join their commonest neighbour"""
    v = cv.a
    for _ in range(3):
        seen = [[False] * W for _ in range(H)]
        for y in range(H):
            for x in range(W):
                if seen[y][x]:
                    continue
                q, clump, rim = [(y, x)], [(y, x)], []
                seen[y][x] = True
                while q:
                    j, i = q.pop()
                    for dj in (-1, 0, 1):
                        for di in (-1, 0, 1):
                            jj, ii = j + dj, i + di
                            if not (0 <= jj < H and 0 <= ii < W):
                                continue
                            if v[jj][ii] == v[y][x]:
                                if not seen[jj][ii]:
                                    seen[jj][ii] = True
                                    q.append((jj, ii))
                                    clump.append((jj, ii))
                            elif not (dj and di):
                                rim.append(v[jj][ii])
                if len(clump) < least:
                    c = max(sorted(set(rim)), key=rim.count)
                    for j, i in clump:
                        v[j][i] = c
    return cv


def main():
    args = [a for a in sys.argv[1:] if a != '--preview']
    if len(args) != 1:
        sys.exit('usage: gen.py OUTPUT_FOLDER [--preview]')
    out = args[0]
    os.makedirs(out, exist_ok=True)
    def picture(cv):
        im = Image.new('RGB', (W, H))
        im.putdata([C[c] for row in tidy(cv).a for c in row])
        return im

    def save(im, name):                # indexed, with exactly the colours it uses
        used = sorted(set(im.convert('RGBA').get_flattened_data() if hasattr(im, 'get_flattened_data') else im.convert('RGBA').getdata()))
        solid = {c + (255,) for c in C.values()}
        assert all(c in solid or c[3] == 0 for c in used), name
        q = Image.new('P', im.size)
        q.putpalette([v for c in used for v in c[:3]])
        at = {c: i for i, c in enumerate(used)}
        px = im.convert('RGBA').load()
        q.putdata([at[px[x, y]] for y in range(im.height) for x in range(im.width)])
        clear = [i for c, i in at.items() if c[3] == 0]
        q.save(os.path.join(out, name), optimize=True, **({'transparency': clear[0]} if clear else {}))

    sheet = Image.new('RGB', (W * N, H * 2))
    for r, P in enumerate((WIN, LOSS)):
        for f in range(N):
            sheet.paste(picture(draw(P, f)), (f * W, r * H))
    save(sheet, 'end_scene.png')
    for name, n, frame in (('end_dawn.png', DAWN, dawn), ('end_rise.png', RISE, rise)):
        film = Image.new('RGB', (W, H * n))
        for k in range(n):
            film.paste(picture(frame(k)), (0, k * H))
        save(film, name)
    save(killer_eyes(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'assets')), 'killer_eyes.png')
    if '--preview' in sys.argv:
        preview(sheet, os.path.join(out, 'preview.png'))


def preview(sheet, path, crop=170, z=4):
    """first frame of both states as a phone crops them, with a skeleton on the loss"""
    s = Image.open('/home/user/work/scoundrel-card-game/src/assets/skeleton/rank_12_idle.png').convert('RGBA')
    s = s.crop((0, 0, 48, 48))
    o = (W - crop) // 2
    im = Image.new('RGB', (crop, H * 2 + 2), C['241530'])
    for r in (0, 1):
        a = sheet.crop((0, r * H, W, (r + 1) * H))
        if r:
            a.paste(s, (SKEL_X, H - 2 - 48), s)
        im.paste(a.crop((o, 0, o + crop, H)), (0, r * (H + 2)))
    im.resize((im.width * z, im.height * z), Image.NEAREST).save(path)


if __name__ == '__main__':
    main()
