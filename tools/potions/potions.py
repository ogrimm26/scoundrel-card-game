"""Scoundrel potion sprites (heart cards, ranks 2-10). Pass 2.

One flask family. The liquid rises two rows per rank, and each tier ADDS details on top of the one below:
  2-4  draught : bone-stoppered flask with a steel glass lip
  5-7  tonic   : + twine round the neck and a parchment tag
  8-9  elixir  : + a wax seal on the stopper and a red heart charm on the left of the twine
  10   panacea : + a heart stopper, glowing liquid and charm, sparkles round the flask
Every pixel is drawn from the grunt card's palette. 48x48 frames, a 32-frame idle at 100 ms (four grunt idles): the
liquid slops from side to side twice a loop and what hangs from the twine swings after it; bubbles rise a row a frame
and burst through the surface; the light swells, and once a loop it winks on the glass and one bubble gets out past the
stopper; sparkles twinkle at 10.
No ground shadow is baked in: the game draws the shared card_shadow.png under the sprite.
Beside each idle stands a short sheet of what happens when it is taken (POPS): two frames of it boiling up with its
stopper gone, and two of it gone flat, for a potion that does nothing. What bursts out of it is in heal.py.
Run: python3 -I tools/potions/potions.py src/assets/potion
"""
import sys, os, math
from PIL import Image

P = {
    ".": None,
    "a": (27, 15, 34),    # ink
    "h": (36, 21, 48),    # plum dark
    "g": (58, 35, 71),    # Dusk violet (card face)
    "e": (74, 26, 44),    # crimson dark
    "f": (89, 64, 106),   # violet dark
    "c": (91, 74, 114),   # violet
    "b": (116, 40, 59),   # crimson
    "i": (138, 120, 160), # dusty violet
    "d": (156, 61, 76),   # crimson light
    "r": (160, 143, 140), # bone shadow
    "s": (152, 150, 173), # steel
    "l": (185, 169, 204), # lavender
    "o": (220, 207, 182), # bone
    "S": (220, 219, 232), # steel light
    "O": (246, 238, 219), # bone light
    "w": (255, 250, 240), # highlight
    "D": (200, 66, 79),   # ember red
    "E": (242, 144, 127), # ember light
}
W = H = 48
FRAMES = 32
FRAME_MS = 100
SLOP = FRAMES // 2               # frames of one slop of the liquid, there and back
POPS = 4
LIQUID = set("EDdbe")

def tier(rank):
    return "draught" if rank <= 4 else "tonic" if rank <= 7 else "elixir" if rank <= 9 else "panacea"

class Canvas:
    def __init__(self):
        self.g = [["."] * W for _ in range(H)]
    def set(self, x, y, c):
        if 0 <= x < W and 0 <= y < H:
            self.g[y][x] = c
    def get(self, x, y):
        return self.g[y][x] if 0 <= x < W and 0 <= y < H else "."
    def shape(self, mask, fill):
        """Fill mask with fill(x,y); ink every 4-neighbour outside the mask."""
        for (x, y) in mask:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + dx, y + dy) not in mask:
                    self.set(x + dx, y + dy, "a")
        for (x, y) in mask:
            self.set(x, y, fill(x, y))
    def image(self, drop=1):
        """drop: rows to move the art down, so the flask's base outline lands on row 46 like the skeletons' feet."""
        assert all(c == "." for c in self.g[H - 1]), "art touches the bottom row"
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        for y in range(H - drop):
            for x in range(W):
                c = self.g[y][x]
                if c != ".":
                    im.putpixel((x, y + drop), P[c] + (255,))
        return im

# ------------------------------------------------------------------ geometry
CX = 23.5            # symmetric about the gap between columns 23 and 24
BODY_CY, BODY_R = 33.0, 11.6
NECK = (21, 26, 16, 23)          # interior x0, x1, y0, y1

def body_mask():
    return {(x, y) for y in range(18, 45) for x in range(W)
            if (x - CX) ** 2 + (y - BODY_CY) ** 2 <= BODY_R ** 2}

