"""What flies off a beaten skeleton: its bones (bones.png) and its soul (soul*.png), and the flare behind it as it is struck."""
import math

from pix import Pix, hash01

# ---------- bones ----------
# Each is a shape drawn afresh at eight turns, never a rotated picture, and lit from the upper left at every one.
CELL = 13


def capsule(x, y, ax, ay, bx, by, r):
    dx, dy = bx - ax, by - ay
    t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy or 1)))
    return math.hypot(x - ax - dx * t, y - ay - dy * t) <= r


def femur(x, y):
    return capsule(x, y, -3.4, 0, 3.4, 0, 1.05) or any(math.hypot(x - sx * 3.9, y - sy * 1.25) <= 1.5 for sx in (-1, 1) for sy in (-1, 1))


def rib(x, y):
    r, a = math.hypot(x, y - 3.4), math.degrees(math.atan2(-(y - 3.4), x))
    return 4.1 <= r <= 5.9 and 14 <= a <= 166


def knuckle(x, y):
    return math.hypot(x + .9, y) <= 1.6 or math.hypot(x - 1.1, y) <= 1.3


def tooth(x, y):
    return abs(x) <= 1.7 - .25 * max(0, y) and -1.8 <= y <= .4 or .4 <= y <= 2.4 and .3 <= abs(x) <= 1.5


def skull(x, y):
    """Half a face: one eye, a few teeth, and a jagged break where the rest was."""
    eye = math.hypot((x + .7) / 1.15, (y - .3) / 1.4) <= 1.1
    broken = x > 2.2 + (1.1 if int(y + 20) % 3 == 0 else -.3)
    return (math.hypot(x, y + .9) <= 4.8 or -2.8 <= x <= 2.6 and 0 <= y <= 4.6) and not eye and not broken and not (abs(x + .3) <= .5 and 3 <= y)


def crown(x, y):
    return abs(x) <= 4.4 and 1 <= y <= 3.4 or any(abs(x - t) <= 1.5 + y * .55 and -3 <= y <= 1 for t in (-3, .2, 3.2)) and x < 3.4


def splinter(x, y):
    return abs(y) <= 1.5 * (1 - abs(x + .8) / 4.6) if abs(x + .8) < 4.6 else False


BONES = [(femur, "vbi"), (rib, "vbi"), (knuckle, "vbi"), (tooth, "wvi"), (skull, "vbi"), (crown, "vbu"), (splinter, "wts")]


def bones():
    rows = []
    for shape, (lit, mid, dark) in BONES:
        row = []
        for turn in range(8):
            a = math.radians(turn * 45)
            p = Pix(CELL)

            def solid(x, y, a=a, shape=shape):
                x, y = x - CELL / 2, y - CELL / 2
                return shape(x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a))

            def colour(x, y, solid=solid):
                if not solid(x, y):
                    return None
                if not solid(x + 1, y + 1) or not solid(x, y + 1):
                    return dark if solid(x - 1, y - 1) or solid(x, y - 1) else mid
                return lit if not solid(x - 1, y - 1) or not solid(x, y - 1) else mid

            p.paint(colour)
            p.outline()
            row.append(p)
        rows.append(row)
    return rows


