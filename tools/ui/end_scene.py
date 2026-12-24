"""The picture on the end screen: the dungeon's last gate, from inside.

Row 0 (a win): the gate is up and dawn stands in the arch. Row 1 (a loss): it is down; the skeleton that killed you
stands before it (its own sprite, drawn by the game). Four frames each: the torches, and on a win two birds and the
dust in the light. Every pixel is a colour of the UI kit's palette (ui_kit.py) or of the torches' ice blue.
Run: python3 -I tools/ui/end_scene.py src/assets/ui PREVIEW_DIR
"""
import sys, os
from PIL import Image
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ui_kit import P, save, GEMS, rgba  # noqa: E402

W, H, FRAMES = 212, 56, 4
CX, FLOOR = W // 2, 45                 # the gate's middle, and where the wall meets the floor
HALF, SPRING, TOP = 25, 24, 5          # the opening: half its width, where the arch starts, its tip
ICE = [rgba(c) for c in GEMS["diamond"]]
C = {**P, "x": ICE[0], "y": ICE[1], "z": ICE[2]}
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def inside(x, y, grow=0):
    """Is this pixel in the pointed arch, widened by grow?"""
    dx, half = abs(x + 0.5 - CX), HALF + grow
    if y >= FLOOR:
        return False
    if y >= SPRING:
        return dx < half
    t = (SPRING - y) / (SPRING - TOP + grow)   # 0 at the spring, 1 at the tip
    return t <= 1 and dx < half * (1 - t ** 1.9)


def dither(v, x, y, ramp):
    """A colour from the ramp at v (0 to 1), its steps mixed in a 4x4 ordered pattern."""
    v = max(0, min(0.9999, v)) * (len(ramp) - 1)
    i = int(v)
    return ramp[i + (v - i > (BAYER[y % 4][x % 4] + 0.5) / 16)]


