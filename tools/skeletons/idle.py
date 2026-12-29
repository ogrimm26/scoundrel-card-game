"""The skeletons' idles: a breath that travels through the body, blinks, a habit of each tier's own, and how they look
up at you or wake to a deadly fight. Every cell is a pose (figure.py); what a rank wears comes along by itself.

The first cell is the figure at rest: a fight starts from it, and wherever a skeleton stands still it is shown. The
timelines that play the cells are written here too (src/skeleton-idle.css). build.py makes the sheets.
"""
import flame
from attack import REST
from figure import draw
from rig import AT, NEAR, N, ORDER

# Kinds by weapon, named as in the game (fight.js: blowKind). Each kind has its own habits and its own timeline.
kind = lambda rank: "dagger" if rank <= 3 else "sword" if rank <= 5 else "soldier" if rank <= 9 else "spear" if rank <= 13 else "greatsword"

# ---- the breath ----

# Eight poses. Up: the ribs, the shoulders, the hands, then the head. Down: the shoulders, the head, the hands, and then a sigh
# that sinks into the knees. The weapon and the cloak come last both ways. A row: head, shoulders, hands, weapon hand, hips
# (rows down), the soft tip of a hood or plume (columns), and the cloak on the left and on the right.
STILL = (0, 0, 0, 0)
BREATH_OF = [
    dict(),
    dict(wide=True),
    dict(wide=True, body=-1, wind=(1, 0, 0, 0)),
    dict(wide=True, body=-1, lh=-1, wind=(1, 1, 0, -1), lee=(1, 0, 0, 0), sway=1),
    dict(head=-1, body=-1, lh=-1, rh=-1, wind=(0, 1, 1, 0), lee=(0, 1, 0, -1), sway=1),
    dict(head=-1, lh=-1, rh=-1, wind=(0, 1, 1, 1), lee=(0, 0, 1, 1), sway=0),
    dict(lh=0, rh=-1, wind=(0, 0, 1, 1), lee=(0, 0, 1, 1), sway=-1),
    dict(head=1, body=1, lh=1, rh=0, hips=1, knee=1, wind=(0, 0, 0, 1), lee=(0, 0, 0, 1), sway=-1),
]


def moved(pose, head=0, body=0, lh=0, rh=0, hips=0, **rest):
    """A pose with parts of it so many rows lower."""
    down = lambda p, n: (p[0], p[1] + n)
    return pose.but(head=down(pose.head, head), body=down(pose.body, body), lh=down(pose.lh, lh), rh=down(pose.rh, rh), hips=down(pose.hips, hips), **rest)


def breath(k, i, **more):
    """Pose i of a breath. A spear stands on the ground all the while, and so does the hand on it; its head sways a little."""
    step = dict(BREATH_OF[i])
    if k == "spear":
        step["rh"] = 0
        step["lean"] = (0, 0, 0, 0, 1, 1, 1, 0)[i]
    return moved(REST[k], **{**step, **more})


# ---- what is drawn over a finished cell ----

def glint(a, where, keys="Ss*AY"):
    """The metal at these places shines."""
    for x, y in where:
        if 0 <= x < N and 0 <= y < N and ORDER[a[y, x]] in keys + "bWyBdLl":
            a[y, x] = AT["*"]
    return a


def star(a, x, y):
    for dx, dy in NEAR:
        for i in range(3):
            if 0 <= x + dx * i < N and 0 <= y + dy * i < N:
                a[y + dy * i, x + dx * i] = AT["*"]
    return a


def sparks(a, *at):
    for x, y in at:
        a[y, x] = AT["*"]
    return a


# ---- the cells ----

def common(k, rank):
    """The first sixteen, the same moments for all of them. K's eyes glow with each breath, and the ace's never stop burning."""
    looks = {13: "...ggg..", 14: ".gbgbbgb"}.get(rank, "........")
    for i in range(8):
        yield f"breath{i}", breath(k, i, look={"g": "glow", "b": "burn", ".": "calm"}[looks[i]])
    yield "half", breath(k, 0, look="half")
    yield "shut", breath(k, 0, look="shut")
    yield "shut4", breath(k, 4, look="shut")
    yield "see", breath(k, 4, look="wide")
    yield "seen", breath(k, 0, look="wide")
    # Awake to a fight that would kill you (.armed): a crouch, then up with the weapon raised, seething. The tyrant's blade goes
    # back over his shoulder, which is where his attack starts.
    up = {"spear": dict(rh=0, lift=2)}.get(k, dict(rh=-2))
    if k == "greatsword":
        aim = REST[k].but(rh=(32, 34), point="nne", wind=(0, 1, 1, 1), lee=(0, 1, 1, 0))
        yield "crouch", moved(REST[k], head=-1, body=-1, rh=-2, look="angry", wind=(0, 1, 2, 1), lee=(0, 1, 2, 1))
        yield "raise", aim.but(look="angry")
        yield "seethe", aim.but(look="anger", wind=(0, 1, 2, 1), lee=(0, 1, 2, 1))
        return
    yield "crouch", moved(REST[k], head=1, body=1, lh=1, rh=0 if k == "spear" else 1, hips=1, knee=1, look="angry")
    yield "raise", moved(REST[k], head=-1, body=-1, lh=-1, **up, look="angry", wide=True, wind=(0, 1, 1, 1), lee=(0, 0, 1, 1), sway=1)
    yield "seethe", moved(REST[k], head=-1, body=0, lh=-1, **up, look="anger", wind=(0, 0, 1, 2), lee=(0, 1, 1, 0))


