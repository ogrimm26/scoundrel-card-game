"""The canvas the skeletons are drawn on: palette keys, stamps of pixels laid over each other with ink and shadow between
them, and the checks a finished picture has to pass.

A picture is 48 rows of 48 keys. Everything is drawn where it is when the figure stands at rest, in the sheet's own columns
and rows (0 to 47), and moved from there; the canvas has a margin, so a part may leave the picture and come back.
"""
import math

import numpy as np
from PIL import Image

N, M = 48, 24                      # the picture, and the margin round it
W = N + 2 * M
CLEAR = "."

# Every colour of the skeletons and what they wear, one key each. Light to dark in each ramp; a shadow leans to violet.
KEYS = {
    "#": "1b0f22", "%": "241530", "v": "3a2347", "V": "59406a", "q": "5b4a72", "l": "8a78a0", "L": "b9a9cc",   # ink, plum, violets
    "c": "4a1a2c", "r": "74283b", "R": "9c3d4c", "E": "c8424f", "O": "f2907f",                                # crimson to ember
    "d": "5d5a73", "s": "9896ad", "S": "dcdbe8", "*": "fffaf0",                                               # steel, glint
    "g": "a08f8c", "b": "dccfb6", "W": "f6eedb",                                                             # bone
    "k": "5a3c2c", "G": "8e6a34", "y": "cba352", "Y": "f6e3a4",                                               # aged gold (STYLE.md)
    "u": "4a2a2c", "T": "7d4a38", "t": "b27a50",                                                             # oak and leather (STYLE.md)
    "D": "2f3a5e", "B": "52668f", "A": "97aecd", "a": "dfebf8",                                                             # blued steel (STYLE.md)
    "J": "1f4f4c", "j": "4a9a86", "i": "a9dfc4",                                                                            # verdigris (STYLE.md)
}
RGB = {k: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for k, h in KEYS.items()}
ORDER = CLEAR + "".join(KEYS)      # a picture holds each key's place in this
AT = {k: i for i, k in enumerate(ORDER)}
INK, PLUM = AT["#"], AT["%"]
NEAR = ((1, 0), (-1, 0), (0, 1), (0, -1))

# One step into the shadow, for every colour.
SHADE = {"*": "S", "S": "s", "s": "d", "d": "V", "L": "l", "l": "q", "q": "v", "V": "v", "v": "%", "W": "b", "b": "g", "g": "q", "O": "E", "E": "R",
         "R": "r", "r": "c", "c": "%", "Y": "y", "y": "G", "G": "k", "k": "u", "t": "T", "T": "u", "u": "%", "a": "A", "A": "B", "B": "D", "D": "%", "j": "J",
         "J": "%", "i": "j", "#": "#", "%": "%", ".": "."}
DARKER = np.array([AT[SHADE[k]] for k in ORDER], np.uint8)
DEEP = DARKER[DARKER[DARKER]]


class Art:
    """Pixels and where they belong: the grid a, its corner at x, y."""

    def __init__(self, a, x, y):
        self.a, self.x, self.y = a, x, y

    def moved(self, dx, dy):
        return Art(self.a, self.x + dx, self.y + dy)

    def recoloured(self, table):
        """The same shape in other colours: table is a string of pairs, "RsrdcV" for R to s, r to d, c to V."""
        t = np.arange(len(ORDER), dtype=np.uint8)
        for old, new in zip(table[::2], table[1::2]):
            t[AT[old]] = AT[new]
        return Art(t[self.a], self.x, self.y)

    def flipped(self, axis=23.5):
        """Its mirror image about a column. The light does not turn with it: only for shapes whose colours allow it."""
        return Art(self.a[:, ::-1], round(2 * axis - self.x - self.a.shape[1] + 1), self.y)

    def rows(self, lo, hi):
        """Only its rows lo to hi of the picture."""
        a = self.a.copy()
        a[:max(0, lo - self.y)] = 0
        a[max(0, hi + 1 - self.y):] = 0
        return Art(a, self.x, self.y)


