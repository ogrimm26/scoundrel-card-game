"""Scoundrel UI kit generator.

Every sprite is written as a grid or built from rings in the grunt card's palette, so no pixel can
carry a colour outside it, and icons get a uniform 1px ink outline added by code.
Run: python3 -I tools/ui/ui_kit.py src/assets/ui PREVIEW_DIR
"""
import sys, os, math
from PIL import Image

# The grunt card's palette (src/assets/grunt/*), nothing else.
P = {
    ".": (0, 0, 0, 0),
    "a": (27, 15, 34, 255),    # ink
    "h": (36, 21, 48, 255),    # plum dark
    "g": (58, 35, 71, 255),    # Dusk violet (card face)
    "e": (74, 26, 44, 255),    # crimson dark
    "f": (89, 64, 106, 255),   # violet dark
    "c": (91, 74, 114, 255),   # violet
    "b": (116, 40, 59, 255),   # crimson
    "i": (138, 120, 160, 255), # dusty violet
    "d": (156, 61, 76, 255),   # crimson light
    "r": (160, 143, 140, 255), # bone shadow
    "s": (152, 150, 173, 255), # steel
    "l": (185, 169, 204, 255), # lavender
    "o": (220, 207, 182, 255), # bone
    "S": (220, 219, 232, 255), # steel light
    "O": (246, 238, 219, 255), # bone light
    "w": (255, 250, 240, 255), # highlight
    "R": (200, 66, 79, 255),   # scarlet, for the health heart and bar
    "E": (242, 144, 127, 255), # ember
}
INV = {v: k for k, v in P.items()}

def grid_img(rows):
    h, w = len(rows), len(rows[0])
    assert all(len(r) == w for r in rows), [len(r) for r in rows]
    im = Image.new("RGBA", (w, h))
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            im.putpixel((x, y), P[ch])
    return im

def to_rows(im):
    return ["".join(INV[im.getpixel((x, y))] for x in range(im.width)) for y in range(im.height)]

def outline(rows):
    """Add an ink pixel on every empty 4-neighbour of the body."""
    h, w = len(rows), len(rows[0])
    g = [list(r) for r in rows]
    for y in range(h):
        for x in range(w):
            if rows[y][x] != ".":
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and rows[ny][nx] not in ".a":
                    g[y][x] = "a"
                    break
    return ["".join(r) for r in g]

# ---------------------------------------------------------------- frames (9-slice)
def frame(w, h, rings, fill, chamfer=2, studs=None, shadow=None, shift=0):
    """rings: list of (top, left, bottom, right) colours from the outside in.
    chamfer: corner cut, the diagonal becomes ink. studs: 2x2 grid placed at inset len(rings).
    shadow: colour of a 1px drop shadow row added under the frame. shift: rows of space on top."""
    g = [[fill] * w for _ in range(h)]
    for k, (t, l, b, r) in enumerate(rings):
        for x in range(k, w - k):
            g[k][x] = t
            g[h - 1 - k][x] = b
        for y in range(k + 1, h - 1 - k):
            g[y][k] = l
            g[y][w - 1 - k] = r
        # the inner corners take the lit or shadow side
        g[h - 1 - k][k] = b if k else g[h - 1 - k][k]
        g[k][w - 1 - k] = r if k else g[k][w - 1 - k]
    for (cx, cy, sx, sy) in ((0, 0, 1, 1), (w - 1, 0, -1, 1), (0, h - 1, 1, -1), (w - 1, h - 1, -1, -1)):
        for dy in range(chamfer + 1):
            for dx in range(chamfer + 1):
                if dx + dy < chamfer:
                    g[cy + sy * dy][cx + sx * dx] = "."
                elif dx + dy == chamfer:
                    g[cy + sy * dy][cx + sx * dx] = "a"
    if studs:
        k = len(rings)
        sw = len(studs[0])
        for (ox, oy, mx) in ((k, k, False), (w - k - sw, k, True), (k, h - k - len(studs), False), (w - k - sw, h - k - len(studs), True)):
            for yy, row in enumerate(studs):
                for xx, ch in enumerate(row):
                    g[oy + yy][ox + xx] = ch
    rows = ["".join(r) for r in g]
    if shadow:
        rows.append("." * (chamfer + 1) + shadow * (w - 2 * chamfer - 2) + "." * (chamfer + 1))
    if shift:
        rows = ["." * w] * shift + rows
    return rows

