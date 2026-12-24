#!/usr/bin/env python3
"""The weapon effects that fx.js plays: a weapon spinning from its card to the socket, its icon catching the light,
being sheathed and falling out, the clank as it lands, and the shield that turns a blow.
Usage: python3 -I tools/weapons/flight.py .

Nothing is turned or scaled in the browser, so every pose is drawn here. A turned weapon is drawn anew from its
measures at each angle and size, with whole-pixel edges and the light always from the upper left, rather than by turning
the picture. The same palette as the cards' weapons (weapons.py)."""
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

import weapons as W  # noqa: E402

P = W.P
R2 = math.sqrt(2)

# ------------------------------------------------------------------ a weapon as measures, in card pixels
# u runs along the weapon from its crossing (0) to the tip, v across it: half widths of the blade at each u.
STEP = R2                                        # one axis step of weapons.py is this long
BLADES = {"dagger": [5] * 9 + [3] * 3 + [1], "sword": [5] * 19 + [3, 1], "greatsword": [7] * 19 + [5, 3, 1],
          "spear": [2, 3, 3, 5, 5, 7, 7, 7, 5, 5, 3, 3, 1]}
GUARD = {"dagger": 4, "sword": 6, "spear": 2, "greatsword": 7}
BUTT = {"dagger": 7, "sword": 9, "spear": 25, "greatsword": 11}


def part(kind, u, v, s):
    """The material at a point of the weapon ("" for none), drawn at size s: thin parts never get thinner than a pixel."""
    least = 0.72 / s
    i = u / STEP
    if abs(i) < (0.75 if s > 0.5 else 0.55) / min(1, s * 1.4) and abs(v) <= GUARD[kind] * STEP + 0.7:
        return "gem" if abs(v) < 1.1 and kind != "spear" and kind != "dagger" else "guard"
    if kind == "greatsword" and -2 < i <= 0 and abs(v) <= GUARD[kind] * STEP and s > 0.5:
        return "guard2"
    if i > 0:
        k = int(i)
        widths = BLADES[kind]
        if k < len(widths) and abs(v) <= max(widths[k] / 2 / R2, least * (1.5 if s < 0.6 and k < len(widths) - 2 else 1)):
            return "blade"
        return ""
    if i < -BUTT[kind]:
        return ""
    if kind == "spear":
        if abs(v) > max(1.06, least):
            return ""
        t = -i
        return "gold" if 2.5 < t < 4.5 or t > 23.5 else "leather" if 10.5 < t < 15.5 else "oak"
    if i < -(BUTT[kind] - 3):                    # the pommel is a ball
        d = math.hypot(u + (BUTT[kind] - 1.2) * STEP, v)
        if d <= max(2.1, 1.1 / s):
            return "ruby" if kind == "greatsword" else "gold"
    return "leather" if abs(v) <= max(1.06, least) else ""


def turned(kind, deg, s, size, runes=False, hot=False, tassel=None):
    """The weapon turned clockwise by deg from its place on the card, at size s, in the middle of a square cell."""
    a = np.zeros((size, size), np.uint8)
    th = math.radians(deg - 45)
    ax, ay = math.cos(th), math.sin(th)          # towards the tip, on the screen
    nx, ny = -ay, ax                             # to the weapon's right-hand side
    lit = -(nx + ny) / R2                        # how much that side faces the light; the other side the opposite
    mid = (len(BLADES[kind]) - BUTT[kind]) * STEP / 2
    c = (size - 1) / 2
    glow = set()
    for y in range(size):
        for x in range(size):
            dx, dy = (x - c) / s, (y - c) / s
            u, v = dx * ax + dy * ay + mid, dx * nx + dy * ny
            m = part(kind, u, v, s)
            if not m:
                continue
            light = lit if v > 0 else -lit       # this side's light
            near = abs(v) < 0.5 / s
            if m == "blade":
                n = "ice_lt" if hot else ("ice_lt" if light > 0.25 else "ice_dk" if light < -0.25 else "ice_md")
                if near and not hot:
                    n = "ice_md" if abs(lit) > 0.25 else "ice_lt"
                if hot and near:
                    n = "glint"
                if runes and near and s > 0.45 and int(u / STEP) % 3 == 1 and 3 <= u / STEP <= 17:
                    n = "arcane"
                if runes:
                    glow.add((x, y))
            elif m in ("guard", "gold"):
                n = "gold_hi" if light > 0.8 and abs(v) > 3 else "gold_lt" if light > -0.3 else "gold_md"
            elif m == "guard2":
                n = "gold_dk"
            elif m in ("gem", "ruby"):
                n = "ember_lt" if light > 0 else "ember_md"
            elif m == "oak":
                n = "oak_lt" if light > 0 else "oak_md"
            else:
                n = "cloak_lt" if light > 0 else "cloak_md"
            a[y, x] = P[n]
    if tassel is not None:                       # its cord flies out behind the guard's end
        gx = c + ((GUARD[kind] + 0.6) * STEP * nx - mid * ax) * s
        gy = c + ((GUARD[kind] + 0.6) * STEP * ny - mid * ay) * s
        t = math.radians(tassel)
        for k in range(max(3, round(9 * s))):
            x, y = round(gx + math.cos(t) * k), round(gy + math.sin(t) * k)
            for ox, oy in ((0, 0), (0, 1)) if k > 1 and s > 0.6 else ((0, 0),):
                if 0 < x + ox < size - 1 and 0 < y + oy < size - 1 and not a[y + oy, x + ox]:
                    a[y + oy, x + ox] = P["bone_md" if k < 2 else "cloak_lt" if (k + oy) % 3 else "ember_md"]
    out = W.outline(a)
    if runes and s > 0.45:
        for x, y in glow:
            for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if out[y + oy, x + ox] == P["ink"]:
                    out[y + oy, x + ox] = P["arcane"]
    return out


