"""The smithy: how a weapon is made of parts, and how the light falls on them. weapons.py forges the nine weapons with it.

A weapon is a list of parts, the uppermost first. A part is a function of a place on the weapon: u runs along it from the
crossing (0) towards the tip, v across it, to its lower right. Both are counted in half diagonal steps, so that on a card,
where a weapon points to the upper right, every pixel is a whole place: u = dx - dy, v = dx + dy. A line of one v is then a
clean diagonal one pixel wide, and a cross-section can be planned pixel by pixel.

A part answers with a colour, which it finds by asking how its surface leans there and how the light falls (View). The same
parts are asked again when the weapon turns in the air (flight.py), so a blade flashes as it comes round and no pose is a
turned picture."""
import math

import numpy as np

# The skeletons' palette, dark to light within each material.
SKELETON = [("clear", "000000"), ("ink", "1b0f22"), ("plum_dk", "241530"), ("plum_md", "3a2347"), ("plum_lt", "59406a"),
            ("violet_dk", "5b4a72"), ("violet_md", "8a78a0"), ("violet_lt", "b9a9cc"),
            ("cloak_dk", "4a1a2c"), ("cloak_md", "74283b"), ("cloak_lt", "9c3d4c"),
            ("bone_dk", "a08f8c"), ("bone_md", "dccfb6"), ("bone_lt", "f6eedb"),
            ("steel_dk", "5d5a73"), ("steel_md", "9896ad"), ("steel_lt", "dcdbe8"), ("glint", "fffaf0"),
            ("mist_lt", "ece3ea"), ("mist_md", "dccfe0"), ("ember_md", "c8424f"), ("ember_lt", "f2907f"),
            ("night", "0e0913"), ("stone_dk", "1a1022"), ("stone_md", "2a1a33"),
            ("wood_dk", "4a2c2e"), ("wood_md", "6e4438"), ("wood_lt", "96664c")]

# The shared skeleton palette plus our own: a saturated "arcane" violet for the enchanted blades of 6 and 10 (the user asked
# for a brighter violet on 22 Dec 2026; every violet in the shared palette is greyish), and the reliquary's metals and jewels
# (tools/cards/STYLE.md).
PALETTE = SKELETON + [("arcane", "a874f0"), ("arcane_dk", "4b2c86"), ("arcane_hi", "dcc6ff"),   # the spade jewel's ramp
                       ("ice_deep", "2f3a5e"), ("ice_dk", "52668f"), ("ice_md", "97aecd"), ("ice_lt", "dfebf8"),
                       ("gold_dk", "5a3c2c"), ("gold_md", "8e6a34"), ("gold_lt", "cba352"), ("gold_hi", "f6e3a4"),
                       ("oak_dk", "4a2a2c"), ("oak_md", "7d4a38"), ("oak_lt", "b27a50"),
                       ("gold_ink", "2e1c20"), ("ebony_md", "2f1f38"), ("ebony_lt", "453050"),
                       ("jade_dk", "1f4f4c"), ("jade_md", "4a9a86"), ("jade_lt", "a9dfc4"),
                       ("wall_dk", "161330"), ("wall_md", "221d43")]
P = {n: i for i, (n, _) in enumerate(PALETTE)}
NAME = [n for n, _ in PALETTE]
RGB = np.array([list(bytes.fromhex(h)) for _, h in PALETTE], np.uint8)
FLAT = RGB.flatten().tolist() + [0] * (768 - RGB.size)