def grunt(k, rank):
    """The dagger grunts put their head on one side and smile, and when it is cold their teeth chatter. Those with the sword
    look the other way, and tap their foot."""
    rest, side = REST[k], 1 if k == "dagger" else -1
    yield "tilt", rest.but(tilt=5 * side, sway=side)
    yield "tilted", rest.but(tilt=10 * side, sway=side)
    yield "smile", rest.but(tilt=10 * side, sway=side, look="happy" if k == "dagger" else "shut")
    if k == "dagger":
        yield "chatter", rest.but(look="half", jaw="chatter")
    else:
        yield "toe", rest.but(extra={"toe": True})


def soldier(k, rank):
    """A soldier looks at his blade, tosses it up to a better grip, and a glint runs along it to the point."""
    rest = REST[k].but(look="aside")
    up = moved(rest, rh=-1)
    yield "aside", rest
    yield "grip", up
    yield "toss", up.but(lift=2)
    for n in range(4):
        yield f"glint{n}", rest.but(extra={"glint": [(x, 67 - x + j) for x in range(38 + 2 * n, 40 + 2 * n) for j in (-2, -1, 0, 1)]})
    yield "flash", rest.but(extra={"star": (45, 21)})


# How far the cape flies in poses 2 to 6 of a breath: in four bands from the shoulder down, on the left and on the right.
SWEEP = [((0, 0, 1, 1), (0, 0, 0, 0)), ((0, 1, 2, 2), (0, 1, 2, 2)), ((0, 2, 4, 4), (0, 2, 4, 3)), ((0, 1, 3, 5), (0, 2, 4, 5)), ((0, 0, 1, 3), (0, 1, 2, 4))]


def commander(k, rank):
    """A commander knocks on the ground with his spear, and throws out his cape. K's eyes flare up with his."""
    rest = REST[k]
    yield "lift", rest.but(lift=1)
    yield "lifted", moved(rest, body=-1, lift=2)
    yield "knock", moved(rest, head=1, body=1, hips=1, knee=1, extra={"sparks": ((33, 43), (34, 45), (39, 45), (40, 43))})
    yield "rest", rest.but(extra={"sparks": ((31, 41), (42, 41))})
    lit = "flare" if rank == 13 else "ember"
    for i, (wind, lee) in zip(range(2, 7), SWEEP):
        yield f"sweep{i}", breath(k, i, wind=wind, lee=lee, look=lit if 3 <= i <= 5 else "calm")


def tyrant(k, rank):
    """A glint crosses the tyrant's crown. And now and then he looms: his eyes catch fire, the sword goes up, and he sets it
    down again so that his knees give."""
    rest = REST[k]
    for i, x in enumerate((17, 23, 29)):
        yield f"crown{i}", rest.but(extra={"glint": [(c, y) for y in range(3, 11) for c in (x - y + 7, x - y + 8)]})
    yield "crown3", rest.but(extra={"star": (31, 3)})
    yield "loom", breath(k, 2, look="anger")
    yield "loomed", moved(rest, head=-1, body=-1, lh=-1, rh=-2, look="angry", wind=(1, 2, 2, 1), lee=(1, 2, 2, 1))
    yield "looming", moved(rest, head=-1, body=-1, lh=-1, rh=-2, look="anger", wind=(0, 1, 3, 2), lee=(0, 1, 3, 2))
    yield "slam", moved(rest, head=1, body=1, lh=1, hips=1, knee=1, look="angry", wind=(0, 1, 2, 3), lee=(0, 1, 2, 3))
    yield "after", rest.but(look="anger", wind=(0, 0, 1, 2), lee=(0, 0, 1, 2))


HABITS = {"dagger": grunt, "sword": grunt, "soldier": soldier, "spear": commander, "greatsword": tyrant}


def cells(kit, k):
    """Every cell of one figure's sheet by name, in order."""
    out = {}
    for name, pose in (*common(k, kit.rank), *HABITS[k](k, kit.rank)):
        a = draw(kit, pose).picture()
        if "glint" in pose.extra:
            glint(a, pose.extra["glint"])
        if "star" in pose.extra:
            star(a, *pose.extra["star"])
        sparks(a, *pose.extra.get("sparks", ()))
        out[name] = a
    return out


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
    out = ["/* Written by tools/skeletons: do not edit. Which cell of its sheet a skeleton (and the flame on its card) shows when.",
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
