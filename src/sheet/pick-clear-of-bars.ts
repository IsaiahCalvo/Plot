import { boxRound, PICK_CLEAR_WAIT_MS, scrollToClear } from "../vendor/survey-feel/pickClearOfBars.js";
import { easeOutCubic } from "../vendor/survey-feel/zoomGlide.js";
import { currentItems, editDesk } from "./edit-command.ts";
import { editSession } from "./edit-state.ts";
import { isPhone } from "./device-card.ts";
import { type Box, FLOATING_CHROME, planPickElements, turnHandleElements } from "./selection-bar-pick.ts";
import { isEditingText } from "./text-edit.ts";

/**
 * A mark picked low on the Sheet comes out from under the tool bar (KAL-1065).
 * Its foot handles and Rotate lay behind the bar, where no press could reach
 * them. The Sheet glides by just what it takes, once per pick, with Survey's
 * own sum. It stays put when every handle is clear, when the mark can't all
 * fit, and in Viewport and Title block mode, where the Sheet's camera is held.
 */

const GLIDE_MS = 220;
const TOP_CHROME = "[data-sheet-tab-rail]";

const overlaps = (a: Box, b: Box): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** How far to scroll the desk so `parts` clear the floating bars: 0, 0 when none of them lies under one. */
export function pickClearScroll(parts: readonly Box[], view: Box, top: readonly Box[], foot: readonly Box[]): { left: number; top: number } {
  if (!parts.some((part) => [...top, ...foot].some((bar) => overlaps(part, bar)))) return { left: 0, top: 0 };
  const area = {
    left: view.left,
    right: view.right,
    top: Math.max(view.top, ...top.map((bar) => bar.bottom)),
    bottom: Math.min(view.bottom, ...foot.map((bar) => bar.top)),
  };
  // Only up or down: the bars lie along the top and the foot.
  return { left: 0, top: scrollToClear(boxRound(parts), area).top };
}

const shown = (nodes: Iterable<Element>): Box[] => [...nodes].map((node) => node.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);

/** A drawing tool still on: the mark just drawn is picked, and the page must lie still under the next one. */
const drawing = (desk: HTMLElement): boolean => (desk.dataset.tool ?? "select") !== "select";

const pickKey = (): string => currentItems().map((item) => `${item.kind}:${item.id}`).join(" ");

function scrollNeeded(desk: HTMLElement): number {
  const parts = shown([...planPickElements(desk), ...turnHandleElements(desk), ...desk.querySelectorAll(".handle-layer [data-handle]")]);
  const bars = [...document.querySelectorAll(FLOATING_CHROME)].filter((bar) => !bar.matches("[data-left-panel-host]"));
  return pickClearScroll(parts, desk.getBoundingClientRect(), shown(bars.filter((bar) => bar.matches(TOP_CHROME))), shown(bars.filter((bar) => !bar.matches(TOP_CHROME)))).top;
}

export function bindPickClearOfBars(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotPickClear) return;
  marks.__plotPickClear = true;
  let before = "";
  let timer = 0;
  let frame = 0;
  const stop = (): void => {
    window.clearTimeout(timer);
    cancelAnimationFrame(frame);
  };
  const glide = (desk: HTMLElement, by: number): void => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      desk.scrollTop += by;
      return;
    }
    const from = desk.scrollTop;
    const began = performance.now();
    const step = (now: number): void => {
      const part = Math.min(1, Math.max(0, now - began) / GLIDE_MS);
      desk.scrollTop = from + by * easeOutCubic(part);
      if (part < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  document.addEventListener("pointerdown", () => {
    stop();
    before = pickKey();
  }, { capture: true, passive: true });
  document.addEventListener("wheel", stop, { capture: true, passive: true });
  document.addEventListener("keydown", stop, { capture: true });
  document.addEventListener("pointerup", (event) => {
    const desk = editDesk()?.desk;
    if (!desk?.isConnected || isPhone() || !(event.target instanceof Element) || !desk.contains(event.target)) return;
    const was = before;
    // Past a double click, so its second press finds the mark where it was.
    timer = window.setTimeout(() => {
      const now = pickKey();
      if (!now || now === was || !desk.isConnected || drawing(desk) || editSession() || isEditingText() || document.querySelector(".mode-strip")) return;
      const by = scrollNeeded(desk);
      if (by !== 0) glide(desk, by);
    }, PICK_CLEAR_WAIT_MS);
  }, { capture: true, passive: true });
}