# Every material from its deepest shade to its glint. Shadows lean to blue and plum, lights to cream.
RAMP = {"steel": ["ice_deep", "ice_dk", "ice_md", "ice_lt", "glint"],
        "iron": ["plum_md", "steel_dk", "steel_md", "steel_lt", "mist_lt"],
        "dark": ["ink", "ice_deep", "ice_dk", "ice_md", "ice_lt"],
        "gold": ["gold_ink", "gold_dk", "gold_md", "gold_lt", "gold_hi"],
        "oak": ["gold_ink", "oak_dk", "oak_md", "oak_lt", "oak_lt"],
        "ebony": ["ink", "stone_md", "ebony_lt", "plum_lt", "violet_md"],
        "bone": ["violet_dk", "bone_dk", "bone_md", "bone_lt", "glint"],
        "crimson": ["cloak_dk", "cloak_md", "cloak_lt", "ember_md", "ember_lt"],
        "hide": ["gold_ink", "oak_dk", "wood_md", "wood_lt", "oak_lt"],
        "dusk": ["plum_dk", "plum_md", "plum_lt", "violet_md", "violet_lt"],
        "ruby": ["cloak_dk", "cloak_md", "ember_md", "ember_lt", "glint"],
        "amethyst": ["arcane_dk", "arcane_dk", "arcane", "arcane_hi", "glint"],
        "jade": ["gold_ink", "jade_dk", "jade_md", "jade_lt", "glint"]}
_step = lambda way: {c: r[max(0, min(len(r) - 1, i + way))] for r in reversed(list(RAMP.values())) for i, c in enumerate(r)}
DARKER, LIGHTER = _step(-1), _step(1)
DARKER.update(cloak_md="cloak_dk", oak_lt="oak_md", ice_deep="ice_deep", ink="ink")
LIGHTER.update(gold_hi="glint", steel_lt="glint", ice_lt="glint", oak_lt="gold_hi", bone_lt="glint")


LIGHT = (-.42, -.91)                             # from the upper left, and rather more from above: a guard has a lit side too


class View:
    """How a weapon is looked at: turned clockwise by deg from its place on the card, at size s. The light stays at the
    upper left of the screen; (lu, lv) is where it comes from, seen from the weapon."""

    def __init__(self, deg=0, s=1.0, hot=False):
        t = math.radians(deg - 45)
        self.ax, self.ay = math.cos(t), math.sin(t)
        self.nx, self.ny = -self.ay, self.ax
        self.lu, self.lv = self.ax * LIGHT[0] + self.ay * LIGHT[1], self.nx * LIGHT[0] + self.ny * LIGHT[1]
        self.s, self.hot = s, hot
        self.fine = s > .8                       # near enough for a fuller, a wire, a nick
        self.least = .98 / s                     # half a pixel and a bit: nothing gets thinner than a pixel

    def tone(self, mat, nu, nv, mid=2.0, gain=1.5):
        """The colour of a material whose surface leans towards (nu, nv), each -1 to 1."""
        r = RAMP[mat]
        k = mid + gain * (nu * self.lu + nv * self.lv) + (1.2 if self.hot else 0)
        return r[max(0, min(len(r) - 1, math.floor(k + .5)))]


CARD = View()


def cell(u, v):
    """The card's pixel that a place falls in, counted from the crossing: for marks that are drawn pixel by pixel."""
    return round((u + v) / 2), round((v - u) / 2)


def point(u1, slope, *pts):
    """knots() that end in a clean point at u1: two pixels before the last one, and from there `slope` wider with each step."""
    f = knots(*pts)
    return lambda u: 0 if u >= u1 - .5 else min(f(u), max(1, (u1 - u) * slope))


def knots(*pts):
    """A measure along the weapon: straight lines between (u, value) points."""
    us, vs = [p[0] for p in pts], [p[1] for p in pts]
    return lambda u: float(np.interp(u, us, vs))


# ------------------------------------------------------------------ parts: each returns part(u, v, view) -> colour or None
def blade(left, right, u0, u1, section):
    """left(u), right(u): how far it reaches to either side. section(u, v, dl, dr, view): its colour, dl and dr being how
    far inside the left and the right edge that place is."""
    def part(u, v, w):
        if not u0 <= u <= u1:
            return None
        a, b = left(u), right(u)
        if a < 0 or b < 0:
            return None
        if not w.fine and a + b < 2 * w.least:
            a = b = w.least
        return section(u, v, v + a, b - v, w) if -a - .01 <= v <= b + .01 else None
    return part


