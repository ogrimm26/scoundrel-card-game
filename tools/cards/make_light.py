#!/usr/bin/env python3
"""Light and shadow on the cards: the room's flames on their frames, the shadow a card throws on the wall behind it, and the
one a figure throws in its niche.

Run: python3 -I tools/cards/make_light.py src/assets/cards [PREVIEW_DIR]

A card is lit from one side, the one its nearest flame is on (src/card-light.js). The pictures here are drawn for a card with
its light up and to the left; cards.css turns them over for the others. Colours come from the RAMPS in src/light.js, so a
frame is lit in the very colours of the wall beside it, and from nothing else. All at 2x, like the frame they lie on:
  rim_RAMP_top    66x12, the lit corner and the top rail, fading along it
  rim_RAMP_side   12x155, the lit rail, for the tallest card, strongest at the top
  rim_RAMP_foot   12x12, the corner at the far end of that rail      rim_RAMP_far  7x155, the inner edge of the rail across
  rim_RAMP_flare  12x155, what a flicker adds
  rim_RAMP_dock   3x60, on both sides of the dock
  glow_SUIT       53x16, 2 frames stacked, the light of a monster's own flame on its crest and the rail
  cast_foot  8x16, the shadow below a card, repeated across      cast_side  8x8, beside it, repeated down
  cast_foot_l, cast_foot_r, cast_side_t   its ends      cast_side_l  8x8, on the dock's left         under_SUIT  48x48, on the floor under a figure
"""
import math
import os
import re
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_cards as mc                                          # noqa: E402
from make_cards import Art, GOLD, GEMS, SUITS, frame, crest      # noqa: E402

