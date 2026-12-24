"""What comes out of a potion when it is drunk, for fx.js: the flask bursting in a splash, its stopper, the hearts on
their way to the health bar and the dock's own heart swelling as they reach it; and the sad little end of one that does
nothing. Drawn in the potions' palette (potions.py), light from the upper left, no two colours ever mixed.
Run: python3 -I tools/potions/heal.py src/assets/fx
"""
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import potions as Q  # noqa: E402


class Cell(Q.Canvas):
    def __init__(self, n):
        self.n = n
        self.g = [["."] * n for _ in range(n)]

    def set(self, x, y, c):
        x, y = math.floor(x + 0.5), math.floor(y + 0.5)
        if 0 <= x < self.n and 0 <= y < self.n:
            self.g[y][x] = c

    def get(self, x, y):
        return self.g[y][x] if 0 <= x < self.n and 0 <= y < self.n else "."

    def put(self, rows, x0, y0):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch != ".":
                    self.set(x0 + i, y0 + j, ch)

    def image(self):
        im = Q.Image.new("RGBA", (self.n, self.n), (0, 0, 0, 0))
        for y in range(self.n):
            for x in range(self.n):
                if self.g[y][x] != ".":
                    im.putpixel((x, y), Q.P[self.g[y][x]] + (255,))
        return im


def rnd(*k):
    """A number from 0 to 1 that is the same every time for the same key."""
    h = 2166136261
    for v in k:
        h = ((h ^ (int(v) + 77)) * 16777619) & 0xFFFFFFFF
        h ^= h >> 13
    return (h % 9973) / 9973


# ------------------------------------------------------------------ the splash: 96x96, six frames, one row a tier
BURST, BURST_FRAMES = 96, 6
FLIGHT = [0.5, 0.74, 0.9, 1.0, 1.06, 1.1]        # how far the drops are out: fast at first
FALL = [0, 0, 2, 7, 15, 26]
# drops, reach, half the width of the thickest, shards of glass, sparkles
SIZES = {"draught": (7, 27, 3, 4, 0), "tonic": (9, 32, 4, 5, 0), "elixir": (11, 36, 5, 6, 0), "panacea": (12, 39, 5, 6, 10)}


