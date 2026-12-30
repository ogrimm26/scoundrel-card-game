"""The bare skeleton under all of it: skull and faces, ribs, hips, legs, arms and hands. Kept as it always was: a big round
skull, big eyes, small bones. Everything is drawn where it stands at rest (rig.py)."""
import math

import numpy as np

from rig import AT, Art, M, W, art

SKULL = art(16, 7, """
    .....WWbbbb.....
    ...WWWbbbbbbb...
    ..WWbbbbbbbbbg..
    .WWb**bbbbbbbbg.
    .Wb**bbbbbbbbbg.
    WWb*bbbbbbbbbbgg
    WbbbbbbbbbbbbbbG
    WbbbbbbbbbbbbbbG
    WbbbbbbbbbbbbbbG
    WbbbbbbbbbbbbbbG
    bbbbbbbbbbbbbbgg
    .bbbbbbbbbbbbbg.
    ..bbbbb%%bbbbg..
    ...Wbbbbbbbbg...
    ...bgvgvvgvgg...
    """.replace("G", "g"))
# The jaw dropped: the teeth hang from it, and behind them it is dark.
GAPE = art(16, 7, """
    .....WWbbbb.....
    ...WWWbbbbbbb...
    ..WWbbbbbbbbbg..
    .WWb**bbbbbbbbg.
    .Wb**bbbbbbbbbg.
    WWb*bbbbbbbbbbgg
    Wbbbbbbbbbbbbbbg
    Wbbbbbbbbbbbbbbg
    Wbbbbbbbbbbbbbbg
    Wbbbbbbbbbbbbbbg
    bbbbbbbbbbbbbbgg
    .bbbbbbbbbbbbbg.
    ..bbbbb%%bbbbg..
    ..bbbbbbbbbbbg..
    ..W%%%%%%%%%bg..
    ..W%%vvvvvv%bg..
    ..Wb%g%gg%g%bg..
    ...bbbbbbbbbg...
    """)
CHATTER = art(16, 7, """
    .....WWbbbb.....
    ...WWWbbbbbbb...
    ..WWbbbbbbbbbg..
    .WWb**bbbbbbbbg.
    .Wb**bbbbbbbbbg.
    WWb*bbbbbbbbbbgg
    Wbbbbbbbbbbbbbbg
    Wbbbbbbbbbbbbbbg
    Wbbbbbbbbbbbbbbg
    Wbbbbbbbbbbbbbbg
    bbbbbbbbbbbbbbgg
    .bbbbbbbbbbbbbg.
    ..bbbbb%%bbbbg..
    ...Wbbbbbbbbg...
    ...W%%%%%%%%g...
    ...bgvgvvgvgg...
    """)
JAWS = {"": SKULL, "gape": GAPE, "chatter": CHATTER}

# ---- the faces ----

# Each eye is four columns from 18 and from 26, its rows from 13 (or from 12 with a sixth row). i stands for the iris.
SHUT = ["bbbb", "bbbb", "%bb%", "b%%b", "bbbb"]
EYES = {
    "calm": (["b%%b", "%%L%", "%ii%", "%ii%", "%%%%"], ["b%%b", "%L%%", "ii%%", "ii%%", "%%%%"]),
    "shut": (SHUT, SHUT),
    "half": (["bbbb", "bbbb", "%ii%", "%ii%", "%%%%"], ["bbbb", "bbbb", "ii%%", "ii%%", "%%%%"]),
    "happy": (["bbbb", "bbbb", "b%%b", "%bb%", "bbbb"],) * 2,
    "wide": (["b%%b", "%%%%", "%iLL", "%iL%", "%ii%", "%%%%"], ["b%%b", "%%%%", "LLi%", "%Li%", "%ii%", "%%%%"]),
    "aside": (["b%%b", "%%%L", "%%ii", "%%ii", "%%%%"], ["b%%b", "%%L%", "%ii%", "%ii%", "%%%%"]),
    "ember": (["b%%b", "%%L%", "%EE%", "%EO%", "%rr%"], ["b%%b", "%L%%", "EE%%", "EO%%", "rr%%"]),
    "angry": (["%%bb", "%%%b", "%EE%", "%EO%", "%%%%"], ["bb%%", "b%%%", "%EE%", "%OE%", "%%%%"]),
    "anger": (["%%bb", "%%%b", "%EO%", "%OE%", "%%%%"], ["bb%%", "b%%%", "%OE%", "%EO%", "%%%%"]),
    "dead": (["b%%b", "%%%%", "%%%%", "%v%%", "%%%%"], ["b%%b", "%%%%", "%%%%", "%v%%", "%%%%"]),
}
# The eyes of K and the ace burn: they shut on a line of fire, and flare instead of widening.
BURNING = {
    "calm": (["b%%b", "%%L%", "%OE%", "%EE%", "cccc"], ["b%%b", "%L%%", "OE%%", "EE%%", "cccc"]),
    "shut": (["bbbb", "bbbb", "bbbb", "cEEc", "bbbb"],) * 2,
    "half": (["bbbb", "bbbb", "%OE%", "%EE%", "cccc"], ["bbbb", "bbbb", "OE%%", "EE%%", "cccc"]),
    "glow": (["b%%b", "%%L%", "%EO%", "%OE%", "cEcc"], ["b%%b", "%L%%", "EO%%", "OE%%", "cEcc"]),
    "burn": (["b%%b", "%%O%", "%OO%", "%EO%", "ccEc"], ["b%%b", "%O%%", "OO%%", "EO%%", "ccEc"]),
    "wide": (["%bbb", "%%%b", "%OO%", "%EO%", "cEEc"], ["bbb%", "b%%%", "%OO%", "%OE%", "cEEc"]),
    "flare": (["bEbb", "bEOb", "EO*O", "%O*%", "%OO%", "cEEc"], ["bbEb", "bOEb", "O*OE", "%*O%", "%OO%", "cEEc"]),
    "angry": (["%Ebb", "%EOb", "%O**", "%OO%", "cEEc"], ["bbE%", "bOE%", "**O%", "%OO%", "cEEc"]),
    "anger": (["%%bb", "%E%b", "EOO*", "%*O%", "cEEc"], ["bb%%", "b%E%", "*OOE", "%O*%", "cEEc"]),
}