def art(x, y, text):
    """A stamp from rows of keys, its corner at x, y. "." is clear."""
    rows = [r.strip() for r in text.strip().split("\n")]
    wide = max(map(len, rows))
    if any(len(r) != wide for r in rows):
        raise SystemExit("rows of unequal length:\n" + "\n".join(f"{len(r):3d} {r}" for r in rows))
    return Art(np.array([[AT[k] for k in r.ljust(wide, CLEAR)] for r in rows], np.uint8), x, y)


def picture(rows):
    """A picture from rows of keys."""
    return np.array([[AT[k] for k in row] for row in rows], np.uint8)


# ---- turning ----

def twice(a):
    """Twice the size with its diagonals kept (Scale2x)."""
    p = np.pad(a, 1, mode="edge")
    m, u, d, l, r = p[1:-1, 1:-1], p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]
    out = np.repeat(np.repeat(a, 2, 0), 2, 1)
    ok = (u != d) & (l != r)
    out[::2, ::2] = np.where(ok & (l == u), l, m)
    out[::2, 1::2] = np.where(ok & (r == u), r, m)
    out[1::2, ::2] = np.where(ok & (l == d), l, m)
    out[1::2, 1::2] = np.where(ok & (r == d), r, m)
    return out


def turned(piece, degrees, about):
    """The piece turned clockwise about a point. It is taken from a picture eight times as large, so lines stay lines."""
    if not degrees:
        return piece
    big, t = np.pad(piece.a, 1), math.radians(degrees)
    for _ in range(3):
        big = twice(big)
    px, py = about[0] - piece.x + 1.5, about[1] - piece.y + 1.5
    h, w = piece.a.shape
    reach = int(max(math.hypot(x - px, y - py) for x in (0, w + 2) for y in (0, h + 2))) + 2      # as far as its furthest corner
    ys, xs = np.mgrid[-reach:reach + 1, -reach:reach + 1]
    sx = (xs * math.cos(t) + ys * math.sin(t) + px) * 8
    sy = (-xs * math.sin(t) + ys * math.cos(t) + py) * 8
    ix, iy = np.floor(sx).astype(int), np.floor(sy).astype(int)
    ok = (ix >= 0) & (iy >= 0) & (ix < big.shape[1]) & (iy < big.shape[0])
    out = np.zeros(xs.shape, np.uint8)
    out[ok] = big[iy[ok], ix[ok]]
    x, y = math.floor(about[0] + .5), math.floor(about[1] + .5)
    return trimmed(Art(out, x - reach, y - reach))


def trimmed(piece):
    ys, xs = np.nonzero(piece.a)
    if not len(ys):
        return piece
    return Art(piece.a[ys.min():ys.max() + 1, xs.min():xs.max() + 1], piece.x + int(xs.min()), piece.y + int(ys.min()))


# ---- the canvas ----

def spread(mask):
    out = mask.copy()
    out[1:] |= mask[:-1]
    out[:-1] |= mask[1:]
    out[:, 1:] |= mask[:, :-1]
    out[:, :-1] |= mask[:, 1:]
    return out


def shifted(mask, dx, dy):
    out = np.zeros_like(mask)
    h, w = mask.shape
    out[max(0, dy):min(h, h + dy), max(0, dx):min(w, w + dx)] = mask[max(0, -dy):min(h, h - dy), max(0, -dx):min(w, w - dx)]
    return out


