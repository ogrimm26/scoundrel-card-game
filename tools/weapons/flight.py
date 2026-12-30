#!/usr/bin/env python3
"""The weapon effects that fx.js plays: a weapon spinning from its card to the socket, its icon catching the light,
being sheathed and falling out, the clank as it lands, and the shield that turns a blow.
Usage: python3 -I tools/weapons/flight.py .

Nothing is turned or scaled in the browser, so every pose is drawn here. A turned weapon is forged anew from its parts at
each angle and size (forge.py), with whole-pixel edges and the light always from the upper left, rather than by turning the
picture: that is what makes the blade flash as it comes round."""
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

import weapons as W  # noqa: E402
from forge import LIGHTER, NAME, P, View, outline, save, strike  # noqa: E402

R2 = math.sqrt(2)


def half(rank):
    """Half the weapon's length, in card pixels."""
    return (W.WEAPON[rank]["tip"] - W.WEAPON[rank]["butt"]) / 2 / R2


def turned(rank, deg, s, size, hot=False, cloth=None):
    """The weapon turned clockwise by deg from its place on the card, at size s, in the middle of a square cell. cloth: the
    way its ribbon, knot or pennon streams, in degrees on the screen."""
    w, made = View(deg, s, hot), W.WEAPON[rank]
    mid, c, k = (made["tip"] + made["butt"]) / 2, (size - 1) / 2, R2 / s
    places = [(x, y, ((x - c) * w.ax + (y - c) * w.ay) * k + mid, ((x - c) * w.nx + (y - c) * w.ny) * k) for y in range(size) for x in range(size)]
    a, _ = strike(made["parts"], places, (size, size), w, casts=w.fine)
    if cloth is not None and W.has_cloth(rank):
        lash = made.get("lash")                  # a pennon keeps to its place on the shaft and streams off that whole length
        t = math.radians(cloth + (45 if lash else 0))
        across = 1 + round(8 * s) * 2 if lash else max(2, round(4 * s))
        for i in range(round((30 if lash else 26) * s)):
            for j in range(across):
                q, r = i / 2, 0 if lash else j / 2 - s
                u, v = (lash[0] + (lash[1] - lash[0]) * j / (across - 1) if lash else made["tie"][0]) - mid, made["tie"][1]
                r += math.sin(q * .7) * .8 * s
                x = round(c + (u * w.ax + v * w.nx) / k + math.cos(t) * q - math.sin(t) * r)
                y = round(c + (u * w.ay + v * w.ny) / k + math.sin(t) * q + math.cos(t) * r)
                if lash and q > (11 + abs(j * 2 / (across - 1) - 1) * 4) * s:
                    continue                      # its swallow tail
                if 0 < x < size - 1 and 0 < y < size - 1 and not a[y, x]:
                    a[y, x] = P["gold_lt" if lash and s > .5 and min(j, across - 1 - j) < 2 else "ember_md" if math.cos(q * .7) > 0 else "cloak_lt"]
    return outline(a)


def flat(a, name):
    return np.where(a > 0, P[name], 0).astype(np.uint8)


ICE = ("glint", "ice_lt", "ice_md", "ice_dk")
RUNE = ("glint", "arcane_hi", "arcane", "arcane_dk")


def smear(rank, deg, s, size, turn, ramp):
    """The arc that the tip has just swept, hard at the blade and thinning to nothing behind it; a thin one for the pommel."""
    a = np.zeros((size, size), np.uint8)
    c = (size - 1) / 2
    far = half(rank) * s
    now = deg - 45
    for y in range(size):
        for x in range(size):
            dx, dy = x - c, y - c
            r = math.hypot(dx, dy)
            behind = (now - math.degrees(math.atan2(dy, dx))) % 360
            if behind < turn:
                k = behind / turn                 # 0 at the blade, 1 at the tail
                wide = max(0.8, 6.5 * s * (1 - k) ** 0.8)
                if far + 0.6 - wide <= r <= far + 0.6:
                    a[y, x] = P[ramp[min(3, int(k * 4))]]
            behind = (behind - 180) % 360
            if behind < turn * 0.7 and far - 0.9 <= r <= far + 0.1:
                a[y, x] = P["gold_lt" if behind < turn * 0.35 else "gold_md"]
    return a


# The flight: eight poses, each shown for EQUIP_FRAME_MS (weapon.js). It leaps up off the card white-hot, leans back, then
# turns once clockwise while it shrinks from the card's size to the socket's.
SPIN = 64
POSES = [(0, 1.0, 0), (-24, 1.0, 0), (48, 0.94, 70), (128, 0.82, 80), (205, 0.68, 78), (272, 0.56, 70), (326, 0.45, 56), (352, 0.38, 36)]


