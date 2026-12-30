"""The deaths. What held the bones together lets go: every piece that a figure is drawn from, bare or in armour, falls by itself,
lands, and lies on the heap; the skull comes down last, on top. The pieces are the ones it wore standing, so nothing is lost and
nothing new appears. Each has a path: where its middle is, and how far it has turned, at some of the sixteen frames."""
import numpy as np

import bones
from attack import REST
from figure import OVER, Pose, cloth, draw, head
from rig import AT, Art, Canvas, art, struck, trimmed, turned

LAST = 15
SHORT = (0, 1, 3, 5, 6, 8, 10, 15)                    # the frames of the short death, out of the long one

# Middle x, middle y, degrees clockwise from how it was worn. "free" pieces with no path of their own fall straight down.
PATHS = {
    "leg_l": {4: (19, 41, 0), 5: (17, 42, 20), 6: (13, 42, 55), 7: (11, 43, 85)},
    "leg_r": {4: (28, 41, 0), 5: (30, 42, -20), 6: (35, 42, -50), 7: (37, 43, -85)},
    "skirt": {4: (24, 38, 0), 5: (24, 40, 0), 6: (24, 41, 4)},
    "chest": {4: (24, 32, 0), 5: (24, 36, 6), 6: (27, 39, 18), 7: (30, 39, 30), 8: (30, 40, 34)},
    "collar": {4: (24, 29, 0), 5: (24, 33, 0), 6: (23, 37, 0), 7: (22, 39, 0), 8: (21, 40, 0)},
    "fan": {4: (24, 17, 0), 5: (24, 21, 0), 6: (24, 25, -3), 7: (23, 28, -6), 8: (22, 30, -8)},
    "plate_l": {4: (14, 28, -8), 5: (11, 31, -25), 6: (8, 36, -50), 7: (7, 41, -70), 8: (7, 42, -78)},
    "plate_r": {4: (34, 28, 8), 5: (37, 31, 25), 6: (40, 36, 45), 7: (40, 40, 62), 8: (40, 38, 66), 9: (40, 41, 70)},
    "arm_l": {4: (13, 31, 10), 5: (9, 32, 50), 6: (7, 35, 85), 7: (7, 38, 118), 8: (7, 36, 112), 9: (7, 38, 118)},
    "arm_r": {4: (36, 31, -10), 5: (39, 32, -50), 6: (41, 35, -85), 7: (41, 37, -112), 8: (41, 36, -106), 9: (41, 37, -112)},
    "shield": {4: (11, 34, 0), 5: (9, 36, -8), 6: (8, 39, -20), 7: (8, 39, -12), 8: (8, 39, -16)},
}
# The skull, and how far its helmet is from it: up and down again as it lands, and then askew.
SKULL = {4: (1, -1, 5), 5: (1, 0, 8), 6: (0, 5, 4), 7: (-2, 11, -4), 8: (-3, 16, 0), 9: (-4, 12, -4), 10: (-4, 15, -13), 11: (-4, 15, -5), 12: (-4, 15, -9)}
# A sword: its middle, and how far it points down from level. Your strike leaves it low on the left (attack.py), and a skeleton
# that never got to strike holds it high on the right: from both it comes to the middle, point down, by frame 5.
SWORD = {4: (36, 33, 22), 5: (26, 36, 68), 6: (33, 39, 30)}
HELM = {4: (0, 0, 0), 5: (0, -1, 0), 6: (0, -2, 0), 7: (0, -2, 0), 8: (0, 1, 0), 9: (0, -3, 3), 10: (0, 0, 0), 11: (-1, 1, -6), 12: (-1, 1, -5)}


def between(path, frame):
    """Where a path is at a frame: straight from one of its points to the next, and still after the last."""
    known = sorted(path)
    if frame >= known[-1]:
        return path[known[-1]]
    a = max(k for k in known if k <= frame)
    b = min(k for k in known if k > frame)
    t = (frame - a) / (b - a)
    return tuple(p + (q - p) * t for p, q in zip(path[a], path[b]))


