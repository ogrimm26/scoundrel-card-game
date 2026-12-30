"""The attacks: which pose each frame of an attack sheet is. The effects of a blow (tools/fx/strikes.py) and its timing
(src/fight.js) are made for these frames, so where the head, the hands and the weapon are in each of them is fixed."""
import numpy as np

from figure import Pose, draw
from rig import AT, Art, struck

REST = {"dagger": Pose(), "sword": Pose(rh=(33, 34)), "soldier": Pose(rh=(33, 34)), "spear": Pose(rh=(36, 33)), "greatsword": Pose(rh=(37, 33))}


def cut(kind):
    """Dagger and swords. He gathers himself, comes up tall and leans away from you with the blade behind his shoulder, falls
    into the cut with all his weight, hangs there, and straightens a little too far before he stands again."""
    rest = REST[kind]
    up, high, low = ((36, 19), (35, 18), (20, 34)) if kind == "dagger" else ((34, 21), (34, 19), (21, 33))   # a sword's hand, so that its point keeps inside the cell
    return [
        rest,
        rest.but(head=(1, 2), body=(1, 2), hips=(0, 2), knee=1, tilt=4, lh=(16, 35), rh=up, re=1, over=True, look="angry", wind=(0, 0, 0, 1), lee=(0, 0, 1, 1), sway=1),
        rest.but(head=(3, -1), body=(2, -1), hips=(1, -1), tilt=8, lh=(18, 31), rh=high, re=1, over=True, look="anger", wind=(1, 2, 2, 1), lee=(0, 0, 0, -1), sway=-1),
        rest.but(head=(-4, 4), body=(-2, 4), hips=(-1, 2), knee=1, tilt=-9, lh=(10, 28), rh=(25, 30), point="sw", hot=True, look="angry", wind=(-1, -1, 0, 0), lee=(2, 3, 4, 4), sway=2),
        rest.but(head=(-3, 4), body=(-2, 4), hips=(-1, 2), knee=1, tilt=-7, lh=(10, 27), rh=low, point="sw", look="angry", wind=(0, 1, 1, 0), lee=(1, 2, 3, 4), sway=1),
        rest.but(head=(-1, 2), body=(0, 2), hips=(0, 1), knee=1, tilt=-3, lh=(14, 34), rh=(28, 34), point="e", look="half", wind=(0, 1, 2, 1), lee=(0, 0, 1, 2), sway=-1),
        rest.but(head=(1, -1), body=(0, -1), tilt=2, lh=(15, 32), look="calm", wind=(0, 0, 1, 1), sway=-1),
        rest,
    ]


def thrust():
    """The spears: levelled, drawn back with the whole body behind them, driven home to the right, and stood on the ground again."""
    rest = REST["spear"]
    low = {"point": "e", "le": 1, "re": -1}
    tilted = rest.but(head=(0, -1), body=(0, -1), tilt=-3, lh=(23, 35), rh=(30, 28), point="ne", look="angry", wind=(0, 1, 1, 0), lee=(0, 1, 1, 0), extra={"both": True, "slide": 9, "from": 22})
    back = rest.but(head=(-4, 2), body=(-3, 2), hips=(-1, 2), knee=1, tilt=-7, lh=(14, 35), rh=(22, 34), look="anger", wind=(0, 0, 0, -1), lee=(1, 2, 3, 3),
                    extra={"both": True, "slide": -19, "from": 11}, **low)
    out = rest.but(head=(1, 2), body=(1, 2), hips=(1, 2), knee=1, tilt=2, lh=(23, 35), rh=(31, 34), look="angry", wind=(0, 1, 2, 2), extra={"both": True, "slide": -20, "from": 20}, **low)
    home = out.but(head=(5, 2), body=(3, 2), hips=(2, 2), tilt=8, wind=(1, 2, 4, 5), lee=(-1, -1, -1, 0), hot=True, extra={"both": True, "slide": -16, "from": 20})
    return [rest, tilted, back, out, home, home.but(hot=False, head=(4, 2), tilt=6, wind=(1, 2, 3, 5)), back.but(head=(-1, 1), body=(-1, 1), hips=(0, 1), tilt=-2, lh=(17, 35), rh=(25, 34), look="angry",
            extra={"both": True, "slide": -18, "from": 14}), tilted.but(look="calm"), rest.but(head=(0, -1), body=(0, -1), lift=1, rh=(36, 32), wind=(0, 0, 1, 1)), rest]


