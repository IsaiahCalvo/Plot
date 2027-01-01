import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { homeClosetOf } from "./links/closets.ts";
import type { Typical } from "./typicals.ts";

/**
 * A Typical whose cable runs "to Patch Panel in IDF" (the intercom master's K Typical, an outlet copied into another
 * kind) as its detail prints: the IDF becomes the closet its Devices land in. Blind test set 10 job 02 round 3 bug 5:
 * the master station's CAT 6 ended at "Patch Panel in IDF" on K02, though each school's master lands in its own main
 * closet (Begich Comm 203, Romig Comm 151, West Comm C161) and the job has no IDF (KAL-612 fix 170). Network Typicals
 * keep their own rule (typical-job-words.ts withClosetName). A job with an IDF, or Devices with no closet, keeps the words.
 */

type ClosetHost = { readonly typicals?: readonly Typical[]; readonly devices: readonly Device[]; readonly closets?: readonly { readonly name: string }[] };

const IDF_WORDS = /\b(in|in the|to) IDF\b/g;
/** Past this many closets the words say "Telecom Room", as the network rule does for a job of several closets. */
const MOST_NAMED = 3;

const cache = new WeakMap<readonly Device[], Map<Typical, Typical>>();

/** "A, B or C". */
function either(names: readonly string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}` : names[0]!;
}

/** The closets the Typical's Devices land in, by name, in the order the job lists its Devices. */
function landedClosets(host: ClosetHost, typical: Typical): string[] {
  const names = new Set<string>();
  for (const device of host.devices) {
    if (device.typical?.kind !== "ref" || device.typical.typicalId !== typical.id || !isWork(device)) continue;
    const name = homeClosetOf(host as never, device)?.closet.name.trim();
    if (name) names.add(name);
  }
  return [...names];
}

function renamed(host: ClosetHost, typical: Typical): Typical {
  if (typical.kind === "network" || typical.library?.id.startsWith("lib-net-")) return typical;
  const closets = host.closets ?? [];
  if (closets.length === 0 || closets.some((closet) => /\bIDF\b/i.test(closet.name))) return typical;
  const { notes, wiring } = typical;
  const before = JSON.stringify({ notes, wiring });
  if (!before.match(IDF_WORDS)) return typical;
  const landed = landedClosets(host, typical);
  if (landed.length === 0) return typical;
  const name = landed.length > MOST_NAMED ? "Telecom Room" : either(landed);
  // "in the IDF" reads "in Comm 203": a room's own name takes no "the".
  const after = before.replace(IDF_WORDS, (_whole, lead: string) => `${lead === "in the" && landed.length <= MOST_NAMED ? "in" : lead} ${JSON.stringify(name).slice(1, -1)}`);
  return { ...typical, ...(JSON.parse(after) as Pick<Typical, "notes" | "wiring">) };
}

/** The Typical as its detail prints it: "in IDF" names the closet its Devices land in. */
export function withLandedCloset(host: ClosetHost, typical: Typical): Typical {
  let seen = cache.get(host.devices);
  if (!seen) cache.set(host.devices, (seen = new Map()));
  const had = seen.get(typical);
  if (had) return had;
  const out = renamed(host, typical);
  seen.set(typical, out);
  return out;
}
