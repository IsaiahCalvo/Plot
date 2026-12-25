import { deviceField, findBlock, type Device } from "./device.ts";
import { typicalSlotText } from "./device-links.ts";
import { DEVICE_STATUSES, STATUS_WORDS, statusOf } from "./device-status.ts";
import { floorLabel } from "./floor-label.ts";
import { homeClosetOf, type HomeClosetDoc } from "./links/closets.ts";
import type { PlotDocument } from "./model.ts";

/**
 * The Device facts Quick Select filters on (QSELECT's Properties list, Plot's words): what a contractor
 * sorts a plan by. Each fact is the text the desk shows; "" is empty. Closet is the home closet Plot
 * works out (its own choice, the floor rule, else the nearest), so "Closet is empty" finds the Devices
 * with no home run.
 */

export const DEVICE_PROPS = ["status", "category", "typical", "closet", "floor", "location", "mountHeight"] as const;
export type DeviceProp = (typeof DEVICE_PROPS)[number];
export type DeviceFacts = { readonly [Key in DeviceProp]: string };

export const DEVICE_PROP_LABEL: { readonly [Key in DeviceProp]: string } = {
  status: "Status", category: "Category", typical: "Typical", closet: "Closet (home run)", floor: "Floor", location: "Location", mountHeight: "Mount height",
};

/** Status and Floor are never empty, so they take no "Is empty". */
export const ALWAYS_SET: ReadonlySet<DeviceProp> = new Set(["status", "floor"]);

export type DeviceFilterOp = "eq" | "ne" | "empty" | "filled";

export type DeviceFilterDoc = Pick<PlotDocument, "stencil" | "typicals"> & HomeClosetDoc;

export function deviceFacts(doc: DeviceFilterDoc, device: Device): DeviceFacts {
  const block = findBlock(doc.stencil, device.blockId);
  const category = block?.categoryId ? doc.stencil.categories.find((c) => c.id === block.categoryId)?.name ?? "" : "";
  return {
    status: STATUS_WORDS[statusOf(device)],
    category,
    typical: typicalSlotText(device.typical, doc.typicals),
    closet: homeClosetOf(doc, device)?.closet.name ?? "",
    floor: floorLabel(device.buildingFloor),
    location: deviceField(device, "location").trim(),
    mountHeight: deviceField(device, "mountHeight").trim(),
  };
}

/** The values the job holds for one fact, in the order a list should show them. */
export function factValues(facts: readonly DeviceFacts[], prop: DeviceProp): string[] {
  const values = [...new Set(facts.map((f) => f[prop]).filter((v) => v !== ""))];
  if (prop === "status") {
    const order = DEVICE_STATUSES.map((s) => STATUS_WORDS[s]);
    return values.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  }
  return values.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
}

/** Not equal to matches an empty fact too: "Category is not Cameras" keeps the Devices with no Category. */
export function factMatches(have: string, op: DeviceFilterOp, want: string): boolean {
  if (op === "empty") return have === "";
  if (op === "filled") return have !== "";
  return op === "eq" ? have === want : have !== want;
}

/** The Devices whose fact passes the filter. */
export function filterDevices(doc: DeviceFilterDoc, devices: readonly Device[], prop: DeviceProp, op: DeviceFilterOp, want = ""): Device[] {
  return devices.filter((device) => factMatches(deviceFacts(doc, device)[prop], op, want));
}
