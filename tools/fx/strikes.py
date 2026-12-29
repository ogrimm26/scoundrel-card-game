"""The strikes: your own five cuts (cut_*.png) and the skeletons' blows (blow_*.png).

A slash is drawn as a swing, not as a shape: an arc from A to B whose leading end is where the blade is now and whose
tail runs after it. White-hot along the sharp outer edge, ember on the inside, a few steel streaks left behind it; then
it breaks where it is thinnest and flies apart into slivers. Six frames, each a pose of its own."""
import math

from pix import Pix, hash01


class Arc:
    """A circular arc from a to b, bulging `rise` px to the left of that direction (negative: to the right)."""

    def __init__(self, a, b, rise):
        (ax, ay), (bx, by) = a, b
        half = math.dist(a, b) / 2
        self.r = (half * half + rise * rise) / (2 * abs(rise))
        ux, uy = (bx - ax) / (2 * half), (by - ay) / (2 * half)
        nx, ny = uy, -ux                                   # to the left, with y down
        side = 1 if rise > 0 else -1
        back = self.r - abs(rise)
        self.cx, self.cy = (ax + bx) / 2 - nx * side * back, (ay + by) / 2 - ny * side * back
        self.a0 = math.atan2(ay - self.cy, ax - self.cx)
        a1 = math.atan2(by - self.cy, bx - self.cx)
        self.span = (a1 - self.a0 + math.pi) % (2 * math.pi) - math.pi
        if abs(rise) > half:                               # more than half a circle
            self.span += 2 * math.pi if self.span < 0 else -2 * math.pi

    def at(self, u, inward=0):
        t = self.a0 + self.span * u
        return self.cx + math.cos(t) * (self.r - inward), self.cy + math.sin(t) * (self.r - inward)

    def heading(self, u):
        return math.degrees(self.a0 + self.span * u + math.copysign(math.pi / 2, self.span))

    def out(self, u):
        return math.degrees(self.a0 + self.span * u)

    def locate(self, x, y):
        """(u, depth): how far along the swing, and how far inside its outer edge."""
        dx, dy = x - self.cx, y - self.cy
        t = math.atan2(dy, dx) - self.a0
        u = t / self.span
        turn = 2 * math.pi / abs(self.span)
        while u < -.5 * (turn - 1):
            u += turn
        while u > 1 + .5 * (turn - 1):
            u -= turn
        return u, self.r - math.hypot(dx, dy)


def slash(p, arc, tail, lead, thick, bands, belly=.68, cuts=(), slant=.5):
    """The body of a swing between tail and lead (0 to 1 along the arc).
    bands: [(share of the thickness, key)] from the sharp outer edge inwards. cuts: [(where, how wide)], the breaks in it."""
    def colour(x, y):
        u, d = arc.locate(x, y)
        if not tail <= u <= lead or d < 0:
            return None
        f = (u - tail) / max(1e-6, lead - tail)
        t = thick * (f / belly) ** .8 if f < belly else thick * max(0, 1 - ((f - belly) / (1 - belly)) ** 1.7)
        if d >= max(t, .9):
            return None
        for at, wide in cuts:
            if abs(u - at - slant * d / arc.r / abs(arc.span)) < wide / 2:
                return None
        for share, key in bands:
            if d <= t * share or share >= 1:
                return key
        return bands[-1][1]
    p.paint(colour)


def streaks(p, arc, marks):
    """Air torn along behind the edge: [(depth, from, to, key)], one pixel wide."""
    for depth, u0, u1, key in marks:
        n = int(abs(arc.span) * arc.r * abs(u1 - u0) * 1.5) + 1
        for i in range(n + 1):
            x, y = arc.at(u0 + (u1 - u0) * i / n, depth)
            q = (math.floor(x), math.floor(y))
            if q not in p.px:
                p.put(*q, key)


def slivers(p, arc, k, marks):
    """Pieces that fly off outward and on: [(u, start, speed, turn, length, width, key, spine)]; k counts the frames since they left."""
    for u, start, speed, turn, length, width, key, spine in marks:
        x, y = arc.at(u)
        deg = arc.out(u) + math.copysign(turn, arc.span)
        far = start + speed * k ** .8
        p.shard(x + math.cos(math.radians(deg)) * far, y + math.sin(math.radians(deg)) * far, deg, length, width, key, spine)