def flat(a, name):
    return np.where(a > 0, P[name], 0).astype(np.uint8)


ICE = ("glint", "ice_lt", "ice_md", "ice_dk")
RUNE = ("glint", "arcane_hi", "arcane", "arcane_dk")


def smear(kind, deg, s, size, turn, ramp):
    """The arc that the tip has just swept, hard at the blade and thinning to nothing behind it; a thin one for the pommel."""
    a = np.zeros((size, size), np.uint8)
    c = (size - 1) / 2
    half = (len(BLADES[kind]) + BUTT[kind]) * STEP / 2 * s
    now = deg - 45
    for y in range(size):
        for x in range(size):
            dx, dy = x - c, y - c
            r = math.hypot(dx, dy)
            behind = (now - math.degrees(math.atan2(dy, dx))) % 360
            if behind < turn:
                k = behind / turn                 # 0 at the blade, 1 at the tail
                wide = max(0.8, 6.5 * s * (1 - k) ** 0.8)
                if half + 0.6 - wide <= r <= half + 0.6:
                    a[y, x] = P[ramp[min(3, int(k * 4))]]
            behind = (behind - 180) % 360
            if behind < turn * 0.7 and half - 0.9 <= r <= half + 0.1:
                a[y, x] = P["gold_lt" if behind < turn * 0.35 else "gold_md"]
    return a


# The flight: eight poses, each shown for EQUIP_FRAME_MS (weapon.js). It leaps up off the card white-hot, leans back, then
# turns once clockwise while it shrinks from the card's size to the socket's.
SPIN = 64
POSES = [(0, 1.0, 0), (-24, 1.0, 0), (48, 0.94, 70), (128, 0.82, 80), (205, 0.68, 78), (272, 0.56, 70), (326, 0.45, 56), (352, 0.38, 36)]


def spin_sheet(rank):
    """Row 1 the weapon, rows 2 and 3 its shape in two flat colours, for the places it has just left."""
    kind, level = W.RANKS[rank]
    runes, tassel = W.has_runes(kind, level), W.has_tassel(kind, level)
    rows = [[], [], []]
    for k, (deg, s, turn) in enumerate(POSES):
        if k == 0:
            card = W.sprite(rank)
            a = np.zeros((SPIN, SPIN), np.uint8)
            a[8:56, 8:56] = np.where(card == P["ink"], P["ink"], np.where(card > 0, P["glint"], 0))
        else:
            body = turned(kind, deg, s, SPIN, runes, hot=k in (3, 6), tassel=deg - 45 + 90 - 70 if tassel else None)
            a = smear(kind, deg, s, SPIN, turn, RUNE if runes else ICE) if turn else np.zeros((SPIN, SPIN), np.uint8)
            a[body > 0] = body[body > 0]
        assert not (a[0].any() or a[-1].any() or a[:, 0].any() or a[:, -1].any()), (rank, k, "leaves its cell")
        rows[0].append(a)
        shape = turned(kind, deg, s, SPIN)
        shape[shape == P["ink"]] = 0
        rows[1].append(flat(shape, "arcane" if runes else "ice_dk"))
        rows[2].append(flat(shape, "arcane_dk" if runes else "ice_deep"))
    return np.concatenate([np.concatenate(r, axis=1) for r in rows])


# ------------------------------------------------------------------ the icon in the socket: 24x24 cells, one row a weapon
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


LIGHTER = {"ice_deep": "ice_md", "ice_dk": "ice_lt", "ice_md": "glint", "ice_lt": "glint", "gold_md": "gold_hi", "gold_lt": "gold_hi",
           "gold_dk": "gold_lt", "cloak_md": "ember_md", "cloak_lt": "ember_lt", "oak_lt": "gold_hi", "oak_md": "oak_lt", "ember_lt": "glint"}


def icon_row(kind):
    icon = W.icon(kind)
    ys, xs = np.nonzero((icon > 0) & (icon != P["ink"]))
    along = {(x, y): int(x) - int(y) for x, y in zip(xs, ys)}
    lo, hi = min(along.values()), max(along.values())
    top = max(along, key=lambda q: along[q])
    names = [n for n, _ in W.PALETTE]

    def light(a, test):
        for (x, y), d in along.items():
            if test(d) and names[icon[y, x]] in LIGHTER:
                a[y + 4, x + 4] = P[LIGHTER[names[icon[y, x]]]]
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
    dark = np.where(icon == P["ink"], P["ink"], np.where(icon > 0, P["violet_dk"], 0))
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
    for k in range(TUMBLE):
        out.append(cell(icon) if k == 0 else turned(kind, 45 * k, 0.38 if kind != "dagger" else 0.55, CELL))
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


def save(a, path):
    im = Image.fromarray(a.astype(np.uint8), "P")
    im.putpalette(W.FLAT)
    im.save(path, optimize=True, transparency=0)


def main(game):
    out = os.path.join(game, "src", "assets", "fx")
    os.makedirs(out, exist_ok=True)
    for rank in W.RANKS:
        save(spin_sheet(rank), os.path.join(out, f"spin_{rank:02d}.png"))
    save(np.concatenate([icon_row(k) for k in W.ICONS]), os.path.join(out, "blade.png"))
    save(clank_sheet(), os.path.join(out, "clank.png"))
    save(ward_sheet(), os.path.join(out, "ward.png"))
    print("wrote", out)


if __name__ == "__main__":
    main(os.path.abspath(sys.argv[1]))
