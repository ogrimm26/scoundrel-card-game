"""Scoundrel UI kit generator.

Every sprite is written as a grid or built from rings in the grunt card's palette plus the cards' aged gold and
ebony (tools/cards/make_cards.py), so no pixel can
carry a colour outside it, and icons get a uniform 1px ink outline added by code.
Run: python3 -I tools/ui/ui_kit.py src/assets/ui PREVIEW_DIR
"""
import sys, os, math
from PIL import Image
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "cards"))
from make_cards import GOLD, EBONY, GEMS, goldwork, rgba  # noqa: E402

# The grunt card's palette (src/assets/grunt/*), then the reliquary's gold (0 to 4) and ebony (5 to 7).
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
    **{str(i): rgba(h) for i, h in enumerate(GOLD)},
    **{str(i + 4): rgba(h) for i, h in enumerate(EBONY) if i},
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

INK = "a"

# The panels' brass corner: a small cousin of the cards' (upper right half; mirrored across the diagonal).
CORNER_HALF = [
    "..........",
    "..####.##.",
    "  oo#####.",
    "   o#..#..",
    "    #.....",
    "     .....",
    "      ....",
    "       ...",
    "        ..",
    "         .",
]
CORNER = ["".join(CORNER_HALF[min(x, y)][max(x, y)] for x in range(10)) for y in range(10)]

def reliquary(fill):
    """A 21x21 panel in the cards' material: brass rim, ebony moulding, brass corners set with a ruby."""
    n = 10
    rows = frame(2 * n + 1, 2 * n + 1, [("a",) * 4, ("2", "2", "1", "1"), ("7", "7", "5", "5"), ("a",) * 4], fill)
    g = [list(r) for r in rows]
    for fx in (0, 1):
        for fy in (0, 1):
            part = [r[::-1] if fx else r for r in (CORNER[::-1] if fy else CORNER)]
            for (x, y), c in goldwork(part, GEMS["heart"]).items():
                if 0 <= x < n and 0 <= y < n:
                    g[y + (n + 1) * fy][x + (n + 1) * fx] = INV[rgba(c)]
            for x, y in ((0, 0), (1, 0), (0, 1)):
                g[2 * n - y if fy else y][2 * n - x if fx else x] = "."
            g[2 * n - 1 if fy else 1][2 * n - 1 if fx else 1] = "a"
    for x, y in ((2, 1), (1, 2)):
        g[y][x] = "4"
    return ["".join(r) for r in g]

def tipped(rows, lit, shade):
    """Brass tips on a button's or socket's corners: three pixels each way along its rim."""
    g = [list(r) for r in rows]
    w, h = len(g[0]), next(y for y in range(len(g) - 1, 0, -1) if g[y].count("a") >= len(g[0]) - 4) + 1
    top = next(y for y in range(len(g)) if g[y].count("a") >= w - 4)
    if h - top > 16:
        h -= 1                      # the drop shadow is not part of the body
    for fx in (0, 1):
        for fy in (0, 1):
            for x, y in ((1, 2), (2, 1), (1, 3), (3, 1), (2, 2)):
                if g[h - 1 - y if fy else top + y][w - 1 - x if fx else x] not in ".":
                    g[h - 1 - y if fy else top + y][w - 1 - x if fx else x] = shade if fx + fy == 2 else lit if fx + fy == 0 else "2"
    return ["".join(r) for r in g]

FRAMES = {
    # Panels: the cards' brass rim and corners round a plum-dark body.
    "panel": reliquary("h"),
    "panel_modal": reliquary("h"),
    # Buttons: 16x16 plus a 1px ink drop shadow; pressed drops into the shadow row. Brass rim and tips;
    # the primary button is crimson with a brighter rim.
    "button_idle": tipped(frame(16, 16, [("a",) * 4, ("2", "2", "1", "1")], "g", shadow="a"), "3", "1"),
    "button_hover": tipped(frame(16, 16, [("a",) * 4, ("3", "3", "2", "2")], "c", shadow="a"), "4", "2"),
    "button_pressed": tipped(frame(16, 16, [("a",) * 4, ("1", "1", "2", "2")], "h", shift=1), "1", "3"),
    "button_disabled": frame(16, 16, [("a",) * 4, ("h", "h", "h", "h")], "h", shadow="a"),
    "button_primary": tipped(frame(16, 16, [("a",) * 4, ("3", "2", "1", "1")], "b", shadow="a"), "4", "2"),
    "button_primary_hover": tipped(frame(16, 16, [("a",) * 4, ("4", "3", "2", "2")], "d", shadow="a"), "4", "3"),
    "button_primary_pressed": tipped(frame(16, 16, [("a",) * 4, ("1", "1", "2", "2")], "e", shift=1), "1", "3"),
    # The first moment of a press: the rim rings like struck metal, already down in the shadow row.
    "button_struck": tipped(frame(16, 16, [("a",) * 4, ("4", "4", "3", "3")], "f", shift=1), "w", "4"),
    "button_primary_struck": tipped(frame(16, 16, [("a",) * 4, ("4", "4", "3", "3")], "R", shift=1), "w", "4"),
    # The weapon socket: carved in, its brass lip lit from below right.
    "socket": frame(12, 12, [("a",) * 4, ("1", "1", "2", "2")], "h", chamfer=1),
    # The health bar frame matches the card border: brass top band, violet sides.
}
SLICES = {"panel": 10, "panel_modal": 10, "button_idle": 4, "socket": 3}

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
        g[y][x] = "3"
    g[10][4] = "2"
    for x, y in ((4, 11), (3, 12), (2, 13)):                 # grip
        g[y][x] = "d"
    g[14][1] = "3"                                           # pommel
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

