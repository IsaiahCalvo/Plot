import { isRedoKeyEvent, isUndoKeyEvent } from "../document/history.ts";

/**
 * The grid's keyboard sink. While a cell is selected (not being typed in),
 * focus sits in a hidden textarea inside the grid. Plot's desk shortcuts all
 * skip text fields, so Delete, arrows and letters reach the grid engine and
 * never nudge or delete a Device on the plan. Copy and paste go through the
 * browser's own clipboard events here, so they work with Excel both ways.
 */
export type GridKeyTarget = {
  readonly host: HTMLElement;
  readonly sink: HTMLTextAreaElement;
  readonly editing: () => boolean;
  /** True while this grid is the engine's current sheet. */
  readonly active: () => boolean;
  /** Drop the grid's selection so its document key handler goes quiet. */
  readonly release: () => void;
  readonly undo: () => void;
  readonly redo: () => void;
  readonly copyText: () => string | null;
  readonly clear: () => void;
  /** The picked cells were copied: Excel's moving border goes round them. */
  readonly copied?: () => void;
  readonly fillDown: () => void;
  /** Excel's Ctrl+R. Browsers reload on it, so the grid takes it while it has the keys. */
  readonly fillRight: () => void;
  readonly paste: (text: string) => void;
  /** The picked cells, corners sorted, or null. */
  readonly box: () => { x1: number; y1: number; x2: number; y2: number } | null;
  /** How many columns and rows the grid has. */
  readonly size: () => { cols: number; rows: number };
  readonly pick: (x1: number, y1: number, x2: number, y2: number) => void;
  /** The pick as the engine holds it: the active cell, then the corner a Shift move drags. */
  readonly ends?: () => { x1: number; y1: number; x2: number; y2: number } | null;
  /** Excel's Alt+Down: open the active cell's pick list. False when its column has none. */
  readonly openList?: () => boolean;
  /** True when the cell holds something. */
  readonly filled?: (x: number, y: number) => boolean;
  /** True for a row a filter hides: the keys pass over it, as Excel's do in a filtered list. */
  readonly hiddenRow?: (y: number) => boolean;
  /** Add to Selection: keep the picked ranges through the next move; `keep` also stores the live range with them. */
  readonly holdRanges?: (keep: boolean) => void;
};

const ARROWS: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/**
 * Where Ctrl+Arrow lands, as in Excel: "move to the edge of the current data
 * region" (Microsoft, "Keyboard shortcuts in Excel"). Inside a run of filled
 * cells it stops at the run's last cell; from or before a blank it goes on to
 * the next filled cell, or to the grid's edge when there is none.
 */
export function dataEdge(at: { x: number; y: number }, step: readonly [number, number], size: { cols: number; rows: number }, filled: (x: number, y: number) => boolean, hiddenRow: (y: number) => boolean = () => false): { x: number; y: number } {
  // The cells along the way that show: a filter's hidden rows are not there to land on or stop at.
  const line: { x: number; y: number }[] = [{ x: at.x, y: at.y }];
  for (let x = at.x + step[0], y = at.y + step[1]; x >= 0 && y >= 0 && x < size.cols && y < size.rows; x += step[0], y += step[1]) {
    if (!hiddenRow(y)) line.push({ x, y });
  }
  const full = (i: number): boolean => filled(line[i]!.x, line[i]!.y);
  let i = 0;
  if (line.length < 2) return line[0]!;
  if (full(0) && full(1)) {
    while (i + 1 < line.length && full(i + 1)) i += 1;
    return line[i]!;
  }
  do i += 1;
  while (i + 1 < line.length && !full(i));
  return line[i]!;
}

/** The nearest row that shows, looking on in the move's direction first, then back. */
export function shownRow(y: number, sign: number, rows: number, hiddenRow: (y: number) => boolean): number {
  for (let at = y; at >= 0 && at < rows; at += sign) if (!hiddenRow(at)) return at;
  for (let at = y; at >= 0 && at < rows; at -= sign) if (!hiddenRow(at)) return at;
  return y;
}

let current: GridKeyTarget | null = null;

function ctrl(event: KeyboardEvent): boolean {
  return (event.ctrlKey || event.metaKey) && !event.altKey;
}

/**
 * Excel's End mode (Microsoft, "Keyboard shortcuts in Excel"): End turns it
 * on, and the status bar says "End Mode". The next arrow jumps as Ctrl+Arrow
 * does (Shift extends), End then Home goes to the last cell, and any other key
 * or End again turns it off.
 */
let endMode = false;

/** A mode's words on the status line, after the card's sync line, where they move no other words. */
function setModeTag(target: GridKeyTarget, name: string, words: string | null): void {
  setStatusTag(target.host, name, words);
}

