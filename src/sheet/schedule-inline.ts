import { isReadOnlyTab } from "../shell/read-only.ts";
import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { currentDocument, editTableCells } from "../shell/contracts.ts";
import { cellBelow, cellPlan, nextEditableCell, printedCellAt, printedCellOf, type CellPlan, type PrintedCell } from "./schedule-cell.ts";
import { runPageGo } from "./page-go.ts";
import { screenMatrix } from "./screen-matrix.ts";

/**
 * Typing on a printed schedule Page (Isaiah, 2026-11-16: a double-click slid
 * a table up from below; he wanted to type where he clicked). An input sits
 * over the printed cell at the Page's zoom and takes Enter, Tab and Esc as the
 * grid does; each typed cell is one undo step through the grid's own commit.
 * A cell Plot works out says where it comes from, with one button to open it.
 */

type Open = { readonly el: HTMLElement; readonly close: (commit: boolean) => void };
let open: Open | null = null;

/** Close what is open: a typed cell commits unless `commit` is false. */
export function closeInlineCell(commit = true): void {
  const was = open;
  open = null;
  was?.close(commit);
}

/** The schedule SVG under the pointer, inside this desk. */
function scheduleSvgAt(desk: HTMLElement, x: number, y: number): SVGSVGElement | null {
  for (const node of document.elementsFromPoint(x, y)) {
    // His own Shapes and Notes on top win, as the double-click rule has it (desk.ts, generatedHitAt).
    if (desk.contains(node) && node.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id]")) return null;
    // A schedule Page, a G Page with its Enclosure Schedule and the schedules under it, an H Page's tables: the hits' own SVG.
    // A door row on an H Page is the door's own spot (data-open-device); the cell under it is found by the model.
    const svg = node instanceof SVGElement && node.matches("rect.ds-hit") ? node.ownerSVGElement : null;
    if (svg && desk.contains(svg)) return svg;
  }
  return null;
}

/** The cell's box on screen, from its box in Viewport inches. */
function screenBox(svg: SVGSVGElement, cell: PrintedCell): { left: number; top: number; width: number; height: number; scale: number } | null {
  const m = screenMatrix(svg);
  if (!m) return null;
  const at = (x: number, y: number): DOMPoint => new DOMPoint(x, y).matrixTransform(m);
  const a = at(cell.x, cell.y);
  const b = at(cell.x + cell.w, cell.y + cell.h);
  return { left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y, scale: m.d };
}

/** A point on screen in Viewport inches. */
function inchesAt(svg: SVGSVGElement, x: number, y: number): { x: number; y: number } | null {
  const m = screenMatrix(svg);
  if (!m) return null;
  const p = new DOMPoint(x, y).matrixTransform(m.inverse());
  return { x: p.x, y: p.y };
}

/**
 * A double-click on a printed schedule cell: type in it, or see where its
 * words come from. False when the pointer is on no cell (the title, a header,
 * a row that writes nothing): the caller opens the table, as before.
 */
export function openPrintedCell(desk: HTMLElement, doc: PlotDocument, sheet: Sheet, x: number, y: number): boolean {
  if (typeof document.elementsFromPoint !== "function") return false;
  const svg = scheduleSvgAt(desk, x, y);
  const at = svg ? inchesAt(svg, x, y) : null;
  const cell = svg && at ? printedCellAt(doc, sheet, at.x, at.y) : null;
  if (!svg || !cell) return false;
  const plan = cellPlan(doc, cell);
  // A tab that may only look opens the Schedule instead: it typed here, and Enter lost the words.
  if (plan.mode === "table" || (plan.mode === "edit" && isReadOnlyTab())) return false;
  closeInlineCell();
  if (plan.mode === "edit") editCell(desk, sheet, svg, cell, plan);
  else showSource(svg, cell, plan, doc, sheet, { x, y });
  return true;
}

/** After the commit's repaint: the cell found again, and its editor opened there. */
function reopen(desk: HTMLElement, sheet: Sheet, cell: PrintedCell, pick: (doc: PlotDocument, found: PrintedCell) => PrintedCell | null): void {
  const key = { kind: cell.row.kind, rowKey: cell.row.rowKey, column: cell.column.key };
  window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
    const doc = currentDocument.peek()?.();
    const svg = desk.querySelector<SVGRectElement>("rect.ds-hit")?.ownerSVGElement ?? null;
    if (!doc || !svg || open) return;
    const live = sheet.id ? doc.sections.flatMap((one) => one.sheets).find((one) => one.id === sheet.id) : undefined;
    if (!live) return;
    const again = printedCellOf(doc, live, key.kind, key.rowKey, key.column);
    const next = again ? pick(doc, again) : null;
    if (!next) return;
    const plan = cellPlan(doc, next);
    if (plan.mode === "edit") editCell(desk, live, svg, next, plan);
  }));
}

