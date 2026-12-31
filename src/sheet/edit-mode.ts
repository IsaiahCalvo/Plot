import type { DeskFocus } from "./title-block.ts";
import { PX_PER_IN } from "./camera.ts";
import { VIEWPORT_RADIUS_IN } from "../document/viewport-frame.ts";
import { leaveTitleBlockMode } from "./title-block-fields.ts";
import { isMovingPlan, movePlanBarHtml } from "./move-plan.ts";
import { keyText } from "../shell/keymap.ts";
import { stripSlot } from "../shell/mode-paint.ts";
import { titleBlockExpandToolHtml, titleBlockLine } from "./title-block-expand.ts";
import { icon } from "../shell/icons.ts";
import { saveState } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";

/**
 * Rayon's edit mode, measured in docs/research/rayon-live-study.md: while he
 * edits inside a view, a blue bar reading "Editing View" with a white Done sits
 * above the dock. Isaiah tried a floating bar, a tab on the dock and a blue bar
 * on the dock's left end, and asked instead (2026-10-06) for a strip that
 * drops down out of the Sheet tab card at the top, the way search grows up out
 * of the dock: the mode's name in blue, a line on what it means, and a blue
 * Done. Rayon also frames the whole canvas in 3 px blue; Isaiah turned that
 * down ("only the viewport border turned blue"), so Plot marks the thing being
 * edited and nothing else.
 *
 * Plot has three such modes, Title block, Viewport and Move plan (Viewport
 * mode with the plan in hand). Each gets the strip with its own name. Viewport
 * turns its own border blue. Title block turns the title block's own outside
 * edge blue (title-block-expand.css): Isaiah, 2026-10-07, asked why a separate
 * blue box stood off the title block, and to turn its border blue instead. Its
 * strip also carries Expand, which lifts a big, level copy of the title block
 * over a dimmed Sheet to type in (title-block-expand.ts).
 */

const WORD: Readonly<Record<Exclude<DeskFocus, "sheet">, string>> = {
  titleBlock: "Title block",
  viewport: "Viewport",
};

/** What each mode means, in one short line after its name. */
const LINE = {
  // Pages Plot lays out: zoom and pan stay after Done and never change what prints. A floor plan's
  // strip says its own line (UNLOCKED_LINE / LOCKED_LINE below).
  viewport: "Zoom and pan here are for working. The Page shows what prints.",
  // titleBlock's is read from title-block-expand.ts, which changes it while the big copy is up.
};

export interface ModeStrip {
  /** Which mode the strip belongs to. */
  readonly focus: Exclude<DeskFocus, "sheet">;
  /** The mode's name, in the blue pill. */
  readonly word: string;
  /** What the mode means, after the pill. */
  readonly line: string;
  /** Done's hook, when the mode leaves by its own door (Move plan). */
  readonly doneAttr?: string;
  /** An extra class on the strip. */
  readonly kind?: string;
  /** Controls just before Done (Move plan's lock). */
  readonly tools?: string;
}

/**
 * The strip that drops down out of the Sheet tab card (Isaiah, 2026-10-06:
 * "the viewport should just come down, say something about the viewport, and
 * have some way to get out of it"). One row, as wide as the card: the blue
 * mode name, what it means, and a blue Done on the right.
 */
export function modeStripHtml(strip: ModeStrip): string {
  const leave = `Leave ${strip.word}`;
  return `<div class="mode-strip${strip.kind ? ` ${strip.kind}` : ""}" data-edit-crumbs="${strip.focus}" role="group" aria-label="${strip.word} mode">
      <span class="mode-pill">${strip.word}</span>
      <span class="mode-line">${strip.line}</span>${strip.tools ?? ""}
      <button type="button" class="mode-done" ${strip.doneAttr ?? "data-edit-done"} aria-label="${leave}" data-tip="${leave}" data-tip-key="${keyText("stop")}">Done</button>
    </div>`;
}

/** The strip under the Sheet tab card, or "" on the Sheet. */
export function editBarHtml(focus: DeskFocus | undefined): string {
  if (!focus || focus === "sheet") {
    return "";
  }
  if (focus === "viewport" && isMovingPlan()) {
    return movePlanBarHtml();
  }
  if (focus === "titleBlock") {
    // Painted put away, always: the paint stays the same text while the copy is
    // up, so no repaint swaps the desk under the caret. title-block-expand.ts
    // turns the button and line to Collapse after each paint.
    return modeStripHtml({ focus, word: WORD[focus], line: titleBlockLine(false), tools: titleBlockExpandToolHtml(false) });
  }
  const lock = viewLock();
  if (lock) return modeStripHtml({ focus, word: WORD[focus], line: lock.locked ? LOCKED_LINE : saveState.get() === "readonly" ? LOOKING_LINE : UNLOCKED_LINE, tools: viewLockToolHtml(lock.locked) });
  return modeStripHtml({ focus, word: WORD[focus], line: LINE[focus] });
}

