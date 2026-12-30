"""What each rank wears and carries. Thirteen skeletons in four groups, and every group is one figure that grows: the rank above
wears all that the one below it wears, and one thing more.

    2-5   grunts       a crimson hood, bare bones, a blade in one hand
    6-9   soldiers     the hood is steel, and so in time are the shoulders
    10-K  commanders   blued steel and gold, a long cape, a spear; a gold band on the brow, and on K its first points
    A     the tyrant   the grunt's crimson hood again, under a crown

What holds the four together: one slim body whose ribs always show, one hood close round one big skull, one crimson cloth, and
the steel and gold of the player's own weapons. Nothing may hide the ribs, the hips or the bare legs, stand further than three
pixels off the skull (the crown but), or make a shoulder wider than the cloak.

Every piece is drawn where it sits on the figure at rest, in the sheet's own columns and rows."""
from dataclasses import dataclass

import numpy as np

import arms
import bones
from rig import AT, Art, art, turned

BONE = "Wbg"                                          # light, colour and shade of a bare arm (bones.limb)


def always(*pieces):
    return lambda pose: pieces


@dataclass
class Kit:
    """One rank's things. helm, behind_head, behind (all three: a function of the pose) and weapon give lists of pieces; the rest
    are pieces. sleeve: the tones of the upper arm and the forearm. far: how much darker the leg further from the light is."""
    rank: int
    helm: object
    behind_head: object = None
    behind: object = None
    cape: dict = None
    legs: tuple = (bones.LEG_L, bones.LEG_R)
    far: int = 0
    hips: Art = bones.HIPS
    skirt: Art = None
    chest: Art = None
    belt: Art = None
    strap: Art = None                                # over bare ribs, which show on both sides of it
    muzzled: bool = False                            # what it wears covers the chin: a jaw that drops would hang loose under it
    heap: int = 0                                    # its heap lies this many columns further right
    sleeve: tuple = (BONE, BONE)
    thick: float = 3
    hands: tuple = (bones.HAND_L, bones.HAND_R)
    shield: Art = None
    collar: Art = None
    shoulders: tuple = ()
    mantled: bool = False                            # the collar lies over the shoulder plates
    weapon: object = always()


def over(*pieces):
    """Pieces laid on each other without a line between them, as one."""
    x0, y0 = min(p.x for p in pieces), min(p.y for p in pieces)
    x1, y1 = max(p.x + p.a.shape[1] for p in pieces), max(p.y + p.a.shape[0] for p in pieces)
    a = np.zeros((y1 - y0, x1 - x0), np.uint8)
    for p in pieces:
        part = a[p.y - y0:p.y - y0 + p.a.shape[0], p.x - x0:p.x - x0 + p.a.shape[1]]
        part[p.a > 0] = p.a[p.a > 0]
    return Art(a, x0, y0)


# ---- the hood: one shape for all thirteen ----

HOOD = art(13, 3, """
    ..........Rr..........
    .........Rrrr.........
    .......RRrrrrrr.......
    .....RRErrrrrrrrr.....
    ....RErrr....rrrrr....
    ...REr..........rrr...
    ..REr............rrc..
    .REr..............rrc.
    .Rr................rc.
    .Rr................rc.
    .Rr................rc.
    RRr................rrc
    Rrr................rcc
    .Rr................rc.
    .Rr................rc.
    .Rrr..............rrc.
    ..Rrr............rrcc.
    ...Rrr..........rrcc..
    ....Rrc........rrc....
    """)
COWL = art(14, 3, """
    .........Ss.........
    ........Ssss........
    ......Ssssssd.......
    ....SS*sssssddd.....
    ...S*sss....dddd....
    ..S*s..........dd...
    .S*s............dV..
    S*s..............dV.
    Ss................V.
    Ss................V.
    Ss................V.
    ss................V.
    ss................V.
    ss................V.
    sd................V.
    ssd..............dV.
    .ssd............ddV.
    ..sdd..........ddV..
    ...ddV........dVV...
    """)                                              # the same in steel, close to the skull, light only where it faces the light
BLUED = "SA*asBdDVD"


