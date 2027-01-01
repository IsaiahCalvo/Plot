import "../styles/workflow.css";
import { orderByPosition, renumberPlan, sheetFloorsOf, type RenumberOrder } from "../document/renumber.ts";
import { sheetBuildingsOf } from "../document/device.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { icon } from "../shell/icons.ts";
import { followMoves } from "../shell/follow-moves.ts";
import { currentItems, editDesk } from "./edit-command.ts";
import { editHost } from "./edit-spec.ts";
import { sheetHost } from "./sheet-manage.ts";
import { selection } from "../shell/contracts.ts";
import { pickedDeviceIds } from "../shell/show-on.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { drawingNumber } from "../document/sheet.ts";
import { pressesButton } from "../shell/own-keys.ts";

/**
 * Renumber, as Visio's Number Shapes does it (by position, or in the order
 * you click) and in Rayon's command flow: the dock gives way to a prompt bar
 * with Done, the order toggles sit in a card above it, and every picked
 * Device shows its new tag on the plan before anything changes. Enter or Done
 * applies it as one undo step; Esc leaves the tags alone.
 */

type Session = { sheetId: string; ids: string[]; order: RenumberOrder; clicked: string[] };

let session: Session | null = null;
let stack: HTMLElement | null = null;
let badges: HTMLElement | null = null;
let stopFollowing: (() => void) | null = null;
/** The chips as they were last drawn: the same ones are left alone. */
let drawn = "";

const ORDER_WORD: Record<RenumberOrder, string> = {
  rows: "left to right, then down",
  columns: "top to bottom, then right",
  click: "in the order you click",
};

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function renumbering(): boolean {
  return session !== null;
}

/** The order the Devices will take their numbers in. */
export function orderedIds(): string[] {
  const desk = editDesk();
  if (!session || !desk) return [];
  const spots = session.ids.flatMap((id) => {
    const device = desk.document.devices.find((item) => item.id === id);
    return device && device.placement.kind === "placed" ? [{ id, xIn: device.placement.xIn, yIn: device.placement.yIn, h: device.placement.heightIn }] : [];
  });
  const heights = spots.map((spot) => spot.h).sort((a, b) => a - b);
  const band = Math.max(0.05, (heights[Math.floor(heights.length / 2)] ?? 0.5) * 0.75);
  const byPosition = orderByPosition(spots, session.order === "columns" ? "columns" : "rows", band);
  if (session.order !== "click") return byPosition;
  const clicked = session.clicked.filter((id) => session!.ids.includes(id));
  return [...clicked, ...byPosition.filter((id) => !clicked.includes(id))];
}

function stackHtml(): string {
  const s = session!;
  const seg = (order: RenumberOrder, label: string): string =>
    `<button type="button" class="seg-item" data-renumber-order="${order}" aria-pressed="${s.order === order}" aria-label="${esc(label)}">${esc(label)}</button>`;
  const count = s.ids.length === 1 ? "1 Block" : `${s.ids.length} Blocks`;
  const left = s.order === "click" ? ` · ${Math.max(0, s.ids.length - s.clicked.length)} left to click` : "";
  return `
    <div class="command-cards"><span class="grow"></span>
      <div class="command-card command-modes"><div class="seg" role="group" aria-label="Order">${seg("rows", "Across")}${seg("columns", "Down")}${seg("click", "Click order")}</div></div>
    </div>
    <div class="command-bar" role="status" aria-live="polite">
      <span class="command-mark" aria-hidden="true">${icon("renumber")}</span>
      <span class="command-prompt">Renumber <b>${count}</b> ${esc(ORDER_WORD[s.order])}${esc(left)}</span>
      <button type="button" class="p-btn is-ghost renumber-cancel" data-renumber-cancel>Cancel</button>
      <button type="button" class="p-btn is-primary command-done" data-renumber-done>Done</button>
    </div>`;
}