/**
 * A floor plan's Viewport works as AutoCAD's: unlocked, a zoom or pan inside it
 * is what prints once he leaves; Display Locked, a zoom or pan moves the whole
 * Sheet and the print stays put (Isaiah, 2026-11-13).
 */
// The two lines are near one length, and the button keeps one width, so Lock and Unlock don't
// resize the tab card or move the button under the pointer (real-user audit, Nov 17).
const UNLOCKED_LINE = "Zoom and pan set what prints. Lock the view to keep it.";
/** In a job this tab only reads, the plan goes back on Done and nothing he zooms prints. */
const LOOKING_LINE = "Zoom and pan to look around. What prints stays the same.";
const LOCKED_LINE = "View locked: zoom and pan move the Page, not the plan.";

/** The Sheet on the desk's view lock, or null where the Viewport's view never changes what prints. */
let viewLock: () => { readonly sheetId: string; readonly locked: boolean } | null = () => null;
export function provideViewLock(read: () => { readonly sheetId: string; readonly locked: boolean } | null): void {
  viewLock = read;
}

/** The open plan's lock, for the button by the zoom (zoom-control.ts); null where there is no printed view to lock. */
export function viewLockNow(): { readonly locked: boolean } | null {
  return viewLock();
}

function viewLockToolHtml(locked: boolean): string {
  const word = locked ? "Unlock view" : "Lock view";
  return `<button type="button" class="mode-tool" data-view-lock aria-label="${word}" aria-pressed="${locked}" data-tip="${word}">${icon(locked ? "lock" : "unlock", 14)}<span>${word}</span></button>`;
}

function onViewLock(event: MouseEvent): void {
  if (!(event.target instanceof Element) || !event.target.closest("[data-view-lock]")) return;
  event.preventDefault();
  const lock = viewLock();
  if (!lock) return;
  const on = !lock.locked;
  panelAction.peek()?.({ type: "setViewLocked", sheetId: lock.sheetId, on }, on ? "View locked. Zoom and pan move the Page; what prints stays put." : "View unlocked. Zoom and pan inside set what prints.");
}

/** The strip's place in the paint, so a mode switch can swap it as text (mode-paint.ts). */
export function modeStripSlotHtml(focus: DeskFocus | undefined): string {
  return stripSlot(editBarHtml(focus));
}

/**
 * The Viewport's own border, painted over everything inside it so the
 * Underlay, Shapes and Devices can never cover it. In Viewport mode it is the
 * one thing that turns blue: Isaiah asked for the Viewport's border to light
 * up, not a frame round the whole desk. Its width and the content clip under
 * it come from one CSS variable, `--vp-edge` (desk.css), so the clip always
 * stops at the stroke's inner edge (src/document/viewport-frame.ts).
 */
export function viewportEdgeHtml(view: { x: number; y: number; w: number; h: number }, focus: DeskFocus | undefined, picked = false): string {
  const k = PX_PER_IN;
  const live = focus === "viewport" ? " is-live" : picked && focus === "sheet" ? " is-picked" : "";
  const w = view.w * k;
  const h = view.h * k;
  // An SVG stroke, not a CSS border: a border's width snaps to whole pixels
  // before the zoom scales it, which opened a hairline gap at 800%.
  return `<svg class="viewport-edge${live}" data-viewport-edge aria-hidden="true" style="left:${view.x * k}px;top:${view.y * k}px" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect x="0" y="0" width="${w}" height="${h}" rx="${VIEWPORT_RADIUS_IN * k}" /></svg>`;
}

/** The Escape that Done sends: it leaves the mode in one press (round 7 review). */
export const LEAVE_MODE_CODE = "PlotLeaveMode";

/**
 * Done leaves the mode by the same door as Escape. Title block goes through
 * its own exit so the field he is in commits first. One delegated listener,
 * installed at import, because the strip is repainted with the tab card.
 */
function onDone(event: MouseEvent): void {
  const button = event.target instanceof Element ? event.target.closest("[data-edit-done]") : null;
  if (!button) {
    return;
  }
  event.preventDefault();
  const focus = button.closest<HTMLElement>("[data-edit-crumbs]")?.dataset.editCrumbs;
  if (focus === "titleBlock") {
    leaveTitleBlockMode();
  } else {
    // Done means leave, even with a pick or a tool still up (`main.ts` reads the code).
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: LEAVE_MODE_CODE, bubbles: true, cancelable: true }));
  }
}

if (typeof document !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotEditDone) {
    marks.__plotEditDone = true;
    document.addEventListener("click", onDone);
    document.addEventListener("click", onViewLock);
  }
}
