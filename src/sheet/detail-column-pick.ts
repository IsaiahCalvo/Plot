import { offerFirstPick } from "./first-pick.ts";
import { isTextEntryTarget } from "../document/history.ts";
import type { PlotDocument } from "../document/model.ts";
import { typicalOfDevice } from "../document/systems/host.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { pickDevices } from "../shell/show-on.ts";
import { sheetHost } from "./sheet-manage.ts";
import { paperPressOn, startAreaSelect, toolPress } from "./area-select.ts";
import { writeSheetCss } from "./write-sheet-css.ts";
import { pressesButton } from "../shell/own-keys.ts";

/**
 * A Typical's detail on an L, O or T Sheet is one shape, as a Visio shape is:
 * a click picks it (its column wears the pick outline) and lets go of the
 * pick before, never the Viewport frame; Esc lets go; Enter or F2 opens it in
 * Typicals, as a double-click does ("Keyboard shortcuts for Visio": F2 edits
 * the selected shape's text). Its right-click menu is generated-shape-menu.ts.
 *
 * A drag draws Visio's area select (area-select.ts). The details fill the page
 * edge to edge and never move, so the drag may start on one; the box picks every
 * detail it touches, Visio's "Select shapes partially within area" option, since
 * a box that started inside a detail could never hold all of it. Shift or Ctrl
 * adds to the pick.
 */

const HIT = "svg.detail-sheet [data-open-typical]";

offerFirstPick((back) => {
  if (picked.length > 0) return false;
  const ids = [...new Set([...document.querySelectorAll(`[data-desk] ${HIT}`)].map((hit) => hit.getAttribute("data-open-typical") ?? ""))].filter(Boolean);
  if (ids.length === 0) return false;
  pickDetail(ids[back ? ids.length - 1 : 0]!);
  return true;
});

let picked: readonly string[] = [];
let pickSheet: CSSStyleSheet | null = null;

function paint(): void {
  if (typeof CSSStyleSheet === "undefined") return;
  if (!pickSheet) {
    try {
      pickSheet = new CSSStyleSheet();
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, pickSheet];
    } catch {
      return;
    }
  }
  const hits = picked.map((id) => `svg.detail-sheet .ds-hit[data-open-typical="${CSS.escape(id)}"]`).join(", ");
  writeSheetCss(pickSheet, hits ? `:is(${hits}) { fill: var(--accent); fill-opacity: 0.04; stroke: var(--accent); stroke-width: calc(2 * var(--screen-px, 1px)); vector-effect: non-scaling-stroke; }` : "");
}

/** Pick these details by their Typicals' ids; none lets go. */
export function pickDetails(ids: readonly string[]): void {
  const next = [...new Set(ids)];
  if (next.length === picked.length && next.every((id, i) => id === picked[i])) return;
  picked = next;
  paint();
}

/** Pick a detail by its Typical's id, or let go (null). */
export function pickDetail(id: string | null): void {
  pickDetails(id ? [id] : []);
}

/** The picked detail when exactly one is picked. */
export function pickedDetail(): string | null {
  return picked.length === 1 ? picked[0]! : null;
}

export function pickedDetails(): readonly string[] {
  return picked;
}

/** The detail column under a point, unless his own Shapes or Notes sit over it. */
export function detailUnder(x: number, y: number): SVGElement | null {
  if (typeof document.elementsFromPoint !== "function") return null;
  for (const node of document.elementsFromPoint(x, y)) {
    if (node.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id]")) return null;
    if (node instanceof SVGElement && node.matches(HIT)) return node;
  }
  return null;
}

/** Every Device the Typical draws for: the ones that name it, and the ones whose Block gives it by default. */
export function devicesUsing(document: PlotDocument, typicalId: string): string[] {
  return document.devices.filter((device) => typicalOfDevice(document, device)?.id === typicalId).map((device) => device.id);
}

/** Pick the Devices that use the Typical, on the plan Sheet that holds the first of them. */
export function pickDevicesUsing(typicalId: string): number {
  const doc = sheetHost.peek()?.document();
  if (!doc) return 0;
  const ids = devicesUsing(doc, typicalId);
  if (ids.length > 0) pickDevices(doc, ids, sheetHost.peek()?.current() ?? "");
  return ids.length;
}