def brick(x, y):
    row = y // 6
    joint = y % 6 == 5 or (x + (row % 2) * 7) % 14 == 13
    if joint:
        return "a"
    return "g" if (row * 7 + (x + (row % 2) * 7) // 14 * 5) % 11 == 0 else "h"


def torch(g, tx, ty, frame):
    """A wall torch: a bracket, a flame and its glow on the bricks."""
    for y in range(max(0, ty - 14), min(FLOOR, ty + 12)):
        for x in range(tx - 14, tx + 15):
            d = ((x - tx) ** 2 + (y - ty) ** 2) ** 0.5
            if g[y][x] in "hg" and d < 11 + frame % 2 and (d < 6 or (x + y) % 2 == 0):
                g[y][x] = "x" if d < 6 else "c"
    for dy, row in enumerate(["33333", ".232.", ".121.", "..1.."]):
        for dx, ch in enumerate(row):
            if ch != ".":
                g[ty + 3 + dy][tx - 2 + dx] = ch
    flames = [["..y..", "..y..", ".yzy.", ".zzz.", ".yzy."], [".y...", ".yy..", ".yzy.", ".zzz.", ".yzy."],
              ["..y..", ".yy..", ".yzy.", ".zzy.", ".yzy."], ["...y.", "..yy.", ".yzy.", ".zzz.", ".yzy."]]
    for dy, row in enumerate(flames[frame]):
        for dx, ch in enumerate(row):
            if ch != ".":
                g[ty - 2 + dy][tx - 2 + dx] = ch


def hills(x):
    far = 36 - round(4 * max(0, 1 - abs(x - CX - 13) / 15)) - (x % 5 == 0)
    near = 40 - round(3 * max(0, 1 - abs(x - CX + 16) / 17))
    return far, near


def scene(won, frame):
    g = [["a"] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            if y >= FLOOR:                       # two steps of flagstone
                g[y][x] = "a" if y in (FLOOR, 50) else "h"
            else:
                g[y][x] = brick(x, y)
    torch(g, CX - 46, 19, frame); torch(g, CX + 46, 19, (frame + 2) % 4)
    for y in range(FLOOR):
        for x in range(W):
            if inside(x, y):
                continue
            if inside(x, y, 5):                  # the arch's stones, lit from outside on a win
                rim = inside(x, y, 1)
                g[y][x] = ("4" if won else "f") if rim else "a" if not inside(x, y, 4) or (y >= SPRING and y % 7 == 0) or (y < SPRING and (y * 2 + abs(x - CX)) % 11 == 0) else "c" if inside(x, y, 3) else "f"
    if won:
        sky = ["f", "b", "d", "E", "3", "4", "4"]
        for y in range(FLOOR):
            for x in range(W):
                if not inside(x, y):
                    continue
                far, near = hills(x)
                sun = ((x - CX) ** 2 + ((y - 34) * 1.1) ** 2) ** 0.5
                ch = "O" if sun < 6 else dither((y - 2) / 33 + max(0, 12 - sun) / 40, x, y, sky)
                if y >= far: ch = "b" if y > far else "d"
                if y >= near: ch = "e"
                if y >= near and abs(x - CX + (y - 42) // 2) < 1 + (y - 38) // 2: ch = "3"   # the road out
                g[y][x] = ch
        for y in range(TOP, 14):                 # the raised gate's foot
            for x in range(W):
                if inside(x, y):
                    bar = (x - CX + 25) % 7
                    if bar in (3, 4): g[y][x] = "g" if bar == 4 else "f"
                    if y in (9, 10): g[y][x] = "f" if y == 9 else "g"
        for y in range(FLOOR, H):                # the light it throws on the floor
            spread = HALF - 1 + (y - FLOOR) * 2.2
            for x in range(W):
                d = abs(x + 0.5 - CX) / spread
                if d < 1 and g[y][x] == "h":
                    g[y][x] = dither((1 - d) * 1.5 - (y - FLOOR) / 26, x, y, ["g", "b", "d", "E"])
                elif d < 0.75:
                    g[y][x] = "e"
        flap = [["#...#", ".#.#.", "..#.."], [".....", "##.##", "..#.."], [".....", "..#..", "##.##"], [".....", "##.##", "..#.."]]
        for k, (bx, by) in enumerate([(CX - 11, 19), (CX + 5, 16)]):
            for dy, row in enumerate(flap[(frame + k) % 4]):
                for dx, ch in enumerate(row):
                    if ch == "#":
                        g[by + dy][bx + dx] = "a"
        for k, (mx, my) in enumerate([(-34, 48), (-20, 53), (-8, 48), (12, 51), (27, 48), (36, 53)]):
            if (frame + k) % 4 < 2:
                g[my - (frame + k) % 4][CX + mx] = "4"
    else:
        for y in range(FLOOR):
            for x in range(W):
                if inside(x, y):
                    bar, rail = (x - CX + 25) % 7, y % 11
                    g[y][x] = "a"
                    if rail in (6, 7): g[y][x] = "c" if rail == 6 else "g"
                    if bar in (3, 4): g[y][x] = "c" if bar == 3 else "g"
                    if bar in (3, 4) and rail in (6, 7): g[y][x] = "i" if bar == 3 and rail == 6 else "f"
    im = Image.new("RGBA", (W, H))
    im.putdata([C[ch] for row in g for ch in row])
    return im


def main(out, prev):
    os.makedirs(prev, exist_ok=True)
    sheet = Image.new("RGBA", (W * FRAMES, H * 2))
    for r, won in enumerate((True, False)):
        for f in range(FRAMES):
            sheet.paste(scene(won, f), (W * f, H * r))
    save(sheet, os.path.join(out, "end_scene.png"))
    save(sheet.crop((0, 0, W, H * 2)), os.path.join(prev, "end_scene@5x.png"), 5)


if __name__ == "__main__":
    main(*sys.argv[1:3])
