"""What moves in the dungeon behind the cards, and the stairwell between two scenes.

    python3 -I tools/backgrounds/life.py [SRC_FOLDER]

Writes src/assets/scenes/life.png (sprites and overlays), shaft.png and shaft_tall.png (the way down, one
screen high) and src/scene-life-data.js. The scenes are painted once more for their landmarks (scenes.MARKS), so
the eyes sit in the skulls' own sockets and the light crosses the window's own panes. Whole pixels, the scenes' own
palette, no randomness that is not seeded; every colour is checked before anything is written.

The rows marked HOT are drawn in the flames' colours (crim, scar, ember, ivory): light.js turns those into the
light of the room (heatFlames), so a flare in the drowned room burns green.
"""
import json
import os
import subprocess
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402
from scenekit import IDX, RGB, TALL, W, H, NAMES, hash2  # noqa: E402
import scenes  # noqa: E402
from fire import FLARE_TORCH, FLARE_CANDLE, FLARE_BRAZIER  # noqa: E402

OUT = next((a for a in sys.argv[1:] if not a.startswith("-")), os.path.join(HERE, "..", "..", "src"))
KEY = {"k": "void", "n": "ink", "s": "shade", "f": "face", "p": "plum", "d": "dusk", "l": "lav", "i": "lilac", "a": "ash", "b": "bone_d",
       "c": "crim", "r": "scar", "e": "ember", "v": "ivory", "w": "white"}

# ---------------------------------------------------------------- creatures
# Dark shapes with one lit edge, so they read on a bright wall and still show in the dark. Eyes are ember.
BAT = [
    ["l...........l", "pp..k...k..pp", "pkp.kk.kk.pkp", "kkkpkkkkkpkkk", ".kkkkekekkkk.", "..kkkkkkkkk..", "....kkkkk....", "......k......", "............."],
    [".............", "....k...k....", "....kk.kk....", ".pppkkkkkppp.", "pkkkkekekkkkp", "kkkkkkkkkkkkk", "kk..kkkkk..kk", "k.....k.....k", "............."],
    [".............", "....k...k....", "....kk.kk....", "....kkkkk....", "..ppkekekpp..", ".pkkkkkkkkkp.", "pkkkkkkkkkkkp", "kkk...k...kkk", "k...........k"],
]
BATLET = [["p.....p", "kp.k.pk", "kkkkkkk", "..kkk..", "...k..."], [".......", "..kkk..", "pkkkkkp", "kk.k.kk", "k.....k"]]   # far off, or outside the window
SPIDER = [
    ["p..ppp..p", ".pkkkkkp.", "ppkkkkkpp", "..kekek..", "pp.kkk.pp", "p..p.p..p", "..p...p.."],
    [".p.ppp.p.", "p.kkkkk.p", ".pkkkkkp.", "p.kekek.p", ".p.kkk.p.", "p.p...p.p", ".p.....p."],
]
RAT = [
    ["...........p..", ".......pp.pkp.", "...ppppkkkkkk.", "..pkkkkkkkkekk", "p.kkkkkkkkkkk.", ".pkkkkkkkkk...", "..k..k..k..k.."],
    ["...........p..", ".......pp.pkp.", "...ppppkkkkkk.", "..pkkkkkkkkekk", ".pkkkkkkkkkkk.", "p.kkkkkkkkk...", "...kk....kk..."],
    ["..............", "...pppp...pp..", "..pkkkkpppkkp.", ".pkkkkkkkkkekk", "p.kkkkkkkkkkk.", "...kkkkkkkk...", ".kk........kk."],
]
# Eyes in the dark: open, to the left, to the right, half shut. Then a smaller pair, further off.
EYES = [["cre..cre", "rke..rke", ".rr..rr."], ["cre..cre", "kre..kre", ".rr..rr."], ["cre..cre", "crk..crk", ".rr..rr."], ["........", "rrr..rrr", "........"]]
EYES_FAR = [["re.re", "cr.cr"], ["re.re", "cr.cr"], ["re.re", "cr.cr"], [".....", "cr.cr"]]
# A flame that has just been blown out.
SMOKE = [
    [".......", ".......", "...a...", "..ab...", "..bba..", "...ba..", "...a..."],
    ["...a...", "..a.a..", "...ba..", "..ab...", "...a...", "..a....", "......."],
    ["..a....", "....a..", "..a....", ".......", "....a..", ".......", "......."],
]
# HOT: flames that flare, two frames each (fire.py), its letters turned into this file's
hot = lambda fs: [[r.translate(str.maketrans("dolw", "crev")) for r in f] for f in fs]
SPRITES = [("bat", BAT), ("batlet", BATLET), ("spider", SPIDER), ("rat", RAT), ("eyes", EYES), ("eyes_far", EYES_FAR), ("smoke", SMOKE),
           ("flare_torch", hot(FLARE_TORCH)), ("flare_candle", hot(FLARE_CANDLE)), ("flare_brazier", hot(FLARE_BRAZIER))]