def eyes(rank, look):
    """The two eyes of a look, as stamps. The lit bone round them is left to the skull (b is clear here)."""
    iris = "v" if rank <= 5 else "l" if rank <= 9 else "r"
    pair = BURNING[look] if rank >= 13 and look in BURNING else EYES[look]
    return [art(x, 12 if len(rows) == 6 else 13, "\n".join(r.replace("i", iris).replace("b", ".") for r in rows)) for x, rows in zip((18, 26), pair)]


# ---- the body ----

RIBS = art(19, 25, """
    %%%%bb%%%%
    %%%%bb%%%%
    Wbbbbbbbbg
    %%%%bg%%%%
    Wbbbbbbbgg
    %%%%bg%%%%
    bgbbggggg.
    %%%%gg%%%%
    """)
RIBS_WIDE = art(18, 25, """
    .%%%%bb%%%%.
    .%%%%bb%%%%.
    Wbbbbbbbbbbg
    .%%%%bg%%%%.
    Wbbbbbbbbbgg
    .%%%%bg%%%%.
    .bgbbggggg..
    .%%%%gg%%%%.
    """)
HIPS = art(19, 33, """
    .WWb..bbb.
    Wbbbbbbbbg
    bbbb%%bbgg
    .gggggggg.
    """)

# Legs from the hip (row 37) to the sole (row 45), the left and the right. The right one stands further from the light.
LEG_L = art(15, 37, """
    ....Wbg.
    ....Wbg.
    ....Wbg.
    ....WWg.
    ....Wbg.
    ....Wg..
    ..WWbg..
    Wbbbbg..
    .bgggg..
    """)
LEG_R = art(25, 37, """
    .bbg....
    .bbg....
    .bbg....
    .Wbg....
    .bbg....
    .bg.....
    .WbWb...
    .Wbbbbb.
    .bgggg..
    """)


def leg(piece, drop, knee, right=False):
    """A leg with the hips drop rows lower than at rest (below 0: higher): the thigh gives, and the knee goes out."""
    a, top = piece.a, 2
    if drop > 0:
        a = np.concatenate([a[:max(0, top + 1 - drop)], a[max(top + 1, drop):]]) if drop <= top + 1 else a[drop:]
    if drop < 0:
        a = np.concatenate([np.repeat(a[:1], -drop, 0), a])
    a = a.copy()
    y = piece.y + piece.a.shape[0] - a.shape[0]
    if knee:
        out = np.zeros((a.shape[0], a.shape[1] + 2), np.uint8)
        for j, row in enumerate(a):
            off = 1
            if 38 <= y + j <= 41:
                off += knee if right else -knee
            out[j, off:off + a.shape[1]] = row
        return Art(out, piece.x - 1, y)
    return Art(a, piece.x, y)


def lowered(piece, drop):
    """A piece whose top is drop rows lower and whose foot stays where it is."""
    a = piece.a
    a = np.concatenate([a[:2], a[2 + drop:]]) if drop > 0 else np.concatenate([a[:2], np.repeat(a[1:2], -drop, 0), a[2:]])
    return Art(a, piece.x, piece.y + drop)


def toe(piece):
    """The front of the right foot lifted, its heel on the ground."""
    a = piece.a.copy()
    a[-4:-1, 4:] = piece.a[-3:, 4:]
    a[-1, 4:] = 0
    return Art(a, piece.x, piece.y)


HAND_L = art(14, 32, """
    .Wb.
    Wbbg
    bbgg
    .gg.
    """)
HAND_R = art(33, 32, """
    .Wb.
    WWbg
    bbgg
    .gg.
    """)


def limb(p, q, tones, wide=3):
    """A bar from p to q, lit on the side that faces the upper left: tones is its light, its colour and its shade."""
    (ax, ay), (bx, by) = p, q
    ys, xs = np.mgrid[0:W, 0:W]
    xs, ys = xs - M, ys - M
    dx, dy = bx - ax, by - ay
    far = math.hypot(dx, dy) or 1
    nx, ny = -dy / far, dx / far
    if nx + ny * 1.2 > 0:
        nx, ny = -nx, -ny                                    # towards the light
    t = np.clip(((xs - ax) * dx + (ys - ay) * dy) / (far * far), 0, 1)
    d = np.hypot(xs - ax - t * dx, ys - ay - t * dy)
    side = (xs - ax) * nx + (ys - ay) * ny
    a = np.zeros((W, W), np.uint8)
    inside = d <= wide / 2 - .02
    a[inside] = AT[tones[1]]
    a[inside & (side > wide / 2 - 1.05)] = AT[tones[0]]
    a[inside & (side < -(wide / 2 - 1.05))] = AT[tones[2]]
    return Art(a, -M, -M)


def elbow(p, q, upper, lower, side):
    """Where an arm from p to q bends: side 1 bends it clockwise of the way from p to q, -1 the other way."""
    dx, dy = q[0] - p[0], q[1] - p[1]
    d = max(.1, math.hypot(dx, dy))
    reach = min(d, upper + lower - .1)
    a = (upper * upper - lower * lower + reach * reach) / (2 * reach)
    h = math.sqrt(max(0, upper * upper - a * a))
    return p[0] + dx / d * a - dy / d * h * side, p[1] + dy / d * a + dx / d * h * side
