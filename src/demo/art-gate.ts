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
 */
const STYLE = `
.art-gate-note { position: fixed; top: 12px; left: 50%; transform: translateX(-50%); z-index: 2147483646; pointer-events: none; padding: 7px 14px; border-radius: var(--r-thumb);
  background: var(--chrome); border: 1px solid var(--hairline-strong); box-shadow: var(--shadow-float); font: 13px/1.4 var(--font-ui); color: var(--ink); }
`;

export function noteUntilArt(art: Promise<void>): void {
  const style = document.createElement("style");
  style.textContent = STYLE;
  const note = document.createElement("div");
  note.className = "art-gate-note";
  note.dataset.artGate = "";
  note.setAttribute("role", "status");
  note.textContent = "Loading the drawings…";
  document.head.append(style);
  document.body.append(note);
  const done = () => {
    note.remove();
    style.remove();
  };
  art.then(done, done);
}
