"""The five Scoundrel dungeon scenes, painted at 480x270 (wide) or 240x480 (tall) in the locked palette.

Each scene function takes flicker (-1..1) and returns (buf, flames, protect):
  buf      palette-index image of the static scene for that light frame
  flames   list of (kind, x, y): animated flame sprites drawn on top in the game
  protect  pixels the lone-pixel cleanup must leave alone (hand-made sprites)
"""
import numpy as np
from scenekit import *
from props import throne_grid, banner_grid

# ---------- hand-made sprites ----------
TORCH = [  # 9x12, 4 frames; o lav outline, l lilac, w white core, d dusk tip
    ["....d....", "....l....", "...oll...", "...olo...", "..olwlo..", "..olwwlo.", ".olwwwlo.", ".olwwwlo.", ".oolwwlo.", "..oolloo.", "...oooo..", "....oo..."],
    [".....d...", "....ll...", "...oll...", "...olo...", "..oolwo..", "..olwwlo.", ".olwwwlo.", ".olwwwlo.", ".olwwlloo", "..olllo..", "...oooo..", "....oo..."],
    ["...d.....", "...l.....", "...oll...", "..olllo..", "..olwlo..", ".oolwwlo.", ".olwwwlo.", ".olwwwlo.", ".olwwloo.", "..oolloo.", "...oooo..", "....oo..."],
    [".........", "....d....", "....l....", "...olo...", "..ollwo..", "..olwwlo.", ".olwwwlo.", ".olwwwlo.", ".oolwwlo.", "..olllo..", "...oooo..", "....oo..."],
]
# Warm like the candles and braziers: the violet flame is kept for the one that marks a monster card.
TORCH_KEY = {"o": "scar", "l": "ember", "w": "ivory", "d": "crim"}

CAGE = [  # 19x34 hanging iron cage with a skull in it; k outline, s iron, h lit edge, b bone, a shaded bone, o hole
    ".........h.........",
    "........hks........",
    "........h.s........",
    "........hks........",
    ".........s.........",
    "........hks........",
    "........h.s........",
    "........hks........",
    "......kkkskkk......",
    "....kkhhhsssskk....",
    "...khhksskssksskk..",
    "..khkk.ks.sk.kkssk.",
    ".khk...ks.sk...kssk",
    ".kh...k.s.s.k...ssk",
    ".khhhhhhsssssssssk.",
    ".kh...k.s.s.k...sk.",
    ".kh...k.s.s.k...sk.",
    ".kh...bbbbbbb...sk.",
    ".kh..bbbbbbbbb..sk.",
    ".kh..boobbboob..sk.",
    ".kh..boobbboob..sk.",
    ".kh..abbbobbba..sk.",
    ".kh...bbbbbbb...sk.",
    ".kh...babababk..sk.",
    ".kh...k.s.s.k...sk.",
    ".kh..bbabbbbabb.sk.",
    ".khhhhhhsssssssssk.",
    "..kssssssssssssssk.",
    "...kkkkkkkkkkkkkk..",
    "......ks...ks......",
    "......ks...ks......",
    ".......s....s......",
]
CAGE_KEY = {"k": "ink", "s": "dusk", "h": "lav", "b": "bone_d", "a": "ash", "o": "void"}

CANDLE = [  # 3x5 flame above a candle; e ember, i ivory, w white
    [".e.", ".i.", "eie", "iwi", ".i."],
    ["e..", ".i.", "eie", "iwi", ".i."],
    [".e.", ".ie", "eie", "iwi", ".i."],
    ["...", ".e.", "eie", "iwi", ".i."],
]
CANDLE_KEY = {"e": "ember", "i": "ivory", "w": "white"}

BRAZIER = [  # 11x10 crimson fire; s scar, c crim, e ember, i ivory
    ["....s......", "....s..s...", "...sc..s...", "..scc.scs..", "..sccscces.", ".scceccecs.", ".sceeieecs.", "sceeiiiecs.", "sceiiiiiecs", ".sseeeeess."],
    ["......s....", "...s..s....", "...s.scs...", "..scs.cc...", ".scccsccs..", ".scceccecs.", ".sceeieecs.", ".sceiiiecss", "sceiiiiiecs", ".sseeeeess."],
    [".....s.....", "..s..cs....", "..scs.s.s..", "..scc.scs..", ".sccescces.", ".scceccecs.", "sceeiieecs.", "sceeiiiecs.", "sceiiiiiecs", ".sseeeeess."],
    ["...s.......", "...s...s...", "..scs.scs..", "..scc.scs..", "..sccscces.", ".scceecces.", ".sceeieecs.", "sceeiiiecs.", "sceiiiiiecs", ".sseeeeess."],
]
BRAZIER_KEY = {"s": "scar", "c": "crim", "e": "ember", "i": "ivory"}

