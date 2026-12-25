import { deviceField, type Device } from "./device.ts";
import { keyNumbers } from "./typical-gen/parts.ts";
import type { Typical } from "./typicals.ts";

/**
 * A door's own lock, typed as its Lock Model (`device set --lockModel`), where Plot shows that door alone.
 * Haledon Municipal (hub job 98 gap 2) bought HES 9500, HES 7000 and MLRK1 kits on doors of one strike Typical,
 * but the drawn door kept the Typical's strike. The shared detail stays one drawing for every door on the
 * Typical; its lock key line says "or as scheduled" once a door on it takes another lock, and the per-door
 * places (the Door Schedule and I01's Block List) name the typed lock.
 */

const LOCK_KINDS: ReadonlySet<string> = new Set(["lock", "strike", "maglock", "exitDevice"]);

/** A door Typical's lock row, as bom.ts `lockPart` reads it (kept here so the detail pages need not load the BOM). */
function lockPart(typical: Typical): Typical["parts"][number] | undefined {
  if (typical.kind !== "door" || !typical.wiring) return undefined;
  const keys = keyNumbers(typical.wiring);
  const lock = typical.wiring.parts.find((part) => LOCK_KINDS.has(part.kind) && keys.has(part.id));
  return lock ? typical.parts.find((part) => part.key === keys.get(lock.id)) : undefined;
}

/** The lock a door names apart from its Typical's, or "" when it follows its Typical. */
export function scheduledLock(device: Device, typical: Typical | null | undefined): string {
  const typed = deviceField(device, "lockModel").trim();
  if (!typed) return "";
  const row = typical ? lockPart(typical) : undefined;
  if (!row) return typed;
  const own = [`${row.maker} ${row.partNumber}`, row.partNumber].map((words) => words.trim().toLowerCase()).filter(Boolean);
  return own.includes(typed.toLowerCase()) ? "" : typed;
}

/** The first typed lock among a door's members (its reader carries it), or "". */
export function doorScheduledLock(members: readonly Device[], typical: Typical | null | undefined): string {
  for (const member of members) {
    const typed = scheduledLock(member, typical);
    if (typed) return typed;
  }
  return "";
}

type LockHost = { readonly typicals: readonly Typical[]; readonly devices: readonly Device[] };

const SCHEDULED = " or as scheduled";
const copies = new WeakMap<Typical, Typical>();

/** Typicals one of whose Devices takes another lock than the Typical's own. */
const scheduledSets = new WeakMap<readonly Device[], { typicals: readonly Typical[]; ids: Set<string> }>();

function typicalsWithScheduledLocks(host: LockHost): Set<string> {
  const seen = scheduledSets.get(host.devices);
  if (seen && seen.typicals === host.typicals) return seen.ids;
  const ids = findScheduledLocks(host);
  scheduledSets.set(host.devices, { typicals: host.typicals, ids });
  return ids;
}

function findScheduledLocks(host: LockHost): Set<string> {
  const byId = new Map(host.typicals.map((typical) => [typical.id, typical]));
  const out = new Set<string>();
  for (const device of host.devices) {
    if (device.typical?.kind !== "ref") continue;
    const typical = byId.get(device.typical.typicalId);
    if (typical && !out.has(typical.id) && scheduledLock(device, typical)) out.add(typical.id);
  }
  return out;
}

/** The Typical as its detail prints it: its lock key line ends "or as scheduled" when its doors take other locks. */
export function withScheduledLock(host: LockHost, typical: Typical): Typical {
  const row = lockPart(typical);
  if (!row || !typicalsWithScheduledLocks(host).has(typical.id)) return typical;
  const had = copies.get(typical);
  if (had) return had;
  // The key line reads maker, words, part number: the words go last so the line ends "..., 1006CLB or as scheduled".
  const marked = row.partNumber.trim() ? { ...row, partNumber: `${row.partNumber.trim()}${SCHEDULED}` } : { ...row, description: row.description.trim().replace(/(\s*\(by others\))?$/i, `${SCHEDULED}$1`) };
  const out = { ...typical, parts: typical.parts.map((part) => (part === row ? marked : part)) };
  copies.set(typical, out);
  return out;
}