def middle(piece):
    p = trimmed(piece)
    return p.x + (p.a.shape[1] - 1) / 2, p.y + (p.a.shape[0] - 1) / 2


def placed(piece, place):
    """The piece turned about its middle, and that middle brought to a place. Nothing sinks into the ground (row 45)."""
    x, y, degrees = place
    cx, cy = middle(piece)
    p = trimmed(turned(piece, degrees, (round(cx), round(cy))))
    cx, cy = middle(p)
    p = p.moved(round(x - cx), round(y - cy))
    return p.moved(0, -max(0, p.y + p.a.shape[0] - 46))


def arm(kit, right):
    """An arm off its shoulder, hand and all."""
    c, (upper, fore) = Canvas(), kit.sleeve
    a, h = ((31, 26), (34, 33)) if right else ((16, 26), (15, 33))
    e = bones.elbow(a, h, 4.5, 5, -1 if right else 1)
    c.lay(bones.limb(a, e, upper, kit.thick)).lay(bones.limb(e, h, fore, kit.thick)).lay(kit.hands[right])
    return c.art()


def rags(kit):
    """The cloak on the floor: a low heap of folds."""
    light, mid, dark, deep = kit.cape["tones"]
    tall = (1, 2, 3, 3, 4, 4, 3, 4, 5, 5, 4, 3, 3, 4, 5, 5, 5, 4, 4, 5, 5, 4, 3, 4, 5, 4, 4, 3, 3, 4, 4, 3, 2, 2, 1)
    a = np.zeros((6, len(tall)), np.uint8)
    for x, h in enumerate(tall):
        for j in range(h):
            k = light if j == h - 1 and x < 18 else mid if j == h - 1 or (x < 20 and j) else dark
            a[5 - j, x] = AT[deep if (x * 3 + j) % 11 == 0 else k]
    return Art(a, 6, 40)


def weapon(kit, kind, frame):
    """What it held: a spear slides down behind it, a sword drops on its point
    and topples over to the right, and the tyrant's comes down before him."""
    rest = REST[kind]
    if kind == "spear":                              # it slides away under its own weight and comes to lean on the heap
        foot, turn = {4: (35, 6), 5: (31, 19), 6: (23, 36), 7: (15, 50), 8: (11, 57), 9: (10, 53)}.get(frame, (10, 56))
        return turned(kit.weapon(rest)[0], turn, (36, 45)).moved(foot - 36, 0)
    if kind == "greatsword":
        piece = kit.weapon(rest)[0]
        turn = {4: -8, 5: -30, 6: -62}.get(frame)
        if turn is None:
            return kit.weapon(rest.but(point="w", at=(36, 43 - (frame == 8))))[0]
        x, y, _ = between({4: (35, 26, 0), 5: (30, 31, 0), 6: (25, 38, 0)}, frame)
        return placed(piece, (x, y, turn))
    piece = kit.weapon(rest.but(point="e"))[0]
    if frame in SWORD:
        return placed(piece, SWORD[frame])
    return piece.moved(46 - piece.x - piece.a.shape[1], 46 - piece.y - piece.a.shape[0] - (frame == 8))


def dust(c, frame):
    """Knocked up on both sides as the skull lands."""
    for x, y, k in {8: ((4, 41, "L"), (5, 40, "l"), (3, 42, "l"), (43, 41, "l"), (42, 40, "L"), (44, 42, "q")),
                    9: ((2, 39, "l"), (4, 38, "L"), (44, 39, "l"), (42, 37, "q"))}.get(frame, ()):
        c.under(art(x - 1, y, k * 3)).under(art(x, y - 1, k)).under(art(x, y + 1, k))


