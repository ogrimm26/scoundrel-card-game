// Gothic (textura-style) pixel numerals and suits, from the locked set in the art plan
// (scoundrel-ui/tools/gothic_font.py). Each glyph is 11 rows tall; suits are 7x7.
// They are drawn as crisp SVG pixels in currentColor, so they scale cleanly and take the card's colour.

export const GLYPHS = {
  "1": ["..#....", ".##....", "###....", ".##....", ".##....", ".##....", ".##....", ".##....", ".##....", ".###...", "#..#..."],
  "2": ["..##...", ".#.##..", "#...##.", "....##.", "...##..", "..##...", ".##....", "##.....", "##.#.#.", "######.", "#....#."],
  "3": ["#####..", ".#.##..", "...##..", "..##...", ".####..", "...##..", "....##.", "....##.", "#..##..", ".###...", "..#...."],
  "4": ["...##..", "..###..", ".#.##..", "#..##..", "#..##..", "######.", "...##..", "...##..", "...##..", "..###..", ".#..#.."],
  "5": ["#.###..", "###....", "##.....", "##.....", "####...", "...##..", "....##.", "....##.", "#..##..", ".###...", "..#...."],
  "6": ["..##...", ".##.#..", "##.....", "##.....", "####...", "##.##..", "##..##.", "##..##.", ".#.##..", "..##...", "...#..."],
  "7": ["######.", "#...##.", "....##.", "...##..", "...##..", "..##...", "..##...", "..##...", "..##...", ".###...", "#..#..."],
  "8": ["..#....", ".###...", "##.##..", "##.##..", ".###...", ".####..", "##..##.", "##..##.", ".#.##..", "..##...", "...#..."],
  "9": ["..##...", ".##.#..", "##..##.", "##..##.", ".#.###.", "...###.", "....##.", "....##.", "#..##..", ".###...", "..#...."],
  "0": ["..#....", ".###...", "##.##..", "##..##.", "##..##.", "##..##.", "##..##.", "##..##.", ".#.##..", "..##...", "...#..."],
  "J": ["..####.", "...##..", "...##..", "...##..", "...##..", "...##..", "...##..", "...##..", "#..##..", ".###...", "..#...."],
  "Q": ["..#....", ".###...", "##.##..", "##..##.", "##..##.", "##..##.", "##..##.", "##.###.", ".#.##..", "..####.", "...#.#."],
  "K": ["#......", "##..#..", "##.##..", "####...", "###....", "####...", "##.##..", "##..##.", "##..##.", "###.###", "#...#.."],
  "A": ["..#....", ".###...", ".#.##..", "##..##.", "##..##.", "######.", "##..##.", "##..##.", "##..##.", "###.###", "#...#.."],
  "/": [".....#.", "....##.", "....#..", "...##..", "...#...", "..##...", "..#....", ".##....", ".#.....", "##.....", "#......"],
  ":": [".......", ".......", ".......", "...#...", "..###..", "...#...", ".......", "...#...", "..###..", "...#...", "......."],
  "−": [".......", ".......", ".......", ".......", ".......", "#####..", "#####..", ".......", ".......", ".......", "......."]
};

export const SUITS = {
  "♠": ["...#...", "..###..", ".#####.", "#######", "#######", "..#.#..", ".#####."],
  "♣": ["..###..", "..###..", "##.#.##", "#######", "##.#.##", "...#...", ".#####."],
  "♥": [".##.##.", "#######", "#######", "#######", ".#####.", "..###..", "...#..."],
  "♦": ["...#...", "..###..", ".#####.", "#######", ".#####.", "..###..", "...#..."]
};

const toGrid = (rows) => rows.map((row) => [...row].map((c) => c === "#"));

// Trim a glyph to the columns it inks, so the text is proportional like the art plan's.
function trim(grid) {
  const used = grid[0].map((_, x) => grid.some((row) => row[x]));
  const first = used.indexOf(true);
  const last = used.lastIndexOf(true);
  return grid.map((row) => row.slice(first, last + 1));
}

// A bitmap (array of boolean rows, 11 tall) for a string of glyphs with a 1px gap.
export function textBitmap(text, gap = 1) {
  const parts = [...text].map((ch) => {
    if (!GLYPHS[ch]) throw new Error(`No gothic glyph for "${ch}"`);
    return trim(toGrid(GLYPHS[ch]));
  });
  return Array.from({ length: 11 }, (_, y) =>
    parts.flatMap((g, i) => [...(i ? Array(gap).fill(false) : []), ...g[y]]));
}

// A card index: the rank over its suit, centred, with a 2px gap (20 rows).
export function indexBitmap(label, suit) {
  const rank = textBitmap(label);
  const pip = toGrid(SUITS[suit]);
  const w = Math.max(rank[0].length, 7);
  const pad = (row, width) => {
    const left = Math.floor((w - width) / 2);
    return [...Array(left).fill(false), ...row, ...Array(w - width - left).fill(false)];
  };
  const blank = Array(w).fill(false);
  return [...rank.map((r) => pad(r, rank[0].length)), blank, blank, ...pip.map((r) => pad(r, 7))];
}

// One <rect> per horizontal run of pixels, shifted by (dx, dy).
function runs(bitmap, dx = 0, dy = 0) {
  let out = "";
  bitmap.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue;
      let end = x;
      while (end + 1 < row.length && row[end + 1]) end++;
      out += `<rect x="${x + dx}" y="${y + dy}" width="${end - x + 1}" height="1"/>`;
      x = end;
    }
  });
  return out;
}

// SVG for a bitmap with a 1px drop shadow down and right. Size it in CSS with
// height: calc(<rows>px * scale); width follows from the viewBox.
export function bitmapSvg(bitmap, className = "gothic") {
  const h = bitmap.length;
  const w = bitmap[0].length;
  return `<svg class="${className}" viewBox="0 0 ${w + 1} ${h + 1}" width="${w + 1}" height="${h + 1}" shape-rendering="crispEdges" aria-hidden="true" focusable="false">`
    + `<g class="gothic-shadow">${runs(bitmap, 1, 1)}</g><g fill="currentColor">${runs(bitmap)}</g></svg>`;
}

export const gothicIndex = (label, suit) => bitmapSvg(indexBitmap(label, suit), "gothic gothic-index");
export const gothicText = (text) => bitmapSvg(textBitmap(text), "gothic gothic-text");
