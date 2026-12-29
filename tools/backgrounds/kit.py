"""What several rooms share: flames and what holds them, and the last steps from a Paint to the files."""
import numpy as np
import fire
from scenekit import *
from stage import box, ball, join, rod

SPRITES = {"torch": (fire.TORCH, fire.KEY), "candle": (fire.CANDLE, fire.KEY), "brazier": (fire.BRAZIER, fire.KEY)}
SIZES = {k: (len(f[0][0]), len(f[0])) for k, (f, _) in SPRITES.items()}


def flame(st, kind, at, by):
    """A flame at a point of the room: its foot stands five pixels under it, in the cup of its sconce."""
    w, h = SIZES[kind]
    x, y = st.project(*at)
    return {"kind": kind, "x": int(round(x)) - w // 2, "y": int(round(y)) + 6 - h, "by": by}


def wick(x, y, by):
    """A candle's flame, over the wax whose top middle pixel is x, y."""
    w, h = SIZES["candle"]
    return {"kind": "candle", "x": x - w // 2, "y": y - h + 1, "by": by}


LEVELS = 5   # the same as in src/light.js


def light_map(pt):
    """One byte a pixel: how much light in steps of a fifth of a band, and in the top three bits whose it is."""
    n = np.clip(np.floor(pt.level * LEVELS + 0.5), 0, 31).astype(np.int64)
    # a stone that lies just on a seam would be dithered all over: it goes a step up or down instead
    seam = (n % LEVELS == 0) & (n > 0)
    n = np.where(seam, np.where(pt.level * LEVELS >= n, n + 1, n - 1), n)
    return (n | pt.owner << 5).astype(np.uint8)

# A skull as it looks out of a wall. t l r u: its top, sides and underside; b: its face; k: its holes.
SKULL11 = [
    "...ttttt...",
    "..tbbbbbt..",
    ".lbbbbbbbr.",
    "lbbbbbbbbbr",
    "lbkkbbbkkbr",
    "lbkkkbkkkbr",
    "lbkkbbbkkbr",
    ".ubbbkbbbu.",
    "..ubbbbbu..",
    "..kbkbkbk..",
    "...bkbkb...",
]
SKULL7 = ["..ttt..", ".tbbbt.", "lbbbbbr", "lkkbkkr", "lkkbkkr", ".bbkbb.", ".bkbkb."]
BONE_KEY = {"t": "ash", "l": "ash", "r": "ash", "u": "ash", "b": "ash", "k": "void", "d": "shade", "w": "bone_d"}
PALE_KEY = {**BONE_KEY, "t": "bone_d", "l": "bone_d", "r": "bone_d", "b": "bone_d"}
LEAN = {"t": (0, -1), "l": (-1, -0.2), "r": (1, -0.2), "u": (0, 1), "k": (0, 0)}
SCONCE = ["k.......k", "ktttttttk", ".lbbbbbr.", "..lbbbr..", "...lbr...", "...lbr...", "..kbbbk..", "...kkk..."]
SCONCE_KEY = {"k": "ink", "t": "lav", "l": "dusk", "r": "dusk", "b": "face"}


WAX = ["btr", "blr", "blr", "blr", "blr", "blr", "blr", "blr", "blr", "blr"]


def candles(pt, st, at, sizes, by, gap=5):
    """A group of candles that stand on a floor or a ledge at a point in the room. sizes: how tall each is, in pixels. Gives their flames."""
    x, y = (int(round(v)) for v in st.project(*at))
    out, x = [], x - gap * (len(sizes) - 1) // 2 - 1
    for k, n in enumerate(sizes):
        i, foot = x + k * gap, y + (k % 2)
        rows = ["www", "tbr"] + ["lbr"] * max(0, n - 3) + ["bbr"]
        pt.put(rows, i, foot - n, {"w": "bone", "t": "bone_d", "l": "bone_d", "b": "bone_d", "r": "ash"}, at[2], {"l": (-0.6, 0), "r": (0.6, 0)})
        out.append(wick(i + 1, foot - n, by))
    return out


def skull(x, y, z, r, turn):
    """A skull of radius r set at a point. turn: where it looks, 0 at the eye, 90 to the right. Gives the solid and holes(P), true in its sockets and nose."""
    a = np.radians(turn)
    fx, fz, sx, sz = np.sin(a), -np.cos(a), np.cos(a), np.sin(a)

    def local(px, py, pz):
        dx, dz = px - x, pz - z
        return (dx * sx + dz * sz) / r, (py - y) / r, (dx * fx + dz * fz) / r   # to its left, down, out

    def f(px, py, pz):
        u, v, w = local(px, py, pz)
        dome = np.sqrt(u * u + (v * 1.08) ** 2 + (w * 0.95) ** 2) - 1
        q = np.maximum(np.maximum(np.abs(u) - 0.52, np.abs(v - 0.82) - 0.42), np.abs(w - 0.42) - 0.36)
        return np.minimum(dome, q) * r * 0.9

    def holes(px, py, pz):
        u, v, w = local(px, py, pz)
        eyes = ((np.abs(u) - 0.4) / 0.27) ** 2 + ((v - 0.12) / 0.3) ** 2 < 1
        nose = (np.abs(u) < 0.1) & (np.abs(v - 0.56) < 0.12)
        teeth = (np.abs(v - 1.06) < 0.13) & (np.floor(u * 7 + 100) % 2 == 0) & (np.abs(u) < 0.5)
        return eyes & (w > 0.2), (nose | teeth) & (w > 0.2)
    k = r * 1.3
    return (f, (x - k, x + k, y - r, y + k, z - k, z + k)), holes
