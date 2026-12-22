"""Native-resolution props (one art pixel = one scene pixel): the bone throne and torn banners."""

BIG_SKULL = [  # 15 x 13; B bone_d, b ash, s shade, k void
    "....bbbbbbb....",
    "..bbBBBBBBBbb..",
    ".bBBBBBBBBBBBb.",
    "bBBBBBBBBBBBBBb",
    "bBBBBBBBBBBBBBb",
    "bBkkkkBBBkkkkBb",
    "bBkkkkBBBkkkkBb",
    "sbkkkBBBBBkkkbs",
    ".sbBBBBkBBBBbs.",
    "..sbBBkkkBBbs..",
    "...bBBBBBBBb...",
    "...bkBkBkBkb...",
    "....sbsbsbs....",
]


def throne_grid():
    Wt, Ht = 61, 92
    g = [["." for _ in range(Wt)] for _ in range(Ht)]

    def put(x, y, ch):
        if 0 <= x < Wt and 0 <= y < Ht:
            g[y][x] = ch

    def rect(x0, y0, x1, y1, ch):
        for y in range(y0, y1):
            for x in range(x0, x1):
                put(x, y, ch)

    post_w = 7
    cyl = "sbBBBbs"          # cylinder shading across a bone post
    top_y, seat_y, foot_y = 14, 62, 92
    for px in (2, Wt - 2 - post_w):
        for y in range(top_y, foot_y):
            for i, ch in enumerate(cyl):
                put(px + i, y, ch)
        # joints every 11px: a knob one pixel wider each side, lit on top
        for jy in range(top_y + 8, foot_y - 4, 11):
            for i in range(-1, post_w + 1):
                put(px + i, jy, "b")
                put(px + i, jy + 1, "B" if 0 < i < post_w - 1 else "b")
                put(px + i, jy + 2, "s")
        # small skull finial
        fin = [".bbbbb.", "bBBBBBb", "bkkBkkb", "bBBkBBb", ".bsbsb."]
        for j, row in enumerate(fin):
            for i, ch in enumerate(row):
                if ch != ".":
                    put(px + i, top_y - 6 + j, ch)
        put(px + 3, top_y - 7, "b")
    # backrest panel between the posts
    x0, x1 = 2 + post_w + 1, Wt - 2 - post_w - 1
    rect(x0, top_y + 10, x1, seat_y, "r")
    for y in range(top_y + 10, seat_y):
        put(x0, y, "w"); put(x1 - 1, y, "w")
        put(x0 + 2, y, "c"); put(x1 - 3, y, "c")
    for x in range(x0, x1):
        put(x, top_y + 10, "w"); put(x, top_y + 12, "c")
    # vertical rib bones on the panel
    for rx in range(x0 + 6, x1 - 5, 6):
        for y in range(top_y + 16, seat_y - 2):
            put(rx, y, "b"); put(rx + 1, y, "s")
    # bone spikes along the top of the panel, tallest in the middle
    cx = Wt // 2
    for dx, h in ((-17, 5), (-12, 8), (12, 8), (17, 5)):
        base_y = top_y + 9
        for k in range(h):
            half = 1 if k < h - 2 else 0
            for i in range(-half, half + 1):
                put(cx + dx + i, base_y - k, "B" if i == 0 and k > 1 else ("b" if i < 0 else "s"))
    # big skull crowning the backrest
    for j, row in enumerate(BIG_SKULL):
        for i, ch in enumerate(row):
            if ch != ".":
                put(cx - 7 + i, top_y + 2 + j, ch)
    # seat: a thick bone bar with arms past the posts
    for i, ch in enumerate("BBbbss"):
        for x in range(0, Wt):
            put(x, seat_y + i, ch if 0 < x < Wt - 1 else "s")
    for x in range(0, Wt):
        put(x, seat_y - 1, "s")
    # seat front: dark under the bar
    rect(x0, seat_y + 6, x1, seat_y + 18, "k")
    for x in range(x0, x1):
        put(x, seat_y + 6, "s")
    # crossbar low down between the legs
    for i, ch in enumerate("bBs"):
        for x in range(x0, x1):
            put(x, foot_y - 8 + i, ch)
    return ["".join(r) for r in g]


def banner_grid(seed=0, w=22, h=64):
    import random
    rnd = random.Random(seed)
    g = [["." for _ in range(w + 4)] for _ in range(h)]
    # rod with knobs
    for x in range(w + 4):
        g[0][x] = "k"
        g[1][x] = "w" if 1 < x < w + 2 else "k"
    g[0][0] = g[0][w + 3] = "c"
    # cloth with torn tails: a jagged bottom edge
    tears = []
    x = 0
    while x < w:
        seg = rnd.randint(3, 6)
        depth = rnd.randint(4, 12)
        tears.append((x, min(w, x + seg), depth))
        x += seg
    bottom = [h] * w
    for (a, b, d) in tears:
        mid = (a + b) / 2
        for xx in range(a, b):
            bottom[xx] = h - int(d * (1 - abs(xx - mid) / max(1, (b - a) / 2)) ** 0.8) - 1
    for y in range(2, h):
        for xx in range(w):
            if y >= bottom[xx]:
                continue
            ch = "r"
            if xx == 0:
                ch = "c"          # lit left edge
            elif xx >= w - 2:
                ch = "w"          # shadowed right edge
            # a long fold
            if xx in (w // 3, w // 3 + 1) and y > 6:
                ch = "w" if xx == w // 3 + 1 else "c"
            g[y][xx + 2] = ch
    # stitched crimson border near the top and an emblem: a small skull in wine
    for xx in range(1, w - 2):
        g[6][xx + 2] = "c"
    emb = [".www.", "wwwww", "w.w.w", "wwwww", ".w.w."]
    ex, ey = w // 2 - 2 + 2, 12
    for j, row in enumerate(emb):
        for i, ch in enumerate(row):
            if ch == "w":
                g[ey + j][ex + i] = "w"
            elif g[ey + j][ex + i] != ".":
                g[ey + j][ex + i] = "c"
    return ["".join(r) for r in g]
