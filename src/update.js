// Moving on to a newer version by itself. An app on a home screen can stay open for days, and all that time its page is the one
// it opened with. So this asks which page is live now, and when that one names another build the page loads again, at a
// moment when nothing is lost or interrupted by it (main.js): on the opening screen, or in place of the next deal. The service worker
// always tries the network first (tools/sw-template.js), so what comes is the new one.
//
// It asks for index.html by name. For "./" the worker would answer with the page that it keeps.
const NOTE = "scoundrel.moved";          // when this tab last did it, for as long as the tab is open
const DEAL = "scoundrel.deal";           // it came in place of a deal, so the new page goes straight in
const AGAIN_MS = 15 * 60_000;            // longer than a page may be kept on its way here

// The build a page belongs to: the name of its script, which changes with every build. Null for any other page, like a hotel's sign-in.
export const buildOf = (html) => /<script\b[^>]*\btype="module"[^>]*\bsrc="(?:[^"]*\/)?([^"/?]+)/.exec(html)?.[1] ?? null;

const askLive = async () => { const answer = await fetch("./index.html", { cache: "no-cache" }); return answer.ok ? answer.text() : ""; };
const session = {
  read: () => { try { return Number(sessionStorage.getItem(NOTE)); } catch { return 0; } },
  write: (at, deal) => { try { sessionStorage.setItem(NOTE, String(at)); if (deal) sessionStorage.setItem(DEAL, "1"); return true; } catch { return false; } }
};
// Whether this page came in place of a deal. Only the first to ask hears it.
export function cameToDeal() {
  try { const deal = sessionStorage.getItem(DEAL); sessionStorage.removeItem(DEAL); return deal !== null; } catch { return false; }
}

// here: this page's build.
export function createMover({ here, go = () => location.reload(), ask = askLive, note = session, now = Date.now }) {
  let newer = false, asking = false, going = false;
  return {
    async look() {
      if (!here || asking || newer) return;
      asking = true;
      try { const live = buildOf(await ask()); newer = Boolean(live) && live !== here; } catch { /* no connection: another time */ } finally { asking = false; }
    },
    // Loads the page again if a newer one is known to be live. Whether it does. deal: in place of a deal.
    move(deal = false) {
      if (going || !newer) return going;
      newer = false;
      // What comes may be the old page once more, off a slow line or a copy on the way. So it is tried now and then, never round and round,
      // and not at all where that can't be remembered.
      const t = now();
      if (Math.abs(t - note.read()) < AGAIN_MS || !note.write(t, deal)) return false;
      going = true;
      go();
      return true;
    }
  };
}