def soft(piece, tip=3):
    """A cloth hood: its tip, the first rows, trails the head by pose.sway columns, the topmost the furthest."""
    def worn(pose):
        a = np.pad(piece.a, ((0, 0), (2, 2)))
        for j in range(tip):
            a[j] = np.roll(a[j], round(pose.sway * (1 if j < 2 else .5) + .01 * pose.sway))
        return [Art(a, piece.x - 2, piece.y)]
    return worn


# ---- what is worn on its brow ----

BAND = art(17, 7, """
    ...yYyyyyyGG...
    .yYy.......GGk.
    yY...........Gk
    """.replace("yYy...", "yYy..."))
STUD = art(22, 6, """
    .yG.
    yOEk
    .Gk.
    """)
TIARA = art(18, 3, """
    .....Yy.....
    .Y...Yy...G.
    .Yy.YOEG.yG.
    YYyyyyyyyGGk
    y..........k
    """)
CROWN = art(15, 2, """
    .Y......YG......G.
    .Yy....YYyG....yG.
    .YWy..YYyyyG..yyG.
    .YYyyyyyOEyyyyyGG.
    .YyEyyyyErryyyEGk.
    .yyyyyyyyyyyyyGGk.
    .GGkkkkkkkkkkkkkk.
    """)

# ---- shoulders and throat ----

SCARF = art(17, 22, """
    .Rrrrrrrrrrrc.
    RRrrrrrrrrrrcc
    .rrcccccccccc.
    """)
TORN = art(15, 22, """
    ...Rrrrrrrrrrrc...
    ..RRrrrrrrrrrrcc..
    .RRrccccccccccrcc.
    .Rrc.c..cc..c.rrc.
    .rc............c..
    """)
DRAPE = (art(12, 23, """
    ...RR.
    ..RRrr
    ..Rrrc
    .RRrrc
    .Rrrc.
    .Rrc..
    ..c...
    """), art(31, 23, """
    Rr..
    rrc.
    .rc.
    """))
CLASP = art(22, 23, """
    yYG
    yEk
    .G.
    """)
PLATES = (art(13, 23, """
    .SSss..
    S*Sssd.
    SSsssdd
    ddddVV.
    """), art(28, 23, """
    ..Sssd.
    .SSssdd
    SSsssdV
    .dddVV.
    """))
GILT = "dyVG"

# ---- belts ----

ROPE = art(18, 34, """
    tTtTtTtTtTtT
    .u.u.uTu.u..
    ......tu....
    ......t.....
    """)
BELT = art(18, 34, """
    tTTTTyGTTTTu
    .uuuuGkuuuu.
    """)
CLOTH = art(21, 36, """
    RrrrrC
    RrrrrC
    RrrrrC
    .Rrrc.
    .RrrC.
    ..Rc..
    """.replace("C", "c"))
STRAP = art(18, 26, """
    .......tTu..
    ......tTu...
    .....tTu....
    ....tTu.....
    ...tTu......
    ..tTu.......
    .tTu........
    tTu.........
    """)

# ---- weapons ----


def nicked(i, n, body, tip):
    return tip[i - (n - len(tip))] if i >= n - len(tip) else body


POINT = ["Ss", "*"]
SMALL = {(-1, -2): 0, (0, -1): 0, (-1, -1): 0, (0, 0): 1, (1, 0): 1, (2, 1): 2, (1, 1): 2}          # the guards, as places in three tones
CROSS = {(-2, -3): 0, (-2, -2): 0, (-1, -2): 0, (-1, -1): 0, (0, -1): 1, (0, 0): 1, (1, 0): 1, (1, 1): 1, (2, 1): 2, (2, 2): 2, (3, 2): 2}


def blade(n, body, tip, guard, tones, grip):
    return arms.slanted(n, lambda i: nicked(i, n, body, tip), {p: tones[t] for p, t in guard.items()}, grip)