def tube(mat, path, skin=None, mid=2.0, gain=1.7, flat=0):
    """A round bar along path [(u, v, radius)], thicker and thinner on the way. skin(u, v, n, view) may colour it itself."""
    def part(u, v, w):
        best = None
        for (u0, v0, r0), (u1, v1, r1) in zip(path, path[1:]):
            du, dv = u1 - u0, v1 - v0
            t = max(0, min(1, ((u - u0) * du + (v - v0) * dv) / (du * du + dv * dv or 1)))
            r = max(r0 + (r1 - r0) * t, w.least)
            ou, ov = u - u0 - du * t, v - v0 - dv * t
            d = math.hypot(ou, ov)
            if d <= r + .01 and (best is None or d / r < best[0]):
                best = (d / r, ou / r, ov / r)
        if best is None:
            return None
        _, nu, nv = best
        got = skin(u, v, (nu, nv), w) if skin and w.fine else None
        return got or w.tone(mat, nu, nv, mid, gain)
    return part


def ball(mat, u0, v0, r, mid=2.2, gain=2.0, sides=0, table=0.0, skin=None):
    """A knob; with sides, a cut stone: flat facets round a table that faces us."""
    def part(u, v, w):
        rr = max(r, w.least * 1.3)
        ou, ov = (u - u0) / rr, (v - v0) / rr
        d = math.hypot(ou, ov)
        if d > 1.01:
            return None
        got = skin(u - u0, v - v0, (ou, ov), w) if skin and w.fine else None
        if got:
            return got
        if sides and d <= table:
            return w.tone(mat, 0, 0, mid)
        if sides and d > 0:
            a = (math.floor(math.atan2(ov, ou) / (2 * math.pi) * sides) + .5) * 2 * math.pi / sides
            ou, ov = math.cos(a), math.sin(a)
        return w.tone(mat, ou, ov, mid, gain)
    return part


def ring(mat, u0, v0, r, thick, mid=2.4, gain=2.0):
    def part(u, v, w):
        ou, ov = u - u0, v - v0
        d = math.hypot(ou, ov)
        t = max(thick, w.least * 1.5)
        if not r - t <= d <= r + .01:
            return None
        k = (d - (r - t / 2)) / (t / 2)                       # -1 on the inner side, 1 on the outer
        return w.tone(mat, ou / d * k, ov / d * k, mid, gain)
    return part


def plate(mat, pts, bevel=2.0, mid=2.0, gain=1.5, both=True, skin=None):
    """A flat piece cut from sheet, its rim ground off; both: and its mirror image on the other side of the weapon."""
    if sum(u0 * v1 - u1 * v0 for (u0, v0), (u1, v1) in zip(pts, pts[1:] + pts[:1])) < 0:
        pts = pts[::-1]                                       # one way round, so that a side's normal points outwards

    def inside(u, v):
        hit = False
        for (u0, v0), (u1, v1) in zip(pts, pts[1:] + pts[:1]):
            if (v0 > v) != (v1 > v) and u < (u1 - u0) * (v - v0) / (v1 - v0) + u0:
                hit = not hit
        return hit

    def part(u, v, w):
        side = 1
        if both and v < 0:
            v, side = -v, -1
        near, on = 1e9, None
        for (u0, v0), (u1, v1) in zip(pts, pts[1:] + pts[:1]):
            du, dv = u1 - u0, v1 - v0
            t = max(0, min(1, ((u - u0) * du + (v - v0) * dv) / (du * du + dv * dv or 1)))
            d = math.hypot(u - u0 - du * t, v - v0 - dv * t)
            if d < near:
                near, on = d, (dv, -du)
        if not inside(u, v) and near > (.35 if w.fine else w.least * .8):
            return None
        got = skin(u, v * side, near, w) if skin and w.fine else None
        if got:
            return got
        n = math.hypot(*on) or 1
        nu, nv = on[0] / n, on[1] / n
        return w.tone(mat, nu, nv * side, mid, gain) if near < bevel else w.tone(mat, 0, 0, mid)
    return part


