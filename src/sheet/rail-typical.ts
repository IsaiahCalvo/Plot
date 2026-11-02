import type { PlotDocument } from "../document/model.ts";
import type { Device } from "../document/device.ts";
import { compareTypicals, typicalCode, TYPICAL_KIND_INFO, type Typical, type TypicalKind } from "../document/typicals.ts";
import { libraryIdOf } from "../document/typicals-library.ts";
import { currentLibrary, loadLibrary } from "./typicals-library-client.ts";
import { isPanelDevice } from "../document/panel-layout/doors.ts";
import { typicalWiring } from "../document/typical-gen-input.ts";

/**
 * The rail's Typical list (bughunt 21 follow-up, 2026-10-07): the job's
 * Typicals, then the EDC library's Typicals for this kind of Device that the
 * job does not have yet, in their own group. Picking one copies it into the
 * job and sets it, one undo step. A pick of several Devices of one kind gets
 * the same list; values they do not share read "Mixed".
 */

/** The value a library choice carries: "lib:" plus its library id. */
export const LIBRARY_VALUE = "lib:";

/** Which Typicals fit a Device Category, when nothing on the job says yet. */
const CATEGORY_KINDS: Readonly<Record<string, readonly TypicalKind[]>> = {
  doors: ["door"],
  cameras: ["camera"],
  intercoms: ["intercom"],
  paging: ["av"],
  data: ["network"],
  waps: ["network"],
  switches: ["network"],
  lens: ["lens"],
  "lens-ip": ["lens"],
  clocks: ["clock"],
  "clocks-ip": ["clock"],
  intrusion: ["alarm"],
  "intrusion-ip": ["alarm"],
  buttons: ["misc"],
  motions: ["misc"],
};

function typicalOf(document: PlotDocument, id: string | null | undefined): Typical | undefined {
  if (!id) return undefined;
  return document.typicals.find((item) => item.id === id) ?? currentLibrary().typicals.find((item) => libraryIdOf(item) === id);
}

/** The Typical kinds that fit these Devices: their Category's, their Block's default's, and the ones set on them. */
export function typicalKindsOf(document: PlotDocument, devices: readonly Device[]): Set<TypicalKind> {
  const kinds = new Set<TypicalKind>();
  for (const device of devices) {
    const block = document.stencil.blocks.find((item) => item.id === device.blockId);
    for (const kind of CATEGORY_KINDS[block?.categoryId ?? ""] ?? []) kinds.add(kind);
    const fallback = typicalOf(document, block?.defaultTypicalId);
    if (fallback) kinds.add(fallback.kind);
    if (device.typical?.kind === "ref") {
      const own = typicalOf(document, device.typical.typicalId);
      if (own) kinds.add(own.kind);
    }
  }
  return kinds;
}

/** A door Typical an intercom runs: A9's entrance, D2's gate. Its wiring holds the intercom as a part. */
export function intercomDoorTypical(typical: Typical): boolean {
  return typical.kind === "door" && (typicalWiring(typical)?.parts.some((part) => part.kind === "intercom") ?? false);
}

/** Every picked Device is an intercom, so the door Typicals an intercom runs fit it too. */
export function allIntercoms(document: PlotDocument, devices: readonly Device[]): boolean {
  return devices.length > 0 && devices.every((device) => document.stencil.blocks.find((item) => item.id === device.blockId)?.categoryId === "intercoms");
}

/**
 * Library Typicals of these kinds the job does not hold yet (by library id or
 * by code). For intercoms, also the door Typicals an intercom runs (A9, D2).
 */
export function libraryChoices(document: PlotDocument, kinds: ReadonlySet<TypicalKind>, intercoms = false): Typical[] {
  // His saved library joins the built-in one once loaded; the next repaint shows it.
  void loadLibrary();
  const ids = new Set(document.typicals.map(libraryIdOf));
  const codes = new Set(document.typicals.map(typicalCode));
  return currentLibrary()
    .typicals.filter((item) => (kinds.has(item.kind) || (intercoms && intercomDoorTypical(item))) && !ids.has(libraryIdOf(item)) && !codes.has(typicalCode(item)))
    .sort(compareTypicals);
}

export function typicalLabel(typical: Typical): string {
  return `${typicalCode(typical)}  ${TYPICAL_KIND_INFO[typical.kind].label}${typical.subtitle ? `, ${typical.subtitle}` : ""}`;
}

/** The library Typical a "lib:" value names, if it is still in the library. */
export function libraryTypicalFor(value: string): Typical | undefined {
  if (!value.startsWith(LIBRARY_VALUE)) return undefined;
  const id = value.slice(LIBRARY_VALUE.length);
  return currentLibrary().typicals.find((item) => libraryIdOf(item) === id);
}

/**
 * Several picked Devices that share one Category (and are not access
 * panels, whose build comes from their boards): the Devices, or null.
 */
export function oneKindPick(document: PlotDocument, ids: readonly string[]): Device[] | null {
  const devices = document.devices.filter((item) => ids.includes(item.id));
  if (devices.length < 2 || devices.length !== ids.length) return null;
  const categories = new Set(devices.map((device) => document.stencil.blocks.find((block) => block.id === device.blockId)?.categoryId ?? ""));
  if (categories.size !== 1 || categories.has("")) return null;
  if (devices.some((device) => isPanelDevice(document.stencil, device))) return null;
  return devices;
}
