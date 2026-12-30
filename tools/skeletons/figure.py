"""One skeleton in one pose. A Pose says where the parts of the body are; a kit (kits.py) says what each part wears. Both
are drawn from the back to the front, every part with its line and its shadow on what lies behind it, so an armour that is
worn on a part goes where that part goes in every frame."""
import math
from dataclasses import dataclass, field, replace

import numpy as np

import bones
from rig import AT, Art, Canvas, N, turned

UNDER_HEAD = ((0, 1), (0, 2), (1, 2), (1, 1))        # the shadow of the skull on the collar and the chest
OVER = ((1, 1), (0, 1))                              # of a plate or a limb on what is beneath it


@dataclass
class Pose:
    head: tuple = (0, 0)
    body: tuple = (0, 0)                             # chest, shoulders and collar
    hips: tuple = (0, 0)
    knee: int = 0                                    # how far the knees go out
    lh: tuple = (15, 33)                             # the hands, where they are in the picture
    rh: tuple = (34, 33)
    le: int = 1                                      # which way each elbow bends
    re: int = -1
    point: str = ""                                  # where the weapon points: see arms.py; "" is the kind's own rest
    at: tuple = None                                 # the middle of the weapon's grip, if that is not the right hand
    lean: int = 0                                    # the weapon's far end leans out by this many columns
    lift: int = 0                                    # the weapon higher than the hand would have it
    over: bool = False                               # the weapon and its arm pass before the head
    look: str = "calm"
    jaw: str = ""
    tilt: int = 0                                    # degrees, the head put on one side
    wide: bool = False                               # the ribs open
    wind: tuple = (0, 0, 0, 0)                       # the cloak's sides move out by these, in four bands from shoulder to hem
    lee: tuple = (0, 0, 0, 0)                        # the same for its right side
    sway: int = 0                                    # what is soft on the helmet trails by this many columns
    hot: bool = False                                # the blade is white with speed
    extra: dict = field(default_factory=dict)

    def but(self, **changes):
        return replace(self, **changes)


def cloth(k, pose):
    """The cloak behind the body: lit along its left edge, folded, dark where the body shades it, its hem in rags. The
    shoulders carry its top along, and the hem stays where it is."""
    hem, (light, mid, dark, deep) = k["hem"], k["tones"]
    dx, dy = pose.body
    top, a = k["top"] + dy, np.zeros((N + 24, N + 48), np.uint8)
    for y in range(top, hem + 1):
        t = (y - top) / (hem - top)
        band, out = min(3, int(t * 4)), t ** k.get("curve", .8)
        x0 = round(k["left"][0] + (k["left"][1] - k["left"][0]) * out + dx * (1 - t)) - pose.wind[band]
        x1 = round(k["right"][0] + (k["right"][1] - k["right"][0]) * out + dx * (1 - t)) + pose.lee[band]
        for x in range(x0, x1 + 1):
            u, v = x - x0, x1 - x
            if y > hem - k["rags"][(u if x < 24 else v) % len(k["rags"])]:
                continue
            tone = light if u == 0 else dark if u in (4, 8) or v in (0, 1, 4, 8) else mid
            if 17 <= x <= 30 and y < hem - 1:
                tone = deep
            elif "trim" in k and y == hem - k["rags"][(u if x < 24 else v) % len(k["rags"])]:
                tone = k["trim"][x > 23]
            if 0 <= y + 4 < a.shape[0] and 0 <= x + 24 < a.shape[1]:
                a[y + 4, x + 24] = AT[tone]
    return Art(a, -24, -4)


NECK = (23.5, 21)                                    # the head turns about the top of the neck


def turning(x, y, degrees):
    """How far a point of the head moves as the head turns."""
    t = math.radians(degrees)
    x, y = x - NECK[0], y - NECK[1]
    return round(x * math.cos(t) - y * math.sin(t) - x), round(x * math.sin(t) + y * math.cos(t) - y)