# ------------------------------------------------------------------ sections and skins
def fullered(mat="steel", bevel=2, half=1, until=1e9, bands=(), shade=6, ends=None):
    """A sword's cross-section, from the light side: a bright ground edge, the flat, the fuller (its near wall in the dark, its
    far wall lit), the flat again in half shade, the dark bevel, and a cold line of bounced light on the very edge.
    bands: [(u, how long, how much)], where the polish mirrors something lighter or darker than the room. ends: a skin for
    what lies in the fuller."""
    def section(u, v, dl, dr, w):
        low = -.9 if u < shade else 0                         # the first steps stand in the guard's shade
        if not w.fine:
            if ends and abs(v) < max(half, w.least) * .7 and shade < u < until:
                return "arcane" if u % 9 < 5 else "arcane_dk"
            return w.tone(mat, 0, -1 if v < 0 else 1, 2.1 + low / 2, 1.3)
        up = sum(much for at, long, much in bands if abs(u + v * .5 - at) <= long / 2)
        if dl < bevel:
            return w.tone(mat, 0, -1, 2.1 + low + up * .8 + (.25 if dl < 1 else 0), 1.0)
        if dr < bevel:
            return w.tone(mat, 0, 1, (2.4 if dr < 1 else 1.4) + low / 2 + max(0, up) * .5, .9)
        if abs(v) <= half and u < until:
            got = ends and ends(u, v)
            if got:
                return got
            return w.tone(mat, 0, 1 if v <= -half else -1 if v >= half else .3, 1.2 + low / 2, 1.3)
        return w.tone(mat, 0, -.6 if v < 0 else .4, 1.9 + low + up, .9)
    return section


def ground(edge, chips=None, stains=(), fuller=None, shade=7, sheen=(0, 0)):
    """A worn, single-edged blade: a lit back, a flat dulled by use, and along edge(u) the bright line of the whetstone.
    chips {u: how deep} are bites out of the edge, stains the pixels (cell) where rust sits, fuller (u0, u1) a groove along
    the back, sheen (from, to) where the flat still shines."""
    chips = chips or {}

    def section(u, v, dl, dr, w):
        if not w.fine:
            return w.tone("iron", 0, -1 if v < 1 else 1, 2.2, 1.3)
        d, low = edge(u) - v, -.8 if u < shade else 0
        if cell(u, v) in stains:
            return "oak_md"
        if dl < 1:
            return w.tone("iron", 0, -1, 2.6 + low, 1)
        if d < 3:
            return w.tone("iron", 0, 1 if d >= 2 else 0, (3 if d < 1 else 2) + low, 1)
        if fuller and -1 <= v <= 0 and fuller[0] < u < fuller[1]:
            return w.tone("iron", 0, 1 if v < 0 else -1, 1.9, 1.1)
        return w.tone("iron", 0, 0, 2 + low + (1 if sheen[0] < u + v < sheen[1] else 0), .6)
    return section, lambda u: edge(u) - chips.get(round(u), 0)


def ridged(mat="steel", bands=(), shade=4, bevel=1):
    """A blade with a ridge down its middle: one face in the light, the other in the shade, a hard line between them."""
    def section(u, v, dl, dr, w):
        low = -.9 if u < shade else 0
        if not w.fine:
            return w.tone(mat, 0, -1 if v < 0 else 1, 2.1 + low / 2, 1.3)
        up = sum(much for at, long, much in bands if abs(u + v * .5 - at) <= long / 2)
        if dl < bevel:
            return w.tone(mat, 0, -1, 2.9 + low, 1.0)
        if dr < bevel and v > 0:
            return w.tone(mat, 0, 1, 2.6 + low / 2, .9)
        if v == 0:
            return w.tone(mat, 0, 1, 1.4 + low / 2, 1.2)
        return w.tone(mat, 0, -.8 if v < 0 else .8, 1.9 + low + (up if v < 0 else 0), 1.1)
    return section


def wound(mat, turn=6, lean=1, wire=None, groove=1.4):
    """A grip wound with leather, each turn a small roll with a dark line after it; wire: a second, gold turn in that line."""
    def skin(u, v, n, w):
        k = (u + lean * v) % turn
        if k < groove:
            return w.tone(wire, 0, n[1], 2.6, 1.8) if wire else w.tone(mat, 0, n[1], .4, 1.0)
        return w.tone(mat, 0, n[1], 2.0 + (.5 if k > turn - 2 else 0), 1.7)
    return skin