STUDS = ["db", "be"]
INK = "a"
FRAMES = {
    # Panels: violet rim lit from the top left, plum-dark body, crimson studs like the card's corners.
    "panel": frame(16, 16, [("a",) * 4, ("i", "i", "f", "f"), ("c", "c", "h", "h")], "h", studs=STUDS),
    # The modal panel is the same, with a second crimson band like the card border's top.
    "panel_modal": frame(18, 18, [("a",) * 4, ("b", "c", "e", "c"), ("i", "i", "f", "f"), ("c", "c", "h", "h")], "h", studs=STUDS),
    # Buttons: 16x16 plus a 1px ink drop shadow; pressed drops into the shadow row.
    "button_idle": frame(16, 16, [("a",) * 4, ("l", "i", "f", "f")], "g", shadow="a"),
    "button_hover": frame(16, 16, [("a",) * 4, ("O", "l", "c", "c")], "c", shadow="a"),
    "button_pressed": frame(16, 16, [("a",) * 4, ("h", "h", "c", "c")], "h", shift=1),
    "button_disabled": frame(16, 16, [("a",) * 4, ("h", "h", "h", "h")], "h", shadow="a"),
    "button_primary": frame(16, 16, [("a",) * 4, ("o", "d", "e", "e")], "b", shadow="a"),
    "button_primary_hover": frame(16, 16, [("a",) * 4, ("O", "o", "b", "b")], "d", shadow="a"),
    "button_primary_pressed": frame(16, 16, [("a",) * 4, ("e", "e", "b", "b")], "e", shift=1),
    # The weapon socket and health trough: carved in, lit from below right.
    "socket": frame(12, 12, [("a",) * 4, ("a", "a", "c", "c")], "h", chamfer=1),
    # The health bar frame matches the card border: crimson top band, violet sides.
    "hp_frame": frame(12, 12, [("a",) * 4, ("b", "c", "e", "c"), ("a",) * 4], "h", chamfer=2),
}
SLICES = {"panel": 5, "panel_modal": 6, "button_idle": 4, "socket": 3, "hp_frame": 4}

# ---------------------------------------------------------------- icons (16x16 bodies, outlined in code)
def blank(w=16, h=16):
    return [["."] * w for _ in range(h)]

def sword():
    g = blank()
    for x in range(5, 14):          # blade: lit edge on x+y=15, shade on x+y=16
        g[15 - x][x] = "S"
    for x in range(6, 15):
        g[16 - x][x] = "s"
    g[1][14] = "w"                  # tip glint
    for x, y in ((2, 8), (3, 9), (5, 11), (6, 12)):          # crossguard
        g[y][x] = "d"
    g[10][4] = "b"
    for x, y in ((4, 11), (3, 12), (2, 13)):                 # grip
        g[y][x] = "o"
    g[14][1] = "d"                                           # pommel
    return ["".join(r) for r in g]

def restart():
    g = blank()
    cx, cy = 7.5, 8.5
    for y in range(16):
        for x in range(16):
            d = math.hypot(x - cx, y - cy)
            ang = math.degrees(math.atan2(-(y - cy), x - cx)) % 360
            if 3.4 <= d <= 5.6 and not (15 <= ang <= 88):
                g[y][x] = "O" if 100 <= ang <= 250 else "o"
    for x, ys in ((8, range(1, 8)), (9, range(2, 7)), (10, range(3, 6)), (11, range(4, 5))):
        for y in ys:
            g[y][x] = "O"
    return ["".join(r) for r in g]

