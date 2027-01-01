import { cableTypeIdFor } from "./cable-types.ts";
import type { CableSpec } from "./device-links.ts";
import { DOOR_AXIS_STATION, DOOR_AXIS_STRIKE } from "./typical-gen/presets/door-axis.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import type { Typical, TypicalPart } from "./typicals.ts";

/**
 * Doors on an AXIS A1210 that hangs over its own door (KAL-612 fixes 174, blind test set 11 job 01): A64 a reader,
 * contact and strike door; A65 the same with an AXIS A8207-VE Mk II door station released through an AXIS A9801. Parts
 * and part numbers are the Worcester NCC bid's (Addendum 1 p.10-11); wiring sources are on door-axis.ts.
 */

type Row = Omit<TypicalPart, "key">;
const row = (description: string, maker = "", partNumber = "", extra: Partial<TypicalPart> = {}): Row => ({ description, maker, partNumber, byOthers: false, ...extra });
const counted = (...items: [string, number][]): CableSpec => ({ kind: "list", items: items.map(([code, count]) => ({ cableTypeId: cableTypeIdFor(code), count })) });

function door(number: number, subtitle: string, rows: Row[], wiring: TypicalSpec, cable: CableSpec): Typical {
  const paragraphs = wiring.notes?.paragraphs ?? [];
  const [ingress, egress, fireAlarm] = paragraphs.map((p) => p.replace(/^[^:]+:\s*/, ""));
  const id = `lib-door-a${number}`;
  return {
    id,
    kind: "door",
    family: "A",
    number,
    title: "Layout and Wiring",
    subtitle,
    drawing: { kind: "generated", generator: "typical-gen", spec: null },
    parts: rows.map((one, index) => ({ key: index + 1, ...one })),
    operation: { ingress: ingress ?? "", egress: egress ?? "", fireAlarm: fireAlarm ?? "" },
    notes: ["Cable Label: xx-Floor Number, yy-Device Number.", ...paragraphs.slice(3)],
    defaultCable: cable,
    cableLabelRule: "CR-D-xx-yy",
    pinned: false,
    library: { id, version: 1 },
    wiring,
  };
}

// The NCC bid buys Resideo 950W contacts and leaves the strike to the vendor ("Electric strikes must be procured"): a
// recessed contact and a 12 VDC fail-secure strike, each named by kind for the job to pick.
const CONTACT = row("Door Contact, Recessed", "Resideo", "950W");
const READER = row("Card Reader, HID Signo 40, OSDP", "HID", "40KTKS-00-000000");
const STRIKE = row("Electric Strike, Fail Secure, 12 VDC");
const BOX = row("Junction Box", "", "", { byOthers: true });
// The order code first, as the bid lists it, then the model the drawing names, so the drawn-part check pairs them.
const STATION = row("Network Video Door Station, AXIS A8207-VE Mk II", "Axis", "02026-001 (A8207-VE Mk II)");
const RELAY = row("Security Relay, AXIS A9801", "Axis", "5801-141 (A9801)");

export const BUILTIN_A64 = door(64, "Card Reader Door on an AXIS A1210 at the Door, HID Signo Reader, Door Contact, Fail-Secure Electric Strike on the Controller, No REX", [
  CONTACT, READER, STRIKE, BOX,
], DOOR_AXIS_STRIKE, counted(["L1", 1], ["L3", 1], ["L4", 1]));

export const BUILTIN_A65 = door(65, "Card Reader Door on an AXIS A1210 at the Door, AXIS A8207-VE Mk II Video Door Station Released through an AXIS A9801 Security Relay into the Controller", [
  CONTACT, READER, STATION, STRIKE, RELAY, BOX,
], DOOR_AXIS_STATION, counted(["L1", 1], ["L3", 1], ["L4", 1], ["A1", 1], ["D1", 1], ["E2", 1], ["G4", 1]));

export const BUILTIN_AXIS_DOORS: readonly Typical[] = [BUILTIN_A64, BUILTIN_A65];
