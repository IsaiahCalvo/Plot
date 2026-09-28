import type { DeskFocus } from "./title-block.ts";
import { PX_PER_IN } from "./camera.ts";
import { STRIP_HEIGHT_IN, STRIP_INSET_Y_IN, STRIP_RIGHT_IN } from "./title-block-layout.ts";
import { leaveTitleBlockMode } from "./title-block-fields.ts";

/**
 * Rayon's edit mode, measured in docs/research/rayon-live-study.md: while he
 * edits inside a view, a blue bar reading "Editing View" with a white Done sits
 * above the dock, the canvas gets a 3 px blue frame, and the rest of the page
 * dims behind a dashed border round what he is editing.
 *
 * Plot has two such modes, Title block and Viewport. Both get the bar and the
 * frame. Title block also dims the paper round the strip, because the strip is
 * a thin band at the edge of the Sheet and is otherwise easy to lose.
 *
 * Nothing here is inside the title strip. The strip's text is the same element
 * in both states and must not move or re-rasterize (test/title-block-pixels),
 * so the dim and its dashed border are a sibling on the paper, and the frame
 * and bar are chrome.
 */

const WORD: Readonly<Record<Exclude<DeskFocus, "sheet">, string>> = {
  titleBlock: "Title block",
  viewport: "Viewport",
};

/** The blue bar above the dock, or "" on the Sheet. */
export function editBarHtml(focus: DeskFocus | undefined): string {
  if (!focus || focus === "sheet") {
    return "";
  }
  return `<div class="edit-crumbs" data-edit-crumbs="${focus}" role="status">
      <span class="edit-crumbs-lead">Editing</span>
      <span class="edit-crumbs-name">${WORD[focus]}</span>
      <span class="grow"></span>
      <button type="button" class="edit-crumbs-done" data-edit-done>Done</button>
    </div>`;
}

/** The 3 px canvas frame, over the desk, or "" on the Sheet. */
export function editFrameHtml(focus: DeskFocus | undefined): string {
  return focus && focus !== "sheet" ? `<div class="edit-frame" data-edit-frame="${focus}" aria-hidden="true"></div>` : "";
}

/** How far the dashed border and the clear hole stand off the strip, paper inches. */
const HOLE_PAD_IN = 0.12;

/**
 * Title block only: a white wash over the whole paper with a hole where the
 * strip is, and a dashed blue border round the hole. Paper px, like the rest
 * of the paper. It takes no presses, so a click on the paper still leaves.
 */
export function titleBlockDimHtml(paperWIn: number, paperHIn: number): string {
  const k = PX_PER_IN;
  const w = paperWIn * k;
  const h = paperHIn * k;
  const x = (paperWIn - STRIP_RIGHT_IN - STRIP_HEIGHT_IN - HOLE_PAD_IN) * k;
  const y = (STRIP_INSET_Y_IN - HOLE_PAD_IN) * k;
  const hw = (STRIP_HEIGHT_IN + HOLE_PAD_IN * 2) * k;
  const hh = (paperHIn - STRIP_INSET_Y_IN * 2 + HOLE_PAD_IN * 2) * k;
  const ring = `M0 0H${w}V${h}H0Z M${x} ${y}V${y + hh}H${x + hw}V${y}Z`;
  return `<svg class="tb-dim" data-tb-dim viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">
      <path class="tb-dim-wash" fill-rule="evenodd" d="${ring}" />
      <rect class="tb-dim-edge" x="${x}" y="${y}" width="${hw}" height="${hh}" rx="${0.08 * k}" />
    </svg>`;
}

/**
 * Done leaves the mode by the same door as Escape. Title block goes through
 * its own exit so the field he is in commits first. One delegated listener,
 * installed at import, because the bar is repainted with the dock.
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
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  }
}

if (typeof document !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotEditDone) {
    marks.__plotEditDone = true;
    document.addEventListener("click", onDone);
  }
}
