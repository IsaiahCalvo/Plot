import { canEditWiring, editorState, editorTarget, rootEl, sendWiring } from "./terminal-editor.ts";
import { moveTerminal, splitWire } from "./terminal-editor-events.ts";

/**
 * Drags in the terminal editor, React Flow's handle model on the generator's
 * picture: a terminal dragged along the box moves it (and its row), a wire
 * end dragged onto a terminal lands that conductor there, and a row's grip
 * dragged up or down the table moves the terminal. Each drop is one edit.
 * Pointer events, so a finger works the same on a phone.
 */

type Drag =
  | { kind: "terminal"; name: string; from: number; svg: SVGSVGElement; marker: SVGLineElement; to: number }
  | { kind: "wire"; id: string; svg: SVGSVGElement; line: SVGLineElement; over: string | null }
  | { kind: "row"; name: string; from: number; to: number; body: HTMLElement };

let drag: Drag | null = null;
const NS = "http://www.w3.org/2000/svg";

function svgPoint(svg: SVGSVGElement, event: PointerEvent): { x: number; y: number } {
  const m = svg.getScreenCTM();
  if (!m) return { x: 0, y: 0 };
  const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(m.inverse());
  return { x: p.x, y: p.y };
}

/** Terminal hit boxes, left to right, with their centre x. */
function pins(svg: SVGSVGElement): { name: string; x: number; el: SVGRectElement }[] {
  return [...svg.querySelectorAll<SVGRectElement>("[data-te-term]")].map((el) => ({ name: el.dataset.teTerm ?? "", x: el.x.baseVal.value + el.width.baseVal.value / 2, el }));
}

function line(svg: SVGSVGElement, cls: string): SVGLineElement {
  const el = document.createElementNS(NS, "line");
  el.setAttribute("class", cls);
  svg.querySelector(".te-hits")?.append(el);
  return el;
}

function onDown(event: PointerEvent): void {
  const root = rootEl();
  const target = event.target instanceof Element ? event.target : null;
  if (!root || !target || !root.contains(target) || event.button !== 0 || !canEditWiring() || !editorTarget()) return;
  const svg = target.closest<SVGSVGElement>("svg[data-te-svg]");
  const term = target.closest<SVGRectElement>("[data-te-term]");
  const end = target.closest<SVGRectElement>("[data-te-wire]");
  const grip = target.closest<HTMLElement>("[data-te-grip]");
  if (svg && end) {
    const x = end.x.baseVal.value + end.width.baseVal.value / 2;
    const l = line(svg, "te-drag-wire");
    l.setAttribute("x1", String(x));
    l.setAttribute("y1", String(end.y.baseVal.value));
    drag = { kind: "wire", id: end.dataset.teWire ?? "", svg, line: l, over: null };
  } else if (svg && term) {
    const from = Number(term.dataset.teIndex);
    drag = { kind: "terminal", name: term.dataset.teTerm ?? "", from, svg, marker: line(svg, "te-drop"), to: from };
  } else if (grip) {
    const row = grip.closest<HTMLElement>("tr[data-te-index]");
    const body = grip.closest<HTMLElement>("tbody");
    if (!row || !body) return;
    const from = Number(row.dataset.teIndex);
    drag = { kind: "row", name: grip.dataset.teGrip ?? "", from, to: from, body };
    row.classList.add("is-dragging");
  } else return;
  event.preventDefault();
  (target as Element).setPointerCapture?.(event.pointerId);
}

function onMove(event: PointerEvent): void {
  if (!drag) return;
  event.preventDefault();
  if (drag.kind === "row") {
    const rows = [...drag.body.querySelectorAll<HTMLElement>("tr[data-te-index]")];
    const at = rows.findIndex((row) => event.clientY < row.getBoundingClientRect().bottom);
    const rowDrag = drag;
    rowDrag.to = at < 0 ? rows.length - 1 : at;
    rows.forEach((row, i) => row.classList.toggle("is-drop", i === rowDrag.to && rowDrag.to !== rowDrag.from));
    return;
  }
  const p = svgPoint(drag.svg, event);
  const list = pins(drag.svg);
  if (drag.kind === "terminal") {
    let best = 0;
    list.forEach((pin, i) => {
      if (Math.abs(pin.x - p.x) < Math.abs(list[best]!.x - p.x)) best = i;
    });
    drag.to = best;
    const x = list[best]?.x ?? 0;
    for (const [k, v] of Object.entries({ x1: x, x2: x, y1: 0, y2: 4 })) drag.marker.setAttribute(k, String(v));
    drag.marker.style.display = best === drag.from ? "none" : "";
    return;
  }
  drag.line.setAttribute("x2", String(p.x));
  drag.line.setAttribute("y2", String(p.y));
  const under = document.elementFromPoint(event.clientX, event.clientY)?.closest<SVGRectElement>("[data-te-term]");
  drag.over = under?.dataset.teTerm ?? null;
  for (const pin of list) pin.el.classList.toggle("is-over", pin.name === drag.over);
}

function onUp(): void {
  const done = drag;
  drag = null;
  const target = editorTarget();
  if (!done || !target) return;
  if (done.kind === "row") {
    done.body.querySelectorAll(".is-dragging, .is-drop").forEach((row) => row.classList.remove("is-dragging", "is-drop"));
    if (done.to !== done.from) moveTerminal(done.name, done.to, "grip");
    return;
  }
  if (done.kind === "terminal") {
    done.marker.remove();
    if (done.to !== done.from) moveTerminal(done.name, done.to, "name");
    return;
  }
  done.line.remove();
  if (!done.over) return;
  const [cable, index] = splitWire(done.id);
  const state = editorState();
  if (state) state.focus = { key: `land:${cable}#${index}` };
  sendWiring({ op: "land", cable, conductor: index, to: { part: target.part.id, terminal: done.over } }, "Conductor landed");
}

export function bindTerminalDrags(): void {
  document.addEventListener("pointerdown", onDown);
  document.addEventListener("pointermove", onMove);
  document.addEventListener("pointerup", onUp);
  document.addEventListener("pointercancel", () => {
    drag = null;
  });
}
