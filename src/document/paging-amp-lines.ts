import type { PlotAction, PlotDocument } from "./model.ts";
import { isWork } from "./device-status.ts";
import type { SystemHost } from "./systems/host.ts";
import { typicalOfDevice } from "./systems/host.ts";
import { ampProduct, ampZoneLineVs, ampZones, drawnChannels, isAmplifier } from "./systems/paging-zones.ts";
import { NQ_AMP_V18, NQ_AMP_V18_FOUR } from "./typical-gen/presets/av-nyquist-amp.ts";

const V18 = "lib-av-v18";
const TWO_LINE_ROW = "Nyquist Amplifier, 2 x 120 W at 70 V, 120 VAC";
const FOUR_LINE_ROW = "Nyquist Amplifier, 4 x 60 W at 25 V or 2 x 120 W Bridged, 120 VAC";

/** The outputs an amplifier's zones take on an NQ-A G2: two for a 70 V zone (bridged), one for a 25 V zone. Unknown is 70 V. */
export function outputsNeeded(host: SystemHost, amp: PlotDocument["devices"][number]): number {
  return ampZoneLineVs(host, amp).reduce((n: number, v) => n + (v === 25 ? 1 : 2), 0);
}

/**
 * The library's two-line V18 swapped for its four-output drawing (NQ_AMP_V18_FOUR) when an NQ-A G2 on it lists more
 * zones than it draws and they fit the amplifier's four outputs: 25 V zones one output each, 70 V zones a bridged pair
 * (Bogen NQ-A G2 install manual, steps 4 and 5). `closet amps` sizes 25 V zones this way (blind test 2, job 08 bug 1:
 * three and four zones on one NQ-A4060-G2, and the two-line V18 gave two of them no line). A V18 whose wiring or
 * notes were changed by hand stays as it is, and so does one whose zones would need more than four outputs: the check
 * says those zones get no line. Empty when nothing needs it.
 */
export function ampLineSteps(doc: PlotDocument): PlotAction[] {
  const host = doc as unknown as SystemHost;
  const out: PlotAction[] = [];
  for (const typical of doc.typicals) {
    if (typical.library?.id !== V18 || !typical.wiring) continue;
    // The library's own two lines only: same zone cables and the same amplifier part as V18 ships with.
    const zones = typical.wiring.cables.filter((cable) => cable.code.toUpperCase() === "U1").map((cable) => cable.id).join(",");
    const amp = typical.wiring.parts.find((part) => part.id === "AMP");
    if (zones !== "Z1,Z2" || !amp || amp.terminals.map((t) => t.name).join(",") !== NQ_AMP_V18.parts[0]!.terminals.map((t) => t.name).join(",")) continue;
    const amps = doc.devices.filter((device) => isWork(device) && isAmplifier(host, device) && typicalOfDevice(host, device)?.id === typical.id);
    const needs = amps.some((one) => ampProduct(one, host)?.unbridged === 4 && ampZones(one).length > drawnChannels(host, one) && outputsNeeded(host, one) <= 4);
    if (!needs) continue;
    out.push({ type: "setTypicalWiring", typicalId: typical.id, wiring: NQ_AMP_V18_FOUR });
    const notes = JSON.stringify(typical.notes) === JSON.stringify(NQ_AMP_V18.notes!.paragraphs) ? { notes: [...NQ_AMP_V18_FOUR.notes!.paragraphs] } : {};
    const parts = typical.parts.some((row) => row.description === TWO_LINE_ROW)
      ? { parts: typical.parts.map((row) => (row.description === TWO_LINE_ROW ? { ...row, description: FOUR_LINE_ROW } : row)) }
      : {};
    if (Object.keys(notes).length || Object.keys(parts).length) out.push({ type: "editTypical", typicalId: typical.id, patch: { ...notes, ...parts } });
  }
  return out;
}
