import { deviceHome, type HomeHost } from "./closet-homes.ts";
import { closetSwitchByOthers, type NetworkHost } from "./closet-network.ts";
import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import type { Typical } from "./typicals.ts";

/**
 * A camera detail's home words follow who furnishes the switch its cameras run to (KAL-714, blind test 03).
 * Schneider's camera Typicals send the cable "To PoE Switch (By Others)": on his jobs the owner's IT ran the switch.
 * Once the closet's network gear is EDC's (the closet card's choice, or a recorder EDC buys, KAL-708), the BOM buys
 * the switch and the riser prints "SW (By EDC)", so the detail drops "(By Others)" too. Del Campo's Scope of Work puts
 * "a new cabinet ... for the switch, NVR and wiring" in Office 1, and EDC's BOM buys the Aruba JL684B.
 *
 * - Every Device on the Typical runs to an EDC closet: "To PoE Switch".
 * - Some do and some do not: "To PoE Switch (By Others in IDF 2)", naming the closets where it still is.
 * - A Device with no closet (a job with none) says nothing, so the words stay as drawn.
 */

const BY_OTHERS = /\s*\(by others\)\s*$/i;
const SWITCH_HOME = /\bswitch\b/i;

type Host = { readonly devices: readonly Device[] };

const kept = new WeakMap<Typical, { key: string; out: Typical }>();

/** The closet each work Device on the Typical runs to, or null when one has none. */
function homesOf(host: Host, typical: Typical): { id: string; name: string }[] | null {
  const on = host.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id && isWork(device));
  if (on.length === 0) return null;
  const out: { id: string; name: string }[] = [];
  for (const device of on) {
    const home = deviceHome(host as unknown as HomeHost, device);
    if (!home) return null;
    out.push({ id: home.closet.id, name: home.closet.name });
  }
  return out;
}

/** The Typical as its detail prints on this job: the same object when its switch is by others everywhere. */
export function withEdcSwitchHome(host: Host, typical: Typical): Typical {
  const wiring = typical.wiring;
  const switchHome = (home: string | null | undefined): home is string => !!home && SWITCH_HOME.test(home) && BY_OTHERS.test(home);
  if (!wiring?.cables.some((cable) => switchHome(cable.home))) return withOthersSwitchHome(host, typical);
  const homes = homesOf(host, typical);
  if (!homes) return typical;
  const others = [...new Map(homes.filter((home) => closetSwitchByOthers(host as unknown as NetworkHost, home.id)).map((home) => [home.id, home.name])).values()];
  if (others.length === new Set(homes.map((home) => home.id)).size) return typical;
  const key = others.join("|");
  const was = kept.get(typical);
  if (was?.key === key) return was.out;
  const words = (home: string): string => {
    const bare = home.replace(BY_OTHERS, "");
    return others.length === 0 ? bare : `${bare} (By Others in ${others.join(", ")})`;
  };
  const out: Typical = { ...typical, wiring: { ...wiring, cables: wiring.cables.map((cable) => (switchHome(cable.home) ? { ...cable, home: words(cable.home) } : cable)) } };
  kept.set(typical, { key, out });
  return out;
}

const keptOthers = new WeakMap<Typical, Typical>();
/** EDC's camera mount home, as camera-mounts.ts and the 550 Madison scenes word it, with nothing after it. */
const EDC_SWITCH_HOME = /^\s*To PoE (Network )?Switch\s*$/i;

/**
 * The other way round: EDC's mount details send the cable "To PoE Network Switch" (camera-mounts.ts toSwitch), which
 * names no one. When every Device on the Typical runs to a closet whose switch is the owner's, the words are Schneider's
 * own, "To PoE Switch (By Others)", in the detail and in the Cable Schedule's To column alike (Bellmawr, blind test 02: five multisensors moved from R1, "To PoE
 * Switch (By Others)", to R9 and lost the words while their closets' switches stayed the district's).
 */
export function withOthersSwitchHome(host: Host, typical: Typical): Typical {
  const wiring = typical.wiring;
  // Only a camera's own plain switch home: a radio's "PoE Switch Port (NetWay or Closet Switch)" already names its switch.
  const bare = (home: string | null | undefined): home is string => !!home && EDC_SWITCH_HOME.test(home);
  if (typical.kind !== "camera" || !wiring?.cables.some((cable) => bare(cable.home))) return typical;
  const homes = homesOf(host, typical);
  if (!homes || !homes.every((home) => closetSwitchByOthers(host as unknown as NetworkHost, home.id))) return typical;
  const was = keptOthers.get(typical);
  if (was) return was;
  const out: Typical = { ...typical, wiring: { ...wiring, cables: wiring.cables.map((cable) => (bare(cable.home) ? { ...cable, home: "To PoE Switch (By Others)" } : cable)) } };
  keptOthers.set(typical, out);
  return out;
}