/** Words on the card's status line (End Mode, Extend Selection, the pick's Count and Sum), or none. */
export function setStatusTag(host: HTMLElement, name: string, words: string | null): void {
  const card = host.closest("[data-schedule]");
  const line = card?.querySelector("[data-schedule-sync]");
  const had = line?.querySelector<HTMLElement>(`:scope > .${name}`);
  // The same tag takes new words in place, so a pick walking the rows never blinks it.
  if (had && words) {
    if (had.textContent !== words) had.textContent = words;
    card?.querySelectorAll(`.${name}`).forEach((tag) => tag !== had && tag.remove());
    return;
  }
  card?.querySelectorAll(`.${name}`).forEach((tag) => tag.remove());
  if (words && line) {
    const tag = window.document.createElement("span");
    tag.className = `sc-end-mode ${name}`;
    tag.setAttribute("role", "status");
    tag.textContent = words;
    line.append(tag);
  }
}

/**
 * The pick's figures on the status line, each its own word so a click copies
 * one and the viewer's choices hide the rest (schedule-grid-status.ts). The
 * same figures take new numbers in place, so walking a pick never blinks them.
 */
export function setStatusFigures(host: HTMLElement, name: string, figures: readonly { readonly id: string; readonly label: string; readonly value: string }[] | null): void {
  const card = host.closest("[data-schedule]");
  const line = card?.querySelector("[data-schedule-sync]");
  const had = line?.querySelector<HTMLElement>(`:scope > .${name}`);
  const ids = figures?.map((figure) => figure.id).join(" ") ?? "";
  if (had && figures && had.dataset.figures === ids) {
    figures.forEach((figure, at) => {
      const node = had.children[at] as HTMLElement;
      const words = `${figure.label}: ${figure.value}`;
      if (node.textContent !== words) node.textContent = words;
      if (node.dataset.statValue !== figure.value) node.dataset.statValue = figure.value;
    });
    card?.querySelectorAll(`.${name}`).forEach((tag) => tag !== had && tag.remove());
    return;
  }
  card?.querySelectorAll(`.${name}`).forEach((tag) => tag.remove());
  if (figures && line) {
    const tag = window.document.createElement("span");
    tag.className = `sc-end-mode ${name}`;
    tag.setAttribute("role", "status");
    tag.dataset.figures = ids;
    for (const figure of figures) {
      const node = window.document.createElement("span");
      node.className = "sc-stat";
      node.dataset.stat = figure.id;
      node.dataset.statValue = figure.value;
      node.title = "Click to copy";
      node.textContent = `${figure.label}: ${figure.value}`;
      tag.append(node);
    }
    line.append(tag);
  }
}

function setEndMode(target: GridKeyTarget, on: boolean): void {
  endMode = on;
  setModeTag(target, "sc-end-tag", on ? "End Mode" : null);
}

/**
 * Excel's F8 and Shift+F8 (Dummies, "How to Select Cells with the Keyboard in
 * Excel"): F8 turns on Extend Selection ("indicated by Extend Selection on the
 * Status bar"), where arrows and clicks grow the pick as Shift does, until F8
 * again. Shift+F8 turns on Add to Selection, where the pick stays and the next
 * cell moved to or clicked starts a range beside it; "Press F8 to turn off Add
 * to Selection mode and turn Extend Selection mode back on."
 */
let selectMode: "extend" | "add" | null = null;
/** True once Add to Selection has stored the pick it began with. */
let addKept = false;

export function gridSelectMode(): "extend" | "add" | null {
  return selectMode;
}

function setSelectMode(target: GridKeyTarget, mode: "extend" | "add" | null): void {
  selectMode = mode;
  addKept = false;
  setModeTag(target, "sc-select-tag", mode === "extend" ? "Extend Selection" : mode === "add" ? "Add to Selection" : null);
}

const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"]);