def spin_sheet(rank):
    """Row 1 the weapon, rows 2 and 3 its shape in two flat colours, for the places it has just left."""
    runes = W.has_runes(rank)
    rows = [[], [], []]
    for k, (deg, s, turn) in enumerate(POSES):
        if k == 0:
            card = W.sprite(rank, 0)
            a = np.zeros((SPIN, SPIN), np.uint8)
            a[8:56, 8:56] = np.where(card == P["ink"], P["ink"], np.where(card > 0, P["glint"], 0))
        else:
            body = turned(rank, deg, s, SPIN, hot=k in (3, 6), cloth=deg - 45 + 90 - 70)
            a = smear(rank, deg, s, SPIN, turn, RUNE if runes else ICE) if turn else np.zeros((SPIN, SPIN), np.uint8)
            a[body > 0] = body[body > 0]
        assert not (a[0].any() or a[-1].any() or a[:, 0].any() or a[:, -1].any()), (rank, k, "leaves its cell")
        rows[0].append(a)
        shape = turned(rank, deg, s, SPIN)
        shape[shape == P["ink"]] = 0
        rows[1].append(flat(shape, "arcane" if runes else "ice_dk"))
        rows[2].append(flat(shape, "arcane_dk" if runes else "ice_deep"))
    return np.concatenate([np.concatenate(r, axis=1) for r in rows])


# ------------------------------------------------------------------ the icon in the socket: 24x24 cells, a row for every rank
CELL = 24
FLASH, SHEATHE, TUMBLE = 8, 6, 8                  # frames of each, in this order along the row


def cell(icon):
    a = np.zeros((CELL, CELL), np.uint8)
    a[4:20, 4:20] = icon
    return a


def star(a, x, y, arm, core="glint", tip="ice_lt"):
    for d in range(-arm, arm + 1):
        for px, py in ((x + d, y), (x, y + d)):
            if 0 <= px < CELL and 0 <= py < CELL:
                a[py, px] = P[core if abs(d) < arm or arm < 2 else tip]


def icon_row(rank):
    icon = W.icon(rank)
    ys, xs = np.nonzero((icon > 0) & (icon != P["ink"]))
    along = {(x, y): int(x) - int(y) for x, y in zip(xs, ys)}
    lo, hi = min(along.values()), max(along.values())
    top = max(along, key=lambda q: along[q])

    def light(a, test):
        for (x, y), d in along.items():
            if test(d) and NAME[icon[y, x]] in LIGHTER:
                a[y + 4, x + 4] = P[LIGHTER[NAME[icon[y, x]]]]
        return a
    white = cell(np.where(icon == P["ink"], P["ink"], np.where(icon > 0, P["glint"], 0)))
    out = [white, light(cell(icon), lambda d: True)]
    for k in range(4):                            # a band of light runs from the pommel to the tip, a thin one after it
        at = lo + (hi - lo) * (k + 0.6) / 4
        out.append(light(cell(icon), lambda d: at - 2.5 <= d <= at + 2.5 or at - 7 <= d <= at - 5))
    a = cell(icon); star(a, top[0] + 4, top[1] + 4, 3); out.append(a)
    a = cell(icon); star(a, top[0] + 4, top[1] + 4, 1, "ice_lt"); out.append(a)
    assert len(out) == FLASH

    # Put away: the light runs down the blade into the hilt, and what it has passed is the dark shape in the sheath.
    # Played backwards the weapon is drawn. The whole of it jolts a pixel along its own line as the hand moves.
    dark = W.put_away(icon)
    jolt = [(1, -1), (1, -1), (0, 0), (0, 0), (-1, 1), (0, 0)]
    for k, (jx, jy) in enumerate(jolt):
        edge = hi - (hi - lo) * (k / 4.4)
        a = np.array(icon) if k < 5 else dark.copy()
        for (x, y), d in along.items():
            if k < 5 and d > edge + 1:
                a[y, x] = dark[y, x]
            elif k < 5 and d > edge - 2:
                a[y, x] = P["glint"]
        b = np.zeros((CELL, CELL), np.uint8)
        b[4 + jy:20 + jy, 4 + jx:20 + jx] = a
        if k == 5:                                # it clicks home
            hx, hy = min(along, key=lambda q: abs(along[q] - (lo + (hi - lo) * 0.36)))
            star(b, hx + 4, hy + 4, 2, "gold_hi", "gold_md")
        out.append(b)
    flies = "lash" in W.WEAPON[rank]                # a pennon is too much of its weapon to be left out
    for k in range(TUMBLE):
        out.append(cell(icon) if k == 0 else turned(rank, 45 * k, min(.5, 10.4 / half(rank)), CELL, cloth=45 * k - 25 if flies else None))
    return np.concatenate(out, axis=1)