def sweep():
    """The tyrant: over the shoulder, out to the right with both hands and his weight on that side, all the way round so that
    the blade drags him after it, and up before his face."""
    rest = REST["greatsword"]
    aim = rest.but(head=(0, 1), body=(0, 1), rh=(32, 35), point="nne", look="angry", wind=(0, 1, 1, 0), lee=(0, 1, 1, 0))
    drawn = rest.but(head=(2, 1), body=(1, 1), hips=(0, 1), knee=1, tilt=4, lh=(25, 31), rh=(29, 31), le=-1, re=1, point="e", look="angry", wind=(0, 1, 2, 2), lee=(0, 1, 1, 0), extra={"both": True})
    deep = drawn.but(head=(3, 3), body=(2, 3), hips=(1, 2), tilt=7, look="anger", wind=(1, 2, 3, 3), lee=(0, 0, 1, 1))
    round_ = rest.but(head=(0, 3), body=(0, 3), hips=(0, 3), knee=1, lh=(22, 36), rh=(27, 36), point="gone", look="flare", wind=(1, 2, 3, 2), lee=(1, 2, 3, 2), extra={"both": True, "arc": 0})
    over = rest.but(head=(-4, 3), body=(-2, 3), hips=(-1, 3), knee=1, tilt=-7, lh=(15, 31), rh=(19, 31), at=(15, 31), le=1, re=1, point="w", hot=True, look="flare",
                    wind=(-1, 0, 0, 1), lee=(2, 3, 4, 3), extra={"both": True, "arc": 1})
    done = over.but(head=(-3, 3), body=(-2, 3), hips=(-1, 2), tilt=-6, hot=False, look="anger", wind=(0, 1, 1, 1), lee=(1, 3, 4, 4), extra={"both": True})
    after = done.but(head=(-2, 2), body=(-1, 2), tilt=-4, look="angry", wind=(0, 1, 2, 3), lee=(0, 1, 2, 3))
    before = rest.but(lh=(23, 35), rh=(25, 32), at=(24, 34), look="shut", wind=(0, 0, 1, 1), lee=(0, 0, 1, 1), extra={"both": True, "shield": False})
    return [aim, drawn, deep, round_, over, done, after, before, aim.but(look="calm"), rest, after, drawn.but(head=(2, 2), body=(1, 2), hips=(0, 2), tilt=5, look="glow")]


POSES = {"dagger": cut("dagger"), "sword": cut("sword"), "soldier": cut("soldier"), "spear": thrust(), "greatsword": sweep()}
# The frame your strike catches them in, drawn white, and where it stands in the sheet.
STRUCK = {"dagger": (4, 8), "sword": (4, 8), "soldier": (4, 8), "spear": (5, 10), "greatsword": (6, 10)}


def arc(late):
    """The path of the tyrant's blade, a white sickle before his knees. The effect sheet's own lies over it."""
    a = np.zeros((14, 48), np.uint8)
    for x in range(48):
        far = (x - 20) / 30 if late else (x - 24) / 27
        top, bottom = round(37 + 1.5 * far * abs(far) * -1), round(44 - 3.4 * far * far)
        if late and x > 40 and (x + 1) % 3 == 0:
            continue
        for y in range(top, bottom + 1):
            a[y - 34, x] = AT["*" if y > top else "L"]
    return Art(a, 0, 34)


def frames(kit, kind):
    out = []
    for pose in POSES[kind]:
        c = draw(kit, pose)
        if "arc" in pose.extra:
            c.lay(arc(pose.extra["arc"]), rim="")
        out.append(c.picture())
    source, place = STRUCK[kind]
    if kind == "greatsword":                                    # his list has a stand-in there, for the frame that comes after it
        out[place] = struck(out[source])
    else:
        out.append(struck(out[source]))
    return out
