"""Small toolkit for the Scoundrel dungeon backgrounds: the two formats, the locked palette, and what works on whole pixels.

Every scene is painted as palette indices, never as free RGB, so the output can only ever hold colours from PALETTE. A room is built
in stage.py, cut into stones and lit in masonry.py; what several rooms share is in kit.py and fire.py, and each has a file of its own."""
import os
import numpy as np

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

# The stone ramp, dark to light. light.js knows it too, and gives each step its colour in the light of a room.
STONE = ["void", "deep", "ink", "shade", "stone", "face", "plum"]


def shade(ramp, level):
    """Map float levels to the palette indices of a ramp, in clean steps."""
    r = np.array([IDX[n] for n in ramp])
    return r[np.clip(np.floor(level).astype(int), 0, len(r) - 1)]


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


def region_mean(ids, values):
    """Mean of values over each region id, spread back to its pixels."""
    uniq, inv = np.unique(ids.ravel(), return_inverse=True)
    sums = np.bincount(inv, weights=values.ravel())
    counts = np.bincount(inv)
    return (sums / counts)[inv].reshape(ids.shape)