# ------------------------------------------------------------------ bursts of light, around the middle of a cell
def dot(a, x, y, colour, size=1):
    x, y = math.floor(x - (size - 1) / 2 + 0.5), math.floor(y - (size - 1) / 2 + 0.5)
    n = a.shape[0]
    for py in range(max(0, y), min(n, y + size)):
        for px in range(max(0, x), min(n, x + size)):
            a[py, px] = P[colour]


def line(a, x0, y0, x1, y1, colour, size=1):
    n = max(1, math.ceil(max(abs(x1 - x0), abs(y1 - y0))))
    for k in range(n + 1):
        dot(a, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, colour, size)


def ray(a, c, deg, r0, r1, wide, ramp):
    """A spike of light: widest in its inner half, white inside and coloured at the edge and point."""
    t = math.radians(deg)
    dx, dy = math.cos(t), math.sin(t)
    for y in range(a.shape[0]):
        for x in range(a.shape[0]):
            u, v = (x - c) * dx + (y - c) * dy, abs(-(x - c) * dy + (y - c) * dx)
            if r0 <= u <= r1:
                w = wide * (1 - (u - r0) / (r1 - r0)) + 0.35
                if v <= w:
                    a[y, x] = P[ramp[0] if v <= w - 1 and u < r1 * 0.8 else ramp[1]]


def ring(a, c, r, colour, keep=lambda deg: True, thick=1):
    for y in range(a.shape[0]):
        for x in range(a.shape[0]):
            d = math.hypot(x - c, y - c)
            if r - thick < d <= r and keep(math.degrees(math.atan2(y - c, x - c)) % 360):
                a[y, x] = P[colour]


CLANK = 64


def clank_sheet():
    """Row 1: a weapon lands in the socket, gold sparks. Row 2: it takes a blow, two blades' light crossed in a hard ring."""
    c = CLANK / 2 - 0.5
    gold, block = [], []
    for k in range(6):
        a = np.zeros((CLANK, CLANK), np.uint8)
        if k == 0:
            for d in (0, 90, 180, 270):
                ray(a, c, d, 0, 25 if d % 180 == 0 else 17, 4, ("glint", "gold_hi"))
        elif k == 1:
            ring(a, c, 17, "gold_hi", thick=2)
            for d in (45, 135, 225, 315):
                ray(a, c, d, 11, 25, 1.6, ("glint", "gold_hi"))
        elif k < 5:                               # sparks fly out on all sides and fall
            t = k - 1
            for i in range(10):
                d = math.radians(18 + 36 * i + (i % 3) * 7)
                far = 17 + (i * 5 % 4) * 2 + 3.5 * t
                x, y = c + math.cos(d) * far, c + math.sin(d) * far * 0.8 + t * t * 0.9
                tail = max(0, 5 - 1.6 * t)
                if t < 3 or i % 2:
                    line(a, x - math.cos(d) * tail, y - math.sin(d) * tail, x, y, "gold_lt" if t < 3 else "gold_md")
                    dot(a, x, y, "glint" if t < 2 else "gold_hi" if t < 3 else "gold_lt", 2 if t < 2 and i % 2 == 0 else 1)
            if k == 2:
                ring(a, c, 22, "gold_md", lambda g: int(g / 12) % 2 == 0)
        else:
            for i in range(4):
                d = math.radians(40 + 90 * i)
                dot(a, c + math.cos(d) * 28, c + math.sin(d) * 20 + 10, "gold_md")
        gold.append(a)
        b = np.zeros((CLANK, CLANK), np.uint8)
        if k == 0:
            for d in (45, 135, 225, 315):
                ray(b, c, d, 0, 30, 4.4, ("glint", "ice_lt"))
        elif k == 1:
            ring(b, c, 21, "glint", thick=2)
            for d in (45, 135, 225, 315):
                ray(b, c, d, 2, 30, 2.6, ("glint", "ice_lt"))
        elif k == 2:
            ring(b, c, 25, "ice_lt", thick=2)
            for d in (45, 135, 225, 315):
                ray(b, c, d, 9, 29, 1.2, ("glint", "ice_lt"))
            for d in (0, 90, 180, 270):
                ray(b, c, d, 27, 31, 0.8, ("gold_hi", "gold_hi"))
        elif k == 3:
            ring(b, c, 28, "ice_md", lambda g: (g + 11) % 45 < 26)
            for i in range(8):
                d = math.radians(22 + 45 * i)
                line(b, c + math.cos(d) * 15, c + math.sin(d) * 15, c + math.cos(d) * 20, c + math.sin(d) * 20, "gold_hi" if i % 2 else "ice_lt")
        elif k == 4:
            ring(b, c, 30, "ice_dk", lambda g: (g + 4) % 45 < 9)
            for i in range(8):
                d = math.radians(22 + 45 * i)
                dot(b, c + math.cos(d) * 23, c + math.sin(d) * 23 + 1, "gold_lt" if i % 2 else "ice_md")
        else:
            for i in range(4):
                d = math.radians(67 + 90 * i)
                dot(b, c + math.cos(d) * 26, c + math.sin(d) * 26 + 3, "gold_md")
        block.append(b)
    return np.concatenate([np.concatenate(gold, axis=1), np.concatenate(block, axis=1)])


