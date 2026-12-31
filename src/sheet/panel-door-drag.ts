import { isReadOnlyTab } from "../shell/read-only.ts";
import type { PlotAction } from "../document/model.ts";
import type { PanelBuild, Landing } from "../document/panel-layout/index.ts";
import { panelPageOf } from "../document/page-sources.ts";
import { portFor, swapPorts } from "../document/panel-layout/drop-port.ts";
import { findSheet } from "../document/sheet.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { toolPress } from "./area-select.ts";
import { sheetHost } from "./sheet-manage.ts";

/**
 * A door dragged to another board on a panel's H page, the way D-Tools and
 * Visio move a connection: press a door's row in the Termination Schedule,
 * drag it onto a board in the enclosure, let go. The door takes that board's
 * first free door port (the same setPanelPort the panel card's Port field
 * sends), so it is one undo step and the card shows it with "Use Plot's port".
 * While dragging, a label follows the pointer and says where the door will
 * land, or why it can't; the board under the pointer lights. Dropped on
 * another door's row, the two doors trade ports (a full panel has no free
 * port to take), both in one undo step. A press that
 * never travels stays a click (it picks the door, show-on.ts); Esc puts the
 * drag back. Read-only jobs never drag.
 */

const SLOP_PX = 4;
const DOOR_HIT = 'svg.detail-sheet.is-panel [data-hit-kind="door"][data-open-device]';
const BOARD_HIT = 'svg.detail-sheet.is-panel [data-hit-kind="board"][data-board]';

type Where = { readonly build: PanelBuild; readonly landing: Landing };

function hostDoc() {
  const host = sheetHost.peek();
  const document = host?.document();
  const sheet = document ? findSheet(document, host?.current() ?? "") : null;
  return document && sheet ? { document, sheet } : null;
}

/** The door's landing on this H page's panel, or null (a gateway lock or an intercom door takes no port). */
function landingOf(doorId: string): Where | null {
  const at = hostDoc();
  const page = at ? panelPageOf(at.document, at.sheet) : null;
  if (!page || page.kind === "schedule") return null;
  for (const build of page.type.builds) {
    const landing = build.landings.find((one) => one.door.id === doorId);
    if (landing && landing.board && landing.pimBus === undefined && !landing.aux) return { build, landing };
  }
  return null;
}

function under(x: number, y: number, selector: string): SVGElement | null {
  if (typeof document.elementsFromPoint !== "function") return null;
  for (const node of document.elementsFromPoint(x, y)) {
    const hit = node.closest<SVGElement>(selector);
    if (hit) return hit;
  }
  return null;
}

let cancel: (() => void) | null = null;

function start(event: PointerEvent, doorId: string): void {
  const where = landingOf(doorId);
  if (!where) return;
  const sx = event.clientX, sy = event.clientY;
  let dragging = false;
  let ghost: HTMLElement | null = null;
  let lit: SVGElement | null = null;
  let target: { position: string; port: number; words: string } | null = null;
  let swap: { actions: readonly PlotAction[]; words: string } | null = null;
  const name = where.landing.door.name;
  const light = (hit: SVGElement | null): void => {
    if (lit === hit) return;
    lit?.classList.remove("is-drop", "is-no-drop");
    lit = hit;
  };
  const move = (e: PointerEvent): void => {
    if (!dragging && Math.hypot(e.clientX - sx, e.clientY - sy) < SLOP_PX) return;
    if (!dragging) {
      dragging = true;
      ghost = document.createElement("div");
      ghost.className = "pd-ghost";
      ghost.setAttribute("role", "status");
      document.body.append(ghost);
      document.body.classList.add("is-door-dragging");
    }
    e.preventDefault();
    // Over another door's row the two trade ports; over a board the door takes its first free port.
    const row = under(e.clientX, e.clientY, DOOR_HIT);
    const other = row && row.getAttribute("data-open-device") !== doorId ? landingOf(row.getAttribute("data-open-device") ?? "") : null;
    const hit = other ? row : under(e.clientX, e.clientY, BOARD_HIT);
    light(hit);
    target = null;
    swap = null;
    let words = `${name}: drop on a board, or on a door to swap`;
    if (other && hit) {
      const got = swapPorts(where.build, where.landing, other.landing);
      if ("actions" in got) {
        swap = got;
        words = got.words;
        hit.classList.add("is-drop");
      } else {
        words = `${name}: ${got.why}`;
        hit.classList.add("is-no-drop");
      }
    } else if (hit) {
      const position = hit.getAttribute("data-board") ?? "";
      const got = portFor(where.build, where.landing, position);
      if ("port" in got) {
        target = { position, port: got.port, words: got.words };
        words = `${name} → ${got.words}`;
        hit.classList.add("is-drop");
      } else {
        words = `${name}: ${got.why}`;
        hit.classList.add("is-no-drop");
      }
    }
    ghost!.textContent = words;
    ghost!.style.transform = `translate(${Math.round(e.clientX + 14)}px, ${Math.round(e.clientY + 12)}px)`;
  };
  const stop = (): void => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", done, true);
    window.removeEventListener("pointercancel", done, true);
    light(null);
    ghost?.remove();
    document.body.classList.remove("is-door-dragging");
    cancel = null;
  };
  const done = (e: PointerEvent): void => {
    stop();
    if (!dragging || e.type === "pointercancel") return;
    // The drag's own release is not a click on whatever it ended over.
    const eat = (c: MouseEvent): void => { c.stopPropagation(); c.preventDefault(); };
    window.addEventListener("click", eat, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", eat, true), 0);
    if (swap) {
      sheetHost.peek()?.run(swap.actions, "Swap door ports", `${swap.words}: the two doors traded ports. Ctrl+Z puts them back.`);
      return;
    }
    if (!target) return;
    panelAction.peek()?.({ type: "setPanelPort", doorId, board: target.position, port: target.port }, `${name} moved to ${target.words}. Ctrl+Z puts it back.`, true);
  };
  cancel = stop;
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", done, true);
  window.addEventListener("pointercancel", done, true);
}

let bound = false;

export function bindPanelDoorDrag(): void {
  if (bound || typeof window === "undefined") return;
  bound = true;
  window.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey || toolPress(event)) return;
    if (!panelAction.peek() || isReadOnlyTab()) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target?.closest("[data-desk]")) return;
    const hit = target.closest<SVGElement>(DOOR_HIT) ?? under(event.clientX, event.clientY, DOOR_HIT);
    const id = hit?.getAttribute("data-open-device");
    if (id) start(event, id);
  }, true);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && cancel) {
      cancel();
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
}