function onSinkKey(target: GridKeyTarget, event: KeyboardEvent): void {
  if (target.editing()) {
    if (endMode) setEndMode(target, false);
    return;
  }
  if (MODIFIERS.has(event.key)) {
    return;
  }
  const armed = endMode && !event.ctrlKey && !event.metaKey && !event.altKey;
  if (endMode) setEndMode(target, false);
  if (event.key === "End" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!armed) setEndMode(target, true);
    return;
  }
  if (event.key === "F8" && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.shiftKey) setSelectMode(target, selectMode === "add" ? null : "add");
    else setSelectMode(target, selectMode === "extend" ? null : "extend");
    return;
  }
  if (event.key === "Escape") {
    if (selectMode) setSelectMode(target, null);
    // Give the keyboard back to the plan (critique 3, finding 10): M then
    // moves the Device, it does not type into the cell.
    event.preventDefault();
    event.stopImmediatePropagation();
    target.release();
    target.sink.blur();
    window.document.querySelector<HTMLElement>("[data-desk]")?.focus({ preventScroll: true });
    return;
  }
  if (isUndoKeyEvent(event) || isRedoKeyEvent(event)) {
    // Plot's history, not the grid's: stop the engine's own undo.
    event.preventDefault();
    event.stopPropagation();
    if (isUndoKeyEvent(event)) {
      target.undo();
    } else {
      target.redo();
    }
    return;
  }
  const key = event.key.toLowerCase();
  if (ctrl(event) && (key === "c" || key === "x" || key === "v")) {
    // Let the browser fire copy, cut or paste on the sink; the engine's own
    // handler would read a stale or empty clipboard.
    event.stopPropagation();
    return;
  }
  // Excel's own keys the engine lacks or gets wrong (Microsoft, "Keyboard shortcuts in Excel"):
  // Shift+Space picks the whole row, Ctrl+Space the whole column, Ctrl+Shift+Space the whole sheet, Ctrl+Home and Ctrl+End the first and last cell.
  const box = target.box();
  const { cols, rows } = target.size();
  if (box && event.key === " " && (event.shiftKey || event.ctrlKey) && !event.altKey && !event.metaKey) {
    event.preventDefault();
    event.stopImmediatePropagation();
    // Ctrl+Shift+Space picks the whole sheet, as Ctrl+A does.
    if (event.shiftKey && event.ctrlKey) target.pick(0, 0, cols - 1, rows - 1);
    else if (event.shiftKey) target.pick(0, box.y1, cols - 1, box.y2);
    else target.pick(box.x1, 0, box.x2, rows - 1);
    return;
  }
  if (event.key === "ArrowDown" && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && target.openList?.()) {
    // "Alt+Down arrow: open a drop-down list" (Microsoft, "Keyboard shortcuts in Excel").
    event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  const ends = target.ends?.();
  const step = ARROWS[event.key];
  const extend = selectMode === "extend";
  const shift = event.shiftKey || extend;
  if (step && ends && selectMode && !ctrl(event) && !armed && !event.altKey && rows > 0 && cols > 0) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (extend || event.shiftKey) {
      // Extend Selection grows from the anchor, as Shift+arrow does.
      const x = Math.min(cols - 1, Math.max(0, ends.x2 + step[0])), y = Math.min(rows - 1, Math.max(0, ends.y2 + step[1]));
      if (selectMode === "add") target.holdRanges?.(false);
      target.pick(ends.x1, ends.y1, x, y);
    } else {
      // Add to Selection: the pick stays and the active cell moves on beside it.
      target.holdRanges?.(!addKept);
      addKept = true;
      const x = Math.min(cols - 1, Math.max(0, ends.x1 + step[0])), y = Math.min(rows - 1, Math.max(0, ends.y1 + step[1]));
      target.pick(x, y, x, y);
    }
    return;
  }
  if (step && ends && target.filled && (ctrl(event) || armed) && rows > 0 && cols > 0) {
    // The engine jumped to the grid's last column or row, past every gap.
    event.preventDefault();
    event.stopImmediatePropagation();
    const from = shift ? { x: ends.x2, y: ends.y2 } : { x: ends.x1, y: ends.y1 };
    const to = dataEdge(from, step, { cols, rows }, target.filled, target.hiddenRow);
    if (shift) target.pick(ends.x1, ends.y1, to.x, to.y);
    else target.pick(to.x, to.y, to.x, to.y);
    return;
  }
  if (box && (((event.key === "End" || event.key === "Home") && ctrl(event)) || (armed && event.key === "Home")) && rows > 0 && cols > 0) {
    event.preventDefault();
    event.stopImmediatePropagation();
    // Ctrl+Home is the first cell, Ctrl+End (or End then Home) the last; Shift extends the pick there.
    const last = event.key === "End" || armed;
    const hide = target.hiddenRow ?? (() => false);
    const [x, y] = last ? [cols - 1, shownRow(rows - 1, -1, rows, hide)] : [0, shownRow(0, 1, rows, hide)];
    if (shift) target.pick(last ? box.x1 : box.x2, last ? box.y1 : box.y2, x, y);
    else target.pick(x, y, x, y);
    return;
  }
  if (ends && (event.key === "PageDown" || event.key === "PageUp") && !ctrl(event) && rows > 0 && cols > 0) {
    // Excel moves "one screen down" or up, keeping the column; Shift extends the pick; Alt goes a screen sideways.
    event.preventDefault();
    event.stopImmediatePropagation();
    const sign = event.key === "PageDown" ? 1 : -1;
    const from = shift ? { x: ends.x2, y: ends.y2 } : { x: ends.x1, y: ends.y1 };
    const rowPx = target.host.querySelector("tbody tr")?.getBoundingClientRect().height || 1;
    const colPx = target.host.querySelector("tbody td[data-x]")?.getBoundingClientRect().width || 1;
    const seen = seenBox(target.host);
    const across = event.altKey;
    const page = Math.max(1, Math.floor((across ? seen.width / colPx : seen.height / rowPx)) - 1);
    const to = across
      ? { x: Math.min(cols - 1, Math.max(0, from.x + sign * page)), y: from.y }
      : { x: from.x, y: shownRow(Math.min(rows - 1, Math.max(0, from.y + sign * page)), sign, rows, target.hiddenRow ?? (() => false)) };
    if (shift) target.pick(ends.x1, ends.y1, to.x, to.y);
    else target.pick(to.x, to.y, to.x, to.y);
    return;
  }
  if (ctrl(event) && !event.shiftKey && (key === "d" || key === "r")) {
    event.preventDefault();
    event.stopPropagation();
    if (key === "d") target.fillDown();
    else target.fillRight();
    return;
  }
  if (ctrl(event) && (key === "s" || key === "y" || key === "z")) {
    // The engine would download a CSV or walk its own history.
    event.preventDefault();
    event.stopPropagation();
  }
}