ICON_GRIDS = {
    "shield": [
        "................",
        "................",
        "...oooooooooo...",
        "...oOddddbbbo...",
        "...oddddbbbbo...",
        "...oddddbbbbo...",
        "...oddddbbbbo...",
        "...obbbbeeeeo...",
        "...obbbbeeeeo...",
        "....obbbeeeo....",
        "....obbbeeeo....",
        ".....obbeeo.....",
        "......obeo......",
        ".......oo.......",
        "................",
        "................",
    ],
    "potion": [
        "................",
        "................",
        "......rooo......",
        "......rooo......",
        ".......Ss.......",
        ".......Ss.......",
        "......SSss......",
        ".....Sdddbs.....",
        "....Sdwdbbbs....",
        "....ddddbbbb....",
        "....dddbbbbe....",
        "....ddbbbbee....",
        ".....bbbbee.....",
        "......eeee......",
        "................",
        "................",
    ],
    "diamond": [
        "................",
        "................",
        ".......dd.......",
        "......dddb......",
        ".....dwddbb.....",
        "....ddddbbbb....",
        "...dddddbbbbb...",
        "..ddddddbbbbbb..",
        "...bbbbbeeeee...",
        "....bbbbeeee....",
        ".....bbbeee.....",
        "......bbee......",
        ".......be.......",
        "................",
        "................",
        "................",
    ],
    "book": [
        "................",
        "................",
        "...bbbbbbbbbb...",
        "..bddddddddbOo..",
        "..bdddoodddbOo..",
        "..bddoOOoddbOo..",
        "..bdoOOOOodbOo..",
        "..bddoOOoddbOo..",
        "..bdddoodddbOo..",
        "..bddddddddbOo..",
        "..bddddddddbOo..",
        "..beeeeeeeebOo..",
        "..bOOOOOOOOOOo..",
        "...oooooooooo...",
        "................",
        "................",
    ],
    "skull": [
        "................",
        "................",
        ".....oOOOOo.....",
        "....oOOOOOOo....",
        "...oOOOOOOOOo...",
        "...oOOOOOOOOr...",
        "...oaaOOOaaOr...",
        "...oaaOOOaaOr...",
        "...oOOOaOOOrr...",
        "....rOOOOOOr....",
        ".....OrOrOr.....",
        ".....rOrOrO.....",
        "......rrrrr.....",
        "................",
        "................",
        "................",
    ],
    "flee": [
        "................",
        "................",
        "...iiiiiii......",
        "..iichhhci......",
        "..ichhhhhc......",
        "..ichhhhhc..O...",
        "..ichhhhhc..OO..",
        "..ichOOOOOOOOOO.",
        "..ichhhhhc..OO..",
        "..ichhhhhc..O...",
        "..ichhhhhc......",
        "..ichhhhhc......",
        ".iiiiiiiiiii....",
        "................",
        "................",
        "................",
    ],
    "cards": [
        "................",
        "................",
        "......dbbbbbd...",
        ".....dbgggggbb..",
        "....oooooooobb..",
        "....oggggggobb..",
        "....ogccccgobb..",
        "....ogcggcgobb..",
        "....ogcggcgobb..",
        "....ogccccgobb..",
        "....oggggggobe..",
        "....oggggggoe...",
        "....oooooooo....",
        "................",
        "................",
        "................",
    ],
    "chain": [
        "................",
        "................",
        "..........sss...",
        ".........S...s..",
        ".........S...s..",
        ".......SSSs.s...",
        "......S..sss....",
        "......S..S......",
        "....SSsSSs......",
        "...S...s........",
        "...S...s........",
        "....sss.........",
        "................",
        "................",
        "................",
        "................",
    ],
    "close": [
        "................",
        "................",
        "................",
        "....oo....oo....",
        "....ooo..ooo....",
        ".....oooooo.....",
        "......oooo......",
        "......oooo......",
        ".....oooooo.....",
        "....ooo..ooo....",
        "....oo....oo....",
        "................",
        "................",
        "................",
        "................",
        "................",
    ],
}

HEART = [
    ".Od.db.",
    "Odddbbb",
    "ddddbbb",
    ".ddbbb.",
    "..dbb..",
    "...b...",
]
def heart_frames():
    base = [r for r in HEART]
    bright = [r.replace("b", "d").replace("e", "b") for r in base]
    bright = [r[:1] + r[1:] for r in bright]
    bright[0] = ".Oo.do."; bright[1] = "Oodddd" + "d"
    cracked = [list(r) for r in base]
    for x, y in ((3, 0), (3, 1), (2, 2), (3, 3), (3, 4)):
        cracked[y][x] = "."
    cracked = ["".join(r).replace("d", "b").replace("O", "i") for r in cracked]
    frames = []
    for rows in (base, bright, cracked):
        rows = [r.replace("d", "E").replace("b", "R") if rows is bright else r.replace("d", "R").replace("b", "d") for r in rows]
        padded = ["." * 9] + ["." + r + "." for r in rows] + ["." * 9, "." * 9]
        frames.append(outline(padded))
    return frames

