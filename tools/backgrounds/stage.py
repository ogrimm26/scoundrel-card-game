"""A room as solid things, looked at from where the player stands.

A scene is built from walls (planes) and solids (distance functions), in the room's own measure: x to the right, y down, z
away from the eye, and one unit is one pixel at z = 100, where the back wall stands. Every pixel asks what it sees (look),
which way that faces, and whether each flame sees it too (lit). So a column is round because it is, and its shadow falls
where it would. What comes out is still pixel art: the painter (masonry.py, scenes.py) cuts all this into whole stones and
hard steps, and nothing here is ever blended into the picture.
"""
import numpy as np
from scenekit import W, H

FAR = 1e6


# ---- solids: f(x, y, z) gives the distance to the surface, less than nothing inside ----

def box(x0, x1, y0, y1, z0, z1, round_=0.0):
    c = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    h = (abs(x1 - x0) / 2 - round_, abs(y1 - y0) / 2 - round_, abs(z1 - z0) / 2 - round_)

    def f(x, y, z):
        qx, qy, qz = np.abs(x - c[0]) - h[0], np.abs(y - c[1]) - h[1], np.abs(z - c[2]) - h[2]
        out = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2 + np.maximum(qz, 0) ** 2)
        return out + np.minimum(np.maximum(np.maximum(qx, qy), qz), 0) - round_
    return f, (min(x0, x1), max(x0, x1), min(y0, y1), max(y0, y1), min(z0, z1), max(z0, z1))


def turned(x0, z0, profile):
    """A shaft turned on a lathe, standing up. profile: [(y, radius), ...] from top to bottom."""
    ys = np.array([p[0] for p in profile], float)
    rs = np.array([p[1] for p in profile], float)
    big = rs.max()

    def f(x, y, z):
        d = np.sqrt((x - x0) ** 2 + (z - z0) ** 2) - np.interp(y, ys, rs)
        return np.maximum(np.maximum(d * 0.75, ys[0] - y), y - ys[-1])
    return f, (x0 - big, x0 + big, ys[0], ys[-1], z0 - big, z0 + big)


def rod(a, b, r):
    """A round bar from a to b."""
    a, b = np.array(a, float), np.array(b, float)
    ab = b - a
    n = max(1e-9, float(ab @ ab))

    def f(x, y, z):
        px, py, pz = x - a[0], y - a[1], z - a[2]
        h = np.clip((px * ab[0] + py * ab[1] + pz * ab[2]) / n, 0, 1)
        return np.sqrt((px - h * ab[0]) ** 2 + (py - h * ab[1]) ** 2 + (pz - h * ab[2]) ** 2) - r
    lo, hi = np.minimum(a, b) - r, np.maximum(a, b) + r
    return f, (lo[0], hi[0], lo[1], hi[1], lo[2], hi[2])


def ball(x0, y0, z0, r, sx=1.0, sy=1.0, sz=1.0):
    k = min(sx, sy, sz)
    return (lambda x, y, z: (np.sqrt(((x - x0) / sx) ** 2 + ((y - y0) / sy) ** 2 + ((z - z0) / sz) ** 2) - r) * k,
            (x0 - r * sx, x0 + r * sx, y0 - r * sy, y0 + r * sy, z0 - r * sz, z0 + r * sz))


def hole2d(cx, hw, spring, r, bottom):
    """How far a point is outside an arch's opening, in the wall's own plane. Pointed, or round where r = hw."""
    lc, rc = cx + hw - r, cx - hw + r

    def s(x, y):
        up = np.maximum(np.sqrt((x - lc) ** 2 + (y - spring) ** 2), np.sqrt((x - rc) ** 2 + (y - spring) ** 2)) - r
        down = np.maximum(np.abs(x - cx) - hw, y - bottom)
        return np.where(y < spring, up, down)
    return s


def apex(hw, r):
    return float(np.sqrt(max(0.0, 2 * r * hw - hw * hw)))


def pierced(x0, x1, y0, y1, z0, z1, hole):
    """A wall with an opening right through it."""
    f0, b = box(x0, x1, y0, y1, z0, z1)
    return (lambda x, y, z: np.maximum(f0(x, y, z), -hole(x, y))), b