def heap(kit, kind, frame):
    c = Canvas()
    held = weapon(kit, kind, frame)
    aside = min(kit.heap, max(0, frame - 4))         # the weapon stays where it is, for it reaches the other edge
    if kind == "spear":
        c.lay(held, -aside)
    if kit.behind:
        for piece in kit.behind(Pose()):
            c.lay(placed(piece, between(PATHS["fan"], frame)))
    if kit.cape:
        if frame < 7:
            k, gone = kit.cape, frame - 3
            low = dict(k, top={4: 27, 5: 32, 6: 38}[frame], hem=min(45, k["hem"] + 3 * gone), left=(k["left"][0] - gone, max(4, k["left"][1] - gone)),
                       right=(k["right"][0] + gone, min(43, k["right"][1] + gone)))
            c.lay(cloth(low, Pose()))
        else:
            c.lay(rags(kit))
    c.lay(placed(kit.legs[1], between(PATHS["leg_r"], frame)), shade=kit.far)
    c.lay(placed(kit.legs[0], between(PATHS["leg_l"], frame)), cast=OVER)
    for piece in (kit.hips, kit.skirt):
        if piece:
            c.lay(placed(piece, between(PATHS["skirt"], frame)), cast=OVER)
    c.lay(placed(arm(kit, True), between(PATHS["arm_r"], frame)), cast=OVER)
    trunk = Canvas().lay(bones.RIBS)
    if kit.strap:
        trunk.lay(kit.strap, rim="")
    for piece in (kit.chest, kit.belt):
        if piece:
            trunk.lay(piece)
    c.lay(placed(trunk.art(), between(PATHS["chest"], frame)), cast=OVER)
    for name, piece in zip(("plate_l", "plate_r"), kit.shoulders if len(kit.shoulders) == 2 else (None, *kit.shoulders)):
        if piece:
            c.lay(placed(piece, between(PATHS[name], frame)), cast=OVER)
    if kit.collar:
        c.lay(placed(kit.collar, between(PATHS["collar"], frame)), cast=OVER)
    c.lay(placed(arm(kit, False), between(PATHS["arm_l"], frame)), cast=OVER)
    if kit.shield:
        c.lay(placed(kit.shield, between(PATHS["shield"], frame)), cast=OVER)
    if kind not in ("spear", "greatsword"):
        c.lay(held, -aside, cast=OVER)
    dust(c, frame)
    x, y, turn = between(SKULL, frame)
    head(c, kit, Pose(look="dead", jaw="gape" if frame < 8 or frame == 9 else "", tilt=turn), round(x), round(y), between(HELM, frame), cast=((0, 1), (1, 1), (1, 2)))
    if kind == "greatsword":
        c.lay(held, cast=((0, 1),))
    c.a = np.roll(c.a, aside, 1)
    return c.ink().picture()


def shock(kind):
    return REST[kind].but(head=(3, -1), body=(1, -1), tilt=8, look="dead", jaw="gape", wind=(1, 2, 2, 1), lee=(0, 0, 0, 0), sway=-1)


def frames(kit, kind):
    rest = REST[kind]
    white = struck(draw(kit, rest.but(look="dead")).picture())
    out = [white, draw(kit, shock(kind)).picture(), draw(kit, rest.but(head=(-2, 1), body=(-1, 1), hips=(0, 1), knee=1, tilt=-6, look="dead", wind=(0, 0, 1, 1), lee=(0, 1, 1, 0), sway=1)).picture(),
           draw(kit, rest.but(head=(1, 1), body=(0, 2), lh=(15, 35), tilt=4, look="dead", jaw="gape", hips=(0, 2), knee=1)).picture()]
    return out + [heap(kit, kind, f) for f in range(4, LAST + 1)]


def short(kit, kind, long):
    """The short death. It has no time for a frame of letting go, so a sword has slipped from the hand by its second."""
    out = [long[f] for f in SHORT]
    if kind not in ("spear", "greatsword"):
        out[1] = draw(kit, shock(kind).but(point="gone"), (weapon(kit, kind, 4), OVER)).picture()
    return out