SHARD = arms.slanted(7, lambda i: nicked(i, 7, "Ssd" if i != 3 else ".sd", POINT), {(0, -1): "u", (0, 0): "T", (1, 0): "u"}, "gWb")
KNIFE = blade(8, "Ssd", POINT, SMALL, "dVv", "tTu")
SHORT = blade(10, "Ssd", POINT, SMALL, "dVv", "tTu")
BRASS = blade(10, "Ssd", POINT, CROSS, "yGk", "GTtT")
ARMING = blade(10, "Ssd", POINT, CROSS, "ddV", "srRr")
KNIGHTLY = blade(10, "a*AB", ["aAB", "aA", "*"], CROSS, "YyG", "YrRr")
SHARD_E = arms.level(6, "Ssd", ["Ss.", "*.."], ("u", "T", "u"), "Wb")
KNIFE_E = arms.level(7, "Ssd", ["Ss.", "*.."], ("s", "d", "V"), "tT")
SHORT_E = arms.level(12, "Ssd", ["Ssd", ".*."], ("s", "d", "V"), "tT")
BRASS_E = arms.level(12, "Ssd", ["Ssd", ".*."], ("Y.", "yG", "G.", "k."), "GtT")
ARMING_E = arms.level(12, "Ssd", ["Ssd", ".*."], ("S.", "sd", "d.", "V."), "srR")
KNIGHTLY_E = arms.level(12, "aAB", ["aAB", ".*."], ("Y.", "yG", "G.", "k."), "YrR")


def sword(ne, e):
    """A one-handed blade: up and to the right at rest, down to the left at the end of its cut, level on its way back."""
    ways = {"": ne.art(), "sw": ne.across().art(), "e": e.art()}
    return lambda pose: [ways[pose.point].moved(*arms.grip(pose))] if pose.point in ways else []


LEAF = """
    ...a...
    ..aA...
    ..aAB..
    .aaAB..
    .aaAB..
    aaaABD.
    aaaABD.
    aaaABD.
    .aaAB..
    .aaAB..
    ..aB...
"""
PIKE = arms.pole(LEAF + """
    ..yG...
    .yYGk..
    ..yG...
    """, 2)
RIBBON = arms.pole(LEAF + """
    ..yG...
    .yYGk..
    ..RrR..
    .ERrrr.
    .R..rR.
    ....r..
    """, 2)
WINGED = arms.pole("""
    ....a....
    ...aA....
    ...aAB...
    ..aaAB...
    ..aaAB...
    .aaaABD..
    .aaaABD..
    .aaaABD..
    ..aaAB...
    Y.aaAB..G
    Yy.aB..yG
    .YyyGGyG.
    ...yEk...
    ...yG....
    ..ERrr...
    ..R.rrR..
    ...r..r..
    """, 3)


def spear(p):
    """Beside him on the ground at rest; levelled at you in a thrust, the rest of its shaft behind his hands."""
    up = p.art()
    right = p.across().mirrored().art()

    def at(pose):
        dx, dy = arms.grip(pose)
        if pose.point == "e":
            return [cut(right.moved(dx + pose.extra["slide"], dy), pose.extra["from"])]
        if pose.point == "ne":
            return [cut(turned(up, 45, arms.HAND).moved(dx - pose.extra["slide"], dy + pose.extra["slide"]), pose.extra["from"])]
        piece = up.moved(dx, dy)
        if pose.lean:
            piece = leaning(piece, pose.lean, 30)
        return [piece]
    return at


def cut(piece, x):
    """Only what is right of column x."""
    a = piece.a.copy()
    a[:, :max(0, x - piece.x)] = 0
    return Art(a, piece.x, piece.y)


def leaning(piece, n, row):
    """Its upper part, above a row, n columns to the right."""
    a = np.zeros((piece.a.shape[0], piece.a.shape[1] + abs(n)), np.uint8)
    for j, line in enumerate(piece.a):
        off = n if piece.y + j < row else 0
        a[j, max(0, off):max(0, off) + len(line)] = line
    return Art(a, piece.x, piece.y)


TYRANT_SWORD = arms.great("""
    ..a..
    .aA..
    .aAB.
""" + "    .aAB.\n" * 23, """
    YyYyG
    GyOEk
    .rRc.
    .cRc.
    .rRc.
    .yYG.
    .GEk.
    """, 2)
