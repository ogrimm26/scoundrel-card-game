#!/usr/bin/env python3
"""Draws the fight effects: your strikes (cut_*), the skeletons' blows (blow_*), and what flies off them (bones, souls,
the flare behind an elite, the last light on a card's frame). Every sheet checks itself: only colours of the shared
ramps, nothing half transparent, no empty frame, and the enchanted violet only on what is the tyrant's or a jewel.

    python3 -I tools/fx/fight_fx.py src/assets/fx [NAME...]
"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image  # noqa: E402

import bits  # noqa: E402
import strikes  # noqa: E402
from pix import RGB, save  # noqa: E402

VIOLET = {"flare", "soul_ace"}
MAY_BE_EMPTY = {"blow_greatsword": {(0, c) for c in range(13)} | {(1, c) for c in (0, 7, 8, 9)}}   # his blade is inside the figure's own sheet there


def check(path, name, rows):
    im = Image.open(path).convert("RGBA")
    for _, (r, g, b, a) in im.getcolors(im.width * im.height):
        assert a in (0, 255), (name, "half transparent")
        assert not a or (r, g, b) in RGB.values(), (name, "off the ramps", (r, g, b))
        assert not a or (r, g, b) != RGB["V"] or name in VIOLET, (name, "violet is the tyrant's")
    for j, row in enumerate(rows):
        for i, frame in enumerate(row):
            blow_behind = name.startswith("blow_") and j == 0
            assert frame.px or blow_behind or (j, i) in MAY_BE_EMPTY.get(name, ()), (name, "empty frame", j, i)


def main():
    out, only = sys.argv[1], sys.argv[2:]
    sheets = {**{k: (lambda d=d: [d()]) for k, d in strikes.CUTS.items()}, **strikes.BLOWS, **bits.SHEETS}
    for name, draw in sheets.items():
        if only and name not in only:
            continue
        rows, path = draw(), os.path.join(out, f"{name}.png")
        save(path, rows)
        check(path, name, rows)


main()