ICON_GRIDS |= {
    # one step back: a turn to the left, not the full circle of a new run
    "undo": [
        "................",
        "................",
        "................",
        ".....O..........",
        "....OO..........",
        "...OOOOOOOO.....",
        "..OOOOOOOOOOO...",
        "...oOo.....OOO..",
        "....oo......OO..",
        ".....o......Oo..",
        "............Oo..",
        "...........ooo..",
        ".....oooooooo...",
        ".....ooooooo....",
        "................",
        "................",
    ],
    # the Stats page's own chart: runs lost, and the brass one that got out
    "stats": [
        "................",
        "................",
        "..........443...",
        "..........432...",
        "..........432...",
        "......EEd.432...",
        "......ddb.432...",
        "......ddb.432...",
        "..EEd.ddb.432...",
        "..ddb.ddb.432...",
        "..ddb.ddb.432...",
        "..bbe.bbe.321...",
        "................",
        "..ooooooooooo...",
        "................",
        "................",
    ],
    "menu": [
        "................",
        "................",
        "................",
        "...OOOOOOOOoo...",
        "...oooooooorr...",
        "................",
        "................",
        "...OOOOOOOOoo...",
        "...oooooooorr...",
        "................",
        "................",
        "...OOOOOOOOoo...",
        "...oooooooorr...",
        "................",
        "................",
        "................",
    ],
    # a horn with two waves
    "sound": [
        "................",
        "................",
        ".......OO...o...",
        "......Ooo....o..",
        ".....Oooo..o..o.",
        "..OOOoooo...o.o.",
        "..Ooooooo...o.o.",
        "..Ooooooo...o.o.",
        "..Ooooooo...o.o.",
        "..rrroooo...o.o.",
        ".....rooo..o..o.",
        "......roo....o..",
        ".......rr...o...",
        "................",
        "................",
        "................",
    ],
    # two notes under one beam
    "music": [
        "................",
        "................",
        "......OOOOOOO...",
        ".....OOOOoooo...",
        ".....Oooo..oo...",
        ".....Oo....oo...",
        ".....Oo....oo...",
        ".....Oo....oo...",
        ".....Oo....oo...",
        "...OOOo..OOoo...",
        "..OOooo.OOooo...",
        "..Ooooo.Ooooo...",
        "...rrr...rrr....",
        "................",
        "................",
        "................",
    ],
    # a phone with buzz lines
    "buzz": [
        "................",
        "................",
        ".....iiiiii.....",
        ".....iaaaai.....",
        "..o..iOooci..o..",
        ".o...ioooci...o.",
        "..o..ioocci..o..",
        ".o...ioccci...o.",
        "..o..ioccci..o..",
        ".o...icccci...o.",
        ".....iaaaai.....",
        ".....iiooii.....",
        ".....iiiiii.....",
        "................",
        "................",
        "................",
    ],
}

# The switch, from off to on: a brass-rimmed slot and a bone knob, on a crimson track when it is on. Two frames between them
# are the knob on its way, so it clicks over in steps whichever way it goes.
def switch_frames():
    def one(k):
        on = k == 3
        g = [list(r) for r in frame(22, 12, [("a",) * 4, ("1", "1", "2", "2")], "hheb"[k], chamfer=1)]
        x0 = 2 + 3 * k
        for y in range(2, 10):
            for x in range(x0, x0 + 9):
                edge = x in (x0, x0 + 8) or y in (2, 9)
                g[y][x] = "a" if edge else "O" if y == 3 and k > 1 else "o" if on else "l" if k and y < 7 else "i" if y < 7 else "c"
        for x, y in ((x0 + 4, 5), (x0 + 4, 6)):
            g[y][x] = "r" if on else "f"
        return ["".join(r) for r in g]
    return [one(k) for k in range(4)]