HOT = [(.62, "w"), (.8, "v"), (1, "e")]
WARM = [(.4, "w"), (.74, "e"), (1, "r")]
COOL = [(.3, "v"), (.6, "e"), (1, "c")]


def star(p, x, y, points, core, key, hollow=0):
    """A comic impact star: points [(degrees, reach)] with valleys at `core` between them, open in the middle if hollow."""
    pts = []
    for (d, r), (n, _) in zip(points, points[1:] + [(points[0][0] + 360, 0)]):
        a, b = math.radians(d), math.radians((d + n) / 2)
        pts += [(x + math.cos(a) * r, y + math.sin(a) * r), (x + math.cos(b) * core, y + math.sin(b) * core)]
    q = Pix(p.w, p.h)
    q.poly(pts, key)
    for at in list(q.px):
        if math.hypot(at[0] + .5 - x, at[1] + .5 - y) < hollow:
            del q.px[at]
    p.over(q)


# ---------- your cuts ----------
def sword_like(a, thick, bits, trail, size=96, spark=6, long=1.0):
    """The five poses of one clean swing: it lands, overshoots, thins, breaks, and is gone in slivers."""
    out = []
    for k in range(6):
        p = Pix(size)
        if k == 0:
            streaks(p, a, [(thick + d, u0, u1 * .7, c) for d, u0, u1, c in trail])
            slash(p, a, 0, .86, thick * .92, HOT, .74)
            x, y = a.at(.86, 1)
            p.spark(x, y, spark, "w", "e")
        elif k == 1:
            streaks(p, a, [(thick + d, u0 + .1, u1, c) for d, u0, u1, c in trail])
            slash(p, a, .03, 1.04, thick, HOT, .72)
            slivers(p, a, 0, bits)
        elif k == 2:
            streaks(p, a, [(thick * .8 + d, u0 + .25, u1 + .12, c) for d, u0, u1, c in trail])
            slash(p, a, .26, 1.07, thick * .74, WARM, .68)
            slivers(p, a, 1, bits)
        elif k == 3:
            streaks(p, a, [(thick * .6 + d, u0 + .45, u1 + .2, "l") for d, u0, u1, _ in trail])
            slash(p, a, .46, 1.09, thick * .5, COOL, .62, [(.62, .03 * long), (.8, .05 * long), (.95, .03 * long)])
            slivers(p, a, 2, bits)
        elif k == 4:
            slash(p, a, .7, 1.09, thick * .24, [(.5, "e"), (1, "c")], .55, [(.78, .05), (.9, .07), (1, .04)])
            slivers(p, a, 3, [(u, s, v, t, l * .7, w * .6, "e", "e") for u, s, v, t, l, w, *_ in bits])
        else:
            slivers(p, a, 4, [(u, s, v, t, 2, 1, "c", "e" if i % 2 else "c") for i, (u, s, v, t, *_) in enumerate(bits)])
        if k < 2:
            p.outline(only="wve")
        out.append(p)
    return out


def cut_sword():
    """A clean cut from the upper right to the lower left."""
    return sword_like(Arc((84, 5), (6, 76), 23), 12.5, [
        (1.02, 3, 6, 50, 9, 4, "e", "w"), (.92, 3, 6, 14, 7, 3, "w", "w"), (.78, 3, 5, 30, 8, 3, "e", "w"), (.6, 2, 5, 16, 6, 3, "e", "v"),
        (.42, 2, 4, 36, 5, 2, "e", "e"), (.99, -10, 6, 120, 5, 2, "e", "v")], [(1, .16, .6, "i"), (4, .28, .74, "l"), (7, .36, .56, "l")])


