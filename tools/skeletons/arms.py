"""What they hold. Every weapon is drawn once for each way it points, about the hand at (34, 33), and is lit from the upper left
in all of them. Where each points in a fight is fixed: the effects of the blow (tools/fx/strikes.py) are drawn to match."""
import numpy as np

from rig import AT, Art, art

HAND = (34, 33)


class Plot:
    """Pixels one by one, about the hand."""

    def __init__(self):
        self.p = {}

    def put(self, x, y, k):
        if k != ".":
            self.p[x, y] = k
        return self

    def art(self):
        xs, ys = [x for x, _ in self.p], [y for _, y in self.p]
        a = np.zeros((max(ys) - min(ys) + 1, max(xs) - min(xs) + 1), np.uint8)
        for (x, y), k in self.p.items():
            a[y - min(ys), x - min(xs)] = AT[k]
        return Art(a, min(xs) + HAND[0], min(ys) + HAND[1])

    def across(self):
        """Mirrored about the line from upper left to lower right: what pointed up now points left, lit from the same side."""
        q = Plot()
        q.p = {(y, x): k for (x, y), k in self.p.items()}
        return q

    def mirrored(self):
        q = Plot()
        q.p = {(-x, y): k for (x, y), k in self.p.items()}
        return q


def grip(pose):
    """How far the weapon's grip is from where it is drawn."""
    x, y = pose.at or pose.rh
    return round(x) - HAND[0], round(y) - HAND[1] - pose.lift


def level(n, body, tip, guard, pommel):
    """The same sword held level, pointing right. body: the keys across its blade, from the lit edge down."""
    p = Plot()
    for i, k in enumerate(pommel):
        p.put(i - len(pommel) - 1, 0, k)
    for i in range(-1, 2):                                    # the grip, seen when no hand is on it
        p.put(i, 0, pommel[-1])
    for i in range(n):
        keys = tip[i - (n - len(tip))] if i >= n - len(tip) else body
        for j, k in enumerate(keys):
            p.put(i + 4, j - (len(keys) - 1) // 2, k)
    for j, row in enumerate(guard):
        for i, k in enumerate(row):
            p.put(i + 2, j - len(guard) // 2, k)
    return p


def slanted(n, body, guard, grip, start=2):
    """A sword pointing up and to the right. body(i): the keys of its column i from the lit edge down."""
    p = Plot()
    for i, k in enumerate(grip):                              # from the pommel up to the guard
        p.put(start - len(grip) + i - 1, -(start - len(grip) + i - 1), k)
    for i in range(n):
        keys = body(i)
        for j, k in enumerate(keys):
            p.put(start + 1 + i, -(start + 1 + i) - (len(keys) // 2) + j, k)
    for (x, y), k in guard.items():
        p.put(start + x, -start + y, k)
    return p


def pole(head, middle, foot="Yk", length=43, top=3):
    """A spear standing on the ground beside its bearer: a head drawn about its two middle columns, and an oak shaft."""
    p = Plot()
    rows = [r.strip() for r in head.strip().split("\n")]
    for j, row in enumerate(rows):
        for i, k in enumerate(row):
            p.put(i - middle, top - HAND[1] + j, k)
    for y in range(top + len(rows), top + length - 1):
        for i, k in enumerate(foot if y > top + length - 4 else "tT"):
            p.put(i, y - HAND[1], k)
    return p


def great(blade, guard, middle, top=2):
    """The tyrant's sword, point up."""
    p = Plot()
    rows = [r.strip() for r in (blade.strip() + "\n" + guard.strip()).split("\n")]
    for j, row in enumerate(rows):
        for i, k in enumerate(row):
            p.put(i - middle, top - HAND[1] + j, k)
    return p