export function openDetail(id: string): void {
  window.dispatchEvent(new CustomEvent("plot:open-typical", { detail: id }));
}

/** A press on a detail page: a click picks the detail under it, a drag boxes every detail it touches. */
function startArea(event: PointerEvent, svg: SVGSVGElement, under: string | null): void {
  const adding = event.shiftKey || event.ctrlKey || event.metaKey;
  startAreaSelect(event, {
    // Details are whole columns: the box takes what it touches either way, so it is always the green one.
    always: "crossing",
    area: ({ caught, join, adding: add, removing }) => {
      const inside = [...svg.querySelectorAll<SVGElement>("[data-open-typical]")].filter(caught).map((hit) => hit.getAttribute("data-open-typical") ?? "");
      if (!add && !removing) panelAction.peek()?.({ type: "clearSelection" }, "");
      pickDetails(join([...picked], inside));
    },
    click: () => {
      if (!under) {
        if (!adding) pickDetail(null);
        return;
      }
      if (adding) {
        pickDetails(picked.includes(under) ? picked.filter((id) => id !== under) : [...picked, under]);
        return;
      }
      if (!picked.includes(under) || picked.length > 1) panelAction.peek()?.({ type: "clearSelection" }, "");
      pickDetail(under);
    },
  });
}

let bound = false;

export function bindDetailPick(): void {
  if (bound || typeof window === "undefined") return;
  bound = true;
  window.addEventListener("pointerdown", (event) => {
    // A tool's press is no pick: the detail under a Rectangle's first corner wore the pick wash for a frame.
    if (toolPress(event)) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(".canvas-menu")) return;
    const desk = target?.closest("[data-desk]");
    const hit = desk && (event.button === 0 || event.button === 2) ? detailUnder(event.clientX, event.clientY) : null;
    const paper = event.button === 0 ? paperPressOn(event, "svg.detail-sheet:has([data-open-typical])") : null;
    if (paper && (hit || !detailUnder(event.clientX, event.clientY))) {
      // In Viewport mode the plan's own pick and marquee (desk-tools.ts) would answer the same press.
      if (desk?.getAttribute("data-focus") === "viewport") event.stopPropagation();
      startArea(event, paper.svg, hit?.getAttribute("data-open-typical") ?? null);
      return;
    }
    if (!hit) {
      if (!target?.closest("[data-selection-section], .left-panel")) pickDetail(null);
      return;
    }
    const id = hit.getAttribute("data-open-typical");
    if (!picked.includes(id ?? "") && !event.shiftKey) panelAction.peek()?.({ type: "clearSelection" }, "");
    // A right-click on a picked detail keeps the whole pick, as Visio's shape menu does.
    if (!picked.includes(id ?? "")) pickDetail(id);
  }, true);
  window.addEventListener("keydown", (event) => {
    if (picked.length === 0 || isTextEntryTarget(event.target) || pressesButton(event) || event.ctrlKey || event.metaKey || event.altKey) return;
    if (!picked.some((id) => document.querySelector(`[data-desk] ${HIT}[data-open-typical="${CSS.escape(id)}"]`))) {
      pickDetail(null);
      return;
    }
    if (event.key === "Escape") {
      pickDetail(null);
      return;
    }
    if ((event.key === "F2" || event.key === "Enter") && picked.length === 1) {
      event.preventDefault();
      event.stopPropagation();
      openDetail(picked[0]!);
      return;
    }
    // Visio's Tab and Shift+Tab, "Move from shape to shape on the drawing page" (Microsoft, "Keyboard
    // shortcuts for Visio"): the pick goes to the next detail on the Sheet, or the one before, round the end.
    if (event.key === "Tab") {
      const ids = [...document.querySelectorAll(`[data-desk] ${HIT}`)].map((hit) => hit.getAttribute("data-open-typical") ?? "").filter(Boolean);
      const at = ids.indexOf(picked[picked.length - 1]!);
      if (at < 0 || ids.length < 2) return;
      event.preventDefault();
      event.stopPropagation();
      pickDetail(ids[(at + (event.shiftKey ? ids.length - 1 : 1)) % ids.length]!);
    }
  }, true);
}