def cut_dagger():
    """Two quick nicks across each other: the second lands as the first already thins."""
    one, two = Arc((25, 22), (68, 71), -10), Arc((73, 24), (24, 69), 11)
    bits = [(1.0, 2, 6, 30, 7, 3, "e", "w"), (.8, 2, 5, 14, 5, 2, "e", "w"), (.5, 2, 4, 24, 5, 2, "w", "w")]
    out = []
    p = Pix(96); slash(p, one, 0, 1, 7, HOT, .7); x, y = one.at(1, 1); p.spark(x, y, 4, "w", "e"); p.outline(only="wve"); out.append(p)
    p = Pix(96); slash(p, one, .3, 1.06, 5, WARM, .66); slivers(p, one, 0, bits[:2])
    q = Pix(96); streaks(q, two, [(9, .1, .5, "i")]); slash(q, two, 0, 1, 8.5, HOT, .7); x, y = two.at(1, 1); q.spark(x, y, 5, "w", "e"); q.outline(only="wve"); out.append(p.over(q))
    p = Pix(96); slash(p, one, .62, 1.08, 3, COOL, .6, [(.84, .06)]); slivers(p, one, 1, bits)
    streaks(p, two, [(8, .3, .75, "i"), (11, .45, .65, "l")]); slash(p, two, .22, 1.06, 6, WARM, .66); slivers(p, two, 0, bits); out.append(p)
    p = Pix(96); slivers(p, one, 2, bits); streaks(p, two, [(6, .6, .9, "l")]); slash(p, two, .5, 1.08, 3.6, COOL, .6, [(.7, .05), (.9, .07)]); slivers(p, two, 1, bits); out.append(p)
    small = [(u, s, v, t, l * .6, 1, "e", "e") for u, s, v, t, l, *_ in bits]
    p = Pix(96); slivers(p, one, 3, small[:2]); slivers(p, two, 2, small); slash(p, two, .8, 1.08, 1.6, [(1, "c")], .5, [(.93, .06)]); out.append(p)
    p = Pix(96); slivers(p, two, 3, [(u, s, v, t, 2, 1, "c", "c") for u, s, v, t, *_ in bits]); out.append(p)
    return out


def cut_greatsword():
    """One huge, heavy arc, level and wider than the card."""
    return sword_like(Arc((122, 30), (4, 74), 34), 21, [
        (1.02, 4, 8, 40, 13, 6, "e", "w"), (.95, 4, 8, 12, 9, 4, "w", "w"), (.84, 4, 7, 30, 12, 5, "e", "w"), (.7, 3, 7, 12, 10, 5, "e", "v"),
        (.54, 3, 6, 34, 8, 4, "e", "w"), (.4, 3, 5, 16, 7, 3, "e", "e"), (.27, 2, 5, 30, 5, 2, "e", "e"), (1.0, -16, 8, 130, 8, 3, "e", "v")],
        [(2, .12, .6, "i"), (3, .14, .5, "i"), (6, .24, .74, "l"), (10, .34, .62, "l"), (11, .4, .52, "l")], size=128, spark=9, long=1.2)