# The lesson's pointer: a brass arrowhead over the one thing to tap.
POINTER = [
    "...........",
    "...44443...",
    "...43332...",
    "...43332...",
    ".444333222.",
    "..4333322..",
    "...43322...",
    "....332....",
    ".....2.....",
    "...........",
]

# The tutorial's hand: it plays the lesson in front of you. Bone, like everything that moves down here, in a crimson cuff
# with a brass band. The tip of its finger is at TIP. The second frame presses: the finger goes into the screen.
HAND = [
    "....................",
    ".....wO.............",
    "....wOOo............",
    "....OOOo............",
    "....OOOo............",
    "....OOoo............",
    "....raar............",
    "....wOOo............",
    "....OOOo............",
    "....OOOo.oo.........",
    "....OOooawOoa.......",
    "....raaraOOoawoa....",
    ".wO.wOOoaOOoaOOoawo.",
    "wOOaOOOoaOooaOOoaOo.",
    "OOOaOOOoaraaaOooaOo.",
    "OOoaOOOoaOOoaraaaoo.",
    "rOOoOOOOoOOooOOoaar.",
    ".rOOOOOOOOOOOOOooor.",
    "..rOOOOOOOOOOOOoor..",
    "...rOOOOOOOOOOoor...",
    "....rooooooooorr....",
    "....a3aaaaaaaa1a....",
    "...4333333333322....",
    "...3222222222211....",
    "...ddbbbbbbbbbee....",
    "...dbbbdbbbbebee....",
    "..ddbbbdbbbbebbee...",
    "..dbbbbdbbbbebbbe...",
    "..eebbeebbbeeebee...",
    "....................",
]
TIP = (6, 2)
def hand_frames():
    press = HAND[:4] + HAND[6:8] + HAND[9:]   # a shorter finger: the hand comes closer, its tip stays
    press += ["." * 20] * (len(HAND) - len(press))
    return [outline(HAND), outline(press)]

# Where the finger lands: a ring that breaks as it grows. Four frames, 25px, its middle on the fingertip.
def tap_ring():
    out = []
    for r, thick, gap, ink in ((3.2, 1.6, 0, "w"), (6, 1.4, 0, "4"), (8.6, 1.1, .34, "3"), (11, .9, .62, "2")):
        g = [["."] * 25 for _ in range(25)]
        for y in range(25):
            for x in range(25):
                d = math.hypot(x - 12, y - 12)
                turn = (math.atan2(y - 12, x - 12) / (math.pi / 4)) % 1
                if abs(d - r) <= thick / 2 + .2 and abs(turn - .5) >= gap / 2:
                    g[y][x] = ink
        out.append(["".join(row) for row in g])
    return out

# The way to swipe: three chevrons that light up one after the other, towards the left. Four frames.
CHEVRON = ["....#", "...##", "..##.", ".##..", "##...", ".##..", "..##.", "...##", "....#"]
def chevrons():
    def one(lit):
        rows = [""] * 9
        for i in (2, 1, 0):   # drawn from the left
            hot = {0: "w", 1: "4", 2: "2"}.get(lit - i, "1")
            rows = [r + ("." if r else "") * 3 + c.replace("#", hot) for r, c in zip(rows, CHEVRON)]
        w = len(rows[0]) + 2
        return outline(["." * w] + ["." + r + "." for r in rows] + ["." * w])
    return [one(k) for k in range(4)]

