/**
 * The test site's drawing art loads after its first screen (typical-gen/art.ts).
 * Until it lands, a small note at the top says so. It used to come with a
 * clear cover that held every click and key for the whole download, which
 * read as a frozen page. Nothing needs that: every drawing that uses the art
 * waits for it on its own (generated Typical columns say they are loading,
 * detail Sheets show "Loading the drawings…", Issue waits, bubbles keep their
 * codes) and the app paints again when it lands (test/art-not-here-yet.test.ts).
 * The note lets clicks through. If the art fails to load, the note goes and
 * the page's own banner says so.
 *
 * It waits 500 ms, so a quick load shows nothing, then stays 200 ms at least
 * (SUITE-RULES, "Five versions of every screen"). While a job opens, the line
 * in the middle speaks alone (job-opening.ts), so the 500 ms count from when
 * the screen is up: neither that line nor the painted rails (rail-paint.js).
 */
const WAIT_MS = 500;
const LEAST_MS = 200;
const LOOK_MS = 50;
const OPENING = "[data-job-opening], [data-rail-paint]";
const STYLE = `
.art-gate-note { position: fixed; top: 12px; left: 50%; transform: translateX(-50%); z-index: 2147483646; pointer-events: none; padding: 7px 14px; border-radius: var(--r-thumb);
  background: var(--chrome); border: 1px solid var(--hairline-strong); box-shadow: var(--shadow-float); font: 13px/1.4 var(--font-ui); color: var(--ink); }
body:has(> [data-job-opening]) .art-gate-note { visibility: hidden; }
`;

export function noteUntilArt(art: Promise<void>): void {
  const style = document.createElement("style");
  style.textContent = STYLE;
  const note = document.createElement("div");
  note.className = "art-gate-note";
  note.dataset.artGate = "";
  note.setAttribute("role", "status");
  note.textContent = "Loading the drawings…";
  let shownAt = 0;
  // Looks, not clock time: a start keeps the page busy, and a look that comes late counts once.
  let quiet = 0;
  const wait = window.setInterval(() => {
    quiet = document.querySelector(OPENING) ? 0 : quiet + LOOK_MS;
    if (quiet < WAIT_MS) return;
    window.clearInterval(wait);
    shownAt = Date.now();
    document.head.append(style);
    document.body.append(note);
  }, LOOK_MS);
  const go = () => {
    note.remove();
    style.remove();
  };
  const done = () => {
    window.clearInterval(wait);
    if (shownAt) window.setTimeout(go, Math.max(0, LEAST_MS - (Date.now() - shownAt)));
  };
  art.then(done, done);
}