def head(c, kit, pose, dx, dy, helm=(0, 0, 0), cast=()):
    """Skull, face and helmet, dx and dy from where they are at rest and put on one side by pose.tilt. The eyes keep their
    shape however it leans. helm: where the helmet is on the skull, if not where it belongs: columns, rows and degrees."""
    hx, hy, askew = round(helm[0]), round(helm[1]), helm[2]
    if kit.muzzled:
        hy = max(0, hy)                              # it holds the chin, so it cannot hop off the skull
    for piece in kit.behind_head(pose) if kit.behind_head else ():
        c.lay(turned(piece, pose.tilt + askew, NECK), dx + hx, dy + hy, cast=cast)
    jaw = "" if kit.muzzled and pose.jaw == "gape" else pose.jaw
    c.lay(turned(bones.JAWS[jaw], pose.tilt, NECK), dx, dy, cast=cast)
    for x, eye in zip((19.5, 27.5), bones.eyes(kit.rank, pose.look)):
        ex, ey = turning(x, 15, pose.tilt)
        c.lay(eye, dx + ex, dy + ey, rim="")
    for piece in kit.helm(pose):
        c.lay(turned(piece, pose.tilt + askew, NECK), dx + hx, dy + hy, cast=((0, 1),))


def draw(kit, pose, dropped=None):
    """The whole figure. dropped: a weapon that has left the hand, and its shadow."""
    c = Canvas()
    bx, by = pose.body
    hx, hy = pose.hips
    if kit.behind:
        for piece in kit.behind(pose):
            c.lay(piece, bx, by)
    if kit.cape:
        c.lay(cloth(kit.cape, pose))
    left, right = kit.legs
    c.lay(bones.leg(bones.toe(right) if pose.extra.get("toe") else right, hy, pose.knee, True), hx, 0, shade=kit.far)
    c.lay(bones.leg(left, hy, pose.knee), hx, 0)
    c.lay(kit.hips, hx, hy, cast=((0, 1),))
    if kit.skirt:
        gown = kit.skirt.y + kit.skirt.a.shape[0] > 44     # it stands on the ground, so it only gives at the waist
        c.lay(bones.lowered(kit.skirt, hy) if gown else kit.skirt, hx, 0 if gown else hy, cast=((0, 1), (0, 2)))
    c.lay(bones.RIBS_WIDE if pose.wide else bones.RIBS, bx, by)
    if kit.chest:
        c.lay(kit.chest, bx, by, cast=OVER)
    if kit.strap:
        c.lay(kit.strap, bx, by, rim="")
    if kit.belt:
        c.lay(kit.belt, hx, hy, cast=((0, 1),))
    # the arms hang from the shoulders, under the plates that cover those
    upper, fore = kit.sleeve
    ls, rs = (16 + bx, 26 + by), (31 + bx, 26 + by)
    c.lay(bones.limb(ls, bones.elbow(ls, pose.lh, 4.5, 5, pose.le), upper, kit.thick), cast=OVER)
    c.lay(bones.limb(bones.elbow(ls, pose.lh, 4.5, 5, pose.le), pose.lh, fore, kit.thick), cast=OVER)
    hand_l = kit.hands[0].moved(pose.lh[0] - 15, pose.lh[1] - 33)
    c.lay(hand_l, cast=OVER)
    if kit.shield and pose.extra.get("shield", True):
        c.lay(kit.shield.moved(pose.lh[0] - 15, pose.lh[1] - 33), cast=((1, 1), (1, 2), (0, 1), (2, 1)))
    elbow = bones.elbow(rs, pose.rh, 4.5, 5, pose.re)

    def arm():
        c.lay(bones.limb(rs, elbow, upper, kit.thick), cast=OVER)
        c.lay(bones.limb(elbow, pose.rh, fore, kit.thick), cast=OVER)

    def weapon():
        for piece in kit.weapon(pose):
            c.lay(piece.recoloured("S*s*dS") if pose.hot else piece, cast=OVER)
        if pose.extra.get("both"):                   # the left hand is on the grip too
            c.lay(hand_l, cast=((0, 1),))
        c.lay(kit.hands[1].moved(round(pose.rh[0]) - 34, round(pose.rh[1]) - 33), cast=((0, 1),))
    if not pose.over:
        arm()
    worn = (*kit.shoulders, kit.collar) if kit.mantled else (kit.collar, *kit.shoulders)
    for plate in worn:
        c.lay(plate, bx, by, cast=OVER)
    if pose.over:
        c.lay(bones.limb(rs, elbow, upper, kit.thick), cast=OVER)
        for plate in kit.shoulders[1:]:
            c.lay(plate, bx, by, cast=OVER)
    head(c, kit, pose, *pose.head, cast=UNDER_HEAD)
    if pose.over:
        c.lay(bones.limb(elbow, pose.rh, fore, kit.thick), cast=OVER)
    weapon()
    if dropped:
        c.lay(dropped[0], cast=dropped[1])
    return c.ink()