# A thrust: everything lies along one line. `t` runs from the hilt side (0) to where the point comes out (1).
def cut_spear():
    """Straight in from the lower left and out at the upper right, with a ring torn in the air where it leaves."""
    (ax, ay), (bx, by) = (12, 78), (80, 21)
    long, deg = math.dist((ax, ay), (bx, by)), math.degrees(math.atan2(by - ay, bx - ax))
    ux, uy = (bx - ax) / long, (by - ay) / long

    def at(t, off=0):
        return ax + ux * long * t - uy * off, ay + uy * long * t + ux * off

    def lance(p, t0, t1, half, bands, head=.82):
        def colour(x, y):
            t, off = ((x - ax) * ux + (y - ay) * uy) / long, abs((y - ay) * ux - (x - ax) * uy)
            if not t0 <= t <= t1:
                return None
            f = (t - t0) / (t1 - t0)
            w = half * (f / head) ** 1.3 if f < head else half * 1.5 * (1 - (f - head) / (1 - head)) ** .8
            if off > max(w, .55):
                return None
            return next(key for share, key in bands if off <= w * share or share >= 1)
        p.paint(colour)

    def ring(p, t, wide, deep, thick, key, gaps=0, near=None):
        x0, y0 = at(t)

        def colour(x, y):
            along, off = (x - x0) * ux + (y - y0) * uy, (y - y0) * ux - (x - x0) * uy
            if near is not None and near != (along < 0):
                return None
            d = math.hypot(along / deep, off / wide)
            if not 1 - thick / wide <= d <= 1:
                return None
            if gaps and (math.degrees(math.atan2(off / wide, along / deep)) % 45) > 45 * (1 - gaps):
                return None
            return key
        p.paint(colour)

    def lines(p, marks):
        for t0, t1, off, key in marks:
            x0, y0 = at(t0, off); x1, y1 = at(t1, off); p.line(x0, y0, x1, y1, key)

    def bits(p, k, small=0):
        for turn, start, speed, l, w, key, spine in [(0, 6, 8, 9, 4, "w", "w"), (24, 5, 6, 7, 3, "e", "w"), (-26, 5, 6, 7, 3, "e", "w"), (62, 6, 5, 6, 3, "e", "v"), (-60, 6, 5, 6, 3, "e", "v"), (118, 7, 4, 5, 2, "e", "e"), (-116, 7, 4, 5, 2, "e", "e")]:
            x, y = at(.9); far = start + speed * k ** .8; a = math.radians(deg + turn)
            p.shard(x + math.cos(a) * far, y + math.sin(a) * far, deg + turn, max(2, l - small), max(1, w - small / 2), "c" if small > 4 else key, "e" if small > 2 else spine)

    air = [(.02, .5, -9, "i"), (.12, .62, 9, "i"), (-.02, .3, 13, "l"), (.2, .48, -14, "l")]
    hot, warm, cool = [(.55, "w"), (.8, "v"), (1, "e")], [(.4, "w"), (.75, "e"), (1, "r")], [(.4, "e"), (1, "c")]
    out = []
    p = Pix(96); lines(p, air); lance(p, 0, 1.0, 5, hot); x, y = at(.98); p.spark(x, y, 5, "w", "e"); p.outline(only="wve"); out.append(p)
    # The far half of the ring lies behind the shaft and the near half before it, so the lance goes through.
    p = Pix(96); ring(p, .84, 14, 5, 3, "w", near=False); lines(p, [(a + .14, b + .1, o, c) for a, b, o, c in air]); lance(p, .1, 1.17, 5.6, hot, .86)
    p.outline(only="wve"); ring(p, .84, 14, 5, 3, "e", near=True); bits(p, 0); out.append(p)
    p = Pix(96); ring(p, .86, 20, 8, 3, "e", near=False); lines(p, [(a + .34, b + .22, o, c) for a, b, o, c in air]); lance(p, .42, 1.18, 4, warm, .8); ring(p, .86, 20, 8, 3, "w", near=True); bits(p, 1); out.append(p)
    p = Pix(96); ring(p, .88, 24, 10, 2, "r", .25, near=False); lines(p, [(a + .56, b + .32, o, "l") for a, b, o, _ in air[:2]]); lance(p, .7, 1.16, 2, cool, .7); ring(p, .88, 24, 10, 2, "e", .25, near=True); bits(p, 2); out.append(p)
    p = Pix(96); ring(p, .9, 27, 11, 1.2, "c", .6); bits(p, 3, 3); out.append(p)
    p = Pix(96); bits(p, 4, 6); out.append(p)
    return out


def cut_fist():
    """A comic-book punch: a chunky star with an ink edge that bursts open, four short shock lines off the knuckles in each gap."""
    cx, cy = 48, 50
    points = [(-96, 31), (-58, 22), (-22, 33), (14, 24), (47, 32), (84, 22), (118, 32), (158, 24), (192, 33), (228, 23)]

    def big(p, grow, core, key, hollow=0):
        star(p, cx, cy, [(d, r * grow) for d, r in points], core, key, hollow)

    def shock(p, r0, r1, key, thick=2):
        for i, (d, _) in enumerate(points):
            n = points[(i + 1) % len(points)][0] + (360 if i == len(points) - 1 else 0)
            mid = math.radians((d + n) / 2)
            for k in range(thick):
                o = k - (thick - 1) / 2
                p.line(cx + math.cos(mid) * r0 - math.sin(mid) * o, cy + math.sin(mid) * r0 + math.cos(mid) * o,
                       cx + math.cos(mid) * r1 - math.sin(mid) * o, cy + math.sin(mid) * r1 + math.cos(mid) * o, key)

    out = []
    p = Pix(96); big(p, .8, 13, "r"); big(p, .68, 10.5, "e"); big(p, .54, 8, "w"); p.outline(); out.append(p)
    p = Pix(96); big(p, 1.14, 15.5, "r"); big(p, 1.0, 13, "e"); big(p, .82, 10.5, "w"); shock(p, 23, 31, "w"); p.outline(); out.append(p)
    p = Pix(96); big(p, 1.24, 17, "e", 15); big(p, 1.06, 14, "w", 18); shock(p, 29, 38, "e"); p.outline(only="we"); out.append(p)
    p = Pix(96); big(p, 1.3, 14, "e", 28); big(p, 1.14, 11, "v", 31); shock(p, 36, 43, "e", 1); out.append(p)
    p = Pix(96); big(p, 1.32, 10, "r", 37); shock(p, 41, 45, "c", 1); out.append(p)
    p = Pix(96)
    for i, (d, r) in enumerate(points):
        x, y = cx + math.cos(math.radians(d)) * r * 1.42, cy + math.sin(math.radians(d)) * r * 1.42
        p.line(x, y, x + math.cos(math.radians(d)) * 2, y + math.sin(math.radians(d)) * 2, "e" if i % 2 else "c")
    out.append(p)
    return out