CLEAR = 255


def grid(rows):
    assert len({len(r) for r in rows}) == 1, [len(r) for r in rows]
    return np.array([[CLEAR if ch == "." else IDX[KEY[ch]] for ch in r] for r in rows], dtype=np.uint8)


def fmt_(wide, tall):
    return tall if TALL else wide


def rnd(a, b, seed):
    """hash2 for one pair of numbers: 0 to 1, always the same."""
    return float(hash2(np.array([a]), np.array([b]), seed)[0])


# ---------------------------------------------------------------- landmarks of this format
def runs(mask):
    """[x, y, width] for every run of set pixels."""
    out = []
    for y in range(mask.shape[0]):
        x = 0
        while x < mask.shape[1]:
            if mask[y, x]:
                e = x
                while e + 1 < mask.shape[1] and mask[y, e + 1]:
                    e += 1
                out.append([x, y, e - x + 1])
                x = e
            x += 1
    return out


def skulls(all_):
    """The sockets of every skull in the ossuary's walls that is big enough and not behind the cards or the dock, as runs."""
    out = []
    for m in all_:
        if m.sum() < 5:
            continue
        ys, xs = np.nonzero(m)
        cx, cy = xs.mean(), ys.mean()
        if (22 < cy < 76 and 24 < cx < 216) if TALL else (20 < cy < 82 or 166 < cy < 212) and 32 < cx < 448:
            out.append(runs(m))
    return out


def window(marks):
    """Light passing over the chapel's window: whole panes, brighter in a slanted band that crosses it. HOT."""
    glass, (gu, gv, gw) = marks["glass"], marks["panes"]
    ys, xs = np.nonzero(glass)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    order = gw * 2 + gv                       # the panes along the slant
    lo, hi = order[glass].min(), order[glass].max()
    frames = []
    for k in range(8):
        at = lo + (hi - lo + 6) * k / 7 - 3
        far = np.abs(order - at)
        f = np.full((H, W), CLEAR, dtype=np.uint8)
        f[glass & (far < 2.9)] = IDX["ember"]
        f[glass & (far < 1.1)] = IDX["ivory"]
        frames.append(f[y0:y1, x0:x1])
    return frames, (int(x0), int(y0))