# Gothic capitals for the SCOUNDREL wordmark, in the style of src/gothic.js (11 rows, 2px stems).
WORD = {
    "S": ["..####.", ".##..#.", "##.....", "##.....", ".###...", "..###..", "....##.", "....##.", "#..##..", ".###...", "..#...."],
    "C": ["..####.", ".##..#.", "##.....", "##.....", "##.....", "##.....", "##.....", "##.....", ".##..#.", "..###..", "...#..."],
    "O": ["..#....", ".###...", "##.##..", "##..##.", "##..##.", "##..##.", "##..##.", "##..##.", ".#.##..", "..##...", "...#..."],
    "U": ["#...#..", "##..##.", "##..##.", "##..##.", "##..##.", "##..##.", "##..##.", "##..##.", "##.###.", ".###.##", "..#...#"],
    "N": ["#..#...", "##.##..", "###.##.", "##..##.", "##..##.", "##..##.", "##..##.", "##..##.", "##..##.", "###.###", "#...#.."],
    "D": ["####...", ".##.#..", ".##..#.", ".##..##", ".##..##", ".##..##", ".##..##", ".##..##", ".##.##.", ".####..", "#..#..."],
    "R": ["####...", ".##.##.", ".##..##", ".##..##", ".##.##.", ".####..", ".##.##.", ".##..##", ".##..##", ".###.##", "#...#.#"],
    "E": ["#####..", ".##..#.", ".##....", ".##....", ".####..", ".##....", ".##....", ".##....", ".##..#.", ".#####.", "#......"],
    "L": ["###....", ".##....", ".##....", ".##....", ".##....", ".##....", ".##....", ".##....", ".##..#.", ".######", "#.....#"],
}

def trim(rows):
    used = [any(r[x] == "#" for r in rows) for x in range(len(rows[0]))]
    a, b = used.index(True), len(used) - 1 - used[::-1].index(True)
    return [r[a:b + 1] for r in rows]

def wordmark(text="SCOUNDREL"):
    parts = [trim(WORD[c]) for c in text]
    rows = []
    for y in range(11):
        rows.append("..".join(p[y] for p in parts))   # 2px between letters
    # bone letters, lighter top half, crimson drop shadow 1px down-right, then ink outline
    w = len(rows[0]) + 3
    h = 11 + 3
    g = [["."] * w for _ in range(h)]
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch == "#":
                g[y + 2][x + 2] = "b"
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch == "#":
                g[y + 1][x + 1] = "O" if y < 5 else "o"
    return outline(["".join(r) for r in g])

def save(im, path, scale=1):
    if scale != 1:
        im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    # indexed PNG with index 0 transparent, exact palette colours
    cols = [(0, 0, 0, 0)] + sorted({c for c in im.getdata() if c[3]})
    q = Image.new("P", im.size)
    q.putpalette([v for c in cols for v in c[:3]])
    q.putdata([cols.index(c) if c[3] else 0 for c in im.getdata()])
    q.save(path, optimize=True, transparency=0)

def main(out, prev):
    os.makedirs(out, exist_ok=True); os.makedirs(prev, exist_ok=True)
    sprites = {}
    for name, rows in FRAMES.items():
        sprites[name] = grid_img(rows)
    icons = dict(ICON_GRIDS)
    icons["sword"] = sword()
    icons["restart"] = restart()
    order = ["book", "restart", "flee", "sword", "shield", "potion", "diamond", "cards", "chain", "skull", "close"]
    # row 0: the icons; row 1: ghosts for disabled buttons and empty slots (violet body, ink outline)
    sheet = Image.new("RGBA", (16 * len(order), 32))
    for i, name in enumerate(order):
        body = icons[name]
        ghost = ["".join("." if ch == "." else ("c" if ch in "OwSlod" else "f") for ch in r) for r in body]
        sheet.paste(grid_img(outline(body)), (16 * i, 0))
        sheet.paste(grid_img(outline(ghost)), (16 * i, 16))
    sprites["icons_16"] = sheet
    hf = heart_frames()
    hs = Image.new("RGBA", (9 * len(hf), len(hf[0])))
    for i, rows in enumerate(hf):
        hs.paste(grid_img(rows), (9 * i, 0))
    sprites["heart"] = hs
    sprites["wordmark"] = grid_img(wordmark())
    # 2x2 dither for the modal backdrop
    sprites["dither"] = grid_img(["a.", ".a"])
    for name, im in sprites.items():
        save(im, os.path.join(out, f"{name}.png"))
        save(im, os.path.join(prev, f"{name}@8x.png"), 8)
    with open(os.path.join(out, "icons.json"), "w") as f:
        import json
        json.dump({"size": 16, "order": order, "slices": SLICES}, f, indent=1)
    # stray-colour check: every pixel must be in the palette
    for name, im in sprites.items():
        bad = {c for c in im.getdata() if c not in INV}
        assert not bad, (name, bad)
    print("ok", sorted(sprites))

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