CUTS = {"cut_fist": cut_fist, "cut_dagger": cut_dagger, "cut_sword": cut_sword, "cut_spear": cut_spear, "cut_greatsword": cut_greatsword}


# ---------- the skeletons' blows ----------
# Drawn round the 48 px figure of the attack sheets, which stands at (24, 24) of a 96 px picture. Two layers: behind it
# and before it. Frame 0 is the tell: light runs up the raised blade just before it falls. Then the blow itself, its
# follow-through, and what is left in the air. Theirs are steel and lilac, yours are ember; red is what they draw from you.
STEEL = [(.6, "w"), (.8, "t"), (1, "i")]
STEEL2 = [(.34, "w"), (.7, "i"), (1, "l")]
STEEL3 = [(.4, "i"), (1, "l")]


def drops(p, x, y, k, marks):
    """Your blood off the point: thrown out, then falling."""
    for dx, dy, size, key in marks:
        px, py = x + dx * (k + .6), y + dy * (k + .6) + 1.6 * k * k
        for i in range(size):
            for j in range(size):
                p.put(round(px) + i, round(py) + j, key)


def burst(p, x, y, r0, r1, n, key, turn=0, wide=1):
    """Short rays off a point, alternately long and short."""
    for i in range(n):
        a = math.radians(turn + 360 * i / n)
        far = r1 if i % 2 == 0 else r0 + (r1 - r0) * .55
        for w in range(wide):
            o = w - (wide - 1) / 2
            p.line(x + math.cos(a) * r0 - math.sin(a) * o, y + math.sin(a) * r0 + math.cos(a) * o,
                   x + math.cos(a) * far - math.sin(a) * o, y + math.sin(a) * far + math.cos(a) * o, key)


def hoop(p, x, y, r, thick, key, gaps=0, flat=1.0, turn=0):
    """A hard shock ring, whole or broken into eight."""
    def colour(px, py):
        dx, dy = px - x, (py - y) / flat
        d = math.hypot(dx, dy)
        if not r - thick <= d <= r:
            return None
        if gaps and ((math.degrees(math.atan2(dy, dx)) + turn) % 45) > 45 * (1 - gaps):
            return None
        return key
    p.paint(colour)


def points(n, far, near, turn=0):
    """n rays for a star, long and short in turn, a little uneven."""
    return [(turn + 360 * i / n + (hash01(n, i) - .5) * 14, far * (.88 + .24 * hash01(i, n, 3)) if i % 2 == 0 else near) for i in range(n)]


