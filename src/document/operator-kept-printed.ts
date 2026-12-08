import { deviceField, type Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { doorPartRole, keptParts } from "./door-kept.ts";
import type { Typical } from "./typicals.ts";

/**
 * A door Typical's operator row as its detail prints, when some of its doors keep their automatic operator
 * (`device status <job> <door> new --keep operator`). The detail is one drawing for every door on the Typical, so its
 * key line names the doors whose operator stays: "LCN, ..., 4642 (existing at C101, R147-INT and A126-INT)", or
 * "(existing)" when every door keeps it. Blind test set 10 job 02 round 3 gap 3: A2 and A3 keyed the LCN 4642 as a part
 * on every door, though G001's Door Hardware Schedule keeps the operators at Romig R147 and West C101 and A126 and the
 * Bill of Materials bought only Begich 101-A's two (KAL-612 fix 170).
 */

type OperatorHost = { readonly typicals: readonly Typical[]; readonly devices: readonly Device[] };

/** Past this many doors the key line gives a count, so it stays one or two lines. */
const MOST_NAMED = 4;

const cache = new WeakMap<readonly Device[], Map<Typical, Typical>>();

/** Each door on this Typical the job works on: its opening name (else its tag) and whether it keeps its operator. */
function doorsOf(host: OperatorHost, typical: Typical): Map<string, boolean> {
  const doors = new Map<string, boolean>();
  for (const device of host.devices) {
    if (device.typical?.kind !== "ref" || device.typical.typicalId !== typical.id || !isWork(device)) continue;
    const name = deviceField(device, "door").trim() || device.name.trim();
    if (!name) continue;
    doors.set(name, (doors.get(name) ?? false) || keptParts(device).has("operator"));
  }
  return doors;
}

/** "A, B and C". */
function listed(names: readonly string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0]!;
}

function marked(host: OperatorHost, typical: Typical): Typical {
  const rows = typical.kind === "door" ? typical.parts.filter((part) => doorPartRole(part) === "operator" && !part.existing && !part.byOthers) : [];
  if (rows.length === 0) return typical;
  const doors = doorsOf(host, typical);
  const kept = [...doors].filter(([, keeps]) => keeps).map(([name]) => name).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (kept.length === 0) return typical;
  const words = kept.length === doors.size ? " (existing)" : kept.length > MOST_NAMED ? ` (existing at ${kept.length} doors)` : ` (existing at ${listed(kept)})`;
  // The words go after the part number, so the key line ends "..., 4642 (existing at ...)", as "or as scheduled" does.
  const mark = (part: Typical["parts"][number]) => (part.partNumber.trim() ? { ...part, partNumber: `${part.partNumber.trim()}${words}` } : { ...part, description: `${part.description.trim()}${words}` });
  return { ...typical, parts: typical.parts.map((part) => (rows.includes(part) ? mark(part) : part)) };
}

/** The Typical as its detail prints it: an operator row some of its doors keep names those doors. */
export function withKeptOperator(host: OperatorHost, typical: Typical): Typical {
  let seen = cache.get(host.devices);
  if (!seen) cache.set(host.devices, (seen = new Map()));
  const had = seen.get(typical);
  if (had) return had;
  const out = marked(host, typical);
  seen.set(typical, out);
  return out;
}