class Canvas:
    def __init__(self):
        self.a = np.zeros((W, W), np.uint8)

    def on(self, piece):
        """The piece on an empty canvas of this size."""
        out = np.zeros((W, W), np.uint8)
        h, w = piece.a.shape
        x, y = piece.x + M, piece.y + M
        x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(W, y + h)
        if x1 > x0 and y1 > y0:
            out[y0:y1, x0:x1] = piece.a[y0 - y:y1 - y, x0 - x:x1 - x]
        return out

    def lay(self, piece, dx=0, dy=0, rim="#", cast=(), shade=0):
        """Lays a piece over what is there. rim: the line drawn round it where it lies on something ("" for none; "~" for
        one in the colour of what it lies on, deep in shadow).
        cast: offsets at which its shadow falls on what is beneath it. shade: how many steps darker the piece itself is."""
        if piece is None:
            return self
        new = self.on(piece.moved(dx, dy) if dx or dy else piece)
        for _ in range(shade):
            new = DARKER[new]
        mask = new > 0
        if cast:
            under = np.zeros_like(mask)
            for a, b in cast:
                under |= shifted(mask, a, b)
            under &= ~mask
            self.a[under] = DARKER[self.a[under]]
        if rim:
            line = spread(mask) & ~mask & (self.a > 0)
            self.a[line] = DEEP[self.a[line]] if rim == "~" else AT[rim]
        self.a[mask] = new[mask]
        return self

    def dot(self, x, y, key):
        if -M <= x < N + M and -M <= y < N + M:
            self.a[y + M, x + M] = AT[key]
        return self

    def under(self, piece):
        """Lays a piece behind all that is there."""
        new = self.on(piece)
        gap = self.a == 0
        self.a[gap] = new[gap]
        return self

    def ink(self):
        """Closes the outline: clear pixels that touch colour become ink, and so do pinholes."""
        a = self.a
        colour = (a > 0) & (a != INK) & (a != PLUM)
        a[spread(colour) & (a == 0)] = INK
        full = a > 0
        a[~full & shifted(full, 1, 0) & shifted(full, -1, 0) & shifted(full, 0, 1) & shifted(full, 0, -1)] = INK
        return self

    def art(self):
        """All that is on it, as one piece."""
        return trimmed(Art(self.a, -M, -M))

    def picture(self):
        return self.a[M:M + N, M:M + N].copy()


LIT = np.array([k not in ".#%vVcuk" for k in ORDER])       # all but the lines, and the deepest shades that serve as lines


def struck(a):
    """The figure white-hot, as your strike lands on it: every colour white, its lines kept."""
    out = np.where(LIT[a], AT["*"], np.where(a > 0, INK, 0)).astype(np.uint8)
    return out


# ---- the checks ----

def faults(a, whole=None):
    """What a hand would mend: colour with no ink round it (a glint may shine past it), loose bits, and pinholes. whole: how
    many pixels make a piece of him rather than a loose bit, where pieces may be apart."""
    p = np.pad(a, 1)
    empty = p == 0
    beside = np.zeros_like(empty)
    all_round = np.ones_like(empty)
    for dx, dy in NEAR:
        s = shifted(empty, dx, dy)
        beside |= s
        all_round &= ~s
    inner = (slice(1, -1), slice(1, -1))
    colour = (a > 0) & (a != INK) & (a != PLUM) & (a != AT["*"])
    edge = np.zeros_like(a, bool)
    edge[0], edge[-1], edge[:, 0], edge[:, -1] = True, True, True, True
    bare = [(int(x), int(y)) for y, x in zip(*np.nonzero(colour & beside[inner] & ~edge))]
    holes = [(int(x), int(y)) for y, x in zip(*np.nonzero((a == 0) & all_round[inner]))]
    return {"bare": bare, "holes": holes, "loose": [min(b) for b in bits(a)[1:] if not whole or len(b) < whole]}


def bits(a):
    """The separate pieces of a picture, the largest first (corners join)."""
    left, out = {(int(x), int(y)) for y, x in zip(*np.nonzero(a))}, []
    while left:
        bit, todo = [], [left.pop()]
        while todo:
            x, y = todo.pop()
            bit.append((x, y))
            for q in [(x + i, y + j) for i in (-1, 0, 1) for j in (-1, 0, 1)]:
                if q in left:
                    left.remove(q)
                    todo.append(q)
        out.append(bit)
    return sorted(out, key=len, reverse=True)


# ---- files ----

def sheet(frames):
    """Pictures side by side in one row, indexed, the clear colour first."""
    a = np.concatenate(frames, 1)
    used = sorted((k for k in range(1, len(ORDER)) if (a == k).any()), key=lambda k: ORDER[k])
    place = np.zeros(len(ORDER), np.uint8)
    for i, k in enumerate(used):
        place[k] = i + 1
    im = Image.fromarray(place[a], "P")
    im.putpalette([0, 0, 0] + [v for k in used for v in RGB[ORDER[k]]])
    return im


def colour(a):
    """A picture as an RGBA image, for the previews."""
    table = np.array([(0, 0, 0, 0)] + [RGB[k] + (255,) for k in KEYS], np.uint8)
    return Image.fromarray(table[a], "RGBA")
