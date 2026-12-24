"""A small pixel canvas for the fight effects: one byte per art pixel, hard edges only, every colour from the shared ramps.
Shapes are tested at pixel centres, so nothing is ever blended. y runs down; angles are in degrees, clockwise from 3 o'clock."""
import math

from PIL import Image

# Keys as in fx.js (KEY), plus steel, gold and the two jewel violets.
INK = {
    "k": "1b0f22", "n": "241530", "d": "3a2347", "p": "59406a", "m": "5b4a72", "l": "8a78a0", "i": "b9a9cc",
    "b": "dccfb6", "v": "f6eedb", "w": "fffaf0", "r": "c8424f", "c": "9c3d4c", "o": "74283b", "x": "4a1a2c", "e": "f2907f",
    "a": "5d5a73", "u": "a08f8c", "s": "9896ad", "t": "dcdbe8",
    "g": "8e6a34", "y": "cba352", "h": "f6e3a4", "V": "a874f0", "L": "dcc6ff", "D": "4b2c86", "C": "a9dfc4", "j": "4a9a86", "I": "dff0ff", "S": "7fa9dc",
}
RGB = {k: tuple(int(v[i:i + 2], 16) for i in (0, 2, 4)) for k, v in INK.items()}


class Pix:
    def __init__(self, w, h=None):
        self.w, self.h = w, h or w
        self.px = {}

    def put(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            if c is None:
                self.px.pop((x, y), None)
            else:
                self.px[x, y] = c

    def get(self, x, y):
        return self.px.get((x, y))

    # colour(x, y) -> key or None for every pixel centre
    def paint(self, colour):
        for y in range(self.h):
            for x in range(self.w):
                c = colour(x + .5, y + .5)
                if c:
                    self.px[x, y] = c

    def rows(self, x, y, rows):
        for j, row in enumerate(rows):
            for i, c in enumerate(row):
                if c != ".":
                    self.put(x + i, y + j, c)

    def line(self, x0, y0, x1, y1, c):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(int(round(n)) + 1):
            f = i / n
            self.put(math.floor(x0 + (x1 - x0) * f), math.floor(y0 + (y1 - y0) * f), c)

    def poly(self, pts, c):
        def inside(x, y):
            odd = False
            for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
                if (ay > y) != (by > y) and x < ax + (y - ay) * (bx - ax) / (by - ay):
                    odd = not odd
            return odd
        x0, x1 = math.floor(min(p[0] for p in pts)), math.ceil(max(p[0] for p in pts))
        y0, y1 = math.floor(min(p[1] for p in pts)), math.ceil(max(p[1] for p in pts))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if inside(x + .5, y + .5):
                    self.put(x, y, c)

    # A sliver pointing along `deg`: a kite with its belly a third of the way back. Its spine is always drawn, so it never breaks.
    def shard(self, x, y, deg, length, width, c, spine=None):
        dx, dy = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        tip, tail = (x + dx * length / 2, y + dy * length / 2), (x - dx * length / 2, y - dy * length / 2)
        mid = (x + dx * length / 8, y + dy * length / 8)
        if width > 1:
            self.poly([tip, (mid[0] - dy * width / 2, mid[1] + dx * width / 2), tail, (mid[0] + dy * width / 2, mid[1] - dx * width / 2)], c)
        self.line(*tail, *tip, spine or c)

    # A twinkle: four arms of the given length, and a white heart.
    def spark(self, x, y, arm, c="w", tip=None):
        x, y = int(x), int(y)
        for k in range(arm, 0, -1):
            col = tip if tip and k == arm else c
            for dx, dy in ((k, 0), (-k, 0), (0, k), (0, -k)):
                self.put(x + dx, y + dy, col)
        self.put(x, y, "w")

    # An ink edge round everything drawn so far, as on every figure in the game.
    def outline(self, c="k", only=None):
        for (x, y), v in list(self.px.items()):
            if v == c or (only and v not in only):
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + dx, y + dy) not in self.px:
                    self.put(x + dx, y + dy, c)

    def over(self, other, dx=0, dy=0):
        for (x, y), v in other.px.items():
            self.put(x + dx, y + dy, v)
        return self


def sheet(rows):
    """rows: lists of equal-sized Pix. One indexed picture, colour 0 clear."""
    w, h = rows[0][0].w, rows[0][0].h
    used = sorted({v for row in rows for f in row for v in f.px.values()})
    at = {k: i + 1 for i, k in enumerate(used)}
    im = Image.new("P", (w * max(map(len, rows)), h * len(rows)), 0)
    im.putpalette([0, 0, 0] + [v for k in used for v in RGB[k]])
    for j, row in enumerate(rows):
        for i, f in enumerate(row):
            for (x, y), v in f.px.items():
                im.putpixel((i * w + x, j * h + y), at[v])
    return im


def save(path, rows):
    sheet(rows).save(path, optimize=True, transparency=0)


def hash01(*n):
    """A repeatable number from 0 to 1 for any whole numbers."""
    h = 2166136261
    for v in n:
        h = ((h ^ (int(v) & 0xffffffff)) * 16777619) & 0xffffffff
        h ^= h >> 13
    return (h * 2654435761 & 0xffffffff) / 2 ** 32