def banner(cloth, right):
    """The folds of a throne room banner as the draught moves them: a lit ridge that runs down the cloth. HOT. Gives (frames, where)."""
    m = cloth.copy()
    m[:, :W // 2] &= not right
    m[:, W // 2:] &= right
    ys, xs = np.nonzero(m)
    x0, y0, x1, y1 = (int(v) for v in (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    if TALL:
        y1 = min(y1, 80)                      # the cards cover the rest
    gy, gx = np.mgrid[0:H, 0:W]
    along = gx - x0 if right else x1 - gx
    frames = []
    for k in range(6):
        wave = (gy - y0 - along * 0.7 - k * 4) % 24
        f = np.full((H, W), CLEAR, dtype=np.uint8)
        f[m & (gy > y0 + 5) & (wave < 3)] = IDX["crim"]
        f[m & (gy > y0 + 5) & (wave < 1)] = IDX["scar"]
        frames.append(f[y0:y1, x0:x1])
    return frames, [x0, y0]


# ---------------------------------------------------------------- the way down
def shaft():
    """One screen of winding stair, seen while falling past it: the floor's edge, steps round a newel post, then the
    next vault. The steps drag streaks under them, which is what makes the fall read in the few frames it is up."""
    ink = lambda n: IDX[n]
    buf = np.full((H, W), ink("deep"), dtype=np.uint8)
    ys, xs = np.mgrid[0:H, 0:W]
    cx = W // 2
    # the well's own wall: big quiet stones
    row = ys // 12
    col = (xs + (row % 2) * 11) // 22
    tone = hash2(row, col, 4)
    buf[:] = np.where(tone > 0.72, ink("ink"), np.where(tone > 0.3, ink("deep"), ink("void")))
    buf[(ys % 12 == 0) | ((xs + (row % 2) * 11) % 22 == 0)] = ink("void")
    reach, post, gap = (118, 9, 15) if TALL else (232, 13, 13)
    floor_h, vault_h = 30, 44

    def slab(x0, x1, y, thick, near):
        x0, x1 = max(0, x0), min(W - 1, x1)
        top, face_, foot = ("lilac", "plum", "shade") if near else ("dusk", "stone", "ink")
        buf[y, x0:x1 + 1] = ink(top)
        buf[y + 1:y + thick, x0:x1 + 1] = ink(face_)
        buf[y + thick - 1, x0:x1 + 1] = ink(foot)
        buf[y + thick, x0:x1 + 1] = ink("void")
        for x in range(x0 + 13, x1, 17):                                # joints
            buf[y + 1:y + thick, x] = ink(foot)
        for x in range(x0, x1 + 1):                                     # streaks
            n = int(rnd(x // 2, y, 8) * (24 if near else 12)) - 8
            for k in range(max(0, n)):
                yy = y + thick + 1 + k
                if yy < H - vault_h and (k < n * 0.6 or (x + yy) % 2):
                    buf[yy, x] = ink(("plum" if near else "stone") if k < n * 0.3 else ("face" if near else "shade"))

    steps = []
    for k, y in enumerate(range(floor_h + 14, H - vault_h - 12, gap)):
        a = k * np.pi / 6 + 0.3
        steps.append((np.sin(a), np.cos(a), y))
    for behind in (True, False):
        for s, c_, y in steps:
            if (s < 0) != behind:
                continue
            tip = cx + int(round(reach * c_))
            x0, x1 = sorted((cx, tip))
            if x1 - x0 < 26:                                            # a step that points at you is all front
                x0, x1 = cx - 26, cx + 26
            slab(x0, x1, y, 4 if behind else 7, not behind)
        if behind:                                                      # the post stands before the far steps and behind the near ones
            for x in range(cx - post, cx + post + 1):
                u = (x - cx) / post
                buf[floor_h:H - vault_h, x] = ink("dusk" if u < -0.75 else "plum" if u < -0.35 else "face" if u < 0.2 else "shade" if u < 0.75 else "ink")
            for y in range(floor_h + 5, H - vault_h, 30):
                buf[y, cx - post:cx + post + 1] = ink("ink")
    # two torches go by as smears of light
    for x, y, n in fmt_(((92, 84, 44), (386, 160, 40)), ((40, 150, 70), (199, 300, 76))):
        for dx, a, b, c_ in ((-3, .4, .6, "crim"), (-2, .15, .7, "scar"), (-1, .05, .85, "ember"), (0, 0, 1, "ember"), (1, .06, .9, "ember"), (2, .2, .8, "scar"), (3, .4, .65, "crim")):
            buf[y + int(n * a):y + int(n * b), x + dx] = ink(c_)
        buf[y + int(n * .1):y + int(n * .5), x - 1:x + 1] = ink("ivory")
    # the edge of the floor you leave, and the vault you come out under
    def course(y0, y1, seed, lit):
        for y in range(y0, y1):
            r = (y - y0) // 9
            for x in range(W):
                j = (x + (r % 2) * 14) % 28
                t = rnd(r, (x + (r % 2) * 14) // 28, seed)
                buf[y, x] = ink("ink" if (y - y0) % 9 == 8 or j == 0 else "dusk" if (y - y0) % 9 == 0 and lit else "plum" if t > .6 and lit else "face" if t > .25 else "stone")
    course(3, floor_h - 4, 6, True)
    buf[0, :] = ink("lilac")
    buf[1:3, :] = ink("dusk")
    buf[floor_h - 4, :] = ink("ink")
    buf[floor_h - 3:floor_h, :] = ink("void")
    y0 = H - vault_h
    course(y0, H - 14, 7, False)
    buf[y0, :] = ink("lilac")
    buf[y0 + 1, :] = ink("plum")
    ring = np.abs(xs - cx) / (W / 2.0)                                   # the lower edge springs into the next room's dark
    under = ys > H - 6 - (1 - ring ** 2) * 14
    buf[under] = ink("void")
    lip = under & ~np.roll(under, 1, axis=0)
    buf[lip] = ink("dusk")
    return buf


# ---------------------------------------------------------------- output
def save(buf, path):
    im = Image.fromarray(buf.astype(np.uint8), "P")
    used = np.unique(buf)
    assert set(used) <= set(range(len(NAMES))) | {CLEAR}, used
    im.putpalette(RGB.flatten().tolist() + [0] * (768 - 3 * len(NAMES)))
    im.save(path, optimize=True, **({"transparency": CLEAR} if CLEAR in used else {}))


def main():
    os.makedirs(f"{OUT}/assets/scenes", exist_ok=True)
    save(shaft(), f"{OUT}/assets/scenes/shaft{'_tall' if TALL else ''}.png")
    marks = {slug: fn()[3] for slug, _, fn in scenes.SCENES}
    panes, at = window(marks["chapel"])
    folds = [banner(marks["throne"]["banners"], right) for right in (False, True)]
    here = {"skulls": skulls(marks["ossuary"]["skulls"]), "window": list(at), "cage": [int(v) for v in marks["drowned"]["cage"]],
            "tyrant": runs(marks["throne"]["tyrant"]), "gate": marks["crypt_gate"]["gate"], "banners": [at_ for _, at_ in folds]}
    own = [("panes", panes), ("banner_l", folds[0][0]), ("banner_r", folds[1][0])]
    if TALL:
        print(json.dumps({"here": here, "own": [(f"{n}_tall", [f.tolist() for f in fs]) for n, fs in own]}))
        return
    raw = json.loads(subprocess.run([sys.executable, "-I", os.path.abspath(__file__), OUT], check=True, text=True, stdout=subprocess.PIPE,
                                    env={**os.environ, "SCENE_FORMAT": "tall"}).stdout)
    tall = raw["here"]
    own += [(n, [np.array(f, dtype=np.uint8) for f in fs]) for n, fs in raw["own"]]
    rows = [(n, [grid(f) for f in frames]) for n, frames in SPRITES]
    rows += own
    wide = max(sum(f.shape[1] for f in fs) for _, fs in rows)
    # small rows share a line where they fit
    placed, x, y, line = {}, 0, 0, 0
    for name, fs in rows:
        h, w = fs[0].shape
        assert all(f.shape == (h, w) for f in fs), name
        if x + w * len(fs) > wide:
            x, y, line = 0, y + line, 0
        placed[name] = {"x": x, "y": y, "w": w, "h": h, "frames": len(fs)}
        x += w * len(fs)
        line = max(line, h)
    sheet = np.full((y + line, wide), CLEAR, dtype=np.uint8)
    for name, fs in rows:
        p = placed[name]
        for k, f_ in enumerate(fs):
            sheet[p["y"]:p["y"] + p["h"], p["x"] + k * p["w"]:p["x"] + (k + 1) * p["w"]] = f_
    save(sheet, f"{OUT}/assets/scenes/life.png")
    js = ("// Generated by tools/backgrounds/life.py. Do not edit by hand.\n"
          "// Sprites in life.png (frames side by side), and where the scenes' own eyes, panes and cage are, in scene pixels.\n"
          "// skulls: the sockets of each skull in the ossuary's walls, as [x, y, width] runs; tyrant: the throne's; gate: where eyes can\n"
          "// look out between the bars, [x, from y, to y]; banners: the throne room's, left and right.\n"
          f"export const LIFE_SPRITES = {json.dumps(placed)};\n"
          f"export const LANDMARKS = {json.dumps({'wide': here, 'tall': tall})};\n")
    open(f"{OUT}/scene-life-data.js", "w").write(js)
    for n in ("life", "shaft", "shaft_tall"):
        print(n, Image.open(f"{OUT}/assets/scenes/{n}.png").size, os.path.getsize(f"{OUT}/assets/scenes/{n}.png"), "bytes")
    print({k: len(v["skulls"]) for k, v in (("wide", here), ("tall", tall))}, "skulls")


if __name__ == "__main__":
    main()
