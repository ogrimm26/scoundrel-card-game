// Where things stand in the opening picture (tools/title/title.py), in art pixels. The upright picture is 240x480 and
// the wide one 480x270, like the dungeon scenes. Pure numbers.
export const TITLE = {
  logo: { w: 144, h: 46, y: 4 },
  tall: { gate: [120, 202], box: [94, 159, 52, 62], cat: [115, 195], guard: [129, 112], flames: [[73, 194], [167, 194]],
    windows: [[97, 105, 4, 7], [113, 105, 4, 7], [105, 127, 4, 6], [104, 81, 3, 5], [164, 104, 4, 6], [165, 125, 3, 6], [65, 127, 4, 6], [64, 148, 4, 8], [180, 173, 4, 7], [181, 197, 3, 6]] },
  wide: { gate: [322, 192], box: [296, 149, 52, 62], cat: [317, 185], guard: [331, 102], flames: [[275, 184], [369, 184]],
    windows: [[299, 103, 4, 7], [315, 103, 4, 7], [306, 79, 3, 5], [366, 102, 4, 6], [367, 123, 3, 6], [267, 117, 4, 6], [266, 138, 4, 8], [382, 163, 4, 7], [383, 187, 3, 6]] }
};

// One window is lit for each run won, until the whole castle is awake.
export const litWindows = (won, form) => TITLE[form].windows.slice(0, Math.max(0, won));

// Going in: how many times bigger the picture gets at each step, and when (ms from the tap). Whole pixels only, so the
// art stays sharp all the way into the gate.
export const GO_IN = [[70, 1.5], [120, 2], [165, 3], [205, 5], [245, 8], [285, 12]];
export const GO_IN_MS = 330;

// The picture's place on the screen: how big one art pixel is, and where its top left corner lies. zoom moves the gate
// towards the middle of the screen as it grows, so the player walks straight in.
export function placeTitle(vw, vh, form, base, zoom = 1) {
  const [w, h] = form === "tall" ? [240, 480] : [480, 270];
  const s = Math.max(1, Math.round(base * zoom));
  const left = Math.round((vw - w * base) / 2), top = form === "tall" ? 0 : Math.round((vh - h * base) / 2);
  const [gx, gy] = TITLE[form].gate, k = zoom <= 1 ? 0 : 1 - 1 / zoom;
  const x = left + gx * base, y = top + gy * base;
  return { s, left: Math.round(x + (vw / 2 - x) * k - gx * s), top: Math.round(y + (vh / 2 - y) * k - gy * s) };
}

// How big the name is drawn: twice its pixels on a phone, more where there is room.
export function logoScale(vw, vh, form) {
  const room = form === "tall" ? Math.min(vw / 150, vh / 260) : Math.min(vw * 0.46 / 148, vh / 130);
  return Math.max(vw < 300 ? 1 : 2, Math.min(5, Math.floor(room)));
}