# Where things are in the last picture painted, for what moves on top of it (life.py).
MARKS = {}

SPRITES = {"torch": (TORCH, TORCH_KEY), "candle": (CANDLE, CANDLE_KEY),
           "brazier": (BRAZIER, BRAZIER_KEY)}

SCONCE = ["k.......k", "kbcrrrcbk", ".kbcrcbk.", "..kbbbk..", "...kbk...", "...kbk...", "..kkbkk..", "...kkk..."]
SCONCE_KEY = {"k": "ink", "b": "wine", "c": "blood", "r": "crim"}

SKULL = [  # 7x7 cute skull, front view; b bone, d shade, k ink (eye holes), a ash
    ".bbbbb.",
    "bbbbbbb",
    "bkkbkkb",
    "bkkbkkb",
    "abbkbba",
    ".bdbdb.",
    "..aaa..",
]


def put_sprite(buf, protect, rows, x, y, key):
    stamp(buf, rows, x, y, key)
    h, w = len(rows), len(rows[0])
    protect[max(0, y):y + h, max(0, x):x + w] = True


# ---------- shared painting ----------

def masonry(c, row_h=7, len_z=11, len_x=18, floor_x=26, floor_z=13, ceil_z=16, back=True):
    S = c.surf
    ids = np.zeros((H, W), dtype=np.int64)
    rnd = np.zeros((H, W))
    row = np.floor(c.Y / row_h).astype(int)
    stag = (row % 2) * 0.5
    side_col = np.floor(c.Z / len_z + stag).astype(int)
    back_col = np.floor(c.X / len_x + stag).astype(int)
    fz = np.floor(c.Z / floor_z).astype(int)
    fx = np.floor(c.X / floor_x + (fz % 2) * 0.5).astype(int)
    cz = np.floor(c.Z / ceil_z).astype(int)
    cx_ = np.floor(c.X / 30).astype(int)
    for s, a, b in [(c.BACK, row, back_col), (c.LEFT, row, side_col), (c.RIGHT, row, side_col),
                    (c.FLOOR, fz, fx), (c.CEIL, cz, cx_)]:
        m = S == s
        ids[m] = (s + 1) * 1_000_000 + (a[m] + 500) * 1000 + (b[m] + 500)
        rnd[m] = hash2(a[m] + s * 97, b[m], seed=s)
    return ids, rnd


def shade_blocks(c, ids, rnd, lit, torch, ramp=STONE, jitter=0.7, extra=None, seam_cap=3.2, hilite=0.8):
    """One light level per block; seams one step darker; lit top edges one step lighter."""
    lvl = region_mean(ids, lit)
    tch = region_mean(ids, torch)
    lvl = lvl + (rnd - 0.5) * jitter
    if extra is not None:
        lvl = lvl + extra
    seams = outline_by_id(ids)
    top_edge = np.zeros_like(seams)
    top_edge[1:] = seams[:-1] & ~seams[1:]
    lvl = np.where(top_edge & (tch > hilite) & (c.surf != c.CEIL), lvl + 1, lvl)
    lvl = np.where(seams, np.minimum(lvl - 1, seam_cap), lvl)
    return shade(ramp, lvl), lvl, seams


def lights_for(points, k, near=(2.2, 34), far=(1.3, 95)):
    out = []
    for i, (x, y, z) in enumerate(points):
        out.append((x, y, z, near[0] * k[i], near[1] * k[i]))
        out.append((x, y, z, far[0] * k[i], far[1] * k[i]))
    return out


def flick(n, flicker):
    """Per-light intensity multipliers for a light frame; neighbours move in opposite directions."""
    return [1 + 0.07 * flicker * (1 if i % 2 == 0 else -1) for i in range(n)]


DARKER = {n: n for n in NAMES}
DARKER.update({"deep": "void", "ink": "deep", "shade": "ink", "stone": "shade", "face": "stone",
               "plum": "face", "dusk": "stone", "lav": "plum", "lilac": "dusk", "ash": "shade",
               "steel": "ash", "bone_d": "ash", "bone": "bone_d", "ivory": "bone", "white": "lilac",
               "wine": "ink", "blood": "wine", "crim": "blood", "scar": "crim", "ember": "crim"})
DARK_LUT = np.array([IDX[DARKER[n]] for n in NAMES])


def darken(buf, steps=1):
    for _ in range(steps):
        buf = DARK_LUT[buf]
    return buf


# ---------- 1: Crypt Gate ----------