/** Where the dock is, the bar sits; the new tags ride on the plan. */
function paint(): void {
  const desk = editDesk();
  if (!session || !stack || !badges || !desk) return;
  if (desk.sheet.id !== session.sheetId) {
    endRenumber();
    return;
  }
  // The bar lives in the dock slot, as Rayon's command bar does; a repaint
  // of the frame rebuilds the slot, so it goes back in.
  const slot = document.querySelector<HTMLElement>("[data-dock-slot]");
  if (slot && stack.parentElement !== slot) slot.append(stack);
  const plan = renumberPlan({ stencil: desk.document.stencil, devices: desk.document.devices, deviceIds: orderedIds(), sheetFloors: sheetFloorsOf(desk.document.sections), sheetBuildings: sheetBuildingsOf(desk.document.sections) });
  const clicked = new Set(session.clicked);
  const html: string[] = [];
  for (const [id, next] of plan) {
    const mark = document.querySelector<HTMLElement>(`[data-device-layer] [data-device-id="${CSS.escape(id)}"]`);
    const box = mark?.getBoundingClientRect();
    if (!box || box.width === 0) continue;
    const was = desk.document.devices.find((device) => device.id === id)?.name ?? "";
    const pending = session.order === "click" && !clicked.has(id);
    const tone = pending ? "is-pending" : next.name === was ? "is-same" : "is-new";
    html.push(`<span class="renumber-badge num ${tone}" data-renumber-id="${esc(id)}" style="left:${Math.round(box.left + box.width / 2)}px;top:${Math.round(box.top)}px">${esc(next.name)}</span>`);
  }
  const next = html.join("");
  if (next === drawn) return;
  drawn = next;
  badges.innerHTML = next;
  unstackBadges(badges);
}

/**
 * Two Blocks side by side put their chips on top of each other ("CR-1 CR-1-04"), so the
 * order could not be read before Done (KAL-798, tester B#14). A chip that would cover one
 * already placed moves up a row, as a leader-less label stack does in CAD.
 */
function unstackBadges(layer: HTMLElement): void {
  const placed: { left: number; right: number; top: number; bottom: number }[] = [];
  const chips = [...layer.querySelectorAll<HTMLElement>(".renumber-badge")];
  const rects = chips.map((chip) => chip.getBoundingClientRect());
  // Lowest first, so a stack grows up from its Blocks.
  const order = chips.map((_, i) => i).sort((a, b) => rects[b]!.top - rects[a]!.top || rects[a]!.left - rects[b]!.left);
  for (const i of order) {
    const rect = rects[i]!;
    let lift = 0;
    const hits = (dy: number): boolean => placed.some((other) => rect.left < other.right + 2 && rect.right > other.left - 2 && rect.top - dy < other.bottom + 2 && rect.bottom - dy > other.top - 2);
    for (let tries = 0; tries < 12 && hits(lift); tries += 1) lift += rect.height + 2;
    if (lift > 0) chips[i]!.style.top = `${parseFloat(chips[i]!.style.top) - lift}px`;
    placed.push({ left: rect.left, right: rect.right, top: rect.top - lift, bottom: rect.bottom - lift });
  }
}

function repaintStack(): void {
  if (stack && session) stack.innerHTML = stackHtml();
}

/**
 * Critique 4, finding 17: the tag and the blue preview chip are the obvious
 * targets, but they take no presses, so only the 11 px symbol counted. A click
 * on either now counts as a click on its Device.
 */
function tagOrChipAt(x: number, y: number): string | undefined {
  const inside = (el: Element): boolean => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2;
  };
  const chip = [...document.querySelectorAll<HTMLElement>("[data-renumber-id]")].find(inside);
  if (chip) return chip.dataset.renumberId;
  const label = [...document.querySelectorAll<HTMLElement>("[data-device-layer] .device-mark .device-label")].find(inside);
  return label?.closest<HTMLElement>("[data-device-id]")?.dataset.deviceId;
}

export function endRenumber(): void {
  session = null;
  stack?.remove();
  badges?.remove();
  stack = null;
  badges = null;
  stopFollowing?.();
  stopFollowing = null;
  document.body.classList.remove("is-renumbering");
  window.removeEventListener("keydown", onKey, true);
  window.removeEventListener("pointerdown", onPointer, true);
}

function apply(): void {
  if (!session) return;
  const ids = orderedIds();
  const count = ids.length;
  endRenumber();
  editHost.peek()?.run({ type: "renumberDevices", deviceIds: ids }, count === 1 ? "Renumbered 1 Block" : `Renumbered ${count} Blocks`);
}

function onKey(event: KeyboardEvent): void {
  if (!session || pressesButton(event)) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    endRenumber();
    editHost.peek()?.say("Tags left as they were");
  } else if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    event.stopPropagation();
    apply();
  }
}

