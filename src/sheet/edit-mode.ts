import type { DeskFocus } from "./title-block.ts";
import { PX_PER_IN } from "./camera.ts";
import { VIEWPORT_RADIUS_IN } from "../document/viewport-frame.ts";
import { STRIP_HEIGHT_IN, STRIP_INSET_Y_IN, STRIP_RIGHT_IN } from "./title-block-layout.ts";
import { leaveTitleBlockMode } from "./title-block-fields.ts";
import { isMovingPlan, movePlanBarHtml } from "./move-plan.ts";
import { keyText } from "../shell/keymap.ts";

/**
 * Rayon's edit mode, measured in docs/research/rayon-live-study.md: while he
 * edits inside a view, a blue bar reading "Editing View" with a white Done sits
 * above the dock. Isaiah found a floating bar loud, then a tab on the dock's
 * top edge busy (both 2026-10-06). What he asked for: a bright blue bar joined
 * to the dock's left end, as tall as the dock, the mode name written up it.
 * Under the cursor the blue slides aside, as in swipe-to-delete, and shows a
 * red Exit beneath; a click there leaves, the same as Esc. Rayon also frames
 * the whole canvas in 3 px blue; Isaiah turned that down ("only the viewport
 * border turned blue"), so Plot marks the thing being edited and nothing else.
 *
 * Plot has three such modes, Title block, Viewport and Move plan (Viewport
 * mode with the plan in hand). Each gets the bar with its own word. Viewport
 * turns its own border blue. Title block dims the paper round the strip and
 * draws a blue border round it, because the strip is a thin band at the edge of
 * the Sheet and is otherwise easy to lose.
 *
 * Nothing here is inside the title strip. The strip's text is the same element
 * in both states and must not move or re-rasterize (test/title-block-pixels),
 * so the dim and its border are a sibling on the paper, and the bar is chrome.
 */

const WORD: Readonly<Record<Exclude<DeskFocus, "sheet">, string>> = {
  titleBlock: "Title block",
  viewport: "Viewport",
};

const VIEWPORT_TIP = "Zoom here only looks. Done shows what prints.";

export interface SideBar {
  /** Which mode the bar belongs to. */
  readonly focus: Exclude<DeskFocus, "sheet">;
  /** The word written up the blue bar. */
  readonly word: string;
  /** The blue bar's tooltip, if any. */
  readonly tip?: string;
  /** The red Exit's hook, when the mode leaves by its own door (Move plan). */
  readonly exitAttr?: string;
  /** An extra class on the bar. */
  readonly kind?: string;
  /** Controls that stay put between the bar and the dock (Move plan's lock). */
  readonly tools?: string;
}

/**
 * The bar on the dock's left end. The red Exit sits under the blue name; on
 * hover or keyboard focus the blue slides aside and the red shows
 * (edit-mode.css). The blue takes focus on a tap, so a touch screen can open it.
 */
export function sideBarHtml(bar: SideBar): string {
  const tip = bar.tip ? ` data-tip="${bar.tip}" aria-description="${bar.tip}"` : "";
  const leave = `Leave ${bar.word}`;
  return `<div class="edit-crumbs${bar.kind ? ` ${bar.kind}` : ""}" data-edit-crumbs="${bar.focus}" role="status">
      <div class="edit-slide">
        <button type="button" class="edit-exit" ${bar.exitAttr ?? "data-edit-done"} aria-label="${leave}" data-tip="${leave}" data-tip-key="${keyText("stop")}"><span class="edit-word">Exit</span></button>
        <span class="edit-crumbs-name" tabindex="-1"${tip}><span class="edit-word">${bar.word}</span></span>
      </div>${bar.tools ?? ""}
    </div>`;
}

/** The blue bar on the dock's left end, or "" on the Sheet. */
export function editBarHtml(focus: DeskFocus | undefined): string {
  if (!focus || focus === "sheet") {
    return "";
  }
  if (focus === "viewport" && isMovingPlan()) {
    return movePlanBarHtml();
  }
  // Critique 4, finding 2: what shows after Done is what prints. Zoom and
  // scroll in here are a look-around that Exit, Esc or a click outside undoes.
  return sideBarHtml({ focus, word: WORD[focus], tip: focus === "viewport" ? VIEWPORT_TIP : undefined });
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

/** How far the border and the clear hole stand off the strip, paper inches. */
const HOLE_PAD_IN = 0.12;

/**
 * Title block only: a white wash over the whole paper with a hole where the
 * strip is, and a blue border round the hole. Paper px, like the rest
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

/** The Escape that Done sends: it leaves the mode in one press (round 7 review). */
export const LEAVE_MODE_CODE = "PlotLeaveMode";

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
    // Done means leave, even with a pick or a tool still up (`main.ts` reads the code).
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: LEAVE_MODE_CODE, bubbles: true, cancelable: true }));
  }
}

if (typeof document !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotEditDone) {
    marks.__plotEditDone = true;
    document.addEventListener("click", onDone);
  }
}
