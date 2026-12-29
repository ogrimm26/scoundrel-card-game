"""Small toolkit for the Scoundrel dungeon backgrounds.

Every scene is painted into an index buffer (palette indices), never into free RGB, so the
output can only ever hold colours from PALETTE. Shapes are drawn with whole-pixel rules:
1px outlines found by comparing neighbouring region ids, light in clean bands, and per-block
tone changes (whole bricks, never single pixels).
"""
import os
import numpy as np
from PIL import Image

# Two formats of every scene: wide (desktop, 480x270) and tall (a phone held upright, 240x480).
# In the tall one the cards and dock cover most of the middle and bottom, so its subject stands at the
# top (rows 26 to 90) and its lights and props stand at the sides, about 80 px from the centre line.
TALL = os.environ.get("SCENE_FORMAT") == "tall"
W, H = (240, 480) if TALL else (480, 270)


def fmt(wide, tall):
    """The value for the format being painted."""
    return tall if TALL else wide

# Palette: the locked grunt / card colours plus three dark stone tones (marked new).
HEX = {
    "void":   "#0a0610",  # new: deepest dark
    "deep":   "#120a18",  # new
    "ink":    "#1b0f22",
    "shade":  "#241530",
    "stone":  "#2e1b3a",  # new
    "face":   "#3a2347",  # Dusk violet card face
    "plum":   "#59406a",
    "dusk":   "#5b4a72",
    "lav":    "#8a78a0",
    "lilac":  "#b9a9cc",
    "ash":    "#5d5a73",
    "steel":  "#9896ad",
    "bone_d": "#a08f8c",
    "bone":   "#dccfb6",
    "ivory":  "#f6eedb",
    "white":  "#fffaf0",
    "wine":   "#4a1a2c",
    "blood":  "#74283b",
    "crim":   "#9c3d4c",
    "scar":   "#c8424f",
    "ember":  "#f2907f",
    "moss_d": "#23302e",
    "moss":   "#3a5147",
    "gold":   "#8e6a34",  # the cards' own gold, for the tyrant alone
}
NAMES = list(HEX)
IDX = {n: i for i, n in enumerate(NAMES)}
RGB = np.array([[int(HEX[n][i:i + 2], 16) for i in (1, 3, 5)] for n in NAMES], dtype=np.uint8)

# Ramps, dark to light. Light levels index into these.
STONE = ["void", "deep", "ink", "shade", "stone", "face", "plum"]
BONE = ["deep", "ink", "shade", "ash", "bone_d", "bone"]
IRON = ["void", "deep", "ink", "shade", "ash"]
WINE = ["void", "deep", "wine", "blood", "crim"]


def ramp_idx(ramp):
    return np.array([IDX[n] for n in ramp])


def to_image(buf, alpha=None):
    rgb = RGB[buf]
    if alpha is None:
        return Image.fromarray(rgb, "RGB")
    a = np.where(alpha, 255, 0).astype(np.uint8)
    return Image.fromarray(np.dstack([rgb, a]), "RGBA")


def shade(ramp, level):
    """Map float light levels (0..1 per step count) to palette indices of a ramp, clean bands."""
    r = ramp_idx(ramp)
    i = np.clip(np.floor(level).astype(int), 0, len(r) - 1)
    return r[i]


class Corridor:
    """First-person box room. The back wall is the screen rect [bx0,bx1] x [by0,by1].

    For every pixel we know which surface it is on and its world point. World units are
    back-wall pixels; the back wall sits at depth D, and a point at inverse depth t is
    D / t away (t = 1 on the back wall, larger nearer the viewer).
    """

    BACK, LEFT, RIGHT, FLOOR, CEIL = range(5)

    def __init__(self, bx0, bx1, by0, by1, cx=None, cy=None, D=100.0):
        self.bx0, self.bx1, self.by0, self.by1 = bx0, bx1, by0, by1
        self.cx = (bx0 + bx1) / 2 if cx is None else cx
        self.cy = (by0 + by1) / 2 if cy is None else cy
        self.D = D
        ys, xs = np.mgrid[0:H, 0:W].astype(float)
        xs += 0.5
        ys += 0.5
        dx, dy = xs - self.cx, ys - self.cy
        # inverse depth for each candidate plane
        tl = np.where(dx < 0, dx / (bx0 - self.cx), 0)
        tr = np.where(dx > 0, dx / (bx1 - self.cx), 0)
        tc = np.where(dy < 0, dy / (by0 - self.cy), 0)
        tf = np.where(dy > 0, dy / (by1 - self.cy), 0)
        t = np.maximum.reduce([tl, tr, tc, tf])
        surf = np.full((H, W), self.BACK)
        surf[(t == tl) & (t > 1)] = self.LEFT
        surf[(t == tr) & (t > 1)] = self.RIGHT
        surf[(t == tc) & (t > 1)] = self.CEIL
        surf[(t == tf) & (t > 1)] = self.FLOOR
        t = np.maximum(t, 1.0)
        self.t, self.surf = t, surf
        self.X = dx / t
        self.Y = dy / t
        self.Z = D / t
        self.xs, self.ys = xs, ys

    def project(self, X, Y, Z):
        t = self.D / Z
        return self.cx + X * t, self.cy + Y * t

    def light(self, lights, amb=0.6, amb_near=1.6, fog=1.0):
        """Light level per pixel: ambient brighter near the viewer, plus point lights."""
        near = self.D / self.t.max()
        amb_term = amb + (amb_near - amb) * np.clip((self.D - self.Z) / (self.D - near), 0, 1) ** fog
        total = amb_term.copy()
        for (lx, ly, lz, power, radius) in lights:
            d = np.sqrt((self.X - lx) ** 2 + (self.Y - ly) ** 2 + ((self.Z - lz) * 1.0) ** 2)
            total += power * np.clip(1 - d / radius, 0, 1) ** 1.6
        return total