def swing(tip, arc, thick, trail, reds, reach, ring=0):
    """The dagger's, the sword's and the soldier's blow: from the raised blade round to the lower left."""
    behind, before = [Pix(96) for _ in range(4)], [Pix(96) for _ in range(4)]
    x, y = arc.at(1, thick * .2)
    before[0].spark(*tip, max(3, reach // 2), "w", "i")
    streaks(behind[1], arc, [(thick + d, u0, u1, c) for d, u0, u1, c in trail])
    p = before[1]
    slash(p, arc, 0, 1.0, thick, STEEL, .74)
    star(p, x, y, points(8, reach, reach * .62), reach * .4, "i")
    star(p, x, y, points(8, reach * .8, reach * .46), reach * .28, "w")
    p.outline(only="wit")
    streaks(behind[2], arc, [(thick * .7 + d, u0 + .3, u1 + .2, "l") for d, u0, u1, _ in trail])
    p = before[2]
    slash(p, arc, .4, 1.04, thick * .55, STEEL2, .66, [(.72, .04)])
    star(p, x, y, points(8, reach * 1.25, reach * .8), reach * .3, "i", reach * .72)
    if ring:
        hoop(p, x, y, ring, 1.6, "l", .3)
    drops(p, x, y, 1, reds)
    p = before[3]
    slash(p, arc, .74, 1.06, thick * .26, STEEL3, .6, [(.84, .06), (.96, .05)])
    drops(p, x, y, 2, reds)
    return [behind, before]


def blow_dagger():
    return swing((65, 33), Arc((67, 30), (40, 66), 14), 5.5, [(2, .3, .7, "i")],
                 [(-3, -2, 2, "r"), (-1.6, .8, 1, "r"), (1.2, -2.4, 1, "e")], 8)


def blow_sword():
    return swing((70, 29), Arc((73, 28), (38, 67), 18), 8, [(2, .24, .7, "i"), (5, .36, .62, "l")],
                 [(-3.6, -2.4, 2, "r"), (-2.4, 1, 2, "c"), (1.4, -3, 1, "e"), (-4.4, -.4, 1, "r")], 11)


def blow_soldier():
    return swing((70, 30), Arc((78, 23), (36, 68), 23), 11, [(2, .16, .66, "i"), (5, .3, .74, "l"), (8, .4, .6, "l")],
                 [(-4, -3, 2, "r"), (-3, 1.2, 2, "c"), (1.6, -3.6, 2, "r"), (-5, -.8, 1, "e"), (-1, -4, 1, "e")], 14, ring=19)


def blow_spear():
    """A straight thrust to the right, with a cone of torn air before the point and a ring where it goes in."""
    behind, before = [Pix(96) for _ in range(4)], [Pix(96) for _ in range(4)]
    y = 58
    reds = [(3, -3.4, 2, "r"), (4, -1, 2, "c"), (2.4, 2, 2, "r"), (5, .6, 1, "e"), (1, -4.4, 1, "e"), (3.6, 1.2, 1, "r")]

    def cone(p, x0, x1, half, bands):
        def colour(px, py):
            if not x0 <= px <= x1:
                return None
            f = (px - x0) / (x1 - x0)
            w = half * (1 - f) ** .8
            off = abs(py - y - .5)
            return next((key for share, key in bands if off <= max(w * share, .5 if key == "w" else 0)), None)
        p.paint(colour)

    before[0].spark(66, y, 4, "w", "i")
    for x0, x1, dy, c in [(4, 26, -7, "i"), (8, 30, 7, "i"), (0, 14, -11, "l"), (12, 22, 12, "l"), (2, 18, 0, "w")]:
        behind[1].line(x0, y + dy, x1, y + dy, c)
        behind[1].line(x1 - 6, y + dy, x1, y + dy, "w")
        behind[2].line(x0 + 10, y + dy, x1 + 2, y + dy, "l")
    hoop(behind[1], 77, y + .5, 12, 2.4, "i", flat=1.35)
    hoop(behind[2], 78, y + .5, 17, 1.8, "l", .3, flat=1.35)
    p = before[1]
    cone(p, 60, 95, 5.5, [(.45, "w"), (.75, "t"), (1, "i")])
    star(p, 78, y + .5, points(8, 14, 8, 45), 5, "i")
    star(p, 78, y + .5, points(8, 11, 6, 45), 3.6, "w")
    p.outline(only="wti")
    p = before[2]
    cone(p, 70, 95, 2.6, [(.5, "w"), (1, "i")])
    star(p, 78, y + .5, points(8, 17, 11, 45), 5, "i", 10)
    drops(p, 80, y, 1, reds)
    p = before[3]
    p.line(80, y, 92, y, "l")
    drops(p, 80, y, 2, reds)
    return [behind, before]


# ---------- the tyrant ----------
# His sheet is wider (160 px, the figure at (56, 24)) and runs along with every frame of his attack, because his blade
# reaches past the figure's 48 px on all of them. The attack sheet has a plain white arc of its own inside those 48 px,
# so the arc here covers it.
BLADE = {"steel": "ktwasak", "white": "kwwwwwk"}


def blade(p, x0, x1, point, look="steel"):
    """The part of the blade outside the figure's own sheet, y 52 to 58, as tools/skeletons/kits.py draws the rest of it.
    point: which end it is."""
    for j, c in enumerate(BLADE[look]):
        inset = abs(j - 3)
        a, b = (x0, x1 - inset) if point == "right" else (x0 + inset, x1)
        for x in range(a, b + 1):
            p.put(x, 52 + j, c)
        if 0 < j < 6:
            p.put(b if point == "right" else a, 52 + j, "k")


def blow_greatsword():
    W, H, ox = 160, 96, 32                                 # ox: from a 96 px picture's x to this one's
    frames = 13
    behind, before = [Pix(W, H) for _ in range(frames)], [Pix(W, H) for _ in range(frames)]
    # Drawn back to the right: the light gathers on the point.
    blade(before[1], ox + 72, ox + 84, "right")
    blade(before[2], ox + 72, ox + 85, "right")
    blade(before[11], ox + 72, ox + 84, "right")
    x, y = ox + 84, 55
    burst(before[1], x, y + .5, 11, 17, 8, "l", 22)
    burst(before[11], x, y + .5, 6, 10, 8, "i", 0)
    before[11].spark(x, y, 5, "w", "i")
    for k, dx in enumerate((2, 7, 12)):
        before[2].line(ox + 72 + dx - 2, 51 - k, ox + 72 + dx, 49 - k, "e")
    before[2].spark(x + 1, y, 3, "w", "e")
    # The sweep, right to left: a flat ellipse in front of him, wider than the card.
    arc = Arc((ox + 108, 40), (ox - 22, 53), 25)
    trail = [(1, .1, .55, "i"), (3, .2, .7, "i"), (6, .3, .62, "l"), (8, .16, .4, "l")]
    p = before[3]
    slash(p, arc, .02, .74, 14, [(.66, "w"), (.84, "t"), (1, "i")], .8)
    streaks(p, arc, [(15 + d, u0, u1 * .8, c) for d, u0, u1, c in trail])
    p.outline(only="wt")
    tx, ty = ox + 6, 55                                    # where the point stops: you
    reds = [(-3, -5, 3, "r"), (-5, -2, 2, "c"), (3, -6, 2, "r"), (-6, .5, 2, "r"), (5, -4, 2, "e"), (-1.4, -7, 2, "e"), (-4, 2, 2, "c"), (1, 2.4, 2, "r")]
    for k, i in enumerate((4, 12, 5)):
        p, b = before[i], behind[i]
        if k == 0:
            slash(p, arc, .1, 1.0, 17, [(.64, "w"), (.82, "t"), (1, "i")], .74)
            streaks(p, arc, [(18 + d, u0 + .1, u1, c) for d, u0, u1, c in trail])
        elif k == 1:
            slash(p, arc, .16, 1.02, 14.5, [(.42, "w"), (.7, "t"), (1, "i")], .72)
            streaks(p, arc, [(16 + d, u0 + .24, u1 + .14, "l") for d, u0, u1, _ in trail])
        else:
            slash(p, arc, .42, 1.04, 7, STEEL2, .68, [(.62, .02), (.74, .04), (.88, .03)])
        p.outline(only="wt" if k < 2 else "w")
        blade(p, ox + 8, ox + 23, "left", "white" if k < 2 else "steel")
        hoop(b, tx, ty + .5, (0, 24, 31)[k], (0, 4, 2)[k], ("w", "w", "l")[k], (0, 0, .35)[k])
        if k == 0:
            star(p, tx, ty + .5, points(12, 25, 16, 8), 11, "r")
            star(p, tx, ty + .5, points(12, 21, 13, 8), 9, "e")
            star(p, tx, ty + .5, points(12, 17, 10, 8), 7, "w")
            p.outline(only="r")
        elif k == 1:
            star(p, tx, ty + .5, points(12, 36, 25, 8), 12, "r", 25)
            star(p, tx, ty + .5, points(12, 33, 22, 8), 9, "e", 26)
        else:
            star(p, tx, ty + .5, points(12, 37, 25, 8), 7, "c", 28)
        if k:
            drops(p, tx, ty, k, reds)
    blade(before[6], ox + 8, ox + 23, "left")
    drops(before[6], tx, ty, 3, reds[:5])
    slash(before[6], arc, .8, 1.04, 2.4, [(1, "l")], .6, [(.88, .05)])
    blade(before[10], ox + 8, ox + 23, "left", "white")
    return [behind, before]


BLOWS = {"blow_dagger": blow_dagger, "blow_sword": blow_sword, "blow_soldier": blow_soldier, "blow_spear": blow_spear, "blow_greatsword": blow_greatsword}
