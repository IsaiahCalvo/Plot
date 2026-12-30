/**
 * In Sheet mode the Viewport is one object on the paper, like the title block
 * or a Notes frame. A click on a Device there picks the Viewport's frame, not
 * the Device: Devices are picked in Viewport mode, which a double-click enters
 * (Isaiah, 2026-10-02: "Devices can be selected whether I'm in the viewport or
 * not. That doesn't seem right.").
 *
 * The pick is screen-only: it is not part of the document's selection, so it
 * cannot be deleted or moved. It shows as the frame's border in the pick color.
 */

let pickedSheet: string | null = null;

/** Which Sheet's Viewport frame is picked, if any. */
export function framePickedOn(sheetId: string): boolean {
  return pickedSheet === sheetId;
}

/** Put the pick on the frame on screen: the desk's markup never carries it (desk.ts), so a pick or its end is no change to the page's skeleton. */
export function syncFramePick(): void {
  paint();
}

function paint(): void {
  if (typeof document === "undefined") return;
  let picked: SVGElement | null = null;
  for (const edge of document.querySelectorAll<SVGElement>("[data-viewport-edge]")) {
    const desk = edge.closest<HTMLElement>("[data-desk]");
    const on = pickedSheet !== null && desk?.dataset.sheetId === pickedSheet && desk.dataset.focus === "sheet";
    edge.classList.toggle("is-picked", on);
    if (on) picked ??= edge;
  }
  paintHint(picked);
}

/**
 * Where the words' middle goes: the frame's own, moved clear of the left panel,
 * which floats over the desk in a narrow window, while the frame has room beside it.
 */
export function hintMiddle(frame: { left: number; right: number }, width: number, panelRight: number): number {
  const middle = (frame.left + frame.right) / 2;
  const clear = panelRight + 8 + width / 2;
  return clear > middle && clear + width / 2 <= frame.right ? clear : middle;
}

/**
 * The words over a picked frame. A week-two walk (2026-11-09) pressed and dragged ten doors
 * in Sheet mode: the frame turned blue ten times and nothing on screen said the Devices are
 * worked on inside it. AutoCAD says it in the status bar (PAPER / MODEL); this says it at the pick.
 */
function paintHint(edge: SVGElement | null): void {
  const old = document.querySelector<HTMLElement>("[data-frame-pick-hint]");
  if (!edge) {
    old?.remove();
    return;
  }
  const hint = old ?? document.createElement("div");
  if (!old) {
    hint.dataset.framePickHint = "";
    hint.className = "frame-pick-hint";
    hint.setAttribute("role", "status");
    hint.innerHTML = `<span class="sel-bar-lead">Selecting</span> Viewport <span class="frame-pick-how">Double-click to work inside it</span>`;
    document.body.append(hint);
  }
  const box = edge.getBoundingClientRect();
  const deskTop = edge.closest<HTMLElement>("[data-desk]")?.getBoundingClientRect().top ?? 0;
  const minTop = Math.max(8, deskTop + 8);
  const panelRight = document.querySelector<HTMLElement>("[data-left-panel-host]")?.getBoundingClientRect().right ?? 0;
  hint.style.left = `${Math.round(hintMiddle(box, hint.offsetWidth, panelRight))}px`;
  // Above the frame when there is room, so the chip covers no room names on the plan (real-user
  // audit, Nov 17); inside its top edge when the frame starts at the top of the desk.
  const above = box.top - (hint.offsetHeight || 38) - 6;
  hint.style.top = `${Math.round(above >= minTop ? above : Math.max(minTop, box.top + 12))}px`;
}

/** Pick the Viewport frame on this Sheet (a click on the plan in Sheet mode). */
export function pickFrame(sheetId: string): void {
  pickedSheet = sheetId;
  listenForEsc();
  paint();
}

/** A click on a made page's empty paper: inside the frame it picks the frame, in the margin round it nothing is under the pointer, and a double-click there opens nothing. */
export function pickFrameAt(sheetId: string, at: { clientX: number; clientY: number }): void {
  const edge = [...document.querySelectorAll<SVGElement>("[data-viewport-edge]")].find((one) => one.closest<HTMLElement>("[data-desk]")?.dataset.sheetId === sheetId);
  const box = edge?.getBoundingClientRect();
  const inside = !box || (at.clientX >= box.left && at.clientX <= box.right && at.clientY >= box.top && at.clientY <= box.bottom);
  if (inside) pickFrame(sheetId);
  else clearFramePick();
}

/** Drop the frame pick: any other pick, a click elsewhere, Esc, or Viewport mode. */
export function clearFramePick(): void {
  if (pickedSheet === null) return;
  pickedSheet = null;
  paint();
}

let escBound = false;

/** Esc drops the pick, as it drops any other: the frame stayed blue after Esc (week-two walk, 2026-11-09). */
function listenForEsc(): void {
  if (escBound || typeof document === "undefined") return;
  escBound = true;
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    // Esc shuts an open menu first. The File menu's own Esc runs later, on the window, so the pick went
    // with it while every other menu kept it (PR 871 walk).
    if (document.querySelector(':is(.popover, [role="menu"]):not([hidden])')) return;
    clearFramePick();
  });
}