# ---------- souls ----------
def ghost(w, h, halves, sway, keys, eyes, look=0, wink=False, hat=None, arms=0, halo2=None):
    """One frame. halves: half the body's width per row from the top; sway: how far each row leans, in px.
    keys: light, body, shade, halo. Lit from the upper left, with a glow instead of an ink edge: it is made of light."""
    light, body, shade, halo = keys
    p = Pix(w, h)
    mid, top = w // 2, h - len(halves) - 1
    for j, half in enumerate(halves):
        c = mid + sway[j]
        for x in range(c - half, c + half + 1):
            side = (x - c) / (half + .5)
            depth = j / len(halves)
            k = light if side + depth * 1.9 < -.12 else shade if side + depth * .8 > .86 or depth > .86 else body
            p.put(x, top + j, k)
    if arms:
        j = eyes[1] + 4
        c, half = mid + sway[j], halves[j]
        for s in (-1, 1):
            for i in (1, 2):
                p.put(c + s * (half + i), top + j - (arms if i == 2 else 0), body if s < 0 else shade)
                p.put(c + s * (half + i), top + j + 1 - (arms if i == 2 else 0), shade)
    p.outline(halo)
    if halo2:
        for (x, y), v in list(p.px.items()):
            if v == halo:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    if (x + dx, y + dy) not in p.px and (x + dx + y + dy) % 2:
                        p.put(x + dx, y + dy, halo2)
    ex, ey, ew, eh = eyes
    c = mid + sway[ey] + look
    for s in (-1, 1):
        for i in range(ew):
            for j in range(eh):
                x = c + s * (ex + i)
                if wink:
                    if j == 0 and 0 < i + 1 < ew + 1 or j == 1 and i in (-1, ew):
                        p.put(x, top + ey + 1, "k")
                else:
                    p.put(x, top + ey + j, "k")
        if not wink:
            p.put(c + s * ex + (0 if s > 0 else -(ew - 1)), top + ey, light)      # the light in its eyes, upper left
        p.put(c + s * (ex + ew - 1), top + ey + eh, "e")                                # a blush
    p.put(c, top + ey + eh, "k")
    if hat:
        rows, up = hat
        p.rows(mid + sway[0] - len(rows[0]) // 2, top - len(rows) + up, rows)
    return p


def sparkles(w, h, r, k, keys):
    """It pops: eight glints on a ring that opens and goes out."""
    p = Pix(w, h)
    for i in range(8):
        a = math.radians(45 * i + 22 * (i % 2))
        far = r * (1 if i % 2 == 0 else .72)
        x, y = w / 2 + math.cos(a) * far, h / 2 + math.sin(a) * far
        if k == 0:
            p.spark(x, y, 2 if i % 2 == 0 else 1, keys[0], keys[1])
        elif k == 1:
            p.spark(x, y, 1 if i % 2 == 0 else 0, keys[1])
            if i % 2:
                p.put(x, y, keys[2])
        else:
            p.put(x, y, keys[2])
    return p


def soul_set(w, h, halves, tail, keys, eyes, hat=None, halo2=None, pop=7):
    """Seven frames: it slips out thin, sways up smiling, and pops."""
    n = len(halves)
    wave = lambda lean: [round(lean * math.sin(max(0, j - n + tail) / tail * math.pi * .95) * 1.7 + lean * .9 * max(0, (j - n + tail) / tail) ** 2) for j in range(n)]
    thin = [max(1, v - 2) if j < n - tail else max(0, v - 1) for j, v in enumerate(halves)]
    out = [ghost(w, h, thin, wave(.4), keys, (eyes[0] - 1, eyes[1], eyes[2], eyes[3]), 0, True, hat, 0, halo2)]
    for lean, look, wink, arms in ((1, 0, False, 0), (-1, 0, False, 1), (1, 0, True, 1)):
        out.append(ghost(w, h, halves, wave(lean), keys, eyes, look, wink, hat, arms, halo2))
    return out + [sparkles(w, h, pop * f, k, keys) for k, f in enumerate((.72, 1, 1.12))]


LILAC, VIOLET = "wilp", "wLVD"
SOUL = [2, 3, 4, 4, 4, 4, 4, 4, 4, 4, 3, 3, 2, 2, 1, 1, 0]
HORNS = ["v.......v", "bv.....vb", ".bv...vb."]
ROYAL = [3, 5, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 6, 6, 5, 4, 3, 3, 2, 1, 1, 0]
CROWN = ["h.....h.....h", "hy...hhy...hy", "hhy.hhhhy.hhy", "hhhhhrhhhhyyy", "ggggggggggggg"]


def soul():
    return soul_set(17, 20, SOUL, 8, LILAC, (1, 3, 2, 3))


def soul_elite():
    return soul_set(17, 22, SOUL, 8, LILAC, (1, 3, 2, 3), (HORNS, 1))


def soul_ace():
    return soul_set(29, 32, ROYAL, 11, VIOLET, (2, 5, 3, 4), (CROWN, 1), "D", 12)


# ---------- light ----------
def glints():
    """The last light on a frame's fittings: gold, then the four jewels (spade, club, heart, diamond). Four frames of 9 px."""
    rows = []
    for hot, tone in ("hy", "Li", "Cj", "er", "IS"):
        row = [Pix(9) for _ in range(4)]
        row[0].spark(4, 4, 2, hot)
        row[1].spark(4, 4, 4, hot, tone)
        for dx, dy in ((1, 1), (-1, 1), (1, -1), (-1, -1)):
            row[1].put(4 + dx, 4 + dy, hot)
            row[2].put(4 + dx * 2, 4 + dy * 2, tone)
        row[2].spark(4, 4, 2, hot, tone)
        row[3].spark(4, 4, 1, tone)
        rows.append(row)
    return rows


def flare():
    """Behind an elite as your strike lands: its alcove goes black for a moment and light rushes in at it from the edges.
    Three frames of 96x128, centred on the figure: ember for the commanders, violet for the tyrant."""
    rows = []
    for keys in ("ker", "kLV"):
        row = []
        for k in range(3):
            p = Pix(96, 128)

            def colour(x, y, k=k, keys=keys):
                dx, dy = x - 48, y - 64
                turn = (math.degrees(math.atan2(dy, dx)) + 360) % 360
                i = int(turn / 10)
                off = abs(turn - 10 * i - 3 - 4 * hash01(i, 1))
                far = math.hypot(dx, dy * .8)
                near = (24, 33, 42)[k] + 13 * hash01(i, 5)
                if far > near and off < (.6 + (far - near) * .075) * (1.3, 1, .6)[k]:
                    return keys[1] if k < 2 and i % 3 else keys[2]
                return keys[0] if k == 0 else None

            p.paint(colour)
            row.append(p)
        rows.append(row)
    return rows


SHEETS = {"glints": glints, "flare": flare, "bones": bones, "soul": lambda: [soul()], "soul_elite": lambda: [soul_elite()], "soul_ace": lambda: [soul_ace()]}
