#!/usr/bin/env python3
"""Scoundrel app icon: three ideas at 32x32 art px, whole pixels, fixed palette.
python3 -I make.py   -> sheet.png, zoom.png, idea_*.png and the exports of PICK"""
import math, os
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
PICK = 1
N, M = 32, 2                      # art size; extra margin drawn around it (36 x 5 = 180 for Apple)
P = dict(k='120a18', K='1b0f22', e='241530', v='3a2347', V='59406a', i='5b4a72', m='8a78a0', l='b9a9cc', L='dcdbe8',
         d='4a1a2c', r='74283b', R='9c3d4c', c='c8424f', p='f2907f', s='a08f8c', b='dccfb6', B='f6eedb', w='fffaf0',
         g='9896ad', n='172942', o='23405f', q='2f5c92', t='3c7cbe', u='5a9edc', x='94c8f2', z='eaf7ff')
C = {a: tuple(int(h[j:j + 2], 16) for j in (0, 2, 4)) for a, h in P.items()}


class Cv:
    def __init__(s, bg):
        s.im = Image.new('RGB', (N + 2 * M,) * 2, C[bg])

    def px(s, x, y, c):
        if -M <= x < N + M and -M <= y < N + M:
            s.im.putpixel((x + M, y + M), C[c])

    def hl(s, x0, x1, y, c):
        for x in range(x0, x1 + 1):
            s.px(x, y, c)

    def disc(s, cx, cy, r, c):    # cx, cy may be halves
        for y in range(-M, N + M):
            for x in range(-M, N + M):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                    s.px(x, y, c)

    def art(s, x0, y0, rows):
        for j, row in enumerate(rows):
            for i, a in enumerate(row):
                if a not in '. ':
                    s.px(x0 + i, y0 + j, a)


HEAD = '''
...........k|k...........
..........kp|ck..........
.........kcc|cRk.........
.......kkccc|cRRkk.......
.....kkccccc|RRRRrkk.....
....kccckkkk|kkkkRRrk....
...kccRkBBBb|bbbbkRRrk...
..kccRkBBBbb|bbbbskRRrk..
..kcRkBwwwbb|bbbbbskRrk..
.kcRkBBwwbbb|bbbbbbskRrk.
.kcRkBBwbbbb|bbbbbbskRrk.
kccRkBbbbbbb|bbbbbbskRRrk
kcRkBbbeeebb|bbeeebbskRdk
kcRkBbeeeeeb|beeeeebskRdk
kcRkBbeeeLeb|beeeLebskRdk
kcRkBbeeeleb|beeelebskRdk
kcRkBbeeeeeb|beeeeebskRdk
kcRkBbbeeebb|bbeeebbskRdk
kcRkkbbbbbbe|ebbbbbskkRdk
kccRkkbbbbbb|bbbbbskkRrdk
.kccRkkbvbvb|bvbvskkRrdk.
.kkccRkkvbvb|bvbvkkRrdkk.
..kkccRkkkkk|kkkkkRrrkk..
...kkccRRRRR|RRRrrrrkk...
.....kkkkkkk|kkkkkkk.....
'''.strip('\n')


def night(c, x, y, r):            # violet night, pale moon with a lavender rim on its shaded side
    c.disc(x, y, r + 1.5, 'V')
    c.disc(x, y, r, 'l')
    c.disc(x - 1, y - 1, r - 1.3, 'L')


