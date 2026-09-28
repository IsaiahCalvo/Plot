import type { PlotAction, PlotDocument } from "../document/model.ts";
import type { PlotSelection } from "../document/notes.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { deviceField, findBlock, isIpDevice, type Device } from "../document/device.ts";
import { breakpointFor } from "../shell/layout.ts";
import { tileWords } from "./stencil.ts";
import { selection as selectionStore } from "../shell/contracts.ts";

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
  const sheet = device.placement.kind === "placed" ? device.placement.sheetId : "Unplaced";
  const room = deviceField(device, "location");
  const kind = block ? `${tileWords(document, block).name} (${block.name})` : "";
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
        <button type="button" class="p-btn is-icon" data-dc-close aria-label="Close">${CLOSE_SVG}</button>
      </header>
      <label class="dc-field"><span>Description</span>
        <textarea class="p-input" data-dc-field="description" rows="2" enterkeyhint="done" placeholder="Add a description">${esc(device.description)}</textarea>
      </label>
      <label class="dc-field"><span>Location</span>
        <input class="p-input" data-dc-field="location" type="text" enterkeyhint="done" placeholder="Room" value="${esc(room)}" />
      </label>
      ${facts ? `<dl class="dc-facts">${facts}</dl>` : ""}
    </aside>`;
}

export function noteCardHtml(sheetId: string, number: number, text: string): string {
  return `
    <aside class="device-card is-note" data-device-card="note" role="dialog" aria-labelledby="device-card-title">
      <span class="phone-grab" aria-hidden="true"></span>
      <header class="dc-head">
        <div><h2 class="num" id="device-card-title">Note ${number}</h2><p class="dc-sub num">${esc(sheetId)}</p></div>
        <button type="button" class="p-btn is-icon" data-dc-close aria-label="Close">${CLOSE_SVG}</button>
      </header>
      <p class="dc-note">${text ? esc(text) : `<span class="dc-blank">This note is empty.</span>`}</p>
    </aside>`;
}

type Wiring = {
  readonly document: () => PlotDocument | null;
  readonly send: (action: PlotAction, done: string) => void;
};

let wiring: Wiring | null = null;
let mounted: HTMLElement | null = null;
/** What the card shows: a Device id, or a note by Sheet and id. */
let showing: { kind: "device"; id: string } | { kind: "note"; sheetId: string; noteId: string } | null = null;
let dismissed = "";

function keyOf(selection: PlotSelection | null): string {
  if (!selection) return "";
  return JSON.stringify(selection);
}

function unmount(): void {
  mounted?.remove();
  mounted = null;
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
  if (mounted) mounted.replaceWith(next);
  else window.document.body.append(next);
  mounted = next;
  bindCard(next);
}

function commit(field: HTMLInputElement | HTMLTextAreaElement): void {
  const document = wiring?.document();
  const card = field.closest<HTMLElement>("[data-device-card]");
  const deviceId = card?.dataset.deviceCard;
  const key = field.dataset.dcField;
  const device = document?.devices.find((item) => item.id === deviceId);
  if (!wiring || !device || (key !== "description" && key !== "location")) return;
  const value = key === "description" ? field.value : field.value.trim();
  const current = key === "description" ? device.description : deviceField(device, "location");
  if (value === current) return;
  wiring.send({ type: "editScheduleField", deviceId: device.id, field: key, value }, key === "description" ? "Description saved" : "Location saved");
}

function bindCard(card: HTMLElement): void {
  card.querySelector("[data-dc-close]")?.addEventListener("click", () => {
    dismissed = keyOf(selectionStore.get());
    showing = null;
    unmount();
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
  const document = wiring?.document();
  if (!document || !selection || !isPhone() || keyOf(selection) === dismissed) {
    if (keyOf(selection) !== dismissed) dismissed = "";
    showing = null;
    unmount();
    return;
  }
  dismissed = "";
  const ids = selectedDeviceIds(selection);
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

export function installDeviceCard(input: Wiring): void {
  const first = wiring === null;
  wiring = input;
  if (!first) return;
  selectionStore.onChange((value) => follow(value));
  window.addEventListener("resize", () => {
    if (!isPhone()) unmount();
  });
}
