"""See the rooms as the game lights them, without a browser: src/light.js itself, run under node, over the exported pictures.

    python3 -I tools/backgrounds/preview.py OUT_FOLDER [slug ...]

Writes <name>_lit.png for each scene and format, flames and all. Run export.py first.
"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image

SRC = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src"))
OUT, ONLY = sys.argv[1], sys.argv[2:]
JS = """
const [src, slug, up] = process.argv.slice(1), tall = up === "1";
const { readFileSync } = await import("node:fs"), L = await import(`file://${src}/light.js`), D = await import(`file://${src}/scene-data.js`);
const [w, h] = tall ? [240, 480] : [480, 270], all = readFileSync(0), n = w * h * 4, look = L.lookOf(slug, tall), scene = D.SCENES.find((s) => s.slug === slug);
const spots = tall ? scene.tallFlames : scene.flames, field = L.createField(w, h), out = new Uint8ClampedArray(n);
L.mapRows(field, L.readMap(all.subarray(n, 2 * n)), 0, h, L.sceneLights(spots, D.FLAME_SPRITES, look, {}), look, spots);
L.shadeRows(field, all.subarray(0, n), out, 0, h);
const s = all.subarray(2 * n), sheet = L.heatFlames(s, look.flame), sw = s.length / 4 / Object.values(D.FLAME_SPRITES).reduce((a, f) => a + f.h, 0);
for (const f of spots) { const k = D.FLAME_SPRITES[f.kind]; for (let j = 0; j < k.h; j++) for (let i = 0; i < k.w; i++) { const p = ((k.y + j) * sw + i) * 4; if (sheet[p + 3]) out.set(sheet.subarray(p, p + 4), ((f.y + j) * w + f.x + i) * 4); } }
process.stdout.write(out);
"""
rgba = lambda name: np.array(Image.open(f"{SRC}/assets/scenes/{name}.png").convert("RGBA")).tobytes()
os.makedirs(OUT, exist_ok=True)
for slug in ONLY or ("crypt_gate", "ossuary", "drowned", "chapel", "throne"):
    for tall in (True, False):
        name = slug + ("_tall" if tall else "")
        raw = subprocess.run(["node", "--input-type=module", "-e", JS, SRC, slug, str(int(tall))], input=rgba(name) + rgba(f"{name}_light") + rgba("flames"), stdout=subprocess.PIPE, check=True).stdout
        Image.frombytes("RGBA", (240, 480) if tall else (480, 270), raw).convert("RGB").save(f"{OUT}/{name}_lit.png")