TYRANT_SWORD.p.update({(-4, -4): "Y", (-3, -4): "Y", (3, -4): "G", (4, -4): "G", (-4, -5): "Y", (4, -5): "k", (-3, -3): "G", (3, -3): "k"})


def greatsword(p):
    """Upright at his side; over his shoulder before the sweep; level to the right, and to the left when it is done."""
    ways = {"": p.art(), "e": p.across().mirrored().art(), "w": p.across().art(), "nne": turned(p.art(), 22, arms.HAND)}
    return lambda pose: [ways[pose.point].moved(*arms.grip(pose))] if pose.point in ways else []


# ---- the ranks ----

CLOAK = {"top": 23, "hem": 37, "left": (13, 11), "right": (34, 35), "tones": "Rrc%", "rags": (0, 0, 1, 2, 1, 0, 0, 1)}
CAPE = dict(CLOAK, hem=41, left=(13, 9), right=(34, 37))
STEELED, DARK = COWL, COWL.recoloured(BLUED)
SILVER = PLATES
GOLDED = tuple(p.recoloured(GILT) for p in PLATES)
BLUE = tuple(p.recoloured("SasAdBVD*a") for p in PLATES)
REGAL = tuple(p.recoloured("SasAdyVG") for p in PLATES)
CLASPED = over(SCARF, CLASP)

KITS = {
    2: Kit(2, soft(HOOD), collar=TORN, weapon=sword(SHARD, SHARD_E)),
    3: Kit(3, soft(HOOD), cape=CLOAK, collar=SCARF, shoulders=DRAPE, belt=ROPE, weapon=sword(KNIFE, KNIFE_E)),
    4: Kit(4, soft(HOOD), cape=CLOAK, collar=SCARF, shoulders=DRAPE, belt=BELT, skirt=CLOTH, weapon=sword(SHORT, SHORT_E)),
    5: Kit(5, soft(HOOD), cape=CLOAK, collar=CLASPED, shoulders=DRAPE, belt=BELT, skirt=CLOTH, strap=STRAP, weapon=sword(BRASS, BRASS_E)),
    6: Kit(6, always(STEELED), cape=CLOAK, collar=SCARF, shoulders=DRAPE, belt=BELT, weapon=sword(ARMING, ARMING_E)),
    7: Kit(7, always(STEELED), cape=CLOAK, collar=SCARF, shoulders=(DRAPE[0], SILVER[1]), belt=BELT, weapon=sword(ARMING, ARMING_E)),
    8: Kit(8, always(STEELED), cape=CLOAK, collar=SCARF, shoulders=SILVER, belt=BELT, skirt=CLOTH, weapon=sword(ARMING, ARMING_E)),
    9: Kit(9, always(STEELED, BAND), cape=CLOAK, collar=CLASPED, shoulders=GOLDED, belt=BELT, skirt=CLOTH, weapon=sword(KNIGHTLY, KNIGHTLY_E)),
    10: Kit(10, always(DARK), cape=CAPE, collar=SCARF, shoulders=BLUE, belt=BELT, weapon=spear(PIKE)),
    11: Kit(11, always(DARK, BAND), cape=CAPE, collar=CLASPED, shoulders=REGAL, belt=BELT, weapon=spear(RIBBON)),
    12: Kit(12, always(DARK, over(BAND, STUD)), cape=dict(CAPE, hem=42, tones="ERrc"), collar=CLASPED, shoulders=REGAL, belt=BELT, skirt=CLOTH, weapon=spear(RIBBON)),
    13: Kit(13, always(DARK, TIARA), cape=dict(CAPE, hem=43, left=(13, 7), right=(34, 40), tones="ERrc", trim="yG"), collar=CLASPED, shoulders=REGAL, belt=BELT, skirt=CLOTH, weapon=spear(WINGED)),
    14: Kit(14, always(HOOD, CROWN), cape=dict(CAPE, hem=44, left=(12, 5), right=(35, 42), tones="ERrc", trim="yG"), collar=CLASPED, shoulders=REGAL, belt=BELT, skirt=CLOTH, weapon=greatsword(TYRANT_SWORD)),
}
