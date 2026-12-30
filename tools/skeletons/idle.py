"""The skeletons' idles: a breath that travels through the body, blinks, a habit of each tier's own, and how they look
up at you or wake to a deadly fight.

There is no older source than the four-frame idles in source/, so that is what this starts from. Each of those frames
is a whole pose with every joint drawn:
  S[0] at rest   S[1] shoulders up, ribs wide   S[2] the same with the head and hands up   S[3] ribs in, head and hands up
A new frame takes each part of the body from the pose it should be in by now (rig.take), so the joints stay whole, and
what is new is drawn here pixel by pixel: ribs that open, a head that tilts, knees, hems, the spear's lean, eyes.

The first cell is the old first frame, pixel for pixel: a fight starts from it, and wherever a skeleton stands still it is shown.
Every cell is checked: palette, ink all round, no loose bits, feet where they were. Run (the timeline goes to src/):

    python3 -I tools/skeletons/idle.py . [PREVIEW_DIR]
"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))   # python3 -I leaves the script's own folder out
import flame
from rig import N, NEAR, RGB, copy, faults, ink, load, put, sheet, slide, take

# ---- the figures ----

FIGURES = [("dagger", 2), ("sword", 4)] + [(f"rank_{r:02d}", r) for r in range(6, 15)]
# Kinds by weapon, named as in the game (fight.js: blowKind). Each kind has its own habits and its own timeline.
kind = lambda rank: "dagger" if rank <= 3 else "sword" if rank <= 5 else "soldier" if rank <= 9 else "spear" if rank <= 13 else "greatsword"

# The spear, rows 2 to 44, from column 34. It stands on the ground, so it is lifted out and put back in the hand.
SPEAR = ["...#...", "..#S#..", "..#S#..", ".#SSs#.", ".#SSs#.", "#SSSsd#", "#SSSsd#", "#SSSsd#", ".#SSsd#", ".#SSs#.", "..#Ss#.",
         ".##s##.", "#sssss#", ".##s##."] + ["..#o#.."] * 28 + ["...#..."]
SPEAR_HAND = [" ####", "#WWb#", "#gbg#", "#bgg#", " ####"]   # over the shaft, from column 34, row 31


def weapon(k):
    """Where the weapon and the hand that holds it are."""
    if k == "greatsword":
        return lambda x, y: x >= (34 if y >= 32 else 32 if y >= 27 else 35)
    return lambda x, y: x >= (29 if y >= 30 else 33 if y >= 26 else 36)


def steady(k):
    """What of it can stay where it is while the arm above it sinks: the blade, the grip and the fist."""
    if k == "greatsword":
        return lambda x, y: x >= 35 and y <= 27 or x >= 33 and 27 < y <= 31 or 35 <= x <= 38 and 31 < y <= 37
    return lambda x, y: y <= 35 and x >= (32 if y >= 32 else 34 if y >= 30 else 35 if y == 29 else 36)


left_hand = lambda x, y: x <= 17 and y >= 30
planted = lambda x, y: x >= 29 and y >= 30


def disarmed(g, up):
    """A spearman without spear and hand, up (0 or 1) being how high the old frame held them. What they hid is drawn in."""
    g = copy(g)
    for j, row in enumerate(SPEAR):
        for i, k in enumerate(row):
            if k != ".":
                g[2 + j - up][34 + i] = "."
    for j, row in enumerate(SPEAR_HAND):
        for i, k in enumerate(row):
            if k != " ":
                g[31 + j - up][34 + i] = "."
    cape, fold = g[33][32], g[36][35]
    put(g, 32, 14 - up, "#ll#")
    for y in (32, 33, 34):
        put(g, 34, y, cape + "#")
    put(g, 34, 35, cape + fold + "#")
    return ink(g)


def armed(g, lean=0, lift=0):
    """The spear back in the hand, its head leaning lean columns outwards, all of it lifted by lift."""
    g = copy(g)
    if lift:
        put(g, 33, 31, "#")
    for j, row in enumerate(SPEAR):
        for i, k in enumerate(row):
            if k != "." and 2 + j - lift >= 0:
                g[2 + j - lift][34 + i + (lean if j < 28 else 0)] = k
    return put(g, 34, 31 - lift, *SPEAR_HAND)


# ---- the parts that move ----

def open_ribs(g):
    """The breath starts in the ribs: they widen where they are, before anything else has moved."""
    return put(copy(g), 18, 27, "Wbbbbbbbbbb", "%", "Wbbbbbbbbbbg", "%          %")


def sink(g, k):
    """The breath let go: all above the knees sinks a pixel and the knees give. The feet and the hem of a long cape stay."""
    long = k == "greatsword"
    out = copy(g)
    for y in range(41):
        for x in range(N):
            if not long or y < 38 or 18 <= x <= 29:
                out[y][x] = g[y - 1][x] if y else "."
    return put(out, 17, 41, "#Wbg#" + ("    " if long else "....") + "#bbg#")


def stretch(g, k):
    """At the top of the breath the knees are straight."""
    return put(g, 18, 40, "#Wg#" + ("RRRR" if k == "greatsword" else "....") + "#Wg#")


def hem(g, k, belly, tips):
    """A short cloak: its side from the hip down moves by belly columns, its tattered ends by tips."""
    cloth = g[36][17]
    for y in range(30, 36):
        slide(g, y, belly, -1, 2, cloth)
    slide(g, 36, max(belly, tips) if tips >= 0 else tips, -1, 3)
    slide(g, 37, tips, -1, 3)
    slide(g, 38, tips, -1, 2, ".")
    if k != "spear":
        slide(g, 36, tips, 1, 3)
        slide(g, 37, tips, 1, 3)
        slide(g, 38, tips, 1, 2, ".")
    return g


def cape(g, left, right):
    """The tyrant's cape: each side moves by one number for each of its four bands of rows, from the shoulder down."""
    for y in range(28, 44):
        rag = {40: 10, 41: 10, 42: 9, 43: 2}.get(y)       # the last rows are tatters, and move whole
        fill = "." if y == 43 else None
        slide(g, y, left[(y - 28) // 4], -1, rag or 2, fill if rag else "R")
        if y > 32:                                         # behind the hand and the pommel only its outline shows
            slide(g, y, right[(y - 28) // 4], 1, rag or (1 if y < 38 else 2), fill if rag else "r" if y < 38 else "R")
    return ink(g)


def sweep(g, left, right):
    """A commander's cape thrown out: one number a row, from 29 on the left and 31 on the right (there it comes out
    behind the spear)."""
    cloth = g[33][31]
    for y, n in zip(range(29, 39), left):
        slide(g, y, n, -1, 2, cloth)
    for y, n in zip(range(31, 39), right):
        slide(g, y, n, 1, 1, cloth)
    return ink(g)


def tip(g, n, y=2):
    """A grunt's hood is soft: its tip trails the head by n columns."""
    for r in (y, y + 1):
        row = g[r][20:28]
        g[r][19:29] = ["."] * 10
        g[r][20 + n:28 + n] = row
    g[y + 1] = ink(g)[y + 1]
    return g


def raise_weapon(g, k):
    """Blade and hand a pixel higher than the pose has them; the cloak shows again where the hand was."""
    out, seam, w = copy(g), 37 if k == "greatsword" else 34, weapon(k)
    for y in range(seam + 1):
        for x in range(N):
            if w(x, y):
                out[y][x] = g[y + 1][x]
    return out


def tilt(S, side, far):
    """The head put on one side: the half on that side (-1 left, 1 right) stands a pixel higher. far: its outer edge two,
    and the crown leans over to the other side."""
    g = take(S[0], (lambda x, y: y <= 25 and (22 < x < 36 if side > 0 else x <= 22), S[3]))
    if far:
        for y in range(19):
            for x in range(30, 36) if side > 0 else range(0, 18):
                g[y][x] = g[y + 1][x]
        for y in range(12):
            row = ["."] * N
            for x in range(N):
                if g[y][x] != ".":
                    row[x - side] = g[y][x]
            g[y] = row
    return ink(g)


# ---- the faces ----

# Each eye is four columns from 18 and from 26, its rows from 13 (or from 12 with a sixth row). i stands for the iris.
SHUT = ["bbbb", "bbbb", "%bb%", "b%%b", "bbbb"]
EYES = {
    "shut": (SHUT, SHUT),
    "half": (["bbbb", "bbbb"], ["bbbb", "bbbb"]),
    "happy": (["bbbb", "bbbb", "b%%b", "%bb%", "bbbb"],) * 2,
    "wide": (["b%%b", "%%%%", "%iLL", "%iL%", "%ii%", "%%%%"], ["b%%b", "%%%%", "LLi%", "%Li%", "%ii%", "%%%%"]),
    "aside": (["b%%b", "%%%L", "%%ii", "%%ii", "%%%%"], ["b%%b", "%%L%", "%ii%", "%ii%", "%%%%"]),
    "ember": (["b%%b", "%%L%", "%EE%", "%EO%", "%rr%"], ["b%%b", "%L%%", "EE%%", "EO%%", "rr%%"]),
    "angry": (["%%bb", "%%%b", "%EE%", "%EO%", "%%%%"], ["bb%%", "b%%%", "%EE%", "%OE%", "%%%%"]),
    "anger": (["%%bb", "%%%b", "%EO%", "%OE%", "%%%%"], ["bb%%", "b%%%", "%OE%", "%EO%", "%%%%"]),
}
# The eyes of K and the ace burn: they shut on a line of fire, and flare instead of widening.
BURNING = {
    "shut": (["bbbb", "bbbb", "bbbb", "cEEc", "bbbb"],) * 2,
    "glow": (["b%%b", "%%L%", "%EO%", "%OE%", "cEcc"], ["b%%b", "%L%%", "EO%%", "OE%%", "cEcc"]),
    "burn": (["b%%b", "%%O%", "%OO%", "%EO%", "ccEc"], ["b%%b", "%O%%", "OO%%", "EO%%", "ccEc"]),
    "wide": (["%bbb", "%%%b", "%OO%", "%EO%", "cEEc"], ["bbb%", "b%%%", "%OO%", "%OE%", "cEEc"]),
    "flare": (["bEbb", "bEOb", "EO*O", "%O*%", "%OO%", "cEEc"], ["bbEb", "bOEb", "O*OE", "%*O%", "%OO%", "cEEc"]),
    "angry": (["%Ebb", "%EOb", "%O**", "%OO%", "cEEc"], ["bbE%", "bOE%", "**O%", "%OO%", "cEEc"]),
    "anger": (["%%bb", "%E%b", "EOO*", "%*O%", "cEEc"], ["bb%%", "b%E%", "*OOE", "%O*%", "cEEc"]),
}


def eyes(g, rank, look, up=0):
    """The same face with other eyes. up: how many pixels higher than at rest the head is."""
    iris = "%" if rank <= 5 else "l" if rank <= 9 else "r"
    pair = BURNING[look] if rank >= 13 and look in BURNING else EYES[look]
    g = copy(g)
    for x, rows in zip((18, 26), pair):
        put(g, x, (12 if len(rows) == 6 else 13) - up, *[r.replace("i", iris) for r in rows])
    return g


def faces(S, rank, look):
    return [eyes(g, rank, look, i > 1) for i, g in enumerate(S)]


def chatter(g):
    """The jaw a pixel open: the teeth drop over the collar."""
    return put(copy(g), 18, 21, "#W%%%%%%%%g#", "#bgvgvvgvgg#", " ########## ")


# ---- the breath ----

WAVES = [(0, 0, 0, 0), (0, 0, 0, 0), (1, 0, 0, -1), (1, 1, 0, -1), (1, 2, 1, 0), (0, 1, 2, 1), (0, 0, 1, 2), (0, 0, 1, 1)]   # the tyrant's cape
HEMS = [(0, 0), (0, 0), (0, -1), (0, -1), (0, 0), (1, 0), (1, 1), (0, 1)]                                                    # a short cloak


def breath(S, rank, cloak=None):
    """Eight poses. Up: ribs, shoulders, half the head, then all of it and the hands. Down: ribs and shoulders, the head,
    then a sigh that sinks into the knees. The weapon and the cloak come last both ways. cloak(i, g) can move the cloak
    of pose i in its own way."""
    k = kind(rank)
    w = weapon(k)
    half = lambda x, y: y <= 25 and x >= 23 and not w(x, y)
    if k == "spear":                              # the spear stands on the ground all the while, and so does the hand on it
        S = [disarmed(g, i > 1) for i, g in enumerate(S)]
        S = [S[0], S[1], take(S[2], (planted, S[1])), take(S[3], (planted, S[0]))]
    F = [S[0], open_ribs(S[0]), S[1],
         take(S[1], (half, S[2])),
         S[2] if k == "spear" else take(S[2], (w, S[1])),
         take(S[3], (half, S[0]), (lambda x, y: y == 25 and 18 <= x <= 29, S[0])),   # and no half a neck
         S[0] if k == "spear" else take(S[0], (w, S[3]), (left_hand, S[3])),
         S[0]]
    F = [ink(g) for g in F]
    stretch(F[4], k)
    for i, g in enumerate(F):
        if cloak:
            F[i] = cloak(i, g)
        elif k == "greatsword":
            F[i] = cape(g, WAVES[i], WAVES[max(0, i - 1)])
        else:
            hem(g, k, *HEMS[i])
    if rank <= 5:
        for i, n, y in ((3, -1, 1), (4, 1, 1), (6, 1, 2), (7, -1, 2)):
            tip(F[i], n, y)
    F[7] = sink(F[7], k)
    if k == "spear":
        return [armed(g, lean) for g, lean in zip(F, (0, 0, 0, 0, 1, 1, 1, 0))]
    F[7] = take(F[7], (steady(k), S[0]))
    return F


# ---- each kind's own habits ----

def sparks(g, *at):
    for x, y in at:
        if 0 <= x < N:
            g[y][x] = "*"
    return g


def star(g, x, y):
    return sparks(g, *[(x + a * i, y + b * i) for a, b in NEAR for i in range(3)])


def grunt_cells(S, rank):
    """The dagger grunt puts its head on one side and smiles, and when it is cold its teeth chatter. The one with the sword
    looks the other way, and taps its foot."""
    dagger = rank <= 3
    side = 1 if dagger else -1
    yield "tilt", tilt(S, side, False)
    yield "tilted", tilt(S, side, True)
    yield "smile", tilt(faces(S, rank, "happy" if dagger else "shut"), side, True)
    if dagger:
        cold = eyes(S[0], rank, "half")
        yield "chatter", chatter(cold)
    else:
        yield "toe", put(copy(S[0]), 26, 42, "#Wg###", "#WbWbb#", "#Wbbgg#", "#bg### ", " ##... ")


def soldier_cells(S, rank):
    """A soldier looks at his blade, tosses it up to a better grip, and a glint runs along it to the point."""
    A = faces(S, rank, "aside")
    up = take(A[0], (weapon("soldier"), A[3]))
    yield "aside", A[0]
    yield "grip", up
    yield "toss", raise_weapon(up, "soldier")
    for n in range(4):
        g = copy(A[0] if n else up)
        for y in (28 - 2 * n, 27 - 2 * n):
            for x in range(38, N):
                if g[y][x] in "Ss":
                    g[y][x] = "*"
        yield f"glint{n}", g
    yield "flash", star(copy(A[0]), 46, 20)


# How far the cape flies in poses 2 to 6 of a breath: one number a row, on the left and (behind the spear) on the right.
SWEEP = [((0, 0, 0, 0, 1, 1, 1, 1, 0, 0), (0, 0, 0, 0, 0, 0, 0, 0)), ((0, 0, 1, 1, 2, 2, 2, 2, 1, 1), (0, 1, 2, 3, 3, 3, 2, 1)),
         ((0, 1, 2, 2, 3, 3, 3, 3, 3, 2), (0, 2, 4, 5, 5, 5, 5, 4)), ((0, 0, 1, 1, 1, 2, 3, 4, 4, 4), (0, 1, 2, 4, 5, 6, 6, 6)),
         ((0, 0, 0, 0, 0, 1, 1, 2, 3, 3), (0, 0, 1, 2, 3, 4, 5, 6))]


def spear_cells(S, rank):
    """A commander knocks on the ground with his spear, and throws out his cape. Q's flies widest; K's eyes flare up with his."""
    P = [disarmed(g, i > 1) for i, g in enumerate(S)]
    yield "lift", armed(P[0], 0, 1)
    yield "lifted", armed(P[1], 0, 2)
    yield "knock", sparks(armed(sink(P[0], "spear")), (34, 43), (35, 44), (39, 44), (40, 43))
    yield "rest", sparks(armed(P[0]), (32, 41), (42, 41))
    less = {10: 2, 11: 1, 12: 0, 13: 1}[rank]
    fly = lambda i, g: sweep(g, *[[max(0, n - less) for n in side] for side in SWEEP[i - 2]]) if 2 <= i <= 6 else g
    calm, lit = breath(S, rank, fly), breath(faces(S, rank, "flare" if rank == 13 else "ember" if rank == 12 else "aside"), rank, fly)
    for i in range(2, 7):
        yield f"sweep{i}", (lit if 3 <= i <= 5 else calm)[i]


def tyrant_cells(S, rank):
    """A glint crosses the tyrant's crown. And now and then he looms: his eyes catch fire, the sword goes up, and he sets it
    down again so that his knees give."""
    for i, x in enumerate((19, 24, 29)):
        g = copy(S[0])
        for y in range(3, 9):
            for c in (x - y + 3, x - y + 4):
                if g[y][c] in "Wbg":
                    g[y][c] = "*"
        yield f"crown{i}", g
    yield "crown3", star(copy(S[0]), 31, 3)
    A, B = faces(S, rank, "angry"), faces(S, rank, "anger")
    yield "loom", copy(B[1])
    yield "loomed", cape(raise_weapon(A[2], "greatsword"), (1, 2, 1, 0), (1, 2, 1, 0))
    yield "looming", cape(raise_weapon(B[2], "greatsword"), (0, 1, 2, 1), (0, 1, 2, 1))
    yield "slam", sink(cape(copy(A[0]), (0, 1, 2, 2), (0, 1, 2, 2)), "greatsword")
    yield "after", cape(copy(B[0]), (0, 0, 1, 2), (0, 0, 1, 2))


def threat(S, rank):
    """Awake to a fight that would kill you (.armed): a crouch, then up with the weapon raised, seething. The tyrant's blade
    goes up and then back over his shoulder, which is where his attack starts."""
    k = kind(rank)
    A, B = faces(S, rank, "angry"), faces(S, rank, "anger")
    if k == "spear":
        P, Q = [[disarmed(g, i > 1) for i, g in enumerate(T)] for T in (A, B)]
        return armed(sink(P[0], k)), armed(hem(P[2], k, 1, 1), 0, 2), armed(hem(Q[3], k, 1, 0), 0, 2)
    if k == "greatsword":
        ready = load("rank_14_ready")[0]
        return (cape(raise_weapon(A[2], k), (1, 2, 1, 1), (1, 2, 1, 1)), eyes(ready, rank, "angry", -1),
                cape(eyes(ready, rank, "anger", -1), (0, 1, 1, 1), (0, 0, 1, 1)))
    return sink(A[0], k), raise_weapon(hem(copy(A[2]), k, 1, 1), k), raise_weapon(hem(copy(B[3]), k, 1, 0), k)


HABITS = {"dagger": grunt_cells, "sword": grunt_cells, "soldier": soldier_cells, "spear": spear_cells, "greatsword": tyrant_cells}


def cells(name, rank):
    """Every cell of one figure's sheet by name, in order. The first sixteen are the same moments for all of them."""
    S = load(name + "_idle")
    out = {f"breath{i}": g for i, g in enumerate(breath(S, rank))}
    if rank >= 13:                                # K's eyes glow with each breath, and the ace's never stop burning
        looks = [None, None, None, "glow", "glow", "glow", None, None] if rank == 13 else [None, "glow", "burn", "glow", "burn", "burn", "glow", "burn"]
        for i, look in enumerate(looks):
            if look:
                out[f"breath{i}"] = breath(faces(S, rank, look), rank)[i]
    out["half"], out["shut"] = eyes(S[0], rank, "half"), eyes(S[0], rank, "shut")
    out["shut4"] = breath(faces(S, rank, "shut"), rank)[4]
    wide = breath(faces(S, rank, "wide"), rank)
    out["see"], out["seen"] = wide[4], wide[0]
    out["crouch"], out["raise"], out["seethe"] = threat(S, rank)
    out.update(HABITS[kind(rank)](S, rank))
    return out


def check(name, out, S):
    """Mends nothing, but lets nothing through: see rig.faults. The gap between helmet and weapon is no hole, and only the
    toe that taps ever leaves the ground."""
    if out["breath0"] != S[0]:
        raise SystemExit(f"{name}: the first cell is not the old first frame")
    for c, g in out.items():
        bad = faults(g)
        wrong = {"bare": [p for p in bad["bare"] if p[1] < 41], "holes": [p for p in bad["holes"] if p[0] < 33],
                 "loose": [] if c in ("rest", "crown3", "flash") else bad["loose"],
                 "feet": [(x, y) for y in range(43, 47) for x in range(16, 32) if c != "toe" and g[y][x] != S[0][y][x]]}
        if any(wrong.values()):
            raise SystemExit(f"{name} {c}: {wrong}")


# ---- when each cell shows ----

# How long each pose of a breath is held, in ms: in quickly, a stop at the top, out slowly, a rest. The bigger, the slower.
BREATH = {"dagger": (220, 110, 110, 130, 270, 130, 130, 160), "sword": (230, 110, 110, 130, 290, 130, 130, 170),
          "soldier": (260, 120, 120, 140, 320, 150, 150, 180), "spear": (290, 130, 130, 150, 350, 160, 160, 190),
          "greatsword": (320, 160, 160, 170, 420, 200, 200, 270)}
BLINK, BLINK4 = [("breath0", 90), ("half", 40), ("shut", 90), ("half", 40), ("breath0", 60)], [("breath4", 90), ("shut4", 110), ("breath4", 90)]
TWICE = BLINK[:-1] + [("breath0", 90), ("shut", 80), ("breath0", 60)]
# What stands in for one pose (or, with a second number, for several) in one of the eight breaths of a round.
ROUNDS = {
    "dagger": {2: (0, BLINK), 3: (0, [("breath0", 120), ("tilt", 70), ("tilted", 380), ("smile", 620), ("tilted", 160), ("tilt", 70), ("breath0", 90)]),
               5: (4, BLINK4), 6: (0, TWICE), 8: (0, [("breath0", 90), ("half", 160)] + [("chatter", 60), ("half", 60)] * 7 + [("half", 120), ("shut", 90), ("breath0", 90)])},
    "sword": {2: (0, BLINK), 3: (0, [("breath0", 120), ("tilt", 70), ("tilted", 460), ("smile", 110), ("tilted", 300), ("tilt", 70), ("breath0", 90)]),
              5: (4, BLINK4), 7: (0, [("breath0", 120)] + [("toe", 110), ("breath0", 130)] * 3 + [("shut", 90), ("breath0", 90)])},
    "soldier": {2: (0, BLINK), 4: (0, [("breath0", 90), ("half", 40), ("aside", 260), ("grip", 60), ("toss", 90), ("grip", 60)] + [(f"glint{n}", 60) for n in range(4)]
                                   + [("flash", 100), ("aside", 280), ("half", 40), ("breath0", 90)]), 5: (4, BLINK4), 7: (0, TWICE)},
    "spear": {2: (0, BLINK), 3: (0, [("breath0", 120)] + [("lift", 60), ("lifted", 170), ("knock", 80), ("rest", 100)] + [("lift", 60), ("lifted", 100), ("knock", 80), ("rest", 160), ("breath0", 120)]),
              5: (4, BLINK4), 6: ((2, 6), [("sweep2", 120), ("sweep3", 110), ("sweep4", 300), ("sweep5", 160), ("sweep6", 170)]), 8: (0, BLINK)},
    "greatsword": {1: (4, BLINK4), 2: (0, [("breath0", 150)] + [(f"crown{n}", 70) for n in range(3)] + [("crown3", 110), ("breath0", 140)]), 4: (0, BLINK),
                   5: ((2, 6), [("loom", 170), ("loomed", 130), ("looming", 170), ("loomed", 170), ("looming", 170), ("slam", 130), ("after", 340)]), 7: (0, TWICE)},
}
SEE = [("see", 120), ("seen", 330), ("shut", 80), ("seen", 270)]        # noticing you, once
WAKE, SEETHE = [("crouch", 70), ("raise", 160)], [("raise", 260), ("seethe", 260)]
LAG = 2.2    # each seat is this many breaths ahead of the one before: elsewhere in the breath, and in the round. Two alike seldom match


def round_of(k):
    out = []
    for n in range(1, 9):
        at, instead = ROUNDS[k].get(n, (-1, []))
        first, last = at if isinstance(at, tuple) else (at, at)
        for i, ms in enumerate(BREATH[k]):
            if i == first:
                out += instead
            if not first <= i <= last:
                out.append((f"breath{i}", ms))
    joined = []
    for c, ms in out:
        joined.append((c, joined.pop()[1] + ms) if joined and joined[-1][0] == c else (c, ms))
    return joined


def keyframes(name, steps, index, unit):
    """One rule for each cell, with every moment it comes up. The clock is held between them (step-end)."""
    total, t, at = sum(ms for _, ms in steps), 0, {}
    for c, ms in steps:
        at.setdefault(index[c], []).append(f"{t / total * 100:.2f}".rstrip("0").rstrip(".") + "%")
        t += ms
    rules = "".join(f"{','.join(when)}{{background-position-x:{f'calc(-{unit}*{c})' if c else '0'}}}" for c, when in sorted(at.items()))
    return f"@keyframes {name}{{{rules}}}", total


def styles(index):
    """src/skeleton-idle.css: the timelines, and which sprite runs on which."""
    s = lambda ms: f"{ms / 1000:g}s"
    out = ["/* Written by tools/skeletons/idle.py: do not edit. Which cell of its sheet a skeleton (and the flame on its card) shows when.",
           "   A round is eight breaths with a few blinks and a habit or two in them. --i is the card's seat: each is further into its round.",
           "   --clock (grunt-view.js) starts them all on one clock. What a skeleton does when it sees you or wakes is in grunt.css. */"]
    for k in BREATH:
        rule, total = keyframes(f"idle-{k}", round_of(k), index[k], "48px*var(--a)")
        out += [f".grunt-sprite.{k}{{--idle:idle-{k} {s(total)} step-end calc(var(--clock,0s) - var(--i,0)*{s(round(sum(BREATH[k]) * LAG))}) infinite}}", rule]
    for name, steps in (("skeleton-see", SEE), ("skeleton-wake", WAKE), ("skeleton-seethe", SEETHE)):
        rule, total = keyframes(name, steps, index["dagger"], "48px*var(--a)")
        out += [f":root{{--{name}:{name} {s(total)} step-end}}", rule]
    rule, total = keyframes("grunt-flame", flame.TIMELINE, {i: i for i in range(10)}, "15px*var(--b)")
    out += [f".grunt-flame{{--flicker:grunt-flame {s(total)} step-end calc(var(--clock,0s) - var(--i,0)*{s(round(total * 0.29))}) infinite}}", rule]
    return "\n".join(out) + "\n"


def main(root, preview=None):
    index = {}
    for name, rank in FIGURES:
        out = cells(name, rank)
        check(name, out, load(name + "_idle"))
        index[kind(rank)] = {c: i for i, c in enumerate(out)}
        where = os.path.join(root, "src/assets", "grunt" if rank <= 5 else "skeleton", f"{name}_idle.png")
        sheet(list(out.values())).save(where, transparency=0, optimize=True)
        if preview:
            film(out, kind(rank), os.path.join(preview, name))
        print(f"{name}: {len(out)} cells, {os.path.getsize(where)} bytes")
    sheet(flame.cells(), 15).save(os.path.join(root, "src/assets/grunt/card_flame.png"), transparency=0, optimize=True)
    with open(os.path.join(root, "src/skeleton-idle.css"), "w") as f:
        f.write(styles(index))


def film(out, k, path):
    """A whole round as a gif at 6x, then the look, the waking and the seething."""
    from PIL import Image
    small = {c: Image.new("RGBA", (N, N), "#3a2347") for c in out}
    for c, g in out.items():
        small[c].alpha_composite(picture(g))
    steps = round_of(k) + SEE + WAKE + SEETHE * 3
    big = [small[c].convert("RGB").resize((N * 6, N * 6), Image.NEAREST) for c, _ in steps]
    big[0].save(path + ".gif", save_all=True, append_images=big[1:], duration=[ms for _, ms in steps], loop=0)


def picture(g):
    from PIL import Image
    im = Image.new("RGBA", (N, N))
    for y in range(N):
        for x in range(N):
            if g[y][x] != ".":
                im.putpixel((x, y), RGB[g[y][x]] + (255,))
    return im


if __name__ == "__main__":
    main(*(sys.argv[1:3] or ["."]))
