"""The painter's hand: cuts a Stage into stones, wears them, and works out how the light lies on them.

A Paint holds one picture in the making:
  tone    the stone's own shade, in steps of STONE (0 is the void of a joint, 2 to 4 a face); it goes into the picture
  own     palette index where a pixel is not stone but bone, iron, cloth or glass (-1 where it is)
  sid     which stone a pixel belongs to: a whole stone takes one shade and, but for its edges and shadows, one light
  ex, ey  which way a worn edge leans on the screen: (0, -1) is a top edge
  level   how much light falls there, in bands; owner says whose it is (see light_map)
"""
import numpy as np
from scenekit import *
from stage import FAR


DARKER = np.arange(len(NAMES))
for a, b in (("bone", "bone_d"), ("bone_d", "ash"), ("ash", "plum"), ("lav", "dusk"), ("dusk", "face"), ("plum", "face"), ("face", "shade"), ("gold", "wine"),
             ("crim", "blood"), ("blood", "wine"), ("wine", "ink"), ("moss", "moss_d")):
    DARKER[IDX[a]] = IDX[b]


def rng(seed):
    return np.random.RandomState(seed)


def uneven(lo, hi, a, b, seed):
    """Cuts from lo to hi, a to b apart."""
    r = rng(seed)
    out = [lo - r.uniform(0, b)]
    while out[-1] < hi:
        out.append(out[-1] + r.uniform(a, b))
    return np.array(out)


def courses(u, v, seed, rows=(7, 11), cols=(10, 20), only=None):
    """Courses of stones of many sizes. Gives (row, stone, the place in the stone 0..1 each way, a number of its own 0..1)."""
    m = np.ones(u.shape, bool) if only is None else only
    row, col = np.zeros(u.shape, np.int64), np.zeros(u.shape, np.int64)
    fu, fv, own = (np.zeros(u.shape) for _ in range(3))
    if not m.any():
        return row, col, fu, fv, own
    cv = uneven(v[m].min() - 1, v[m].max() + 1, *rows, seed)
    r = np.searchsorted(cv, v[m]) - 1
    uu, cc, ff = u[m], np.zeros(r.shape, np.int64), np.zeros(r.shape)
    lo, hi = uu.min() - 1, uu.max() + 1
    for k in np.unique(r):
        q = r == k
        cu = uneven(lo, hi, *cols, seed * 131 + int(k) + 7)
        c = np.searchsorted(cu, uu[q]) - 1
        cc[q], ff[q] = c, (uu[q] - cu[c]) / (cu[c + 1] - cu[c])
    row[m], col[m], fu[m] = r, cc, ff
    fv[m] = (v[m] - cv[r]) / (cv[r + 1] - cv[r])
    own[m] = hash2(r, cc, seed)
    return row, col, fu, fv, own


def noise(x, y, size, seed):
    """Lumps about size across, 0 to 1."""
    gx, gy = x / size, y / size
    x0, y0 = np.floor(gx).astype(np.int64), np.floor(gy).astype(np.int64)
    fx, fy = gx - x0, gy - y0
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    h = lambda a, b: hash2(a, b, seed)
    return (h(x0, y0) * (1 - fx) + h(x0 + 1, y0) * fx) * (1 - fy) + (h(x0, y0 + 1) * (1 - fx) + h(x0 + 1, y0 + 1) * fx) * fy


def shifted(a, dy, dx, fill=0):
    out = np.full_like(a, fill)
    H_, W_ = a.shape
    out[max(0, dy):H_ + min(0, dy), max(0, dx):W_ + min(0, dx)] = a[max(0, -dy):H_ + min(0, -dy), max(0, -dx):W_ + min(0, -dx)]
    return out