def crypt_gate(flicker=0.0):
    c = fmt(Corridor(150, 330, 34, 196, cx=240, cy=120, D=100),
            Corridor(62, 178, 8, 214, cx=120, cy=110, D=100))
    mid, floor_y = c.cx, c.by1
    S, xs, ys = c.surf, c.xs, c.ys
    torches = fmt([(-82, -14, 52), (82, -14, 52)],
                  [(-57, -34, 74), (57, -34, 74), (-57, 58, 72), (57, 58, 72)])
    amb, near = fmt((0.9, 2.1), (1.5, 2.5))
    k = flick(len(torches), flicker)
    base = c.light([], amb=amb, amb_near=near, fog=1.5)
    lit = c.light(lights_for(torches, k), amb=amb, amb_near=near, fog=1.5)
    ids, rnd = masonry(c, row_h=fmt(7, 10))
    acx, ahw, spring, r = fmt((240, 46, 118, 64), (120, 38, 80, 54))
    opening = arch_with_centres(xs, ys, acx, ahw, spring, r, floor_y) & (S == c.BACK)
    ring = arch_ring(xs, ys, acx, ahw, spring, r, floor_y, fmt(8, 7)) & (S == c.BACK)
    ang = np.arctan2(ys - spring, xs - acx)
    vous = np.floor((ang + np.pi) / (np.pi / 11)).astype(int)
    vous = np.where(ys >= spring, 900 + np.floor((ys - spring) / 10).astype(int) * 2 + (xs > acx), vous)
    ids = np.where(ring, 9_000_000 + vous, ids)
    rnd = np.where(ring, hash2(vous, vous * 3, 5), rnd)
    ids = np.where(opening, -1, ids)
    extra = np.where(ring, 0.6, 0) + np.where(S == c.FLOOR, -0.2, 0) + np.where(S == c.CEIL, -1.0, 0)
    buf, _, _ = shade_blocks(c, ids, rnd, lit, lit - base, extra=extra)

    inner = np.full((H, W), IDX["void"])
    for kk, sy in enumerate(range(floor_y, floor_y - 36, -8)):
        hw = 40 - kk * 6
        band = (ys >= sy - 8) & (ys < sy) & (np.abs(xs - acx) < hw)
        inner = np.where(band, IDX[["ink", "deep", "deep", "void"][min(kk, 3)]], inner)
        inner = np.where(band & (ys < sy - 7) & (kk < 2), IDX["shade"], inner)
    buf = np.where(opening, inner, buf)

    gate_bot = fmt(150, 128)
    gate = np.zeros((H, W), dtype=bool)
    glint = np.zeros((H, W), dtype=bool)
    for bx in range(acx - fmt(40, 30), acx + fmt(41, 31), 10):
        gate |= (xs > bx - 1) & (xs < bx + 2) & (ys < gate_bot)
        gate |= (xs > bx) & (xs < bx + 1) & (ys >= gate_bot) & (ys < gate_bot + 3)
        glint |= (xs > bx - 1) & (xs < bx) & (ys < gate_bot)
    cross = np.zeros((H, W), dtype=bool)
    bars = fmt((118, 136), (66, 100))
    for hy in bars:
        cross |= (ys > hy) & (ys < hy + 2)
    gate = (gate | cross) & opening
    buf = np.where(gate, IDX["ink"], buf)
    buf = np.where(gate & glint & ~cross, IDX["shade"], buf)
    buf = np.where(gate & cross & ((np.floor(ys) == bars[0]) | (np.floor(ys) == bars[1])), IDX["shade"], buf)

    protect = np.zeros((H, W), dtype=bool)
    flames = []
    for (lx, ly, lz) in torches:
        sx, sy = (int(round(v)) for v in c.project(lx, ly, lz))
        put_sprite(buf, protect, SCONCE, sx - 4, sy, SCONCE_KEY)
        flames.append(("torch", sx - 4, sy - 11))
    # a skull or two resting against the walls, near the viewer
    for (sx, sy) in fmt(((84, 230), (388, 226)), ((37, 274), (196, 270))):
        put_sprite(buf, protect, SKULL, sx, sy, {"b": "ash", "d": "shade", "k": "void", "a": "shade"})
    return clean_lone(buf, protect), flames, protect


# ---------- 2: Ossuary ----------