def skull_icon():
    c = Cv('v')
    night(c, 15.5, 14.5, 14.2)
    for y in range(24, N + M):    # cloak, runs off the bottom
        h = min(20, 8 + (y - 24) * 3 - max(0, y - 27))
        c.hl(13 - h, 18 + h, y, 'k')
        c.hl(15 - h, 15, y, 'R'); c.hl(16, 16 + h, y, 'r')
    for x0, a in ((7, 'r'), (24, 'd')):   # folds
        for y in range(28, N + M):
            c.px(x0 + (-1 if x0 < 16 else 1) * ((y - 28) // 2), y, a)
    c.hl(12, 19, 29, 'd'); c.hl(14, 17, 30, 'd')
    c.art(4, 3, HEAD.replace('|', '').split('\n'))
    return c


def shear(u, v, k):               # whole-row / whole-column steps: no pixel is resampled
    y = v + math.floor(u * k + .5)
    return u - math.floor(y * k + .5), y


CARDSKULL = '''
.....kkk.....
...kkcRrkk...
..kccRRRRrk..
.kccRkkkRRrk.
.kckkBBbkkrk.
kckBwwbbbskrk
kckBwbbbbskrk
kckBeebeeskrk
kckBeLbeLskrk
kckBeebeeskrk
kckbbbebbskrk
kckkbbbbskkrk
.kckvbvbvkrk.
.kkccRRrrrkk.
...kkkkkkk...'''.strip('\n').split('\n')
SPADE = ['..k..', '.kkk.', 'kkkkk', 'k.k.k', '.kkk.']


def card_icon():
    c = Cv('v')
    c.disc(15.5, 15.5, 15.6, 'V')

    def card(cx, cy, k, w, h, face, hi, lo):      # w, h: half size of the inside; the outline is grown round it
        cells = {}
        for v in range(-h, h + 1):
            for u in range(-w, w + 1):
                if (abs(u), abs(v)) != (w, h):
                    x, y = shear(u, v, k)
                    cells[cx + x, cy + y] = hi if (u == -w or v == -h) else lo if (u == w or v == h) else face
        for x, y in cells:
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                c.px(*q, 'k')
        for q, a in cells.items():
            c.px(*q, a)
    card(18, 14, .24, 6, 8, 'R', 'c', 'r')
    card(14, 16, -.15, 7, 10, 'b', 'w', 's')
    c.art(9, 11, CARDSKULL)
    c.art(8, 7, SPADE)
    return c


def tower_icon():
    c = Cv('v')
    night(c, 15.5, 13.5, 13)
    for y in range(24, N + M):    # hill
        h = min(20, 7 + (y - 24) * 3 - max(0, y - 28) * 2)
        c.hl(15 - h, 16 + h, y, 'e')
    c.art(7, 3, '''
......kcc...........
......kcccp.........
......kkc...........
......kk............
.....kcrk...........
.....kcRk...........
.....kcRrk..........
....kcRRrk..........
....kcRRrdk.........
...kccRRrdk.........
...kcRRrrddk........
..kccRRRrrddk.......
..kcRRRrrrrddk......
.kccRRRRrrrrddk.....
kkkkkkkkkkkkkkkk....
.kkivvvvveeeeek.....
..kivvvkkveeeek.....
..kivvkttkeeeek.....
..kivvkttkeeeek.....
..kivvvvveeeeek.....
.kkkkkkkkkkkkkkkk...
.kiivvkkkkkveeeek...
.kivvkkxxxkkeeeek...
.kivvkxkzkxkeeeek...
.kivvkxkzkxkeeeek...
.kivvkukxkukeeeek...
.kivvkukxkukeeeek...'''.strip('\n').split('\n'))
    for y, (a, b, q) in {30: (13, 17, 't'), 31: (12, 17, 'q'), 32: (11, 17, 'o'), 33: (10, 17, 'o')}.items():
        c.hl(a, b, y, q)
    return c


def crop(c, n=N):
    o = (N + 2 * M - n) // 2
    return c.im.crop((o, o, o + n, o + n))


def scaled(im, s):                # what a phone does: nearest at whole sizes, box/Lanczos otherwise
    big = im.resize((512, 512), 0)
    return big if s == 512 else big.resize((s, s), Image.LANCZOS if s % N else 0)


def mask(s, kind):
    m = Image.new('L', (s * 4, s * 4), 0); d = ImageDraw.Draw(m)
    if kind == 'sq': d.rectangle((0, 0, s * 4, s * 4), fill=255)
    if kind == 'circle': d.ellipse((0, 0, s * 4 - 1, s * 4 - 1), fill=255)
    if kind == 'round': d.rounded_rectangle((0, 0, s * 4 - 1, s * 4 - 1), s * 4 * .24, fill=255)
    return m.resize((s, s), Image.LANCZOS)


def sheet(cs):
    im = Image.new('RGB', (1500, 3 * 540), (128, 128, 128)); d = ImageDraw.Draw(im)
    for i, c in enumerate(cs):
        a = crop(c); y = i * 540
        im.paste(scaled(a, 512), (10, y + 14))
        z = 512 * .1; d.ellipse((10 + z, y + 14 + z, 522 - z, y + 526 - z), outline=(0, 255, 120))
        for w, col in enumerate(((236, 232, 224), (24, 28, 36))):
            x0 = 535 + w * 482
            d.rectangle((x0, y + 14, x0 + 476, y + 526), fill=col)
            for j, kind in enumerate(('circle', 'round', 'sq')):
                x = x0 + 8
                yy = y + 20 + (0 if j == 0 else 200 if j == 1 else 400)
                for s in ((192, 96, 48, 32) if j < 2 else (96, 48, 32)):
                    im.paste(scaled(a, s), (x, yy), mask(s, kind)); x += s + 14
    im.save(f'{D}/sheet.png')
    z = Image.new('RGB', (3 * 704, 704))
    for i, c in enumerate(cs):
        z.paste(crop(c).resize((704, 704), 0), (i * 704, 0))
        crop(c).save(f'{D}/idea_{i + 1}.png')
    z.save(f'{D}/zoom.png')


if __name__ == '__main__':
    cs = [skull_icon(), card_icon(), tower_icon()]
    sheet(cs)
    c = cs[PICK - 1]
    a = crop(c)

    def out(name, im):                             # few flat colours: an exact palette PNG
        q = im.quantize(256, dither=0)
        assert q.convert('RGB').tobytes() == im.tobytes()
        cols = sorted(im.getcolors(4096), key=lambda t: -t[0])
        pal = [p for _, p in cols]
        lut = {p: i for i, p in enumerate(pal)}
        o = Image.new('P', im.size)
        o.putpalette([v for p in pal for v in p])
        o.putdata([lut[p] for p in im.getdata()])
        o.save(f'{D}/{name}', optimize=True, bits=max(1, math.ceil(math.log2(len(pal)))))
    out('icon-192.png', a.resize((192, 192), 0))
    out('icon-512.png', a.resize((512, 512), 0))
    out('icon-maskable-512.png', a.resize((512, 512), 0))
    out('apple-touch-icon.png', c.im.resize((180, 180), 0))
    out('favicon.png', a)