# ------------------------------------------------------------------ the shield where a blow is turned
WARD = 96


def shield(size):
    """A heater shield, `size` the half width: straight at the top with a small point, bellied, down to a tip."""
    m = np.zeros((WARD, WARD), bool)
    cx, top = WARD / 2 - 0.5, round(WARD / 2 - size * 1.12)
    height = round(size * 2.4)
    for y in range(top - 2, top + height + 1):
        k = (y - top) / height
        half = size if k < 0.36 else size * max(0, 1 - ((k - 0.36) / 0.64) ** 2.1)
        for x in range(WARD):
            d = abs(x - cx)
            rim = abs(d - size * 0.5) / (size * 0.5)       # the top dips between its corners and the peak in the middle
            crown = (2 if d < 1.6 else 1 if d < 3.6 else 0) if rim > 0.8 and d < size / 2 else 0 if rim > 0.8 else -1 if rim > 0.45 else -2
            if d <= half and y >= top - crown:
                m[y, x] = True
    return m


def shrink(m, n=1):
    for _ in range(n):
        q = np.pad(m, 1)
        m = m & q[:-2, 1:-1] & q[2:, 1:-1] & q[1:-1, :-2] & q[1:-1, 2:]
    return m


def ward_sheet():
    c = WARD / 2 - 0.5
    out = []
    yy, xx = np.mgrid[0:WARD, 0:WARD]
    lit = (xx - c) + (yy - c) < 0                 # light from the upper left
    for k, size in enumerate([22, 29, 31, 31, 33, 35]):
        a = np.zeros((WARD, WARD), np.uint8)
        m = shield(size)
        deg = np.degrees(np.arctan2(yy - c, xx - c)) % 360
        if k == 0:
            a[m & ~shrink(m, 3)] = P["glint"]
        elif k in (1, 2):
            rim, field = m & ~shrink(m, 3), shrink(m, 3)
            a[rim] = P["gold_lt"]
            a[m & ~shrink(m, 1) & lit] = P["gold_hi"]
            a[shrink(m, 2) & ~shrink(m, 3) & ~lit] = P["gold_hi"]
            a[m & ~shrink(m, 1) & ~lit] = P["gold_md"]
            a[field & ~shrink(field, 1)] = P["ink"]
            if k == 1:                            # white-hot where the blow falls: a cross over the field
                a[rim & lit] = P["glint"]
            for x0, y0 in ((-size + 1, -26), (size - 1, -26), (0, 38)):      # studs
                dot(a, c + x0 * 0.94, c + y0 * size / 31 + (0 if y0 < 0 else 1), "glint" if k == 1 else "gold_hi", 3)
            a = W.outline(a)
            for i in range(10 if k == 1 else 0):  # short rays off its edge
                t = math.radians(-162 + 36 * i)
                line(a, c + math.cos(t) * 39, c + math.sin(t) * 41, c + math.cos(t) * 44, c + math.sin(t) * 46, "glint" if i % 2 else "ice_lt")
        elif k == 3:
            a[m & ~shrink(m, 2)] = P["gold_lt"]
            a[m & ~shrink(m, 1) & ~lit] = P["gold_md"]
            a[(deg + 10) % 40 < 7] = 0            # it comes apart
            for i in range(10):
                t = math.radians(-162 + 36 * i)
                dot(a, c + math.cos(t) * 43, c + math.sin(t) * 45, "ice_lt" if i % 2 else "gold_hi", 2)
        elif k == 4:
            a[m & ~shrink(m, 1)] = P["gold_md"]
            a[(deg + 14) % 40 < 21] = 0
        else:
            a[m & ~shrink(m, 1)] = P["gold_dk"]
            a[(deg + 16) % 40 < 34] = 0
        out.append(a)
    return np.concatenate(out, axis=1)


def main(game):
    out = os.path.join(game, "src", "assets", "fx")
    os.makedirs(out, exist_ok=True)
    for rank in W.RANKS:
        save(spin_sheet(rank), os.path.join(out, f"spin_{rank:02d}.png"))
    save(np.concatenate([icon_row(r) for r in W.RANKS]), os.path.join(out, "blade.png"))
    save(clank_sheet(), os.path.join(out, "clank.png"))
    save(ward_sheet(), os.path.join(out, "ward.png"))
    print("wrote", out)


if __name__ == "__main__":
    main(os.path.abspath(sys.argv[1]))