def grain(mat="oak", bands=(), hold=None):
    """A shaft: long streaks in the wood, bands [(u0, u1, material)] round it, hold (u0, u1, skin) for the hand."""
    def skin(u, v, n, w):
        for u0, u1, m in bands:
            if u0 <= u <= u1:
                return w.tone(m, 0, n[1], 2.7, 2.0)
        if hold and hold[0] <= u <= hold[1]:
            return hold[2](u, v, n, w)
        streak = (int(u // 2) * 7 + int(v) * 13) % 11
        return w.tone(mat, 0, n[1], 2.2 - (.9 if streak < 2 else 0), 1.6)
    return skin


# ------------------------------------------------------------------ from parts to pixels
def look(parts, u, v, w):
    for i, part in enumerate(parts):
        c = part(u, v, w)
        if c:
            return c, i
    return None, -1


def strike(parts, places, shape, w, casts=True):
    """Draws the parts: places gives (x, y, u, v) for the pixels to ask. Where a higher part lies up-left of a lower one it
    throws a shadow on it. Returns the picture and which part each pixel belongs to."""
    a, who = np.zeros(shape, np.uint8), np.full(shape, -1)
    for x, y, u, v in places:
        c, i = look(parts, u, v, w)
        if c:
            a[y, x], who[y, x] = P[c], i
    if casts:
        b = a.copy()
        for y, x in zip(*np.nonzero(a)):
            if y and x and any(0 <= who[q] < who[y, x] for q in ((y - 1, x - 1), (y, x - 1), (y - 1, x))):
                b[y, x] = P[DARKER.get(NAME[a[y, x]], NAME[a[y, x]])]
        a = b
    return a, who


def outline(a):
    f = np.pad(a > 0, 1)
    near = f[:-2, 1:-1] | f[2:, 1:-1] | f[1:-1, :-2] | f[1:-1, 2:]
    out = a.copy()
    out[near & (a == 0)] = P["ink"]
    return out


def lone(f, keep=()):
    """Pixels whose colour none of their eight neighbours share."""
    pad = np.pad(f, 1)
    for y, x in zip(*np.nonzero(f)):
        if f[y, x] == P["ink"] or f[y, x] in keep:
            continue
        nb = pad[y:y + 3, x:x + 3].flatten().tolist()
        nb.pop(4)
        if f[y, x] not in nb:
            yield int(x), int(y), nb


def settle(a, who, keep=()):
    """Sweeps up single pixels that belong to nothing: each takes the commonest colour round it, of its own part if it can. Colours in
    keep may stand alone."""
    out = a.copy()
    for _ in range(9):
        strays = list(lone(out, keep))
        if not strays:
            break
        for x, y, _ in strays:
            near = [(out[q], who[q]) for q in ((y + dy, x + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dx or dy)
                    if 0 <= q[0] < a.shape[0] and 0 <= q[1] < a.shape[1] and out[q]]
            own = [c for c, i in near if i == who[y, x]] or [c for c, _ in near]
            if own:
                out[y, x] = max(sorted(set(own)), key=own.count)
    return out


# ------------------------------------------------------------------ files
def save(a, path):
    """A PNG that carries only the colours it uses: most sheets here are smaller than a whole palette."""
    from PIL import Image
    used = [0] + [i for i in range(1, len(PALETTE)) if (a == i).any()]
    lut = np.zeros(256, np.uint8)
    lut[used] = np.arange(len(used))
    im = Image.fromarray(lut[a], "P")
    im.putpalette(RGB[used].flatten().tolist())
    im.save(path, optimize=True, transparency=0, bits=1 if len(used) <= 2 else 2 if len(used) <= 4 else 4 if len(used) <= 16 else 8)


def rgba(a, scale=1):
    im = np.zeros(a.shape + (4,), np.uint8)
    im[..., :3] = RGB[a]
    im[..., 3] = (a > 0) * 255
    return np.kron(im, np.ones((scale, scale, 1), np.uint8)) if scale > 1 else im