def moulding(hole, off, rx, rz, z, bounds):
    """A roll of stone that follows an arch: off from the opening's edge, rx wide and rz proud of the wall at z."""
    k = min(rx, rz)
    return (lambda x, y, z_: (np.sqrt(((hole(x, y) - off) / rx) ** 2 + ((z_ - z) / rz) ** 2) - 1) * k * 0.9,
            (*bounds, z - rz, z + rz))


def band(hole, inner, outer, z0, z1, bounds):
    """A flat ring of stone round an arch, inner to outer from its edge."""
    m, w, zm, zh = (inner + outer) / 2, (outer - inner) / 2, (z0 + z1) / 2, (z1 - z0) / 2
    return (lambda x, y, z: np.maximum(np.abs(hole(x, y) - m) - w, np.abs(z - zm) - zh)), (*bounds, z0, z1)


def tube(points, r):
    """A bent bar, a root or a rib through the given points."""
    rods = [rod(a, b, r)[0] for a, b in zip(points, points[1:])]
    p = np.array(points, float)
    lo, hi = p.min(0) - r, p.max(0) + r

    def f(x, y, z):
        d = rods[0](x, y, z)
        for g in rods[1:]:
            d = np.minimum(d, g(x, y, z))
        return d
    return f, (lo[0], hi[0], lo[1], hi[1], lo[2], hi[2])


def cut(solid, away):
    f, b = solid
    return (lambda x, y, z: np.maximum(f(x, y, z), -away(x, y, z))), b


def join(*solids):
    fs = [s[0] for s in solids]
    b = np.array([s[1] for s in solids])

    def f(x, y, z):
        d = fs[0](x, y, z)
        for g in fs[1:]:
            d = np.minimum(d, g(x, y, z))
        return d
    return f, (b[:, 0].min(), b[:, 1].max(), b[:, 2].min(), b[:, 3].max(), b[:, 4].min(), b[:, 5].max())


