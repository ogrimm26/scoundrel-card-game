"""The skeletons as grids of palette keys, and the few moves their idles are made of (idle.py).

A picture is 48 rows of 48 keys; "." is clear. Columns in the code are the sheet's own, 0 to 47.
"""
import os
from PIL import Image

N = 48
KEYS = {
    "#": "1b0f22", "%": "241530", "v": "3a2347", "V": "59406a", "q": "5b4a72", "l": "8a78a0", "L": "b9a9cc",   # ink, plum, violets
    "c": "4a1a2c", "r": "74283b", "R": "9c3d4c", "E": "c8424f", "O": "f2907f",                                # crimson to ember
    "d": "5d5a73", "s": "9896ad", "S": "dcdbe8", "*": "fffaf0",                                               # steel, glint
    "g": "a08f8c", "b": "dccfb6", "W": "f6eedb", "o": "96664c",                                               # bone, oak
}
RGB = {k: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for k, h in KEYS.items()}
NAMES = {v: k for k, v in RGB.items()}
DARK = ".#%"
NEAR = ((1, 0), (-1, 0), (0, 1), (0, -1))
SOURCE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "source")


def load(name):
    """Every frame of source/NAME.png as a grid. A colour that is not the skeletons' own is an error."""
    im = Image.open(os.path.join(SOURCE, name + ".png")).convert("RGBA")
    p = im.load()
    return [[["." if not p[f + x, y][3] else NAMES[p[f + x, y][:3]] for x in range(N)] for y in range(N)] for f in range(0, im.width, N)]


def copy(g):
    return [row[:] for row in g]


def take(base, *parts):
    """base, with each part (where, picture) laid over it: where(x, y) says which pixels come from that picture."""
    g = copy(base)
    for where, src in parts:
        for y in range(N):
            for x in range(N):
                if where(x, y):
                    g[y][x] = src[y][x]
    return g


def put(g, x, y, *rows):
    """Draws rows of keys with their corner at x, y, in place. A space keeps what is there."""
    for j, row in enumerate(rows):
        for i, k in enumerate(row):
            if k != " " and 0 <= y + j < N and 0 <= x + i < N:
                g[y + j][x + i] = k
    return g


def slide(g, y, n, side, rim, fill=None):
    """Moves the outer end of row y by n columns, outwards or (below 0) in. side -1 is its left end, 1 its right; the
    first rim pixels travel whole. Outwards the gap is filled with fill, or else with the last of them."""
    row = g[y]
    ends = [x for x in range(N) if row[x] != "."]
    if not ends or not n:
        return
    x, d = (ends[0], 1) if side < 0 else (ends[-1], -1)
    part = [row[x + d * i] for i in range(rim)]
    for i in range(-n):
        row[x + d * i] = "."
    for i in range(rim + n):
        if 0 <= x + d * (i - n) < N:
            row[x + d * (i - n)] = part[i] if i < rim else fill or part[-1]


def ink(g):
    """Closes the outline: clear pixels that touch colour become ink. Not in the last rows: the rags of the tyrant's cape have none."""
    out = copy(g)
    for y in range(41):
        for x in range(N):
            if g[y][x] == "." and any(0 <= x + a < N and 0 <= y + b < N and g[y + b][x + a] not in DARK for a, b in NEAR):
                out[y][x] = "#"
    return out


def faults(g):
    """What a hand would mend: colour with no ink round it (a glint may shine past it), loose bits and pinholes."""
    at = lambda x, y: g[y][x] if 0 <= x < N and 0 <= y < N else "."
    cells = [(x, y) for y in range(N) for x in range(N)]
    bare = [p for p in cells if at(*p) not in DARK + "*" and any(at(p[0] + a, p[1] + b) == "." for a, b in NEAR)]
    holes = [p for p in cells if at(*p) == "." and all(at(p[0] + a, p[1] + b) != "." for a, b in NEAR)]
    left, loose = {p for p in cells if at(*p) != "."}, []
    while left:
        bit, todo = [], [left.pop()]
        while todo:
            x, y = todo.pop()
            bit.append((x, y))
            for p in [(x + a, y + b) for a in (-1, 0, 1) for b in (-1, 0, 1)]:
                if p in left:
                    left.remove(p)
                    todo.append(p)
        loose.append(bit)
    loose = sorted(loose, key=len)[:-1]
    return {"bare": bare, "holes": holes, "loose": [min(bit) for bit in loose]}


def sheet(frames, width=N):
    """Pictures side by side in one row, indexed, the clear colour first."""
    h = len(frames[0])
    im = Image.new("P", (width * len(frames), h), 0)
    keys = sorted({k for g in frames for row in g for k in row} - {"."})
    im.putpalette([0, 0, 0] + [v for k in keys for v in RGB[k]])
    p = im.load()
    for f, g in enumerate(frames):
        for y in range(h):
            for x in range(width):
                if g[y][x] != ".":
                    p[f * width + x, y] = keys.index(g[y][x]) + 1
    return im
