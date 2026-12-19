import { derivedRooms } from "./derived-rooms.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import type { PlotSelection } from "../document/notes.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { deviceField, findBlock, isIpDevice, type Device } from "../document/device.ts";
import { breakpointFor } from "../shell/layout.ts";
import { morphInner } from "../shell/paint-slots.ts";
import { drawingNumber } from "../document/sheet.ts";
import { blockLabel, tileWords } from "./stencil.ts";
import { armTool, selection as selectionStore } from "../shell/contracts.ts";
import type { PickItem } from "../document/select.ts";
import { armTouchMove, clearTouchMove, isTouchMoveArmed } from "./device-drag.ts";
import { editHost } from "./edit-spec.ts";
import { cableSpecText, defaultTypicalSlot, typicalSlotText } from "../document/device-links.ts";
import { CABLE_HELP, CABLE_HINT, cableDatalistHtml, linkSelectAction, typicalOptions } from "./typical-fields.ts";

/**
 * The phone's Device card (workflow audit 9). On site he checks and makes
 * the odd correction: tap a Device (or find it) and a sheet rises from the
 * bottom with its tag, Block, room, network facts and an editable
 * description; tap a Marker and the same sheet reads its note. Bluebeam for
 * iPad's tap-for-properties, in Plot's words. It lives on the body so a save
 * repaint never takes the field he is typing in.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const CLOSE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;

export function isPhone(): boolean {
  return typeof window !== "undefined" && breakpointFor(window.innerWidth) === "phone";
}

/** A Schedule left open at the desk does not come back over the phone plan. */
export function withoutPhoneSchedule(document: PlotDocument): PlotDocument {
  return isPhone() && document.scheduleView !== null ? { ...document, scheduleView: null } : document;
}

function fact(label: string, value: string): string {
  return `<dt>${esc(label)}</dt><dd class="num">${value ? esc(value) : `<span class="dc-blank">—</span>`}</dd>`;
}

export function deviceCardHtml(document: PlotDocument, device: Device): string {
  const block = findBlock(document.stencil, device.blockId);
  // B01, as the tabs and the title block say it, not the id B1 (critique 5).
  const sheet = device.placement.kind === "placed" ? drawingNumber(device.placement.sheetId) : "Unplaced";
  const room = deviceField(device, "location");
  // A blank Location shows the room the schedule shows (the plan's own label),
  // grayed as a suggestion, not a card that says "Room" (critique 6).
  const suggested = derivedRooms().get(device.id) ?? "Room";
  const kind = block ? blockLabel(document, block) : "";
  const sub = [kind, sheet, room].filter(Boolean).join(" · ");
  const category = block?.categoryId ?? "";
  const facts = [
    category === "cameras" ? fact("Model", deviceField(device, "model")) + fact("Mount height", deviceField(device, "mountHeight")) : "",
    category === "doors" ? fact("Door", deviceField(device, "door")) + fact("Hardware", deviceField(device, "hardware")) : "",
    isIpDevice(document.stencil, device)
      ? fact("IP", device.patch.ip) + fact("Switch", device.patch.switch) + fact("Switch port", device.patch.switchPort) +
        fact("Patch panel", device.patch.patchPanelPort) + fact("VLAN", device.patch.vlan) + fact("MAC", device.patch.mac)
      : "",
  ].join("");
  return `
    <aside class="device-card" data-device-card="${esc(device.id)}" role="dialog" aria-labelledby="device-card-title">
      <span class="phone-grab" aria-hidden="true"></span>
      <header class="dc-head">
        <div><h2 class="num" id="device-card-title">${esc(device.name)}</h2><p class="dc-sub">${esc(sub)}</p></div>
        <button type="button" class="p-btn dc-move" data-dc-move title="Then drag it to its new place">Move</button>
        <button type="button" class="p-btn is-icon" data-dc-close aria-label="Close">${CLOSE_SVG}</button>
      </header>
      <label class="dc-field"><span>Description</span>
        <textarea class="p-input" data-kind="text" data-dc-field="description" rows="2" enterkeyhint="done" placeholder="Add a description">${esc(device.description)}</textarea>
      </label>
      <label class="dc-field"><span>Location</span>
        <input class="p-input" data-dc-field="location" data-kind="name" type="text" enterkeyhint="done" placeholder="${esc(suggested)}" value="${esc(room)}" />
      </label>
      ${linkFieldsHtml(document, device)}
      ${facts ? `<dl class="dc-facts">${facts}</dl>` : ""}
    </aside>`;
}