function editCell(desk: HTMLElement, sheet: Sheet, svg: SVGSVGElement, cell: PrintedCell, plan: Extract<CellPlan, { mode: "edit" }>): void {
  const box = screenBox(svg, cell);
  if (!box) return;
  const input = document.createElement("input");
  input.className = "sc-inline";
  // A schedule cell takes any words; the cell's own rule checks them on Enter.
  input.dataset.kind = "text";
  input.dataset.scInline = `${plan.kind}:${cell.column.key}`;
  input.value = plan.value;
  input.setAttribute("aria-label", `${plan.title}: type and press Enter`);
  input.spellcheck = false;
  // The Page's own type size at this zoom, never smaller than the app's 12 px.
  const size = Math.max(12, (cell.row.typePt / 72) * box.scale);
  Object.assign(input.style, { left: `${box.left}px`, top: `${box.top}px`, height: `${Math.max(box.height, size + 8)}px`, fontSize: `${size}px` });
  // At a far zoom a cell is narrower than its words: the input grows to show them all, as Excel's editor does.
  const fit = (): void => {
    input.style.width = `${Math.min(window.innerWidth - box.left - 8, Math.max(box.width, 120, input.value.length * size * 0.55 + 16))}px`;
  };
  fit();
  input.addEventListener("input", fit);
  if (plan.picks?.length) {
    const list = document.createElement("datalist");
    list.id = "sc-inline-picks";
    list.innerHTML = plan.picks.map((pick) => `<option value="${pick.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"></option>`).join("");
    input.setAttribute("list", list.id);
    document.body.append(list);
  }
  let done = false;
  const finish = (commit: boolean): void => {
    if (done) return;
    done = true;
    window.removeEventListener("wheel", onWheel, true);
    document.getElementById("sc-inline-picks")?.remove();
    input.remove();
    if (open?.el === input) open = null;
    if (commit && input.value !== plan.value) editTableCells.peek()?.(plan.kind, [{ deviceId: plan.rowKey, key: plan.key, value: input.value }]);
  };
  // A zoom or a scroll moves the Page from under the input: the typing so far is kept.
  const onWheel = (): void => closeInlineCell(true);
  window.addEventListener("wheel", onWheel, true);
  input.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      closeInlineCell(false);
    } else if (event.key === "Enter") {
      event.preventDefault();
      closeInlineCell(true);
      reopen(desk, sheet, cell, (doc, found) => cellBelow(doc, sheet, found));
    } else if (event.key === "Tab") {
      event.preventDefault();
      closeInlineCell(true);
      const step = event.shiftKey ? -1 : 1;
      reopen(desk, sheet, cell, (doc, found) => nextEditableCell(doc, found, step));
    }
  });
  input.addEventListener("blur", () => closeInlineCell(true));
  document.body.append(input);
  open = { el: input, close: finish };
  input.focus();
  input.select();
}

function showSource(svg: SVGSVGElement, cell: PrintedCell, plan: Extract<CellPlan, { mode: "source" }>, doc: PlotDocument, sheet: Sheet, at: { x: number; y: number }): void {
  const box = screenBox(svg, cell);
  if (!box) return;
  const card = document.createElement("div");
  card.className = "sc-inline-card";
  card.dataset.scInlineCard = `${cell.row.kind}:${cell.column.key}`;
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", plan.title);
  const head = document.createElement("strong");
  head.textContent = plan.title;
  const words = document.createElement("p");
  words.textContent = plan.words;
  card.append(head, words);
  if (plan.go && plan.button) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pp-btn";
    button.dataset.scInlineGo = "";
    button.textContent = plan.button;
    const go = plan.go;
    button.addEventListener("click", () => {
      closeInlineCell(false);
      runPageGo(go, at, { document: doc, sheet });
    });
    card.append(button);
  }
  const left = Math.min(box.left, window.innerWidth - 300);
  Object.assign(card.style, { left: `${Math.max(8, left)}px`, top: `${Math.min(box.top + box.height + 4, window.innerHeight - 160)}px` });
  let done = false;
  const finish = (): void => {
    if (done) return;
    done = true;
    window.removeEventListener("pointerdown", onDown, true);
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("wheel", onWheel, true);
    card.remove();
    if (open?.el === card) open = null;
  };
  const onDown = (event: PointerEvent): void => {
    if (!(event.target instanceof Node) || !card.contains(event.target)) closeInlineCell();
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeInlineCell();
    }
  };
  const onWheel = (): void => closeInlineCell();
  window.addEventListener("pointerdown", onDown, true);
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("wheel", onWheel, true);
  document.body.append(card);
  open = { el: card, close: finish };
}