def ossuary(flicker=0.0):
    c = fmt(Corridor(186, 294, 60, 172, cx=240, cy=118, D=100),
            Corridor(78, 162, 14, 176, cx=120, cy=84, D=100))
    S, xs, ys = c.surf, c.xs, c.ys
    # candle clusters on the floor by each wall; their warm light is low and short
    cand_world = fmt([(-48, 50, 38), (48, 50, 38), (-48, 50, 54), (48, 50, 54)],
                     [(-38, 89, 46), (38, 89, 46), (-18, 90, 99), (18, 90, 99)])
    amb, near = fmt((0.8, 2.0), (1.4, 2.5))
    k = flick(4, flicker)
    base = c.light([], amb=amb, amb_near=near, fog=1.6)
    lit = c.light(lights_for(cand_world, k, near=(1.9, 26), far=(1.0, 70)), amb=amb, amb_near=near, fog=1.6)
    ids, rnd = masonry(c, row_h=fmt(6, 9), len_z=9, len_x=14, floor_x=16, floor_z=8)
    # niche grid on the side walls: cells 12 deep x 14 high, the opening inset
    side = (S == c.LEFT) | (S == c.RIGHT)
    cz = np.floor((c.Z - 2) / 12).astype(int)
    band_top, band_bot = fmt((-52, 37), (-66, 69))
    cy_ = np.floor((c.Y - band_top) / 15).astype(int)
    uz = ((c.Z - 2) / 12) % 1
    vy = ((c.Y - band_top) / 15) % 1
    in_band = (c.Y > band_top) & (c.Y < band_bot) & (c.Z > 30)
    niche = side & in_band & (uz > 0.18) & (uz < 0.86) & (vy > 0.2) & (vy < 0.92)
    frame = side & in_band & ~niche
    ids = np.where(frame, 7_000_000 + (cz + 50) * 100 + cy_ + (S == c.RIGHT) * 50000, ids)
    rnd = np.where(frame, hash2(cz, cy_, 9), rnd)
    ids = np.where(niche, -2, ids)
    extra = np.where(frame, 0.35, 0) + np.where(S == c.CEIL, -1.1, 0) + np.where(S == c.FLOOR, -0.3, 0)
    buf, lvl, _ = shade_blocks(c, ids, rnd, lit, lit - base, extra=extra)
    # niche interiors: dark, a skull in each one big enough to read
    buf = np.where(niche, IDX["void"], buf)
    nlit = region_mean(np.where(niche, (cz + 50) * 1000 + cy_ * 2 + (S == c.RIGHT), -9), lit)
    # skull in niche-local coords (u across the opening, v down)
    u = (uz - 0.18) / 0.68
    v = (vy - 0.2) / 0.72
    if True:
        u = np.where(S == c.RIGHT, 1 - u, u)
        # nearer niches hold a stack of n x n skulls, so every skull stays about the same size on screen
        niche_id = np.where(niche, (cz + 50) * 1000 + cy_ * 2 + (S == c.RIGHT), -9)
        n = np.clip(np.round(region_mean(niche_id, c.t) / 1.45), 1, 3)
        ul = (u * n) % 1
        vl = (v * n) % 1
        cranium = ((ul - 0.5) / 0.34) ** 2 + ((vl - 0.5) / 0.3) ** 2 <= 1
        jaw = (np.abs(ul - 0.5) < 0.19) & (vl > 0.72) & (vl < 0.96)
        eye_l = ((ul - 0.34) / 0.1) ** 2 + ((vl - 0.52) / 0.1) ** 2 <= 1
        eye_r = ((ul - 0.66) / 0.1) ** 2 + ((vl - 0.52) / 0.1) ** 2 <= 1
        pile = (v > 0.86) & (np.abs(((u * 5) % 1) - 0.5) < 0.42)
        which = hash2(cz, cy_ * 3 + (S == c.RIGHT), 21)
        has_skull = (which < 0.8) | (n > 1)
        skull = niche & ((cranium | jaw) & has_skull | pile & ~has_skull) & (c.t > 1.25)
        holes = skull & (eye_l | eye_r)
        bone_lvl = np.clip(nlit - 0.75, 0, 3.4)
        bone_col = shade(BONE, bone_lvl)
        buf = np.where(skull, bone_col, buf)
        buf = np.where(holes, IDX["void"], buf)
        MARKS["sockets"] = holes
    # back wall: low round arch with a skull keystone
    acx, rr, spring = fmt((240, 26, 140), (120, 22, 60))
    opening = (S == c.BACK) & ((((xs - acx) ** 2 + (ys - spring) ** 2) <= rr ** 2) & (ys <= spring) | (np.abs(xs - acx) <= rr) & (ys > spring))
    ring = (S == c.BACK) & ~opening & ((((xs - acx) ** 2 + (ys - spring) ** 2) <= (rr + 6) ** 2) & (ys <= spring) | (np.abs(xs - acx) <= rr + 6) & (ys > spring))
    buf = np.where(ring, IDX["shade"], buf)
    buf = np.where(opening, IDX["void"], buf)
    ring_edge = ring & ~np.roll(ring, 1, axis=0)
    buf = np.where(ring_edge, IDX["stone"], buf)
    protect = np.zeros((H, W), dtype=bool)
    if TALL:   # on wide screens it would peep out between two cards
        put_sprite(buf, protect, SKULL, acx - 3, spring - rr - 7, {"b": "ash", "d": "shade", "k": "void", "a": "shade"})
    flames = []
    # candle clusters: wax sticks drawn here, flames animated on top
    for (wx, wy, wz) in cand_world:
        sx, sy = (int(round(v)) for v in c.project(wx, wy, wz))
        for dx, hgt in ((-4, 4), (0, 7), (4, 5)):
            x = sx + dx
            for yy in range(sy - hgt, sy):
                buf[yy, x - 1:x + 1] = IDX["bone_d"]
                buf[yy, x + 1] = IDX["ash"]
            buf[sy - hgt, x - 1:x + 2] = IDX["bone"]
            protect[sy - hgt - 6:sy + 1, x - 2:x + 3] = True
            flames.append(("candle", x - 1, sy - hgt - 5))
        buf[sy, sx - 6:sx + 7] = IDX["ink"]
    return clean_lone(buf, protect), flames, protect