/** Click order: each press on a picked Device gives it the next number. */
function onPointer(event: PointerEvent): void {
  if (!session || event.button !== 0) return;
  const target = event.target instanceof Element ? event.target : null;
  const order = target?.closest<HTMLElement>("[data-renumber-order]");
  if (order) {
    event.preventDefault();
    event.stopPropagation();
    session.order = order.dataset.renumberOrder as RenumberOrder;
    session.clicked = [];
    repaintStack();
    return;
  }
  if (target?.closest("[data-renumber-done]")) {
    event.preventDefault();
    event.stopPropagation();
    apply();
    return;
  }
  if (target?.closest("[data-renumber-cancel]")) {
    event.preventDefault();
    event.stopPropagation();
    endRenumber();
    return;
  }
  const mark = document.elementsFromPoint(event.clientX, event.clientY).map((node) => node.closest<HTMLElement>("[data-device-layer] [data-device-id]")).find(Boolean);
  const id = mark?.dataset.deviceId ?? tagOrChipAt(event.clientX, event.clientY);
  if (!id || !session.ids.includes(id)) return;
  event.preventDefault();
  event.stopPropagation();
  if (session.order !== "click") {
    session.order = "click";
    session.clicked = [];
  }
  session.clicked = session.clicked.includes(id) ? session.clicked.filter((item) => item !== id) : [...session.clicked, id];
  repaintStack();
}

/** Start on the picked Devices of this Sheet. */
export function startRenumber(order: RenumberOrder = "rows", moved = false): boolean {
  const desk = editDesk();
  if (!desk) return false;
  endRenumber();
  const picked = [...new Set([...currentItems().filter((item) => item.kind === "device").map((item) => item.id), ...pickedDeviceIds(selection.get() ?? desk.document.selection)])];
  const ids = picked.filter((id) => desk.document.devices.some((device) => device.id === id && device.placement.kind === "placed" && device.placement.sheetId === desk.sheet.id));
  if (ids.length === 0) {
    // A riser group (or a schedule row) picks Devices whose plan is out of sight. Renumber is a walk on
    // that plan, so go there with them picked. It used to say "Pick the Devices to renumber first".
    const plans = new Set(picked.flatMap((id) => {
      const device = desk.document.devices.find((item) => item.id === id);
      return device?.placement.kind === "placed" ? [device.placement.sheetId] : [];
    }));
    const host = sheetHost.peek();
    if (!moved && plans.size === 1 && host) {
      const plan = [...plans][0]!;
      host.open(plan);
      // The pick on the riser names the riser page: name the plan, so the walk there has its Devices.
      panelAction.peek()?.({ type: "selectItems", sheetId: plan, items: picked.filter((id) => desk.document.devices.some((device) => device.id === id && device.placement.kind === "placed" && device.placement.sheetId === plan)).map((id) => ({ kind: "device" as const, id })) }, `Page ${drawingNumber(plan)}`);
      requestAnimationFrame(() => requestAnimationFrame(() => void startRenumber(order, true)));
      return true;
    }
    editHost.peek()?.say(plans.size > 1 ? `These Blocks are on ${plans.size} plans. Pick them on one plan to renumber them.` : "Pick the Blocks to renumber first", "error");
    return false;
  }
  session = { sheetId: desk.sheet.id, ids, order, clicked: [] };
  stack = document.createElement("div");
  stack.className = "command-stack renumber-stack";
  stack.dataset.renumberStack = "";
  badges = document.createElement("div");
  badges.className = "renumber-badges";
  badges.setAttribute("aria-hidden", "true");
  document.body.append(badges);
  (document.querySelector<HTMLElement>("[data-dock-slot]") ?? document.body).append(stack);
  document.body.classList.add("is-renumbering");
  repaintStack();
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("pointerdown", onPointer, true);
  drawn = "";
  paint();
  stopFollowing?.();
  stopFollowing = followMoves(() => document.querySelector("[data-device-layer]"), paint);
  return true;
}

registerCommand({
  id: "renumber",
  label: "Renumber Blocks",
  icon: "renumber",
  words: "number sequence order tags walking",
  run: () => void startRenumber(),
  enabled: () => currentItems().some((item) => item.kind === "device"),
});

if (typeof document !== "undefined") {
  document.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("[data-renumber-start]")) startRenumber();
  });
}
