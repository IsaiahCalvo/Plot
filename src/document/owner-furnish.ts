import type { Device } from "./device.ts";
import { statusOf } from "./device-status.ts";
import { LOCK_HARDWARE_KINDS } from "./lock-others.ts";
import { keyNumbers } from "./typical-gen/parts.ts";
import type { Typical, TypicalPart } from "./typicals.ts";

/**
 * The owner furnishes the devices on the whole job (`plot job furnish <job> owner`). Some jobs are install only: Yonkers
 * Community School 35's spec (Section 28 00 00, 1.01 b) says the owner furnishes "cameras, card readers, controllers,
 * goosenecks, power supplies, door contacts, motion detectors and others", and the contractor furnishes "all wire,
 * conduit, supporting devices, boxes, connections, stub ups and rough in" and installs and terminates the owner's units
 * (blind test set 7, job 02, gap 6: the master station, door contacts, REX, door stations, lock supplies and batteries
 * were all bought, and each took a hand patch).
 *
 * One Device marked owner (`device status ... owner`) stays narrow, as before: the owner hands over that unit and the
 * accessories of its own maker, and the contractor buys the rest (Paramus gap 4: the camera's mounts; Clifton, hub job
 * 124 gap 3: another maker's lock or box; South River, hub job 116 gap 2: a new lock supply beside an owner's panel).
 * The job setting is the wider one: on an owner-furnished Device every Typical part is the owner's, except the boxes,
 * conduit and wire the contractor furnishes and the door hardware (`job locks` says whose that is), and an owner's
 * panel's lock supplies and batteries are the owner's too. The setting also makes each Device placed later owner
 * furnished. A job with no setting is unchanged.
 */

/** Kept as a hand value (recipe/kind/item/prop), so `override list` shows it and `override clear` takes it back. */
export const JOB_FURNISH_KEY = "job/devices/furnish/choice";

type OverrideHost = { readonly overrides?: Readonly<Record<string, unknown>> };

/** True when the job says the owner furnishes every device. */
export function jobOwnerFurnishes(host: OverrideHost): boolean {
  const saved = host.overrides?.[JOB_FURNISH_KEY] as { readonly value?: unknown } | string | undefined;
  return (typeof saved === "object" && saved !== null ? saved.value : saved) === "owner";
}

/**
 * The owner records the cameras (`plot job recorder <job> owner`): the recorder each closet gets for its cameras is the
 * owner's, drawn "(By Others)" and not bought, whatever camera is new. Plot buys the recorder for new cameras that are
 * not Verkada (wall-fields/rack-fill.ts `nvrOurs`), as EDC's own i-PRO and Hanwha jobs do; a job whose cameras record
 * on the owner's system had to hand each recorder over with `gear set ... --by others` (KAL-612 set 10 job 01: the
 * scope says the City records the cameras on its own system). A closet's own `gear set NVR-1 --by edc` still wins.
 */
export const JOB_RECORDER_KEY = "job/recorder/furnish/choice";

/** True when the job says the owner records the cameras. */
export function jobOwnerRecords(host: OverrideHost): boolean {
  const saved = host.overrides?.[JOB_RECORDER_KEY] as { readonly value?: unknown } | string | undefined;
  return (typeof saved === "object" && saved !== null ? saved.value : saved) === "owner";
}

/** Boxes, conduit, wire and rough-in: what the contractor furnishes on an install-only job (Yonkers spec 1.01 b.1). */
const INSTALL_ROW = /\b(junction|back|pull|gang|outlet|device|floor|wall|ceiling|surface|electrical)[\s-]?box(es)?\b|\b(single|double|two|1|2)[\s-]?gang\b|\bbox\b.*\b(conduit|stub)\b|\b(conduit|raceway|stub[\s-]?up|EMT|wire ?mold|wiremold|cable|wire|fastener|anchor|plywood|backboard|bushing|mud ring|plaster ring|faceplate|jack|patch cord)\b/i;
/** Door hardware rows: whose they are is the Typical's, or `job locks`'. */
const DOOR_HARDWARE_ROW = /\b(lock|strike|maglock|exit device|panic|crash bar|power transfer|transfer hinge|hinge|door operator|operator)\b/i;
/** Power the electrician brings, already printed by others ("Duplex Receptacle ... (by others)"). */
const POWER_ROW = /\b(receptacle|outlet, 120|duplex)\b/i;