/** Typical and Cable on the phone card, the right panel's picker and typed cable. */
function linkFieldsHtml(document: PlotDocument, device: Device): string {
  const override = device.typical?.override === true;
  const selected = !override ? "default" : device.typical!.kind === "ref" ? device.typical!.typicalId : device.typical!.kind;
  const block = document.stencil.blocks.find((item) => item.id === device.blockId);
  const fromBlock = typicalSlotText(defaultTypicalSlot(block?.defaultTypicalId, document.typicals), document.typicals);
  const options = typicalOptions(document, selected, (fromBlock ? `${fromBlock} (Block's)` : "Same as the Block (none)"))
    .map((option) => `<option value="${esc(option.value)}" ${option.on ? "selected" : ""}>${esc(option.label)}</option>`)
    .join("");
  const cable = cableSpecText(device.cable, document.cableTypes);
  return `
      <div class="dc-pair">
        <label class="dc-field${override ? " is-override" : ""}"><span>Typical${override ? " (by hand)" : ""}</span>
          <select class="p-input" data-dc-link="typical" data-device-id="${esc(device.id)}">${options}</select>
        </label>
        <label class="dc-field${device.cable?.override ? " is-override" : ""}"><span>Cable${device.cable?.override ? " (by hand)" : ""}</span>
          <input class="p-input" data-dc-link="cable" data-kind="name" type="text" enterkeyhint="done" list="pp-cable-codes" placeholder="${esc(CABLE_HINT)}" title="${esc(CABLE_HELP)}" value="${esc(cable)}" />
        </label>
      </div>
      ${cableDatalistHtml(document)}`;
}

export function noteCardHtml(sheetId: string, number: number, text: string): string {
  return `
    <aside class="device-card is-note" data-device-card="note" role="dialog" aria-labelledby="device-card-title">
      <span class="phone-grab" aria-hidden="true"></span>
      <header class="dc-head">
        <div><h2 class="num" id="device-card-title">Keynote ${number}</h2><p class="dc-sub num">${esc(sheetId)}</p></div>
        <button type="button" class="p-btn is-icon" data-dc-close aria-label="Close">${CLOSE_SVG}</button>
      </header>
      <p class="dc-note">${text ? esc(text) : `<span class="dc-blank">This keynote is empty.</span>`}</p>
    </aside>`;
}

type Wiring = {
  readonly document: () => PlotDocument | null;
  readonly send: (action: PlotAction, done: string) => void;
};

let wiring: Wiring | null = null;
let mounted: HTMLElement | null = null;
let mountedKey = "";
/** What the card shows: a Device id, or a note by Sheet and id. */
let showing: { kind: "device"; id: string } | { kind: "note"; sheetId: string; noteId: string } | null = null;
let dismissed = "";
/** Whether `keepAboveCard` scrolled the desk to clear the rising inspector sheet. */
let cardScrolled = false;

function keyOf(selection: PlotSelection | null): string {
  if (!selection) return "";
  return JSON.stringify(selection);
}

function unmount(): void {
  mounted?.remove();
  mounted = null;
  mountedKey = "";
  cardScrolled = false;
}

function paint(): void {
  const document = wiring?.document();
  if (!document || !showing || !isPhone()) {
    unmount();
    return;
  }
  let html = "";
  if (showing.kind === "device") {
    const id = showing.id;
    const device = document.devices.find((item) => item.id === id);
    html = device ? deviceCardHtml(document, device) : "";
  } else {
    const { sheetId, noteId } = showing;
    const sheet = document.sections.flatMap((section) => section.sheets).find((item) => item.id === sheetId);
    const note = sheet?.notes?.notes.find((item) => item.id === noteId);
    html = note ? noteCardHtml(sheetId, note.number, note.text) : "";
  }
  if (!html) {
    unmount();
    return;
  }
  const host = window.document.createElement("div");
  host.innerHTML = html;
  const next = host.firstElementChild as HTMLElement;
  const key = showing.kind === "device"
    ? JSON.stringify(["device", showing.id])
    : JSON.stringify(["note", showing.sheetId, showing.noteId]);
  if (mounted && mountedKey === key) {
    // Keep the controls in place: a blur can save while the next tap is still in progress.
    morphInner(mounted, next.innerHTML);
    return;
  }
  if (mounted) mounted.replaceWith(next);
  else window.document.body.append(next);
  mounted = next;
  mountedKey = key;
  bindCard(next);
  // Finish the opening tap before focusing so its default action cannot move focus back to the desk.
  window.requestAnimationFrame(() => {
    if (mounted === next && !next.contains(window.document.activeElement)) {
      next.querySelector<HTMLButtonElement>("[data-dc-close]")?.focus({ preventScroll: true });
    }
  });
  if (showing.kind === "device") {
    const id = showing.id;
    const mark = window.document.querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(id)}"]`);
    if (mark && window.innerHeight <= 500) {
      const box = mark.getBoundingClientRect();
      next.classList.toggle("is-side-left", box.left + box.width / 2 > window.innerWidth / 2);
    }
    // Wait past the current frame's ResizeObserver pass (e.g., mode strip opening)
    // so the desk's refit does not cancel this scroll.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => keepAboveCard(id, next));
    });
  }
}