class Paint:
    def __init__(self, st):
        self.st = st
        self.tone = np.zeros((H, W))
        self.own = np.full((H, W), -1)
        self.sid = np.zeros((H, W), np.int64)
        self.rnd = np.full((H, W), 0.5)
        self.ex, self.ey = np.zeros((H, W)), np.zeros((H, W))
        self.joint = np.zeros((H, W), bool)
        self.flat = np.zeros((H, W), bool)       # surfaces whose stones take one light each
        self.level = np.zeros((H, W))
        self.owner = np.zeros((H, W), np.int64)
        self.best = np.zeros((H, W))
        self.protect = np.zeros((H, W), bool)
        self.next = 1

    # ---- stones ----
    def lay(self, mask, u, v, seed, tone=3.0, vary=1.0, rows=(7, 11), cols=(10, 20), flat=True):
        row, col, fu, fv, own = courses(u, v, seed, rows, cols, mask)
        self.sid = np.where(mask, self.next * 10 ** 9 + row * 10 ** 4 + col, self.sid)
        self.next += 1
        self.rnd = np.where(mask, own, self.rnd)
        self.tone = np.where(mask, tone + (own - 0.5) * 2 * vary, self.tone)
        self.flat |= mask & flat
        return fu, fv, own

    def pieces(self, mask, n, seed, tone=3.0, vary=0.6, flat=True):
        """Stones that are numbered already: the wedges of an arch, the drums of a column."""
        n = np.floor(n).astype(np.int64)
        own = hash2(n, n * 7 + 3, seed)
        self.sid = np.where(mask, self.next * 10 ** 9 + n + 5000, self.sid)
        self.next += 1
        self.rnd = np.where(mask, own, self.rnd)
        self.tone = np.where(mask, tone + (own - 0.5) * 2 * vary, self.tone)
        self.flat |= mask & flat

    def joints(self, deep=0.6, chip=0.45):
        """Joints one pixel wide where two stones meet, and the worn edges on either side of them. Where a nearer thing stands before
        a farther one there is no joint: the farther one goes dark at the seam and the nearer one keeps its edge."""
        st, sid, what, Z = self.st, self.sid, self.st.what, self.st.Z
        up, left = shifted(sid, 1, 0, -1), shifted(sid, 0, 1, -1)
        same_u, same_l = shifted(what, 1, 0, -1) == what, shifted(what, 0, 1, -1) == what
        real = sid > 0
        j = real & (((sid != up) & same_u & (up > 0)) | ((sid != left) & same_l & (left > 0)))
        far = np.zeros((H, W), bool)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            wz, ww = shifted(Z, dy, dx, FAR), shifted(what, dy, dx, 0)
            far |= (ww != what) & (ww > 0) & (wz < Z * 0.97)
        self.behind = far
        self.joint = j
        n = lambda a, dy, dx: shifted(a, dy, dx, False)
        solid = real & ~j
        edge = lambda dy, dx: solid & (n(j, dy, dx) | (shifted(what, dy, dx, 0) != what))
        t, b, l, r = edge(1, 0), edge(-1, 0), edge(0, 1), edge(0, -1)
        self.ey = np.where(t & ~b, -1.0, np.where(b & ~t, 1.0, 0.0))
        self.ex = np.where(l & ~r, -1.0, np.where(r & ~l, 1.0, 0.0))
        k = np.where((self.ex != 0) & (self.ey != 0), 0.7071, 1.0)
        self.ex, self.ey = self.ex * k, self.ey * k
        # chipped corners: a stone in two or so has lost one
        pick = np.floor(self.rnd * 977) % 4
        for q, (a, c) in enumerate(((t, l), (t, r), (b, l), (b, r))):
            gone = a & c & (pick == q) & (np.floor(self.rnd * 613) % 10 < chip * 10)
            self.joint |= gone
            self.ex[gone] = self.ey[gone] = 0
        self.tone = np.where(self.joint, np.minimum(self.tone, deep), self.tone)

    def wear(self, mask, where, seed, size=6.0, amount=0.3, step=-1):
        """Stones worn darker from their edges in: clusters of one shade, never single pixels. where: what lay() gave back."""
        st, P, (fu, fv, _) = self.st, self.st.P, where
        a = np.where(np.abs(st.N[0]) > 0.7, P[2], P[0])
        b = np.where(np.abs(st.N[1]) > 0.7, P[2], P[1])
        rim = np.maximum(np.abs(fu - 0.5), np.abs(fv - 0.5)) * 2
        spot = mask & (noise(a, b * 1.3, size, seed) + 0.55 * rim ** 2 > 1.32 - amount) & ~self.joint
        self.tone = np.where(spot, np.maximum(self.tone + step, 2), self.tone)

    def crack(self, x, y, steps, seed, lean=(0.4, 1.0), on=None):
        """A crack that wanders over the stones from (x, y): dark, with one lip that catches light."""
        r = rng(seed)
        fx, fy = float(x), float(y)
        path = []
        dirx, diry = lean
        for _ in range(steps):
            path.append((int(fx), int(fy)))
            fx += dirx + r.uniform(-0.9, 0.9)
            fy += diry + r.uniform(-0.35, 0.35)
        for i, j in path:
            if 0 <= i < W and 0 <= j < H and (on is None or on[j, i]):
                self.tone[j, i] = min(self.tone[j, i], 0.9)
                self.joint[j, i] = True
                self.ex[j, i] = self.ey[j, i] = 0
                if i + 1 < W and not self.joint[j, i + 1]:
                    self.ex[j, i + 1] = -0.9

    def put(self, rows, x0, y0, key, z=None, face=None, protect=True):
        """A small hand-made sprite, straight on whole pixels. face: letters to the way they lean, as {letter: (ex, ey)}."""
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                x, y = x0 + i, y0 + j
                if ch in ". " or not (0 <= x < W and 0 <= y < H):
                    continue
                self.own[y, x] = IDX[key[ch]]
                self.joint[y, x] = False
                self.ex[y, x], self.ey[y, x] = (face or {}).get(ch, (0, 0))
                self.sid[y, x] = 0
                self.flat[y, x] = False
                if z is not None:
                    self.st.Z[y, x] = z
                    self.st.N[:, y, x] = (0, 0, -1)
                if protect:
                    self.protect[y, x] = True

    # ---- light ----
    def ambient(self, amount, hollow, top=0.35, near=0.0):
        """The room's own dim light. It comes from nowhere, so it only tells hollows from open faces and tops from undersides."""
        t = np.clip(self.st.D / np.minimum(self.st.Z, 1000), 0, 3)
        a = (amount + near * np.clip(t - 1, 0, 1.6)) * (1 - 0.75 * hollow)
        a = a + np.where(self.flat, (self.rnd - 0.5) * 0.35, 0)
        a = a - self.ey * top * 0.8 - self.ex * top * 0.3
        self.level += np.maximum(0, a)

    def lamp(self, at, power, reach, owner, hollow=None, wrap=0.35, relief=0.75, lift=9.0, seen=None, whole=0.85, curve=1.5, skip=(), only=None, jitter=0.3):
        """Light from a flame at a point in the room. power: the bands it gives right beside it."""
        st = self.st
        P, N = st.P, st.N
        d = np.stack([at[k] - P[k] for k in range(3)])
        dist = np.sqrt((d ** 2).sum(0))
        ndl = (d * N).sum(0) / np.maximum(dist, 1e-3)
        fall = np.clip(1 - dist / reach, 0, 1) ** curve
        e = power * fall * np.clip((ndl + wrap) / (1 + wrap), 0, 1)
        # a whole stone takes one light
        flat = self.flat & ~self.joint
        ids = np.where(flat, self.sid, -1)
        mean = region_mean(ids, e)
        e = np.where(flat, mean * whole + e * (1 - whole), e)
        e = np.where(flat, e * (1 + (self.rnd - 0.5) * jitter), e)
        # worn edges lean to the flame or away from it, the more so the lower it stands over the stone
        sx, sy = st.project(*at)
        vx, vy = sx - st.xs, sy - st.ys
        far = np.sqrt(vx ** 2 + vy ** 2) + 1e-3
        e = e * (1 + relief * (self.ex * vx + self.ey * vy) / (far + lift))
        see = st.lit(at, skip=skip) if seen is None else seen
        if hollow is not None:
            e = e * (1 - 0.45 * hollow)
        e = np.where(see, e, e * 0.08)
        if only is not None:
            e = np.where(only, e, 0)
        self.level += e
        take = e > np.maximum(self.best, 0.22)
        self.owner = np.where(take, owner, self.owner)
        self.best = np.maximum(self.best, e)
        return see

    def dim_top(self, dark=16, clear=27, k=0.5):
        """The first rows are kept dark: the top bar's text lies straight on them."""
        self.level *= k + (1 - k) * np.clip((self.st.ys - dark) / (clear - dark), 0, 1)

    def sink(self, below=0.9, deep=0.35):
        """What is not stone is painted a shade darker where little light reaches it, and two where next to none does, so it has a dark side."""
        for limit in (below, deep):
            m = (self.own >= 0) & (self.level < limit)
            self.own = np.where(m, DARKER[np.maximum(self.own, 0)], self.own)

    # ---- what goes into the files ----
    def picture(self):
        """The unlit picture: palette indices."""
        s = shade(STONE, np.round(self.tone))
        return np.where(self.own >= 0, self.own, s).astype(np.int64)

    # ---- growth and wear ----
    def cracks(self, mask, n, seed, within, steps=(7, 16)):
        """n cracks that start from a joint somewhere in the box (x0, x1, y0, y1)."""
        r = rng(seed)
        x0, x1, y0, y1 = within
        js, is_ = np.nonzero(mask & self.joint)
        ok = (is_ >= x0) & (is_ < x1) & (js >= y0) & (js < y1)
        js, is_ = js[ok], is_[ok]
        for _ in range(n if len(js) else 0):
            k = r.randint(len(js))
            side = 1 if r.uniform() < 0.5 else -1
            self.crack(is_[k], js[k], r.randint(*steps), r.randint(10 ** 6), (side * r.uniform(0.2, 0.9), 1.0), on=mask)

    def moss(self, mask, seed, amount=0.4, size=7.0, drop=2):
        """Moss on the tops of stones and ledges, hanging over the edge in tufts."""
        st, P = self.st, self.st.P
        n = noise(st.xs, st.ys * 0.6, size, seed)
        fine = hash2(st.xs.astype(np.int64), st.ys.astype(np.int64) // 97, seed + 1)
        root = mask & (self.own < 0) & ((self.ey < 0) | (self.joint & shifted(~self.joint, -1, 0, False))) & (n > 1 - amount)
        grown = root.copy()
        for k in range(1, drop + 1):
            grown |= shifted(root & (fine < (n - 1 + amount) * 3.2 / k), k, 0, False) & mask
        grown &= self.own < 0
        top = grown & ~shifted(grown, 1, 0, False)
        self.own = np.where(grown, np.where(top, IDX["moss"], IDX["moss_d"]), self.own)
        self.joint &= ~grown
        self.ey = np.where(grown, np.where(top, -0.8, 0), self.ey)
        self.ex = np.where(grown, 0, self.ex)
        return grown

    def streaks(self, mask, seed, amount=0.05, length=16):
        """Damp that ran down the wall, a shade darker, two pixels wide at the top and one where it dries."""
        xs, ys = self.st.xs.astype(np.int64), self.st.ys.astype(np.int64)
        for w in (0, 1):
            col, part = xs - w, ys // length
            n = length * (0.35 + 0.65 * hash2(col, part, seed + 3)) * (0.55 if w else 1)
            on = mask & (hash2(col, part, seed) < amount) & (ys % length < n) & ~self.joint
            self.tone = np.where(on, np.maximum(self.tone - 1, 2), self.tone)

    def even(self, at, reach, tone=3.3):
        """Near a flame the stones are washed clean of their own shades, so the brightest place is the one beside it."""
        d = np.sqrt(sum((self.st.P[k] - at[k]) ** 2 for k in range(3)))
        k = region_mean(np.where(self.flat, self.sid, -1), np.clip(1.6 - d / reach, 0, 1)) * (self.flat & ~self.joint)
        self.tone = self.tone * (1 - k) + tone * k

    def web(self, x, y, size, dx, dy, tone=4.6):
        """A cobweb in a corner: dx and dy, 1 or -1, say which way it spreads."""
        dots = set()
        for a in np.linspace(0, np.pi / 2, 3):
            for r in range(size):
                dots.add((int(round(np.cos(a) * r)), int(round(np.sin(a) * r))))
        for ring in range(size // 3 + 1, size, 4):
            for k in range(2):
                a0, a1 = np.pi / 4 * k, np.pi / 4 * (k + 1)
                p0, p1 = (np.array([np.cos(a) * ring, np.sin(a) * ring]) for a in (a0, a1))
                for t in np.linspace(0, 1, ring * 2):
                    q = p0 * (1 - t) + p1 * t
                    q = q * (1 - 0.12 * np.sin(np.pi * t))
                    dots.add((int(round(q[0])), int(round(q[1]))))
        for i, j in dots:
            px, py = x + dx * i, y + dy * j
            if 0 <= px < W and 0 <= py < H:
                self.tone[py, px] = tone
                self.own[py, px] = -1
                self.joint[py, px] = False
                self.sid[py, px], self.flat[py, px] = 0, False
                self.st.N[:, py, px] = (0, 0, -1)
                self.ex[py, px] = self.ey[py, px] = 0

    def haze(self, z0, z1, towards=2.6, most=0.8):
        """Air: what lies past z0 loses its contrast and goes over to one dim shade, all of it nearly by z1. It is taken from the light as well."""
        k = np.clip((self.st.Z - z0) / (z1 - z0), 0, 1) * most
        self.tone = np.where(self.own < 0, self.tone * (1 - k) + towards * k, self.tone)
        self.air = k
