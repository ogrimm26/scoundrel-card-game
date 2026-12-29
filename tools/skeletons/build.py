"""All the skeletons, ranks 2 to A: draws every frame of every sheet, checks it, and writes the sheets with the timelines of
their idles. One command makes all of it:

    python3 -I tools/skeletons/build.py . [PREVIEW_DIR]
"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))   # python3 -I leaves the script's own folder out
import attack
import fall
import flame
import idle
from kits import KITS
from rig import N, PLUM, colour, faults, picture, sheet

GLINTS = ("rest", "knock", "crown3", "flash")                    # cells with light that flies free of the figure

FLYING = {"death": (4, 5, 6, 7), "death_short": (3, 4)}          # frames of a fall in which whole pieces of him are apart


def check(name, clip, frames):
    """Mends nothing, but lets nothing through: ink all round, nothing loose, no pinholes, feet on the ground."""
    first = next(iter(frames.values()))
    for c, a in frames.items():
        bad = faults(a, 40 if "death" in clip and c in FLYING[clip] else None)
        free = c in GLINTS or clip == "attack" and "greatsword" in name
        wrong = {"bare": [] if free else bad["bare"], "loose": [] if c in GLINTS else bad["loose"], "holes": [] if c in GLINTS else bad["holes"]}
        if clip == "idle":                                       # only ink may lie on the cell's edge, or a point or a crest is cut off
            wrong["cut"] = [(x, y) for y in range(47) for x in range(N) if (y == 0 or x in (0, N - 1)) and a[y, x] > PLUM]
        if clip == "idle" and c != "toe":
            wrong["feet"] = [(x, y) for y in (45, 46) for x in (*range(17, 22), *range(26, 31)) if (a[y, x] > 0) != (first[y, x] > 0)]
        if any(wrong.values()):
            raise SystemExit(f"{name} {clip} {c}: {({k: v for k, v in wrong.items() if v})}")


def main(root, preview=None):
    out, index, total = os.path.join(root, "src/assets/skeleton"), {}, 0
    for rank, kit in sorted(KITS.items()):
        kind, name = idle.kind(rank), f"rank_{rank:02d}"
        cells = idle.cells(kit, kind)
        index[kind] = {c: i for i, c in enumerate(cells)}
        death = fall.frames(kit, kind)
        clips = {"idle": cells, "attack": dict(enumerate(attack.frames(kit, kind))), "death": dict(enumerate(death)), "death_short": dict(enumerate(fall.short(kit, kind, death)))}
        for clip, frames in clips.items():
            check(f"{name} {kind}", clip, frames)
            path = os.path.join(out, f"{name}_{clip}.png")
            sheet(list(frames.values())).save(path, transparency=0, optimize=True)
            total += os.path.getsize(path)
        if preview:
            film(cells, kind, os.path.join(preview, name))
        print(f"{name}: {', '.join(f'{len(f)} {c}' for c, f in clips.items())}")
    print(total, "bytes")
    sheet([picture(rows) for rows in flame.cells()]).save(os.path.join(root, "src/assets/grunt/card_flame.png"), transparency=0, optimize=True)
    with open(os.path.join(root, "src/skeleton-idle.css"), "w") as f:
        f.write(idle.styles(index))


def film(cells, kind, path):
    """A whole round as a gif at 6x, then the look, the waking and the seething."""
    from PIL import Image
    small = {}
    for c, a in cells.items():
        small[c] = Image.new("RGBA", (N, N), "#3a2347")
        small[c].alpha_composite(colour(a))
    steps = idle.round_of(kind) + idle.SEE + idle.WAKE + idle.SEETHE * 3
    big = [small[c].convert("RGB").resize((N * 6, N * 6), Image.NEAREST) for c, _ in steps]
    big[0].save(path + ".gif", save_all=True, append_images=big[1:], duration=[ms for _, ms in steps], loop=0)


if __name__ == "__main__":
    main(*(sys.argv[1:3] or ["."]))