def neck_mask():
    x0, x1, y0, y1 = NECK
    return {(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}

def level_row(rank):
    """First liquid row: two rows per rank, a sixth full at 2, into the neck at 10."""
    return 19 if rank >= 10 else 40 - 2 * (rank - 2)

# ------------------------------------------------------------------ shading
LIGHT = (CX - 4.5, BODY_CY - 5.0)

def sphere_light(x, y):
    dx, dy = (x - CX) / BODY_R, (y - BODY_CY) / BODY_R
    return -(dx * 0.62 + dy * 0.78)

SWELL = {5: 0.07, 6: 0.11, 7: 0.14, 8: 0.14, 9: 0.14, 10: 0.11, 11: 0.07}

def slop(x, y, frame):
    """How many rows the surface stands lower at column x: it tilts one way and then the other, never by more than a row
    at the glass. frame is None for a still, level one."""
    if frame is None:
        return 0
    half = 3.0 if y <= 23 else max(4.0, math.sqrt(max(1, BODY_R ** 2 - (y - BODY_CY) ** 2)))
    return round(1.15 * math.sin(2 * math.pi * frame / SLOP) * (x - CX) / half)

def liquid_colour(x, y, glow, k, top):
    d = math.hypot(x - LIGHT[0], y - LIGHT[1]) / BODY_R
    c = "D" if d < (1.05 if glow else 0.8) + k else "d" if d < (1.35 if glow else 1.18) else "b" if d < 1.42 else "e"
    if c == "D" and y <= top + 1 and not glow:
        c = "d"            # keep the bright core off the surface line, so it never reads as a second stripe
    return c

def glass_colour(x, y):
    d = math.hypot(x - LIGHT[0], y - LIGHT[1]) / BODY_R
    return "c" if d < 0.95 else "f"

SPECULAR = ((18, 24, "O"), (17, 25, "w"), (18, 25, "O"), (16, 26, "w"), (17, 26, "w"), (16, 27, "w"),
            (15, 28, "O"), (15, 29, "O"))
BOUNCE = ((33, 37), (32, 38), (32, 39))

def draw_flask(cv, rank, frame):
    level = level_row(rank)
    glow = rank >= 10
    k = SWELL.get(frame, 0.0) if rank >= 5 else 0.0   # 2-4 have no bright core to swell
    tops = {x: level + slop(x, level, frame) for x in range(W)}
    body, neck = body_mask(), neck_mask()
    flask = body | neck
    def near_edge(x, y):
        return any((x + dx, y + dy) not in flask for dx in range(-2, 3) for dy in range(-2, 3))
    def fill(x, y):
        top = tops[x]
        if y > top:
            return liquid_colour(x, y, glow, 0.0 if near_edge(x, y) else k, top)
        if y == top:
            return "E" if (glow or x < CX + 4) else "D"
        if (x, y) not in body:           # empty neck glass
            return "l" if x == NECK[0] else "c" if x == NECK[1] else "f"
        return glass_colour(x, y)
    cv.shape(flask, fill)
    for (x, y) in flask:
        side = any((x + dx, y + dy) not in flask for dx, dy in ((1, 0), (-1, 0), (0, -1)))
        if not side:
            continue
        top = tops[x]
        if y < top and (x, y) in body:
            l = sphere_light(x, y)
            cv.set(x, y, "l" if l > 0.62 else "i" if l > 0 else "c")
        elif y == top and not glow:
            cv.set(x, y, "d")
        elif y > top and glow and sphere_light(x, y) > 0.6:
            cv.set(x, y, "E")      # rank 10: the glow shows as a lit rim on the upper left
    gx = 19 + ((frame or 0) % SLOP) * 5 // SLOP          # the glint on the surface runs after the slop
    if cv.get(gx, tops[gx]) == "E" and not glow:
        cv.set(gx, tops[gx], "w")
    spec = set()
    for (x, y, c) in SPECULAR:
        if (x, y) in flask:
            cv.set(x, y, c); spec.add((x, y))
    if glow:      # rank 10: an inner-light crescent tucked under the highlight; it lengthens on the swell
        arc = [(18, 27), (19, 28), (19, 29), (20, 29)] + ([(21, 30)] if 6 <= (frame or 0) <= 10 else [])
        for (x, y) in arc:
            cv.set(x, y, "E")
    else:
        for (x, y) in BOUNCE:
            if cv.get(x, y) in "eb":
                cv.set(x, y, "d")
    # no lone lit-glass pixels where the curved boundary steps
    for (x, y) in body:
        if y < tops[x] and cv.get(x, y) == "c" and not any(cv.get(x + dx, y + dy) == "c" for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            cv.set(x, y, "f")
    return tops

def draw_wink(cv, frame, start):
    """Light winks on the shoulder of the glass: a cross that opens, shines, and closes."""
    arm = {0: 1, 1: 2, 2: 3, 3: 3, 4: 2, 5: 1}.get(frame - start)
    if arm is None:
        return
    for d in range(-arm, arm + 1):
        for x, y in ((17 + d, 26), (17, 26 + d)):
            cv.set(x, y, "w" if abs(d) < arm or arm < 3 else "S")

# Bubbles: (column, frame it starts, size). Each rises a row a frame from at most eight rows below the surface of its own
# column, domes the surface, bursts, and throws one droplet up. A big one is two pixels wide.
BUBBLES = {
    "draught": [(26, 0, 1), (24, 7, 1), (22, 14, 1), (25, 21, 1), (27, 27, 1)],
    "tonic":   [(26, 0, 1), (21, 5, 1), (24, 10, 2), (28, 17, 1), (23, 23, 1), (26, 28, 1)],
    "elixir":  [(27, 0, 1), (22, 4, 1), (30, 8, 1), (24, 13, 2), (28, 19, 1), (21, 24, 2), (26, 29, 1)],
    "panacea": [(22, 0, 1), (25, 4, 1), (23, 9, 1), (24, 14, 1), (22, 19, 1), (25, 24, 1), (24, 28, 1)],
}
DEEP = 8

def draw_bubbles(cv, rank, frame, tops):
    for (bx, start, size) in BUBBLES[tier(rank)]:
        surf = tops[bx]
        rows = [y for y in range(surf, 45) if cv.get(bx, y) in LIQUID]
        if len(rows) < 3:
            continue
        deep = min(surf + DEEP, rows[-1] - 1)
        k = (frame - start) % FRAMES
        span = deep - surf
        wide = range(bx, bx + size)
        if k < span:
            y = deep - k
            for x in wide:
                if cv.get(x, y) in LIQUID:
                    cv.set(x, y, "E")
                if y - 1 > surf and cv.get(x, y - 1) in LIQUID:
                    cv.set(x, y - 1, "O" if x == bx else "E")
        elif surf > 24:                                  # not in the neck: no room there
            if k == span:                                # it lifts the surface
                for x in wide:
                    cv.set(x, surf - 1, "E"); cv.set(x, surf, "w")
            elif k == span + 1:                          # and bursts
                cv.set(bx - 1, surf - 1, "E"); cv.set(bx + size, surf - 1, "E")
                cv.set(bx, surf - 2, "w")
            elif k == span + 2 and surf > 27:
                cv.set(bx, surf - 3, "D" if size == 1 else "E")
        elif k == span:
            cv.set(bx, surf, "w")

def draw_escape(cv, frame, start):
    """Once a loop a bubble squeezes out past the stopper, wobbles up and is gone."""
    k = frame - start
    if not 0 <= k < 9:
        return
    if k < 8:
        x, y = 30 + (0, 0, 1, 1, 1, 0, 0, 1)[k], 11 - k
        if k == 0:
            cv.set(29, 12, "l"); return
        ring = ((x, y - 1), (x - 1, y), (x + 1, y), (x, y + 1))
        for (px, py) in ring:
            cv.set(px, py, "l")
        cv.set(x, y - 1, "w")
    else:
        for (px, py) in ((29, 1), (33, 1), (29, 5), (33, 5)):
            cv.set(px, py, "i")

# ------------------------------------------------------------------ stopper, lip, twine, tag
def draw_stopper(cv):
    m = {(x, y) for x in range(21, 27) for y in range(8, 13)} - {(21, 8), (26, 8)}
    def f(x, y):
        if y == 8 or (x == 21 and y < 11):
            return "O"
        if x == 26 or y == 11:
            return "r"
        return "o"
    cv.shape(m, f)

def draw_lip(cv):
    m = ({(x, 13) for x in range(19, 29)} | {(x, 14) for x in range(18, 30)} | {(x, 15) for x in range(19, 29)})
    def f(x, y):
        if y == 13:
            return "S" if x < 26 else "s"
        if y == 15:
            return "i"
        return "S" if x == 18 else "s"
    cv.shape(m, f)
    cv.set(20, 13, "w")

def swing(frame, late=2):
    """Where the tag and the charm hang: they follow the slop a little late, a row up or down."""
    return 0 if frame is None else round(0.8 * math.sin(2 * math.pi * (frame - late) / SLOP))

def draw_twine(cv, frame=None):
    # two twisted turns round the neck; a cord runs right to a parchment tag
    for y in (18, 20):
        for x in range(20, 28):
            twist = x == (22 if y == 18 else 24)
            cv.set(x, y, "r" if (twist or x >= 26) else "o")
        cv.set(19, y, "a"); cv.set(28, y, "a")
    s = swing(frame)
    for (x, y) in ((29, 20), (30, 20), (31, 21 if s < 1 else 22), (32, 21 + s)):
        cv.set(x, y, "r")
    tag = {(x, y + s) for x in range(34, 39) for y in range(21, 25)}
    def f(x, y):
        if x == 38 or y == 24 + s:
            return "r"
        return "O" if y == 21 + s else "o"
    cv.shape(tag, f)

CHARM = [".Od.dd.", "Odddddb", "dddddbb", ".dddbb.", "..dbb..", "...b..."]   # the HUD heart's ramp
GLOW = {"O": "E", "d": "D", "b": "d"}

def draw_charm(cv, glow, frame=None):
    # a red heart charm hung from the twine on the left; it swings against the tag
    s = -swing(frame, 3)
    for (x, y) in ((18, 20), (17, 20), (16, 21), (15, 21 if s < 1 else 22), (14, 21 + s)):
        cv.set(x, y, "r")
    x0, y0 = 7, 21 + s
    m = {(x0 + i, y0 + j) for j, r in enumerate(CHARM) for i, ch in enumerate(r) if ch != "."}
    def f(x, y):
        ch = CHARM[y - y0][x - x0]
        return GLOW[ch] if glow else ch
    cv.shape(m, f)

def draw_wax(cv):
    # a rounded blob of sealing wax on the stopper's crown, with two uneven drips;
    # where it lies on the bone it casts a crimson contact shadow, not an ink line
    rows = {6: (21, 26), 7: (20, 27), 8: (20, 27)}
    m = {(x, y) for y, (a, b) in rows.items() for x in range(a, b + 1)}
    m |= {(20, 9), (21, 9), (20, 10), (27, 9)}
    def f(x, y):
        if (x, y) == (22, 7):
            return "E"
        if (x, y) in ((20, 10), (27, 9)):
            return "b"
        if (y == 6 and x < 25) or (x <= 23 and y == 7):
            return "D"
        if x >= 26 or (y == 8 and x >= 24):
            return "b"
        return "d"
    cv.shape(m, f)
    for x in range(22, 27):
        cv.set(x, 9, "e")
    cv.set(21, 10, "e")

def draw_heart_stopper(cv):
    heart = ["EE..EE", "wEEEED", ".EEED.", "..ED.."]
    m = {(21 + i, 2 + j) for j, r in enumerate(heart) for i, ch in enumerate(r) if ch != "."}
    cv.shape(m, lambda x, y: heart[y - 2][x - 21])
    cv.set(23, 6, "e"); cv.set(24, 6, "e")      # the tip presses into the wax

SPARKS = [((14, 11), 1), ((35, 14), 3), ((7, 31), 5), ((39, 38), 7)]

def draw_sparks(cv, frame):
    """Life of a spark: cross, star, cross, two frames each, then rest. Twice a loop."""
    taken = {(x, y) for y in range(H) for x in range(W) if cv.get(x, y) != "."}
    pts = []
    for ((x, y), off) in SPARKS:
        t = ((frame // 2) + off) % 8
        if t in (0, 2):
            pts += [(x, y, "O")] + [(x + dx, y + dy, "E") for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
        elif t == 1:
            pts += [(x, y, "w")] + [(x + dx, y + dy, "E") for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
            pts += [(x + dx, y + dy, "D") for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2))]
    for (x, y, c) in pts:
        near = any((x + dx, y + dy) in taken for dx in (-1, 0, 1) for dy in (-1, 0, 1))
        assert not near, f"spark pixel {(x, y)} touches the sprite"
        cv.set(x, y, c)

WINK_AT, ESCAPE_AT = 13, 20

def render(rank, frame):
    """One frame of the idle. frame None: nothing moves in it."""
    cv = Canvas()
    t = tier(rank)
    tops = draw_flask(cv, rank, frame)
    if frame is not None:
        draw_bubbles(cv, rank, frame, tops)
    draw_stopper(cv)
    draw_lip(cv)
    if t != "draught":
        draw_twine(cv, frame)
    if t in ("elixir", "panacea"):
        draw_charm(cv, glow=t == "panacea", frame=frame)
        draw_wax(cv)
    if t == "panacea":
        draw_heart_stopper(cv)
    if frame is not None:
        draw_wink(cv, frame, WINK_AT)
        draw_escape(cv, frame, ESCAPE_AT)
    if t == "panacea" and frame is not None:
        draw_sparks(cv, frame)
    return cv

HOT = {"e": "d", "b": "D", "d": "E", "D": "w", "E": "w", "f": "l", "c": "S", "i": "S", "l": "w", "s": "w", "S": "w", "r": "O", "o": "w", "O": "w"}
FLAT = {"e": "g", "b": "f", "d": "c", "D": "i", "E": "l", "w": "S", "O": "l", "o": "i", "r": "c", "l": "i", "S": "s", "s": "i"}

def without_stopper(cv):
    """Everything above the lip goes: heal.py's stopper flies on its own. The mouth of the flask is dark."""
    for y in range(12):
        for x in range(W):
            cv.set(x, y, ".")
    for x in range(20, 28):
        cv.set(x, 12, "a")

def pop(rank, k):
    """0, 1: the stopper is off and the liquid boils up and out. 2, 3: nothing in it: flat, grey, and sagging."""
    cv = render(rank, None)
    if k >= 2:
        for y in range(H):
            for x in range(W):
                cv.set(x, y, FLAT.get(cv.get(x, y), cv.get(x, y)))
        if k == 3:                                       # the stopper has slumped to one side
            cap = [(x, y, cv.get(x, y)) for y in range(12) for x in range(W) if cv.get(x, y) != "."]
            for x, y, _ in cap:
                cv.set(x, y, ".")
            for x, y, c in cap:
                cv.set(x + 1 + (y < 8), y + 1, c) if y + 1 < 13 else None
        return cv
    without_stopper(cv)
    # it rises to the mouth, white where it boils
    neck = {(x, y) for x in range(NECK[0], NECK[1] + 1) for y in range(NECK[2], NECK[3] + 1)}
    for (x, y) in neck:
        cv.set(x, y, "w" if (x + y + k) % 3 == 0 or k else "E")
    body = body_mask()
    for (x, y) in body:
        if cv.get(x, y) in "fcil" and y >= 34 - 6 * k - (2 if abs(x - CX) < 5 else 0):
            cv.set(x, y, "E" if (x * 3 + y * 5) % 7 else "w")
    foam = {0: ["..EE....", ".EwwE.E.", ".DwwwE.."],
            1: ["...E....", "..Ew..E.", ".EwwE...", "..wwE...", ".EwwwE..", ".EwwwE..", "EwwwwwE.", "DwwwwwwE"]}[k]
    for j, row in enumerate(foam):
        for i, ch in enumerate(row):
            if ch != ".":
                cv.set(20 + i, 13 - len(foam) + j, ch)
    if k == 1:                                           # and all of it is hot, the frame before it bursts
        for y in range(13, H):
            for x in range(W):
                c = cv.get(x, y)
                if (x, y) not in neck and c != "w":
                    cv.set(x, y, HOT.get(c, c))
    return cv

def check_palette(im):
    allowed = {v for v in P.values() if v}
    for px in im.get_flattened_data():
        if px[3] and (px[3] != 255 or px[:3] not in allowed):
            raise SystemExit(f"off-palette pixel {px}")

COLOURS = [v for v in P.values() if v]

def save(ims, path):
    """The frames side by side, as an indexed PNG with one clear colour."""
    w, h = ims[0].size
    sheet = Image.new("P", (w * len(ims), h), 0)
    sheet.putpalette([0, 0, 0] + [c for rgb in COLOURS for c in rgb])
    index = {rgb: i + 1 for i, rgb in enumerate(COLOURS)}
    for f, im in enumerate(ims):
        check_palette(im)
        cell = Image.new("P", (w, h), 0)
        cell.putdata([index[p[:3]] if p[3] else 0 for p in im.get_flattened_data()])
        sheet.paste(cell, (w * f, 0))
    sheet.save(path, optimize=True, transparency=0)

def main(out):
    os.makedirs(out, exist_ok=True)
    for rank in range(2, 11):
        save([render(rank, f).image() for f in range(FRAMES)], os.path.join(out, f"potion_{rank:02d}_idle.png"))
        save([pop(rank, k).image() for k in range(POPS)], os.path.join(out, f"potion_{rank:02d}_pop.png"))
    print("wrote", out)

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "out")