VOID = "0a0610"
FLAMES = ("torch", "candle", "drowned", "blood")                 # the flames of the five rooms (LOOKS), and the tyrant's
LILAC = ["5b4a72", "8a78a0", "b9a9cc", "f6eedb"]                 # the flame on a monster's card (tools/skeletons/flame.py)
BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]   # src/light.js: the seam between two bands
seam = lambda x, y: (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5
TALL, REACH = 155, 66


def ramps():
    js = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/light.js"), encoding="utf8").read()
    return {name: re.search(rf'^\s*{name}: hex\("([0-9a-f ]+)"\)', js, re.M).group(1).split() for name in FLAMES}


# Steps of the ramp on each of the seven rings of a rail, from its outer edge inwards, in full light.
LIT = (6, 9, 6, 5, 3)


def ring(k, lost):
    """The step that ring k takes when the light has lost so many steps, or None where it no longer shows."""
    if k >= len(LIT) or LIT[k] - lost < (4, 5, 4, 4, 3)[k]:
        return None
    return LIT[k] - lost


def corner(ramp, fade, fy=0):
    """One corner of the frame, relit: gold that is open to the left or the top takes the flame's colour, the rest stays gold."""
    a, f = Art(12, 12), frame("spade")
    at = lambda x, y: f.px.get((x, y + 13 * fy))                 # fy: the corner below, 13 rows down in the 25 of the frame
    gold, stone = set(GOLD[1:]), set(GEMS["spade"])
    for y in range(12):
        for x in range(12):
            c = at(x, y)
            if c is None or c in stone:
                continue
            left, up = at(x - 1, y) not in gold | stone, at(x, y - 1) not in gold | stone and not fy
            step = None
            if c in gold:
                step = 9 if left and up else 8 if left else 7 if up else None
            elif x == 0 or y == 0 and not fy:
                step = 6 if x == 0 else 5
            if step and x + y * 0.3 > 9:
                step -= 1
            if step and step - fade > 3:
                a.put(x, y, ramp[step - fade])
    return a


def top(ramp):
    a = corner(ramp, 0)
    out = Art(REACH, 12)
    out.px = dict(a.px)
    for x in range(12, REACH):
        for k in range(5):
            step = ring(k, max(0, math.floor((x - 14) / 13 + seam(x, k) * 1.1)) + (k > 1))
            if step:
                out.put(x, k, ramp[step])
    return out


def side(ramp, more=0):
    """more: what a flicker adds, one ring further in and one step up."""
    a = Art(12, TALL)
    for y in range(TALL):
        for k in range(12):
            lost = max(0, math.floor((y - 26) / 46 + seam(k, y) * 0.9))
            if more:
                step = {1: 9, 2: 8, 3: 6, 4: 5, 5: 5}.get(k)
                if step and lost < 2:
                    a.put(k, y, ramp[step - lost])
            elif (step := ring(k, lost)):
                a.put(k, y, ramp[step])
    return a


def far(ramp):
    """The inner edge of the rail across, which faces the light over the open card."""
    a = Art(7, TALL)
    for y in range(TALL):
        lost = max(0, math.floor((y - 20) / 40 + seam(0, y) * 0.9))
        for k, step in ((1, 6), (2, 4)):                         # from inside: ink, gold, ebony
            if step - lost > (4 if k == 1 else 3):
                a.put(k, y, ramp[step - lost])
    return a


def dock(ramp):
    """The dock's rail, 3 rings of it, lit from above: the same on both its sides."""
    a = Art(3, 60)
    for y in range(60):
        lost = max(0, math.floor((y - 12) / 16 + seam(0, y) * 0.9))
        for k, step in enumerate((5, 8, 5)):
            if step - lost > 3:
                a.put(k, y, ramp[step - lost])
    return a


def glow(suit, bright):
    """The flame on a monster's card shines on what is under it: the shoulders of the crest, and the rail to both sides."""
    a, c = Art(53, 16), crest(suit)
    gold = set(GOLD[1:])
    for (x, y), col in c.px.items():
        if col in gold and c.px.get((x, y - 1)) not in gold | set(GEMS[suit]):
            a.put(x + 17, y, LILAC[3 if bright and abs(x - 9) < 6 else 2])
    for x in range(53):
        away = abs(x - 26)
        if away < 9:
            continue
        for k in (0, 1, 2):                                      # rows 1 to 3 are the rail's outer rings, the crest stands a row higher
            t = 1 - (away - 9) / (17 if bright else 13) - k * 0.12 + seam(x, k) * 0.35
            if t > 0.12:
                a.put(x, k + 1, LILAC[(2 if k == 1 else 1) if t > 0.55 else 1 if k == 1 else 0])
    return a


def cast(part):
    """The shadow of a card: dense where it touches, then a checkerboard, then every fourth pixel, longer below than beside."""
    w, h = {"foot": (8, 16), "foot_l": (8, 16), "foot_r": (12, 16), "side": (8, 8), "side_t": (8, 12)}[part]
    a = Art(w, h)
    for y in range(h):
        for x in range(w):
            if part.startswith("foot"):
                d = y / 11
                if part == "foot_l":
                    d += max(0, 5 - x) * 0.16
                if part == "foot_r":
                    d = math.hypot(max(0, x - 1) / 7, y / 11) if x > 1 else d
            else:
                d = x / 7
                if part == "side_t":
                    d = max(d, 0) + max(0, 8 - y) * 0.15
            solid = d < 0.36 or d < 0.68 and (x + y) % 2 == 0 or d < 1 and x % 2 == 0 and (y + x // 2 * 2) % 4 == 0
            if solid:
                a.put(x, y, VOID)
    return a


def under(suit):
    """On the floor of the niche: dark where the figure stands, and a tongue of shade that runs back from its feet to the wall,
    where the shadow of its shape (cards.css) takes over."""
    a, t = Art(48, 48), mc.tones(suit)
    for y in range(37, 48):
        k = (46 - y) / 9                                         # 0 at its feet, 1 where the wall begins
        x0, x1 = round(17 + k * 8), round(35 + k * 7)
        for x in range(48):
            if 0 <= k <= 1 and x0 <= x <= x1 and (x < x1 - 1 or (x + y) % 2):
                a.put(x, y, t[1])
            if ((x - 24.5) / 10.5) ** 2 + ((y - 45.5) / 1.9) ** 2 <= 1:
                a.put(x, y, t[0])
    return a


def main(out, prev=None):
    lit = ramps()
    mc.ALLOWED |= {mc.rgba(h) for h in [VOID, *LILAC, *(c for r in lit.values() for c in r)]}
    parts = {}
    for name, ramp in lit.items():
        parts |= {f"rim_{name}_top": top(ramp), f"rim_{name}_side": side(ramp), f"rim_{name}_foot": corner(ramp, 1, fy=1),
                  f"rim_{name}_far": far(ramp), f"rim_{name}_flare": side(ramp, 1),
                  f"rim_{name}_dock": dock(ramp)}
    for suit in ("spade", "club"):
        a = Art(53, 32)
        for f in (0, 1):
            for (x, y), c in glow(suit, f).px.items():
                a.put(x, y + 16 * f, c)
        parts[f"glow_{suit}"] = a
    for part in ("foot", "foot_l", "foot_r", "side", "side_t"):
        parts[f"cast_{part}"] = cast(part)
    for suit in SUITS:
        parts[f"under_{suit}"] = under(suit)
    for name, art in list(parts.items()):
        if name == "cast_side":                                  # and on the dock's other side
            parts["cast_side_l"] = Art(8, 8)
            parts["cast_side_l"].px = {(7 - x, y): c for (x, y), c in art.px.items()}
    for name, art in parts.items():
        mc.save(art, os.path.join(out, f"{name}.png"))
        if prev:
            im = art.image()
            im.resize((im.width * 6, im.height * 6), 0).save(os.path.join(prev, f"{name}.png"))
    print("light ok", len(parts))


if __name__ == "__main__":
    main(*sys.argv[1:3])
