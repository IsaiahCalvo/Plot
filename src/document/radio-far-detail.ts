import { farEndRadio } from "./closet-homes.ts";
import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { FAR_RADIO_TO } from "./radio-words.ts";
import type { Typical } from "./typicals.ts";

/**
 * M15's home words at the far radio of a link (Perth Amboy, hub job 151). M15 runs the radio's cable "To PoE Switch
 * Port (NetWay or Closet Switch)". The far radio of a pair has no switch port: it is powered from its own PoE adapter
 * beside it, and its cable row says "PoE Adapter at the Radio" (set-schedules/cable.ts). One detail serves every radio
 * on the Typical, as one door detail serves every door (lock-scheduled.ts), so:
 *
 * - every radio on it is a far end: the home says "To PoE Adapter at the Radio";
 * - both ends use it: the home names the switch port, then the far radio's adapter.
 *
 * Note 2's adapter "beside the switch it uplinks to" says where the far radio's adapter goes too. Note 3's cable "from
 * the switch port to the radio" follows the home the same way: the radio's own adapter when every radio on it is a far
 * end, both when both ends use it (bughunt Nov 17). Only a home that names a PoE switch port changes, so M8 and M9 (the
 * adapter drawn in the IDF) and every other Typical stand.
 */

const SWITCH_PORT_HOME = /^To PoE Switch Port\b/;
const ADAPTER_NOTE = "set the adapter beside the switch it uplinks to";
const FAR_NOTE = " At the far radio of a link, set its adapter beside the radio, on a 120 VAC outlet: its data rides the link.";
const SWITCH_RUN = "from the switch port to the radio";
const FAR_RUN = "from the radio's PoE adapter to the radio";
const BOTH_RUN = `${SWITCH_RUN} (at the far radio of a link, ${FAR_RUN})`;

type Host = { readonly devices: readonly Device[] };

const kept = new WeakMap<Typical, { key: string; out: Typical }>();

/** The Typical as its detail prints on this job: the same object when no far radio is on it. */
export function withFarRadioHome(host: Host, typical: Typical): Typical {
  const wiring = typical.wiring;
  if (!wiring?.cables.some((cable) => cable.home && SWITCH_PORT_HOME.test(cable.home))) return typical;
  const on = host.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id && isWork(device));
  const far = on.filter((device) => farEndRadio(host as unknown as Parameters<typeof farEndRadio>[0], device));
  if (far.length === 0) return typical;
  const all = far.length === on.length;
  const key = all ? "all" : "some";
  const was = kept.get(typical);
  if (was?.key === key) return was.out;
  const home = (words: string): string => (all ? `To ${FAR_RADIO_TO}` : `${words}; Far Radio: To ${FAR_RADIO_TO}`);
  const run = (words: string): string => (words.includes(SWITCH_RUN) && !words.includes(FAR_RUN) ? words.replace(SWITCH_RUN, all ? FAR_RUN : BOTH_RUN) : words);
  const note = (words: string): string => run(words.includes(ADAPTER_NOTE) && !words.includes(FAR_NOTE.trim()) ? `${words}${FAR_NOTE}` : words);
  const out: Typical = {
    ...typical,
    notes: typical.notes.map(note),
    wiring: {
      ...wiring,
      cables: wiring.cables.map((cable) => (cable.home && SWITCH_PORT_HOME.test(cable.home) ? { ...cable, home: home(cable.home) } : cable)),
      ...(wiring.notes ? { notes: { ...wiring.notes, paragraphs: wiring.notes.paragraphs.map(note) } } : {}),
    },
  };
  kept.set(typical, { key, out });
  return out;
}