/**
 * Critique 4, finding 11: the card rose over the Device it was about. Apple
 * and Google Maps slide the map so the pin sits in the space above the card;
 * the desk scrolls the same way (Sheet mode on the phone is a native scroller).
 */
function keepAboveCard(id: string, card: HTMLElement): void {
  if (window.innerHeight <= 500) return;
  const mark = window.document.querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(id)}"]`);
  const desk = window.document.querySelector<HTMLElement>("[data-desk]");
  if (!mark || !desk || !card.isConnected) return;
  const top = card.getBoundingClientRect().top;
  const r = mark.getBoundingClientRect();
  const y = r.top + r.height / 2;
  const deskTop = desk.getBoundingClientRect().top;
  // Never push the Device under the top mode strip or page tabs on short landscape phones.
  const topChrome = [...window.document.querySelectorAll<HTMLElement>(".mode-strip, .sheet-tabs, .phone-chip")].reduce((max, el) => {
    const box = el.getBoundingClientRect();
    return box.height > 0 && box.top < top ? Math.max(max, box.bottom) : max;
  }, deskTop);
  const safeTop = Math.max(deskTop + 24, topChrome + 16);
  const safeBottom = top - 24;
  if (safeBottom <= safeTop) return;
  if (y > safeTop && y < safeBottom) return;
  cardScrolled = true;
  desk.scrollBy({ top: y - (safeTop + safeBottom) / 2, behavior: "smooth" });
}

/** The long press is about to open the menu: the pick it makes opens no card. */
let menuHoldUntil = 0;
export function holdCardForMenu(): void {
  menuHoldUntil = performance.now() + 400;
}

function commit(field: HTMLInputElement | HTMLTextAreaElement): void {
  const document = wiring?.document();
  const card = field.closest<HTMLElement>("[data-device-card]");
  const deviceId = card?.dataset.deviceCard;
  const key = field.dataset.dcField;
  const device = document?.devices.find((item) => item.id === deviceId);
  if (!wiring || !device || (key !== "description" && key !== "location")) return;
  // A Description keeps its lines, as the right panel's does: Windows line ends
  // become plain ones and a trailing break from an Excel copy goes.
  const value = key === "description" ? field.value.replace(/\r\n?/g, "\n").replace(/\s+$/, "") : field.value.trim();
  const current = key === "description" ? device.description : deviceField(device, "location");
  if (value === current) return;
  wiring.send({ type: "editScheduleField", deviceId: device.id, field: key, value }, key === "description" ? "Description saved" : "Location saved");
}

/**
 * Move on the phone (critique 4, finding 4): the card steps aside so the
 * Device is in reach; the next drag on it (or tap on its new spot) moves it,
 * as one undo step.
 */
export function armPhoneMove(pick: readonly PickItem[]): void {
  const ids = pick.filter((item) => item.kind === "device").map((item) => item.id);
  if (ids.length === 0) {
    armTool.peek()?.("move");
    return;
  }
  armTouchMove(ids);
  dismissed = keyOf(selectionStore.get());
  showing = null;
  unmount();
  const name = wiring?.document()?.devices.find((device) => device.id === ids[0])?.name ?? "the Block";
  editHost.peek()?.say(ids.length === 1 ? `Drag ${name} or tap its new place` : `Drag one of the ${ids.length} Blocks or tap their new place`);
}

