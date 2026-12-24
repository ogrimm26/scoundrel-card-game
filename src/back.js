// The phone's Back button and gesture (Chrome's CloseWatcher; Escape works the same way there). Elsewhere this does
// nothing and Back leaves the page as it always did. Only the newest wish counts: null means Back may leave.
let watcher = null, wish = null;

export const backSupported = () => typeof globalThis.CloseWatcher === "function";

export function onBack(key, act) {
  if (key === wish && (watcher || !act)) return;
  wish = key;
  watcher?.destroy();
  watcher = null;
  if (!act || !backSupported()) return;
  try {
    const mine = watcher = new CloseWatcher();
    mine.onclose = () => {
      if (watcher !== mine) return;   // it was let go, not pressed
      watcher = null;
      act();
    };
  } catch { watcher = null; }
}