def outline_by_id(ids, mask=None):
    """True where a pixel's region id differs from the pixel above or to the left: 1px seams."""
    up = np.zeros_like(ids, dtype=bool)
    left = np.zeros_like(ids, dtype=bool)
    up[1:] = ids[1:] != ids[:-1]
    left[:, 1:] = ids[:, 1:] != ids[:, :-1]
    out = up | left
    if mask is not None:
        out &= mask
    return out


def hash2(a, b, seed=0):
    """Deterministic pseudo-random 0..1 per integer pair (for per-brick tone)."""
    h = (a.astype(np.int64) * 73856093) ^ (b.astype(np.int64) * 19349663) ^ (seed * 83492791)
    h = (h ^ (h >> 13)) * 1274126177
    return ((h ^ (h >> 16)) & 0xFFFF) / 65535.0


def lone_pixels(buf, protect=None):
    """Pixels whose four neighbours all share one colour that differs from theirs."""
    p = np.pad(buf, 1, mode="edge")
    c = p[1:-1, 1:-1]
    n, s, w, e = p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]
    lone = (n == s) & (s == w) & (w == e) & (n != c)
    if protect is not None:
        lone &= ~protect
    return lone, n


def clean_lone(buf, protect=None, passes=2):
    for _ in range(passes):
        lone, n = lone_pixels(buf, protect)
        if not lone.any():
            break
        buf = np.where(lone, n, buf)
    return buf


def stamp(buf, sprite_rows, x0, y0, key):
    """Draw a small hand-made sprite. key maps characters to palette names ('.' = skip)."""
    for j, row in enumerate(sprite_rows):
        for i, ch in enumerate(row):
            if ch == "." or ch == " ":
                continue
            x, y = x0 + i, y0 + j
            if 0 <= x < W and 0 <= y < H:
                buf[y, x] = IDX[key[ch]]


def poly_mask(points):
    from PIL import ImageDraw
    im = Image.new("L", (W, H), 0)
    ImageDraw.Draw(im).polygon(points, fill=1)
    return np.array(im, dtype=bool)


def pointed_arch(xs, ys, cx, half_w, spring_y, rise, bottom_y):
    """Mask of a gothic pointed arch opening: two circles centred on the opposite springers."""
    r = half_w * rise
    left_c = cx + half_w - r
    right_c = cx - half_w + r
    in_l = (xs - left_c) ** 2 + (ys - spring_y) ** 2 <= r ** 2
    in_r = (xs - right_c) ** 2 + (ys - spring_y) ** 2 <= r ** 2
    top = (ys < spring_y) & in_l & in_r & (np.abs(xs - cx) <= half_w)
    body = (ys >= spring_y) & (ys <= bottom_y) & (np.abs(xs - cx) <= half_w)
    return top | body


def region_mean(ids, values):
    """Mean of values over each region id, spread back to its pixels."""
    uniq, inv = np.unique(ids.ravel(), return_inverse=True)
    sums = np.bincount(inv, weights=values.ravel())
    counts = np.bincount(inv)
    return (sums / counts)[inv].reshape(ids.shape)


def arch_with_centres(xs, ys, cx, hw, spring, r, bottom):
    """Pointed arch: circles of radius r centred on the springing line at cx +- (r - hw)."""
    lc, rc = cx + hw - r, cx - hw + r
    top = (ys < spring) & ((xs - lc) ** 2 + (ys - spring) ** 2 <= r ** 2) & \
          ((xs - rc) ** 2 + (ys - spring) ** 2 <= r ** 2)
    body = (ys >= spring) & (ys <= bottom) & (np.abs(xs - cx) <= hw)
    return top | body


def arch_ring(xs, ys, cx, hw, spring, r, bottom, width):
    """The stone ring around an arch: same circle centres, radius grown by width."""
    lc, rc = cx + hw - r, cx - hw + r
    R = r + width
    top = (ys < spring) & ((xs - lc) ** 2 + (ys - spring) ** 2 <= R ** 2) & \
          ((xs - rc) ** 2 + (ys - spring) ** 2 <= R ** 2)
    body = (ys >= spring) & (ys <= bottom) & (np.abs(xs - cx) <= hw + width)
    inner = arch_with_centres(xs, ys, cx, hw, spring, r, bottom)
    return (top | body) & ~inner