def layers(m):
    """How deep each pixel of a mask lies in it: 1 at the edge, 2 behind that, 3 for all the rest."""
    near = lambda x, y, s: all(q in s for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    inner = {q for q in m if near(*q, m)}
    core = {q for q in inner if near(*q, inner)}
    return {q: 3 if q in core else 2 if q in inner else 1 for q in m}


def drop(cv, x, y, r, dx=0.0, dy=0.0):
    """A thick drop, r half its width, drawn out behind it along (dx, dy); shaded, with its light in the upper left."""
    if r <= 0:
        cv.set(x, y, "D"); return
    if r == 1:
        for ox, oy, c in ((0, 0, "E"), (1, 0, "D"), (0, 1, "D"), (1, 1, "d")):
            cv.set(x + ox, y + oy, c)
        n = math.hypot(dx, dy)
        if n > 1.5:
            cv.set(x - dx / n * 1.6, y - dy / n * 1.6, "D")
        return
    pts = set()
    n = math.hypot(dx, dy)
    for k in range(int(min(n, r * 2.2)) + 1):
        rr = max(0.6, r - k * 0.45)
        cx, cy = x - (dx / n * k if n else 0), y - (dy / n * k if n else 0)
        for j in range(-r - 1, r + 2):
            for i in range(-r - 1, r + 2):
                if i * i + j * j <= rr * rr + 0.4:
                    pts.add((math.floor(cx + i + 0.5), math.floor(cy + j + 0.5)))
    for (px, py) in pts:
        up = (px - 1, py) not in pts or (px, py - 1) not in pts
        down = (px + 1, py) not in pts or (px, py + 1) not in pts
        cv.set(px, py, "E" if up and not down else "b" if down and not up and r > 2 else "d" if down else "D")
    cv.set(x - r / 2, y - r / 2, "w")


SHARDS = [["lS.", ".ls"], [".S", "lS", "l."], ["Sl", ".l"], ["S..", "lls"]]


def burst(tier, k):
    cv = Cell(BURST)
    n, reach, thick, shards, stars = SIZES[tier]
    c = BURST / 2 - 0.5
    drops = []
    for i in range(n):
        a = math.pi * 2 * (i + 0.55 * rnd(i, 1, n)) / n - math.pi / 2
        big = thick - (0, 2, 1)[i % 3]
        drops.append((a, reach * (0.78 + 0.3 * rnd(i, 2, n)), big, 0.8 + 0.4 * rnd(i, 3, n)))
    at = lambda d, q: (c + math.cos(d[0]) * d[1] * FLIGHT[q], c + math.sin(d[0]) * d[1] * FLIGHT[q] * 0.9 - 5 * FLIGHT[q] + FALL[q] * d[3])
    if k < 2:                                    # the flask is gone: one lump of it with its drops still on their necks
        m = set()
        for y in range(BURST):
            for x in range(BURST):
                if math.hypot(x - c, y - c + 2) < reach * (0.42 if k == 0 else 0.4):
                    m.add((x, y))
        for d in drops:
            x1, y1 = at(d, k)
            for q in range(25):
                f = q / 24
                r = (1 - f) * thick * 1.1 + 1.1 * f if q < 22 else d[2]
                for j in range(-7, 8):
                    for i in range(-7, 8):
                        if i * i + j * j <= r * r + 0.3:
                            m.add((math.floor(c + (x1 - c) * f + i + 0.5), math.floor(c - 2 + (y1 - c + 2) * f + j + 0.5)))
        if k == 1:                               # the middle has already blown open
            m = {(x, y) for x, y in m if math.hypot(x - c, y - c + 3) > reach * 0.29 + 1.2 * math.sin(math.atan2(y - c, x - c) * 5)}
        for (x, y), deep in layers(m).items():
            right = x + y - 2 * c + 2 > reach * 0.35
            cv.set(x, y, ("D" if deep == 1 else "E" if deep == 2 else "w") if k == 0
                   else ("d" if right else "E") if deep == 1 else "D")
        for d in drops if k else ():             # wet: each has its own light
            x1, y1 = at(d, k)
            cv.set(x1 - d[2] / 2, y1 - d[2] / 2, "w"); cv.set(x1 - d[2] / 2 + 1, y1 - d[2] / 2, "O")
    else:
        for i, d in enumerate(drops):
            x, y = at(d, k)
            px, py = at(d, k - 1)
            r = d[2] - (0, 0, 0, 1, 2, 4)[k]
            if r >= 0 and (k < 5 or i % 3 == 0):
                drop(cv, x, y, r, x - px, y - py)
            if k < 5 and d[2] >= thick - 1:      # a bead comes off the back of the thick ones
                drop(cv, px + (x - px) * 0.1 - (x - c) * 0.12, py + (y - py) * 0.1 - (y - c) * 0.12, 1 if k < 4 else 0)
    for i in range(shards):
        a = math.pi * 2 * (i + 0.35) / shards + 0.5
        out = reach * (0.95 + 0.3 * rnd(i, 5, n))
        if 0 < k < 5:
            sh = SHARDS[(i + k) % 4]
            x, y = c + math.cos(a) * out * FLIGHT[k], c + math.sin(a) * out * FLIGHT[k] * 0.9 - 8 * FLIGHT[k] + FALL[k] * 1.2
            cv.put(sh if k < 4 else [r[:2] for r in sh[:2]], x - 1, y - 1)
    for i in range(stars):
        t = k - (1 + i % 3)
        if 0 <= t < 3:
            a = math.pi * 2 * (i + 0.5) / stars
            x, y = c + math.cos(a) * reach * (0.55 + 0.55 * rnd(i, 7)), c + math.sin(a) * reach * (0.5 + 0.55 * rnd(i, 8)) - 4
            arm = (1, 3, 1)[t]
            for d in range(-arm, arm + 1):
                for sx, sy in ((x + d, y), (x, y + d)):
                    cv.set(sx, sy, "w" if abs(d) <= arm // 2 else "E")
    return cv


# ------------------------------------------------------------------ the stoppers: 16x16, four quarter turns, one row each
def stoppers():
    rows = []
    for tier in ("draught", "elixir", "panacea"):
        cv = Q.Canvas()
        Q.draw_stopper(cv)
        if tier != "draught":
            Q.draw_wax(cv)
        if tier == "panacea":
            Q.draw_heart_stopper(cv)
        cell = Cell(16)
        ys = [y for y in range(13) for x in range(48) if cv.get(x, y) != "."]
        mid = (min(ys) + max(ys)) // 2
        for y in range(16):
            for x in range(16):
                c = cv.get(x + 16, y + mid - 8)
                cell.set(x, y, c if y + mid - 8 <= 13 else ".")
        turned = [cell.image()]
        for _ in range(3):
            turned.append(turned[-1].transpose(Q.Image.Transpose.ROTATE_270))
        rows.append(turned)
    return rows


# ------------------------------------------------------------------ hearts: 16x16. White-hot, glowing, middling, small, two specks of trail
HEARTS = [
    ["..aa..aa..", ".awwaawwa.", "awwwwwwwwa", "awwwwwwwwa", "awwwwwwwwa", ".awwwwwwa.", "..awwwwa..", "...awwa...", "....aa...."],
    ["..aa..aa..", ".aOOaaEEa.", "aOwEEEEDDa", "aOEEEEEDDa", "aEEEEEDDDa", ".aEEEDDDa.", "..aEDDDa..", "...aDDa...", "....aa...."],
    ["..a..a..", ".aEaaDa.", "aOEDDDda", "aEDDDdda", ".aDDdda.", "..adda..", "...aa..."],
    [".E.D.", "EEDDd", "DDDDd", ".DDd.", "..d.."],
    ["ED", "Dd"],
    ["d"],
]


def hearts():
    out = []
    for rows in HEARTS:
        cv = Cell(16)
        cv.put(rows, 8 - len(rows[0]) // 2, 8 - len(rows) // 2)
        out.append(cv.image())
    return out


# The dock's heart (src/assets/ui/heart.png) takes a beat: it goes white, swells, and settles. 25x25 cells, its middle
# on the middle of the dock's own, and the same shape at every size: only the ink line and the light are drawn by code.
BEAT = {7: [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."],
        9: [".XXX.XXX.", "XXXXXXXXX", "XXXXXXXXX", "XXXXXXXXX", ".XXXXXXX.", "..XXXXX..", "...XXX...", "....X...."],
        11: [".XXX...XXX.", "XXXXX.XXXXX", "XXXXXXXXXXX", "XXXXXXXXXXX", "XXXXXXXXXXX", ".XXXXXXXXX.", "..XXXXXXX..",
             "...XXXXX...", "....XXX....", ".....X....."],
        13: ["..XXX...XXX..", ".XXXXX.XXXXX.", "XXXXXXXXXXXXX", "XXXXXXXXXXXXX", "XXXXXXXXXXXXX", "XXXXXXXXXXXXX", ".XXXXXXXXXXX.",
             "..XXXXXXXXX..", "...XXXXXXX...", "....XXXXX....", ".....XXX.....", "......X......"]}
SWELL_CELL = 25


def beat(w, look):
    cv = Cell(SWELL_CELL)
    rows = BEAT[w]
    x0, y0 = 12 - w // 2, 12 - (len(rows) + 1) // 2
    m = {(x0 + i, y0 + j) for j, row in enumerate(rows) for i, ch in enumerate(row) if ch == "X"}

    def fill(x, y):
        if look == "white":
            return "w"
        u, v = (x - 12) / (w / 2), (y - y0) / len(rows)
        if u < -0.25 and v < 0.45 and ((x - 1, y) not in m or (x, y - 1) not in m):
            return "O"
        if look == "hot":
            return "E" if u + v * 1.4 < 0.75 else "D" if u + v < 1.25 else "d"
        return "D" if u + v * 1.2 < 0.5 else "d"
    cv.shape(m, fill)
    return cv.image()


def swell():
    return [beat(9, "white"), beat(13, "hot"), beat(11, "hot"), beat(7, "hot"), beat(9, "")]


# ------------------------------------------------------------------ nothing happens: 64x64, eight frames
CRACK = (0, 0, -1, -1, 0, 1, 1, 0, 0, 0, 0, 0)    # where the crack runs, row by row, from the middle


def ash(cv, w, y0, crack=0, x0=32):
    """A heart of ash, w wide, its top at y0. crack 1: split down the middle; more: its halves that far apart."""
    rows = BEAT[w]
    for side in (-1, 1) if crack > 1 else (0,):
        m = set()
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                q = i - w // 2 - CRACK[j]
                if ch == "X" and (not side or (q < 0) == (side < 0)):
                    m.add((x0 + i - w // 2 + side * (crack - 1), y0 + j + (crack // 3 if side > 0 else 0)))

        def fill(x, y):
            u, v = (x - x0 - side * (crack - 1)) / (w / 2), (y - y0) / len(rows)
            if u < -0.25 and v < 0.45 and ((x - 1, y) not in m or (x, y - 1) not in m):
                return "S"
            return "s" if u + v * 1.2 < 0.35 else "i" if u + v < 1.1 else "c"
        cv.shape(m, fill)
    if crack == 1:
        for j in range(len(rows) - 2):
            cv.set(x0 + CRACK[j], y0 + j, "a")
            if j in (1, 4):
                cv.set(x0 + CRACK[j] - 1, y0 + j, "w")


def cloud(cv, blobs, light="r", mid="s", dark="i"):
    pts = {}
    for (x, y, r) in blobs:
        for j in range(-int(r) - 1, int(r) + 2):
            for i in range(-int(r) - 1, int(r) + 2):
                if i * i + j * j <= r * r + 0.3:
                    pts[(math.floor(x + i + 0.5), math.floor(y + j + 0.5))] = True
    for (x, y) in pts:
        edge = [(x + i, y + j) in pts for i, j in ((-1, 0), (0, -1), (1, 0), (0, 1))]
        cv.set(x, y, "S" if not edge[0] or not edge[1] else dark if not edge[2] or not edge[3] else mid)


def fizzle(k):
    """The flask's mouth is at (32, 27). A cough of grey from it; one drop runs down the glass, and plops; out of the smoke
    comes a heart of ash, which cracks, and its halves fall."""
    cv = Cell(64)
    c = 32
    blobs = [[(c, 24, 3), (c - 3, 26, 2)],
             [(c - 1, 19, 4.6), (c + 4, 22, 3.2), (c - 5, 23, 2.6)],
             [(c - 8, 17, 3.6), (c + 8, 18, 3.8), (c - 4, 21, 2.4), (c + 5, 22, 2)],
             [(c - 13, 14, 2.4), (c + 13, 15, 2.4), (c - 10, 19, 1.4)],
             [(c - 16, 11, 1), (c + 16, 12, 1.2)], [], [], []][k]
    cloud(cv, blobs)
    if k < 4:                                    # the last drop
        y = [31, 36, 45, 57][k]
        cv.put([["ii", "iS"], [".i.", "iSi", ".i."], [".i.", ".i.", "iSs", "iss", ".s."], [".i.", ".i.", "isi", "iSs", "iss", ".s."]][k], c + 12, y)
    elif k == 4:
        cv.put(["...i...", "i.....i", ".i.s.i.", "..iSi..", "sssssss"], c + 10, 59)
    elif k == 5:
        cv.put(["s.....s", ".......", "i.iii.i"], c + 10, 61)
    if k == 2:
        ash(cv, 7, 16)
    elif k == 3:
        ash(cv, 11, 8)
    elif k == 4:
        ash(cv, 13, 4)
    elif k == 5:
        ash(cv, 13, 4, 1)
    elif k == 6:
        ash(cv, 13, 8, 3)
    elif k == 7:
        ash(cv, 13, 20, 6)
        for x, y, ch in ((c, 14, "s"), (c + 3, 24, "i"), (c - 3, 29, "i"), (c + 1, 33, "c")):
            cv.set(x, y, ch)
    return cv


def rows(cells, path):
    """Rows of frames as one indexed PNG."""
    w, h = cells[0][0].size
    wide = [Q.Image.new("RGBA", (w * len(row), h), (0, 0, 0, 0)) for row in cells]
    for strip, row in zip(wide, cells):
        for i, im in enumerate(row):
            strip.paste(im, (w * i, 0))
    sheet = Q.Image.new("RGBA", (wide[0].width, h * len(wide)), (0, 0, 0, 0))
    for j, strip in enumerate(wide):
        sheet.paste(strip, (0, h * j))
    Q.save([sheet], path)


def main(out):
    os.makedirs(out, exist_ok=True)
    rows([[burst(t, k).image() for k in range(BURST_FRAMES)] for t in SIZES], os.path.join(out, "burst.png"))
    rows(stoppers(), os.path.join(out, "stopper.png"))
    rows([hearts()], os.path.join(out, "hearts.png"))
    rows([swell()], os.path.join(out, "swell.png"))
    rows([[fizzle(k).image() for k in range(8)]], os.path.join(out, "fizzle.png"))
    print("wrote", out)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "out")