# The signs between the pictures of the lesson's sums, 13px cells: leads to, less, makes, yes, no.
SIGNS = {
    "to": [".............", ".............", "......4......", "......43.....", "..444444 3...".replace(" ", "4"), "..3333333 3..".replace(" ", "3"), "..222222 2...".replace(" ", "3"), "......32.....", "......2......", ".............", "............."],
    "less": [".............", ".............", ".............", ".............", "...4444444...", "...3333333...", ".............", ".............", ".............", ".............", "............."],
    "makes": [".............", ".............", ".............", "...4444444...", "...3333333...", ".............", "...4444444...", "...3333333...", ".............", ".............", "............."],
    "yes": [".............", "..........4..", ".........443.", "........443..", ".4.....443...", ".44...443....", "..44.443.....", "...4443......", "....43.......", ".............", "............."],
    "no": [".............", "..Ed.....Ed..", "..ddd...ddb..", "...ddd.ddb...", "....ddddb....", ".....ddb.....", "....ddddb....", "...ddb.ddb...", "..ddb...ddb..", "..db.....db..", "............."],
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

# The dock's heart beats, so it gets room to swell: 13x13, at rest, swollen, swollen and hot (low health), cracked.
HEART_BIG = [
    ".Odd.ddb.",
    "OOddddddb",
    "Odddddbbb",
    "dddddbbbb",
    ".ddddbbb.",
    "..dddbb..",
    "...dbb...",
    "....b....",
]
def beat_frames():
    rest, _, cracked = heart_frames()
    big = outline(["." * 11] + ["." + r.replace("d", "R").replace("b", "d") + "." for r in HEART_BIG] + ["." * 11])
    hot = outline(["." * 11] + ["." + r.replace("d", "E").replace("b", "R") + "." for r in HEART_BIG] + ["." * 11])
    def seat(rows, at):
        w = len(rows[0])
        return ["." * 13] * at + ["." * at + r + "." * (13 - at - w) for r in rows] + ["." * 13] * (13 - at - len(rows))
    return [seat(rest, 2), seat(big, 1), seat(hot, 1), seat(cracked, 2)]

# The way out, when it is open: the arrow draws back and goes, and moonlight stands in the door behind it.
def flee_frames():
    body = ICON_GRIDS["flee"]
    arrow = [(x, y) for y, r in enumerate(body) for x, ch in enumerate(r) if ch == "O"]
    door = [["h" if ch == "O" and x < 8 else "c" if ch == "O" and x == 8 else "." if ch == "O" else ch for x, ch in enumerate(r)] for r in body]
    out = []
    for light, dx in (("h", 0), ("c", -2), ("i", -1), ("l", 1)):
        g = [[light if ch == "h" and 3 <= y <= 11 else ch for ch in r] for y, r in enumerate(door)]
        for x, y in arrow:
            if 4 <= x + dx < 15:
                g[y][x + dx] = "O"
        out.append(outline(["".join(r) for r in g]))
    return out

# ---------------------------------------------------------------- the arrival plate (scene.css), 38 rows: a gilded name plate
# with gothic cresting on its rails and a ruby finial at each end. Painted whole, then cut: two ends and a tile between them.
PLATE_END = [   # the upper half of the left end, down to the middle
    "............",
    ".........#..",
    ".........#..",
    "........###.",
    ".......#####",
    ".......#oo##",
    ".......#oo##",
    ".......####.",
    "........##..",
    ".........#..",
    ".....##..#..",
    "....#..#.#..",
    "....#...##..",
    "....##...#..",
    ".....###.#..",
    "...#..####..",
    "..###...##..",
    ".##o##.###..",
    "##ooo#####..",
]
def plate():
    w, h = 160, 38
    g = [["."] * w for _ in range(h)]
    for y in range(3, h - 3):                       # the body: ink, brass rail, ebony, ink, plum
        for x in range(9, w - 9):
            d = min(x - 9, w - 10 - x, y - 3, h - 4 - y)
            g[y][x] = ("a", "2", "7", "a")[d] if d < 4 else "h"
    rows = [["."] * w for _ in range(h)]
    for y in range(h):
        half = PLATE_END[min(y, h - 1 - y)]
        for x, ch in enumerate(half):
            if ch != ".":
                rows[y][x] = rows[y][w - 1 - x] = ch
    for x in range(12, w - 12):
        rows[4][x] = rows[h - 5][x] = "#"           # the rails
    for cx in range(20, w - 13, 10):                # the cresting: a trefoil every ten
        for dy, dxs in ((3, (-3, -2, -1, 1, 2, 3)), (2, (-3, -1, 0, 1, 3)), (1, (0,))):
            for dx in dxs:
                rows[dy][cx + dx] = "#"
                if dy > 1:
                    rows[h - 1 - dy][cx + dx] = "#"
    for (x, y), c in goldwork(["".join(r) for r in rows], GEMS["heart"]).items():
        if 0 <= x < w and 0 <= y < h and not (c == EBONY[0] and g[y][x] in "7h2"):
            g[y][x] = INV[rgba(c)]
    im = grid_img(["".join(r) for r in g])
    return im.crop((0, 0, 22, h)), im.crop((w - 22, 0, w, h)), im.crop((w // 2 - 5, 0, w // 2 + 5, h))

# ---------------------------------------------------------------- light on metal
# A slanted glint, 32 rows, for whatever it crosses (its box cuts it off).
def glint(core, edge):
    return ["".join(core if x in (k, k + 1) else edge if x in (k - 1, k + 2, k + 4) else "." for x in range(22)) for k in (1 + (31 - y) // 2 for y in range(32))]

# The two rods a dialog unrolls between, as a frame to slice 7 rows by 6: a brass bar with a knob at each end.
ROD = [
    ".33.........33.",
    "343333333333342",
    "332222222222221",
    "221111111111111",
    ".11.........11.",
]

# A small star for a record: four frames.
STARS = [
    ["...........", "...........", "...........", "...........", ".....4.....", "....4w4....", ".....4.....", "...........", "...........", "...........", "..........."],
    ["...........", "...........", ".....4.....", ".....4.....", ".....w.....", "..44www44..", ".....w.....", ".....4.....", ".....4.....", "...........", "..........."],
    [".....3.....", ".....4.....", ".....4.....", "...3.w.3...", "....www....", "344wwwww443", "....www....", "...3.w.3...", ".....4.....", ".....4.....", ".....3....."],
    [".....3.....", "...........", "...........", "...3...3...", "...........", "3.........3", "...........", "...3...3...", "...........", "...........", ".....3....."],
]

# The wordmark catches the light: ten frames of only what shines.
def wordmark_gleam(rows, n=10):
    out = []
    for k in range(n):
        g = []
        for y, r in enumerate(rows):
            at = -8 + (len(r) + 16) * k // (n - 1) - y // 2
            g.append("".join("." if ch not in "Oo" or not 0 <= x - at < 9 else "3344www43"[x - at] for x, ch in enumerate(r)))
        out.append(g)
    return out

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
    order = ["book", "restart", "flee", "sword", "shield", "potion", "diamond", "cards", "chain", "skull", "close", "stats", "buzz", "menu", "sound", "music", "undo"]
    # row 0: the icons; row 1: ghosts for disabled buttons and empty slots (violet body, ink outline)
    sheet = Image.new("RGBA", (16 * len(order), 32))
    for i, name in enumerate(order):
        body = icons[name]
        ghost = ["".join("." if ch == "." else ("c" if ch in "OwSlod3" else "f") for ch in r) for r in body]
        sheet.paste(grid_img(outline(body)), (16 * i, 0))
        sheet.paste(grid_img(outline(ghost)), (16 * i, 16))
    sprites["icons_16"] = sheet
    # the skull on a deadly card's foot: the same bitmap in the ember of its number
    ember = {(246, 238, 219, 255): (242, 144, 127, 255), (220, 207, 182, 255): (200, 66, 79, 255), (160, 143, 140, 255): (156, 61, 76, 255)}
    skull = grid_img(outline(icons["skull"]))
    skull.putdata([ember.get(c, c) for c in skull.getdata()])
    sprites["skull_ember"] = skull
    hf = heart_frames()
    hs = Image.new("RGBA", (9 * len(hf), len(hf[0])))
    for i, rows in enumerate(hf):
        hs.paste(grid_img(rows), (9 * i, 0))
    sprites["heart"] = hs
    def strip(frames):
        ims = [grid_img(rows) for rows in frames]
        im = Image.new("RGBA", (ims[0].width * len(ims), ims[0].height))
        for i, one in enumerate(ims):
            im.paste(one, (one.width * i, 0))
        return im
    sprites["switch"] = strip(switch_frames())
    sprites["heart_beat"] = strip(beat_frames())
    sprites["flee_door"] = strip(flee_frames())
    sprites["star"] = strip(STARS)
    sprites["wordmark_gleam"] = strip(wordmark_gleam(wordmark()))
    sprites["glint"] = grid_img(glint("w", "l"))
    sprites["glint_gold"] = grid_img(glint("w", "4"))
    rod = outline(["." * 17] + ["." + r + "." for r in ROD] + ["." * 17])
    sprites["rods"] = grid_img(rod + ["." * 17] + rod)
    sprites["plate_left"], sprites["plate_right"], sprites["plate_mid"] = plate()
    def sheet(frames):
        ims = [grid_img(f) for f in frames]
        im = Image.new("RGBA", (sum(i.width for i in ims), ims[0].height))
        for k, one in enumerate(ims):
            im.paste(one, (k * one.width, 0))
        return im
    sprites["pointer"] = grid_img(outline(POINTER))
    sprites["hand"] = sheet(hand_frames())
    sprites["hand_ring"] = sheet(tap_ring())
    sprites["hand_swipe"] = sheet(chevrons())
    sprites["signs"] = sheet([outline(rows) for rows in SIGNS.values()])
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