/** The wiring part kind behind a Typical's key row, when the Typical is drawn from wiring. */
function rowKind(typical: Typical, row: TypicalPart): string | undefined {
  if (!typical.wiring) return undefined;
  const keys = keyNumbers(typical.wiring);
  return typical.wiring.parts.find((part) => keys.get(part.id) === row.key)?.kind;
}

/** A box, conduit or wire row: the contractor's on an install-only job, bought even when the library prints it by others. */
export function installRow(typical: Typical, row: TypicalPart): boolean {
  const kind = rowKind(typical, row);
  if (kind === "junctionBox" || kind === "telecomOutlet") return true;
  if (kind && kind !== "other" && kind !== "mountKit") return false;
  return INSTALL_ROW.test(`${row.description} ${row.partNumber}`) && !DOOR_HARDWARE_ROW.test(row.description);
}

/**
 * A surge protector on a Device's cable: the installer's, as the cable and its box are, never part of what the owner hands
 * over. DLMS bid 8589-M6 p.1 (blind test set 11 job 04, bug B5): "Cameras, mounts, and illuminators will be provided by
 * the WPS. All other materials will be provided by the Vendor", yet the Ditek DTK-MRJPOES printed owner furnished.
 * Yonkers School 35 (set 7 job 02, spec 1.01 b): the owner furnishes the devices and controllers, the contractor the rest.
 */
function surgeRow(typical: Typical, row: TypicalPart): boolean {
  return rowKind(typical, row) === "surgeProtector" || /\bsurge\b/i.test(`${row.description} ${row.partNumber}`);
}

/** A door hardware row (lock, strike, maglock, exit device, power transfer, operator): left as the Typical has it. */
function doorHardwareRow(typical: Typical, row: TypicalPart): boolean {
  const kind = rowKind(typical, row);
  if (kind) return LOCK_HARDWARE_KINDS.has(kind) || kind === "doorOperator";
  return DOOR_HARDWARE_ROW.test(row.description);
}

/**
 * On a job the owner furnishes, a part the owner hands over with this owner-furnished Device: listed, not bought.
 * Boxes, conduit, wire, door hardware and the electrician's power are not the owner's.
 */
export function ownerHoldsPart(host: OverrideHost, typical: Typical, row: TypicalPart, device: Device): boolean {
  if (!jobOwnerFurnishes(host) || statusOf(device) !== "owner") return false;
  if (row.existing || installRow(typical, row) || doorHardwareRow(typical, row) || POWER_ROW.test(row.description) || surgeRow(typical, row)) return false;
  return true;
}

/**
 * The box row the contractor furnishes on an install-only job, though the library prints it by others (Schneider's
 * typicals leave the box to the electrician; on Yonkers the contractor is that electrician, spec 1.01 b.1). The tester
 * flipped five Typicals' junction boxes back by hand (job 02 commands, `typical edit --patch ... byOthers false`).
 */
export function contractorBox<T extends TypicalPart>(host: OverrideHost, typical: Typical, row: T, users: readonly Device[]): T {
  if (!row.byOthers || row.existing || !jobOwnerFurnishes(host) || !installRow(typical, row)) return row;
  if (!users.some((device) => statusOf(device) === "owner")) return row;
  return { ...row, byOthers: false, description: row.description.replace(/\s*\(by others\)\s*$/i, "").trim() };
}

type DeviceHost = OverrideHost & { readonly devices: readonly Device[] };

/** After a Device is placed on a job the owner furnishes, the new Devices come in owner furnished. */
export function withOwnerFurnishedDrops<D extends DeviceHost>(before: DeviceHost, after: D): D {
  if (!jobOwnerFurnishes(after) || after.devices === before.devices) return after;
  const had = new Set(before.devices.map((device) => device.id));
  let changed = false;
  const devices = after.devices.map((device) => {
    if (had.has(device.id) || statusOf(device) !== "new") return device;
    changed = true;
    return { ...device, status: "owner" as const };
  });
  return changed ? { ...after, devices } : after;
}
