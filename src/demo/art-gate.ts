/**
 * The test site's drawing art loads after its first screen (typical-gen/art.ts),
 * so the job shows in about half the download. Until the art lands, a clear
 * cover holds clicks and keys, so nothing he does can draw a Typical without
 * its art, and a small note says why. Wheel zoom still moves the plan.
 * If the art fails to load, the cover goes and the page's own banner says so.
 */
const STYLE = `
.art-gate { position: fixed; inset: 0; z-index: 2147483646; cursor: progress; }
.art-gate-note { position: fixed; top: 12px; left: 50%; transform: translateX(-50%); padding: 7px 14px; border-radius: var(--r-thumb);
  background: var(--chrome); border: 1px solid var(--hairline-strong); box-shadow: var(--shadow-float); font: 13px/1.4 var(--font-ui); color: var(--ink); }
`;

const BLOCKED = ["keydown", "keyup", "keypress"] as const;

export function holdUntilArt(art: Promise<void>): void {
  const style = document.createElement("style");
  style.textContent = STYLE;
  const cover = document.createElement("div");
  cover.className = "art-gate";
  cover.dataset.artGate = "";
  const note = document.createElement("div");
  note.className = "art-gate-note";
  note.setAttribute("role", "status");
  note.textContent = "Loading the drawings…";
  cover.append(note);
  // The wheel passes through to the plan under the cover.
  cover.addEventListener("wheel", (event) => {
    cover.style.pointerEvents = "none";
    const under = document.elementFromPoint(event.clientX, event.clientY);
    cover.style.pointerEvents = "";
    under?.dispatchEvent(new WheelEvent("wheel", event));
    event.preventDefault();
  }, { passive: false });
  const stopKey = (event: Event) => {
    event.stopImmediatePropagation();
    event.preventDefault();
  };
  for (const type of BLOCKED) window.addEventListener(type, stopKey, true);
  document.head.append(style);
  document.body.append(cover);
  const done = () => {
    for (const type of BLOCKED) window.removeEventListener(type, stopKey, true);
    cover.remove();
    style.remove();
  };
  art.then(done, done);
}