class Stage:
    """The room and everything in it. After look(): Z, P, N and what (the name's number) for every pixel."""

    def __init__(self, cx, cy, D=100.0):
        self.cx, self.cy, self.D = cx, cy, D
        ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
        self.xs, self.ys = xs + 0.5, ys + 0.5
        self.dx, self.dy = (self.xs - cx) / D, (self.ys - cy) / D
        self.len = np.sqrt(self.dx ** 2 + self.dy ** 2 + 1)
        self.things, self.names = [], ["nothing"]
        self.Z = np.full((H, W), FAR, np.float32)
        self.what = np.zeros((H, W), np.int32)
        self.N = np.zeros((3, H, W), np.float32)

    def name(self, n):
        if n not in self.names:
            self.names.append(n)
        return self.names.index(n)

    def mask(self, *names):
        return np.isin(self.what, [self.names.index(n) for n in names if n in self.names])

    def project(self, x, y, z):
        return self.cx + x * self.D / z, self.cy + y * self.D / z

    def plane(self, name, axis, at, within=None):
        """A flat wall seen from inside: axis 0 for a side wall at x = at, 1 for a floor or vault at y = at, 2 for one that faces the eye.
        within(x, y, z) says where there is any of it."""
        d = (self.dx, self.dy, np.ones_like(self.dx))[axis]
        with np.errstate(divide="ignore", invalid="ignore"):
            z = np.where(d * at > 1e-9, at / d, FAR).astype(np.float32)
        if within is not None:
            z = np.where(within(self.dx * z, self.dy * z, z), z, FAR)
        near = z < self.Z
        self.Z = np.where(near, z, self.Z)
        self.what[near] = self.name(name)
        n = [0.0, 0.0, 0.0]
        n[axis] = -np.sign(at)
        for k in range(3):
            self.N[k][near] = n[k]

    def add(self, name, solid, seen=True, casts=True):
        """A solid. seen=False: only its shadow is wanted. casts=False: it throws none."""
        self.things.append((name, solid[0], solid[1], casts))
        if not seen:
            return
        f, (x0, x1, y0, y1, z0, z1) = solid
        z0 = max(z0, 4.0)
        corners = [self.project(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
        i0, i1 = (int(np.clip(g(c[0] for c in corners) + o, 0, W)) for g, o in ((min, -1), (max, 2)))
        j0, j1 = (int(np.clip(g(c[1] for c in corners) + o, 0, H)) for g, o in ((min, -1), (max, 2)))
        if i1 <= i0 or j1 <= j0:
            return
        part = (slice(j0, j1), slice(i0, i1))
        dx, dy, ln, zb = (a[part].ravel() for a in (self.dx, self.dy, self.len, self.Z))
        z = np.full(dx.shape, z0 - 0.5, np.float32)
        live = np.arange(dx.size)
        hit = np.zeros(dx.size, bool)
        for _ in range(160):
            zz = z[live]
            d = f(dx[live] * zz, dy[live] * zz, zz)
            got = d < 0.012 * zz / 10
            hit[live[got]] = True
            zz = zz + np.maximum(d, 0.02) / ln[live]
            z[live] = np.where(got, z[live], zz)
            live = live[~got & (zz < np.minimum(z1 + 0.5, zb[live]))]
            if not live.size:
                break
        hit &= z < zb
        k = np.nonzero(hit)[0]
        if not k.size:
            return
        zz = z[k]
        x, y, e = dx[k] * zz, dy[k] * zz, 0.08
        n = np.stack([f(x + e, y, zz) - f(x - e, y, zz), f(x, y + e, zz) - f(x, y - e, zz), f(x, y, zz + e) - f(x, y, zz - e)])
        n /= np.maximum(1e-6, np.sqrt((n ** 2).sum(0)))
        jj, ii = np.unravel_index(k, (j1 - j0, i1 - i0))
        self.Z[jj + j0, ii + i0] = zz
        self.what[jj + j0, ii + i0] = self.name(name)
        self.N[:, jj + j0, ii + i0] = n

    @property
    def P(self):
        z = np.minimum(self.Z, 5000)
        return np.stack([self.dx * z, self.dy * z, z])

    def lit(self, at, skip=(), lift=0.6, sun=None):
        """Whether the point at sees each pixel's surface: True where nothing stands between them. sun: a way to look instead, the same everywhere."""
        P = self.P + self.N * lift
        free = np.ones(H * W, bool)
        p = P.reshape(3, -1)
        a = np.array(at, np.float32)[:, None]
        for name, f, b, casts in self.things:
            if not casts or name in skip:
                continue
            idx = np.nonzero(free)[0]
            o = p[:, idx]
            d = a - o if sun is None else np.repeat(np.array(sun, np.float32)[:, None], idx.size, 1)
            ln = np.sqrt((d ** 2).sum(0))
            with np.errstate(divide="ignore", invalid="ignore"):
                inv = 1.0 / np.where(np.abs(d) < 1e-6, 1e-6, d)
            t0, t1 = np.zeros(idx.size), np.ones(idx.size)
            for k in range(3):
                q0, q1 = (b[2 * k] - o[k]) * inv[k], (b[2 * k + 1] - o[k]) * inv[k]
                t0, t1 = np.maximum(t0, np.minimum(q0, q1)), np.minimum(t1, np.maximum(q0, q1))
            go = t0 < t1
            idx, o, d, ln, t0, t1 = idx[go], o[:, go], d[:, go], ln[go], t0[go], t1[go]
            t, live = t0.copy(), np.arange(idx.size)
            for _ in range(72):
                if not live.size:
                    break
                tt = t[live]
                s = f(o[0][live] + d[0][live] * tt, o[1][live] + d[1][live] * tt, o[2][live] + d[2][live] * tt)
                dark = s < 0.03
                free[idx[live[dark]]] = False
                tt = tt + np.maximum(s, 0.12) / ln[live]
                t[live] = tt
                live = live[~dark & (tt < t1[live])]
        return free.reshape(H, W)

    def hollow(self, reach=(1.5, 4, 8), planes=()):
        """How shut in each point is, 0 to 1: what makes corners and the feet of things dark. planes: (axis, at) of the walls to count."""
        P, N = self.P, self.N
        shut = np.zeros((H, W), np.float32)
        for r, w in zip(reach, (0.5, 0.3, 0.2)):
            q = (P + N * r).reshape(3, -1)
            near = np.full(q.shape[1], r, np.float32)
            for axis, at in planes:
                near = np.minimum(near, np.abs(at - q[axis]))
            for name, f, b, casts in self.things:
                if not casts:
                    continue
                m = np.ones(q.shape[1], bool)
                for k in range(3):
                    m &= (q[k] > b[2 * k] - r) & (q[k] < b[2 * k + 1] + r)
                i = np.nonzero(m)[0]
                if i.size:
                    near[i] = np.minimum(near[i], np.maximum(0, f(*q[:, i])))
            shut += w * (1 - near.reshape(H, W) / r)
        return np.clip(shut, 0, 1)