# ---------- 3: Drowned Catacombs ----------

def drowned(flicker=0.0, ripple=0):
    c = fmt(Corridor(196, 284, 56, 128, cx=240, cy=96, D=100),
            Corridor(76, 164, 34, 136, cx=120, cy=78, D=100))
    S, xs, ys = c.surf, c.xs, c.ys
    torches = fmt([(-44 + 6, -6, 58), (44 - 6, -6, 58)], [(-40, -8, 50), (40, -8, 50)])
    amb, near = fmt((0.7, 1.8), (1.5, 2.6))
    k = flick(2, flicker)
    base = c.light([], amb=amb, amb_near=near, fog=1.4)
    lit = c.light(lights_for(torches, k, near=(2.0, 26), far=(1.2, 80)), amb=amb, amb_near=near, fog=1.4)
    ids, rnd = masonry(c, row_h=6, len_z=8, len_x=12)
    extra = np.where(S == c.CEIL, -0.7, 0)
    buf, lvl, seam_all = shade_blocks(c, ids, rnd, lit, lit - base, extra=extra)
    seam_all = seam_all.copy()

    # rib arches across the corridor, far to near
    hw0 = (c.bx1 - c.bx0) / 2
    hh = c.by1 - c.cy
    for z in (88, 72, 58, 46, 37):
        t = c.D / z
        cxp, cyp = c.cx, c.cy
        spring = cyp - 4 * t
        hw = (hw0 - 1) * t
        r = hw * 1.35
        open_ = arch_with_centres(xs, ys, cxp, hw - 5 * t, spring, r - 5 * t, H + 30)
        outer = (np.abs(xs - cxp) <= hw) & (ys >= cyp + (c.by0 - c.cy) * t - 1) & (ys <= cyp + hh * t)
        rib = outer & ~open_ & (S != c.FLOOR) & (c.Z > z - 1)
        # rib stones: radial ids
        ang = np.floor((np.arctan2(ys - spring, xs - cxp) + np.pi) / (np.pi / 9)).astype(int)
        rib_ids = np.where(ys >= spring, 500 + np.floor((ys - spring) / (6 * t)).astype(int) * 2 + (xs > cxp), ang) + z * 10000
        rl = c.light(lights_for(torches, k, near=(2.0, 26), far=(1.2, 80)), amb=amb, amb_near=near, fog=1.4)
        # light at the rib's own depth
        X = (xs - cxp) / t
        Y = (ys - cyp) / t
        lv = amb + (near - amb) * np.clip((100 - z) / (100 - 100 / c.t.max()), 0, 1) ** 1.4
        lv = lv + sum(p * np.clip(1 - np.sqrt((X - lx) ** 2 + (Y - ly) ** 2 + (z - lz) ** 2) / rad, 0, 1) ** 1.6
                      for (lx, ly, lz, p, rad) in lights_for(torches, k, near=(2.0, 26), far=(1.2, 80)))
        lv = region_mean(np.where(rib, rib_ids, -1), lv) + (hash2(rib_ids, rib_ids, 3) - 0.5) * 0.6 + 0.4
        seams = outline_by_id(np.where(rib, rib_ids, -1)) & rib
        lv = np.where(seams, lv - 1, lv)
        buf = np.where(rib, shade(STONE, lv), buf)
        seam_all = np.where(rib, seams, seam_all)

    # water floor: per-column mirror about the wall/floor line, one step darker; every few
    # rows a whole row shifts sideways by 1px, which reads as ripples
    floor = S == c.FLOOR
    top = buf.copy()
    for _ in range(2):   # reflect the stones without their seams: water softens them away
        top = np.where(seam_all, np.roll(top, -1, axis=0), top)
        seam_all = seam_all & np.roll(seam_all, -1, axis=0)
    out = buf.copy()
    first_floor = np.argmax(floor, axis=0)
    for x in range(W):
        y0 = first_floor[x]
        if not floor[y0, x]:
            continue
        for y in range(y0, H):
            if not floor[y, x]:
                continue
            d = y - y0
            shift = 0
            if d > 3 and ((y + ripple * 2) // 2) % 5 == 0:
                shift = 1 if (y // 10) % 2 else -1
            ym = 2 * y0 - y - 1
            xm = min(max(x + shift, 0), W - 1)
            out[y, x] = IDX["void"] if ym < 0 else DARK_LUT[top[ym, xm]]
    # torch light on the water: a broken shimmering column under each torch's mirror image
    for (lx, ly, lz) in torches:
        sx, sy = c.project(lx, ly, lz)
        yline = c.project(lx, c.by1 - c.cy, lz)[1]
        ry = int(round(2 * yline - sy))
        for dy in range(-9, 13):
            if (dy + ripple) % 5 == 4:
                continue
            half = 2 if abs(dy - 1) < 4 else (1 if abs(dy - 1) < 9 else 0)
            off = (((dy + 20) // 3 + ripple) % 3) - 1
            x0 = int(round(sx)) + off
            yy = ry + dy
            if not (0 <= yy < H):
                continue
            out[yy, x0 - half:x0 + half + 1] = IDX["face"]
            if half >= 1:
                out[yy, x0 - half + 1:x0 + half] = IDX["dusk"]
    buf = out
    # an iron cage hangs on its chain from the vault, in the open middle of the passage
    protect = np.zeros((H, W), dtype=bool)
    cage_x, cage_y = int(c.cx) - 9, fmt(26, 42)
    for y in range(0, cage_y):
        link = y % 4
        buf[y, cage_x + 9] = IDX["dusk" if link < 2 else "lav"]
        if link in (1, 2):
            buf[y, cage_x + 8] = IDX["lav"]
        protect[y, cage_x + 7:cage_x + 11] = True
    put_sprite(buf, protect, CAGE, cage_x, cage_y, CAGE_KEY)
    MARKS["cage"] = (cage_x, cage_y)
    flames = []
    for (lx, ly, lz) in torches:
        sx, sy = (int(round(v)) for v in c.project(lx, ly, lz))
        put_sprite(buf, protect, SCONCE, sx - 4, sy, SCONCE_KEY)
        flames.append(("torch", sx - 4, sy - 11))
    return clean_lone(buf, protect), flames, protect


# ---------- 4: Bone Chapel ----------

def chapel(flicker=0.0):
    c = fmt(Corridor(130, 350, 30, 176, cx=240, cy=118, D=100),
            Corridor(56, 184, 8, 200, cx=120, cy=112, D=100))
    S, xs, ys = c.surf, c.xs, c.ys
    cand = fmt([(-100, 40, 62), (100, 40, 62)], [(-45, 87, 56), (45, 87, 56)])
    amb, near = fmt((0.8, 1.9), (1.4, 2.4))
    k = flick(2, flicker)
    base = c.light([], amb=amb, amb_near=near, fog=1.5)
    win_light = [(0, fmt(-30, -50), 104, fmt(1.4, 2.0), 70)]
    lit = c.light(lights_for(cand, k, near=(1.8, 30), far=(1.1, 80)) + win_light, amb=amb, amb_near=near, fog=1.5)
    ids, rnd = masonry(c, row_h=8, len_z=12, len_x=20)
    extra = np.where(S == c.CEIL, -0.9, 0) + np.where(S == c.FLOOR, -0.3, 0)
    buf, lvl, _ = shade_blocks(c, ids, rnd, lit, lit - base, extra=extra)

    # tall lancet window on the back wall
    wcx, whw, wspring, wr, wbot = fmt((240, 30, 70, 44, 120), (120, 30, 62, 44, 108))
    glass = arch_with_centres(xs, ys, wcx, whw, wspring, wr, wbot) & (S == c.BACK)
    frame = arch_ring(xs, ys, wcx, whw, wspring, wr, wbot, 5) & (S == c.BACK)
    sill = (S == c.BACK) & (np.abs(xs - wcx) <= whw + 7) & (ys > wbot) & (ys <= wbot + 4)
    buf = np.where(frame | sill, IDX["shade"], buf)
    buf = np.where((frame | sill) & ~np.roll(frame | sill, 1, axis=0), IDX["stone"], buf)
    # panes: violet and crimson diamonds, lead lines in ink
    gu = np.floor((xs - wcx + 200) / 8).astype(int)
    gv = np.floor((ys + (xs - wcx) * 0.5) / 8).astype(int)
    gw = np.floor((ys - (xs - wcx) * 0.5) / 8).astype(int)
    pane_id = gv * 1000 + gw
    lead = outline_by_id(np.where(glass, pane_id, -1)) | (glass & (np.abs(xs - wcx) < 1))
    hue = hash2(gv, gw, 11)
    near_top = ys < wspring + 16
    col = np.where(hue < 0.45, IDX["face"], np.where(hue < 0.75, IDX["stone"], IDX["wine"]))
    col = np.where(near_top & (hue > 0.6), IDX["blood"], col)
    col = np.where(hash2(gv * 7, gw, 12) > 0.9, IDX["plum"], col)
    buf = np.where(glass, col, buf)
    MARKS["glass"], MARKS["panes"] = glass & ~lead, (gu, gv, gw)
    buf = np.where(glass & lead, IDX["ink"], buf)
    # rose oculus above
    ocy = wspring - 24
    od = np.sqrt((xs - wcx) ** 2 + (ys - ocy) ** 2)
    ring_o = (S == c.BACK) & (od <= 9) & (od > 7)
    disc = (S == c.BACK) & (od <= 7)
    petal = disc & (np.floor((np.arctan2(ys - ocy, xs - wcx) + np.pi) / (np.pi / 4)).astype(int) % 2 == 0)
    buf = np.where(ring_o, IDX["shade"], buf)
    buf = np.where(disc, IDX["wine"], buf)
    buf = np.where(petal, IDX["face"], buf)
    buf = np.where(disc & (od < 2), IDX["blood"], buf)

    # bone pews: low benches on both sides of the aisle, receding
    protect = np.zeros((H, W), dtype=bool)
    yf = c.by1 - c.cy            # floor height in world units
    for z in (94, 86, 78, 71, 65, 59):
        tt = c.D / z
        light_here = 0.8 + (1.9 - 0.8) * np.clip((100 - z) / 70, 0, 1) ** 1.5
        for side in (-1, 1):
            x_in, x_out = side * 16, side * 108
            P = lambda X, Y, Z=z: c.project(X, Y, Z)
            front = poly_mask([P(x_in, yf - 15), P(x_out, yf - 15), P(x_out, yf), P(x_in, yf)])
            end = poly_mask([P(x_in, yf - 15), P(x_in, yf - 15, z + 5), P(x_in, yf, z + 5), P(x_in, yf)])
            m = front | end
            body = shade(BONE, np.full((H, W), light_here + 0.1))
            buf = np.where(m, body, buf)
            buf = np.where(end & ~front, shade(BONE, np.full((H, W), light_here - 0.7)), buf)
            ytop = c.cy + (yf - 15) * tt
            rail = front & (ys < ytop + max(1.0, 1.6 * tt))
            buf = np.where(rail, shade(BONE, np.full((H, W), light_here + 1.1)), buf)
            seat = front & (np.abs(ys - (c.cy + (yf - 7) * tt)) < 0.6)
            buf = np.where(seat, shade(BONE, np.full((H, W), light_here - 0.9)), buf)
            for X in np.arange(x_in + side * 12, x_out, side * 16):
                ux, _ = P(X, 0)
                upr = front & ~rail & (np.abs(xs - ux) < 0.6)
                buf = np.where(upr, shade(BONE, np.full((H, W), light_here - 0.9)), buf)
    flames = []
    CANDELABRA = [  # 13 x 24 iron candelabra holding three candles; w wax, W lit wax top, k ink, s shade
        ".W....W....W.",
        ".w....w....w.",
        ".w....w....w.",
        ".w....w....w.",
        "kkk..kkk..kkk",
        ".ks..kks..ks.",
        "..kk.kks.kk..",
        "...kkkkskk...",
        "......ks.....",
        "......ks.....",
        "......ks.....",
        ".....kkss....",
        "......ks.....",
        "......ks.....",
        "......ks.....",
        "......ks.....",
        "......ks.....",
        "......ks.....",
        ".....kkss....",
        "......ks.....",
        "......ks.....",
        "....kkkkss...",
        "...kks..kss..",
        "..kk......ss.",
    ]
    for (wx, wy, wz) in cand:
        sx, sy = (int(round(v)) for v in c.project(wx, wy, wz))
        x0, y0 = sx - 6, sy - 24
        put_sprite(buf, protect, CANDELABRA, x0, y0, {"w": "bone_d", "W": "bone", "k": "ash", "s": "ink"})
        for dx in (1, 6, 11):
            flames.append(("candle", x0 + dx - 1, y0 - 5))
        protect[y0 - 6:y0, x0:x0 + 13] = True
    return clean_lone(buf, protect), flames, protect


# ---------- 5: Tyrant's Throne ----------

BANNER_KEY = {"k": "ink", "r": "wine", "c": "blood", "w": "ink"}


def throne(flicker=0.0):
    c = fmt(Corridor(160, 320, 36, 186, cx=240, cy=116, D=100),
            Corridor(56, 184, 6, 196, cx=120, cy=110, D=100))
    mid, floor_y = c.cx, c.by1
    S, xs, ys = c.surf, c.xs, c.ys
    braz = fmt([(-50, -14, 99), (50, -14, 99)], [(-47, -58, 99), (47, -58, 99)])
    torches = fmt([(-80 + 8, -6, 50), (80 - 8, -6, 50)], [(-57, 52, 71), (57, 52, 71)])
    amb, near = fmt((0.8, 2.0), (1.4, 2.5))
    k = flick(4, flicker)
    base = c.light([], amb=amb, amb_near=near, fog=1.5)
    lit = c.light(lights_for(braz, k[:2], near=(2.2, 30), far=(1.1, 70)) +
                  lights_for(torches, k[2:], near=(2.0, 30), far=(1.1, 85)), amb=amb, amb_near=near, fog=1.5)
    ids, rnd = masonry(c, row_h=8, len_z=12, len_x=20)
    extra = np.where(S == c.CEIL, -0.9, 0) + np.where(S == c.FLOOR, -0.2, 0)
    buf, lvl, _ = shade_blocks(c, ids, rnd, lit, lit - base, extra=extra)
    # a red carpet runs down the middle of the floor to the dais
    carpet = (S == c.FLOOR) & (np.abs(c.X) < 18)
    edge = carpet & (np.abs(c.X) > 15)
    cl = region_mean(np.where(carpet, np.floor(c.Z / 13).astype(int), -1), lit) + 0.2
    buf = np.where(carpet, shade(WINE, cl), buf)
    buf = np.where(edge, shade(WINE, cl + 1), buf)
    # a tall stair climbs the back wall to the throne, so the throne rises above the cards
    n_steps = fmt(10, 14)
    for i in range(n_steps):
        y0 = floor_y - 7 * i
        hw = 70 - 3 * i
        tread = (ys >= y0 - 7) & (ys < y0) & (np.abs(xs - mid) < hw)
        tone = STONE[min(2 + (i + 1) // 3, 5)]
        buf = np.where(tread, IDX[tone], buf)
        buf = np.where(tread & (ys < y0 - 6), IDX[STONE[min(3 + (i + 1) // 3, 6)]], buf)
        buf = np.where(tread & (ys >= y0 - 1), IDX["ink"], buf)
        buf = np.where(tread & (np.abs(np.abs(xs - mid) - (hw - 0.5)) < 1), IDX["ink"], buf)
    protect = np.zeros((H, W), dtype=bool)
    tg = throne_grid()
    tw, th = len(tg[0]), len(tg)
    tx, ty = int(mid) - tw // 2, floor_y - 7 * n_steps - th + 1
    stamp(buf, tg, tx, ty, {"b": "ash", "B": "bone_d", "s": "shade", "k": "void", "r": "wine", "c": "blood", "w": "ink"})
    protect[ty:ty + th, tx:tx + tw] = True
    MARKS["throne"] = (tx, ty)
    # banners hanging on the side walls near the viewer
    for (bx, by, flip) in fmt(((66, 26, False), (388, 26, True)), ((23, 104, False), (191, 104, True))):
        rows = banner_grid(seed=3 if flip else 1)
        rows = [r[::-1] for r in rows] if flip else rows
        put_sprite(buf, protect, rows, bx, by, BANNER_KEY)
    flames = []
    for (wx, wy, wz) in braz:
        sx, sy = (int(round(v)) for v in c.project(wx, wy, wz))
        # brazier bowl on a stand
        bowl = ["kwwwwwwwwwk", ".kbbbbbbbk.", "..kbbbbbk..", "....kbk....", "....kbk....", "....kbk....", "...kkkkk..."]
        put_sprite(buf, protect, bowl, sx - 5, sy, {"k": "ink", "w": "blood", "b": "wine"})
        flames.append(("brazier", sx - 5, sy - 10))
    for (lx, ly, lz) in torches:
        sx, sy = (int(round(v)) for v in c.project(lx, ly, lz))
        put_sprite(buf, protect, SCONCE, sx - 4, sy, SCONCE_KEY)
        flames.append(("torch", sx - 4, sy - 11))
    return clean_lone(buf, protect), flames, protect


SCENES = [
    ("crypt_gate", "The Crypt Gate", crypt_gate),
    ("ossuary", "The Ossuary", ossuary),
    ("drowned", "The Drowned Catacombs", drowned),
    ("chapel", "The Bone Chapel", chapel),
    ("throne", "The Tyrant's Throne", throne),
]


def with_flames(buf, flames, frame):
    out = buf.copy()
    for kind, x, y in flames:
        rows, key = SPRITES[kind]
        stamp(out, rows[frame % len(rows)], x, y, key)
    return out


if __name__ == "__main__":
    import sys
    pick = sys.argv[1:] or [s[0] for s in SCENES]
    for slug, title, fn in SCENES:
        if slug not in pick:
            continue
        buf, flames, protect = fn(0.0)
        im = to_image(with_flames(buf, flames, 0))
        im.resize((W * 2, H * 2), Image.NEAREST).save(f"{slug}_2x.png")
        print(slug, "lone:", lone_pixels(buf, protect)[0].sum(), "colours:", len(np.unique(buf)))