function bindSink(target: GridKeyTarget): void {
  const { sink } = target;
  sink.addEventListener("keydown", (event) => onSinkKey(target, event));
  sink.addEventListener("blur", () => {
    if (endMode) setEndMode(target, false);
    // A menu or a cell's editor takes the focus for a moment; only a real leave ends the mode.
    window.setTimeout(() => {
      if (selectMode && !target.active()) setSelectMode(target, null);
    }, 0);
  });
  sink.addEventListener("input", () => {
    sink.value = "";
  });
  sink.addEventListener("copy", (event) => {
    const text = target.copyText();
    if (text !== null && event.clipboardData) {
      event.clipboardData.setData("text/plain", text);
      event.preventDefault();
      target.copied?.();
    }
    event.stopPropagation();
  });
  sink.addEventListener("cut", (event) => {
    const text = target.copyText();
    if (text !== null && event.clipboardData) {
      event.clipboardData.setData("text/plain", text);
      event.preventDefault();
      target.clear();
    }
    event.stopPropagation();
  });
  sink.addEventListener("paste", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const text = event.clipboardData?.getData("text/plain") ?? "";
    if (text.length > 0) {
      target.paste(text);
    }
  });
}

/**
 * A press anywhere outside the grid releases it, so a Delete or a letter
 * meant for the plan never lands in a cell. The engine only hears mousedown,
 * which the desk's pointer handlers suppress.
 */
function onOutsidePointer(event: PointerEvent): void {
  // The grid's own filter list sits outside it and keeps its pick (schedule-grid-filter.ts).
  if (event.target instanceof Element && event.target.closest("[data-grid-filter-menu], [data-grid-find]")) return;
  if (current && event.target instanceof Node && !current.host.contains(event.target) && current.active()) {
    current.release();
  }
}

export function installGridKeys(target: GridKeyTarget): void {
  current = target;
  bindSink(target);
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotGridOutside) {
    marks.__plotGridOutside = true;
    window.document.addEventListener("pointerdown", onOutsidePointer, true);
  }
}

/** A second grid (a split view pane) takes the keys: a press outside it releases it. */
export function claimGridKeys(target: GridKeyTarget): void {
  current = target;
}

/** Drop references to a grid whose host has left the desk. */
export function releaseGridKeys(host: HTMLElement): void {
  if (current?.host === host) current = null;
}

/**
 * The part of the grid on screen: its box cut to the boxes that scroll it. The docked table scrolls in the
 * card around the grid, so the grid's own box is the whole table and Page Down went from the first row to the
 * last of 74 (Cable Schedule walk on Watchung, Nov 10).
 */
function seenBox(host: HTMLElement): { width: number; height: number } {
  const own = host.getBoundingClientRect();
  let top = own.top, bottom = own.bottom, left = own.left, right = own.right;
  for (let up = host.parentElement; up; up = up.parentElement) {
    const style = window.getComputedStyle(up);
    if (!/auto|scroll|hidden/.test(`${style.overflowX} ${style.overflowY}`)) continue;
    const box = up.getBoundingClientRect();
    top = Math.max(top, box.top);
    bottom = Math.min(bottom, box.bottom);
    left = Math.max(left, box.left);
    right = Math.min(right, box.right);
  }
  // The header row stays in view above the rows.
  const head = host.querySelector("thead")?.getBoundingClientRect().height ?? 0;
  return { width: Math.max(0, right - left), height: Math.max(0, bottom - top - head) };
}
