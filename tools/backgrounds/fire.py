"""The flames, drawn as tongues: a tongue is a drop that is wide low down and runs out in a tip, and the tip sways while the foot stands
still. Three hard steps in it, the hottest inside. The colours are the ones light.js knows (heatFlames), so each room burns in its own."""
import numpy as np

KEY = {"d": "crim", "o": "scar", "l": "ember", "w": "ivory"}


def tongue(g, cx, foot, high, wide, phase, sway=1.0):
    """One tongue on the grid g (rows of letters): cx its middle, foot its lowest row."""
    for layer, (k, w0, t0) in enumerate((("o", 1.0, 0.0), ("l", 0.70, 0.22), ("w", 0.40, 0.46))):
        for j in range(high):
            t = (j + 0.5) / high                                   # 0 at the tip, 1 at the foot
            if t < t0:
                continue
            s = (t - t0) / (1 - t0)
            half = wide * w0 * s ** 0.85 * (1 - 0.55 * max(0.0, (s - 0.74) / 0.26) ** 2)
            off = sway * (1 - t) ** 1.4 * wide * 0.8 * np.sin(phase + (1 - t) * 2.2)
            a, b = int(np.floor(cx + off - half + 0.5)), int(np.ceil(cx + off + half - 0.5))
            y = foot - high + 1 + j
            for x in range(a, max(b, a + (1 if layer == 0 else 0))):
                if 0 <= y < len(g) and 0 <= x < len(g[0]) and "dolw".index(k) >= ("dolw".index(g[y][x]) if g[y][x] in "dolw" else -1):
                    g[y][x] = k


def grid(w, h):
    return [["."] * w for _ in range(h)]


def frames(w, h, tongues, n=4, sparks=()):
    """n frames that come round. tongues: [(cx, height, half width, phase, beats)]; sparks: [(x, y)] one for each frame, or None."""
    out = []
    for f in range(n):
        g = grid(w, h)
        for cx, high, wide, ph, beat in tongues:
            a = 2 * np.pi * f / n
            tongue(g, cx, h - 1, int(round(high * (1 + 0.10 * np.sin(a * beat + ph * 2)))), wide, a + ph)
        s = sparks[f] if f < len(sparks) else None
        if s and g[s[1]][s[0]] == ".":
            g[s[1]][s[0]] = "d"
        out.append(["".join(r) for r in g])
    return out


TORCH = frames(11, 16, [(5.5, 14, 4.4, 0.4, 1)], sparks=[(7, 0), None, (3, 1), (4, 0)])
CANDLE = frames(5, 8, [(2.5, 7, 1.9, 0.2, 1)])
BRAZIER = frames(17, 17, [(4.0, 9, 3.2, 1.2, 1), (13.2, 10, 3.1, 3.4, 1), (8.6, 15, 5.0, 0.2, 1)], sparks=[(12, 1), (4, 3), None, (6, 1)])
# as they catch, or turn to blood: half as large again, and it lasts two frames
FLARE_TORCH = frames(17, 23, [(8.5, 21, 6.6, 0.6, 1)], 2, [(3, 4), (13, 3)])
FLARE_CANDLE = frames(9, 13, [(4.5, 12, 3.4, 0.4, 1)], 2)
FLARE_BRAZIER = frames(25, 25, [(6.0, 15, 4.6, 1.2, 1), (19.2, 16, 4.6, 3.4, 1), (12.6, 23, 7.2, 0.2, 1)], 2, [(3, 6), (20, 4)])

if __name__ == "__main__":
    for s in (TORCH, CANDLE, BRAZIER, FLARE_TORCH, FLARE_CANDLE, FLARE_BRAZIER):
        for rows in zip(*s):
            print("   ".join(rows))
        print()