function bindCard(card: HTMLElement): void {
  // The tap that opened the card lifts over it a moment later; that click is
  // not a press on Move or Close.
  const born = performance.now();
  card.addEventListener("click", (event) => {
    if (performance.now() - born < 400) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  card.querySelector("[data-dc-move]")?.addEventListener("click", () => {
    const id = card.dataset.deviceCard;
    if (id) armPhoneMove([{ kind: "device", id }]);
  });
  const close = () => {
    if (card.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    const restore = cardScrolled;
    dismissed = keyOf(selectionStore.get());
    showing = null;
    unmount();
    if (restore) window.dispatchEvent(new CustomEvent("plot:device-card-closed"));
  };
  card.querySelector("[data-dc-close]")?.addEventListener("click", close);
  card.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    close();
  });
  card.querySelector<HTMLSelectElement>('[data-dc-link="typical"]')?.addEventListener("change", (event) => {
    const edit = linkSelectAction(event.currentTarget as HTMLSelectElement);
    if (edit && wiring) wiring.send(edit.action, edit.done);
  });
  const cableField = card.querySelector<HTMLInputElement>('[data-dc-link="cable"]');
  cableField?.addEventListener("change", () => {
    const deviceId = card.dataset.deviceCard;
    if (wiring && deviceId) wiring.send({ type: "setDeviceLinkText", deviceId, field: "cable", text: cableField.value }, "Cable set");
  });
  card.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-dc-field]").forEach((field) => {
    field.addEventListener("blur", () => commit(field));
    field.addEventListener("keydown", (event: Event) => {
      if (!(event instanceof KeyboardEvent)) return;
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        field.blur();
      }
    });
  });
}

/** Follow the selection: one Device or one Marker opens the card on the phone. */
function follow(selection: PlotSelection | null): void {
  const pickedIds = selection ? selectedDeviceIds(selection) : [];
  if (!pickedIds.some((id) => isTouchMoveArmed(id))) {
    clearTouchMove();
  }
  const document = wiring?.document();
  const wasShowing = showing !== null;
  const restore = cardScrolled;
  if (!document || !selection || !isPhone() || keyOf(selection) === dismissed) {
    if (keyOf(selection) !== dismissed) dismissed = "";
    showing = null;
    unmount();
    if (wasShowing && restore && isPhone()) window.dispatchEvent(new CustomEvent("plot:device-card-closed"));
    return;
  }
  if (performance.now() < menuHoldUntil) {
    // Long-press opens only the menu; its Info opens the card (finding 11).
    dismissed = keyOf(selection);
    showing = null;
    unmount();
    return;
  }
  dismissed = "";
  const ids = pickedIds;
  if (selection.kind === "pick" && ids.length === 1 && selection.items.length === 1) {
    showing = { kind: "device", id: ids[0]! };
  } else if (selection.kind === "marker") {
    const sheet = document.sections.flatMap((section) => section.sheets).find((item) => item.id === selection.sheetId);
    const marker = sheet?.markers.find((item) => item.id === selection.markerId);
    showing = marker ? { kind: "note", sheetId: selection.sheetId, noteId: marker.noteId } : null;
  } else {
    showing = null;
  }
  paint();
  if (wasShowing && showing === null && restore && isPhone()) {
    window.dispatchEvent(new CustomEvent("plot:device-card-closed"));
  }
}

/** Show a note in the card, for a Find hit on a note. */
export function showNoteCard(sheetId: string, noteId: string): void {
  if (!isPhone()) return;
  showing = { kind: "note", sheetId, noteId };
  paint();
}

/** Long-press Info: open the card for this Device even if he closed it. */
export function showDeviceCard(deviceId: string): void {
  if (!isPhone()) return;
  dismissed = "";
  showing = { kind: "device", id: deviceId };
  paint();
}

/** Placement, a drawer or a drag needs the space the card covers. */
export function dismissDeviceCard(): void {
  if (!showing) return;
  (document.activeElement as HTMLElement | null)?.blur?.();
  dismissed = keyOf(selectionStore.get());
  showing = null;
  unmount();
}

export function installDeviceCard(input: Wiring): void {
  const first = wiring === null;
  wiring = input;
  if (!first) return;
  selectionStore.onChange((value) => follow(value));
  window.addEventListener("resize", () => {
    if (!isPhone()) unmount();
  });
  // A bottom-bar drawer or live Device drag takes the card's place, as Close would.
  window.addEventListener("plot:phone-drawer", dismissDeviceCard);
  window.addEventListener("plot:device-drag-start", dismissDeviceCard);
}
