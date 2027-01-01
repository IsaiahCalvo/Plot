import { cableTypeByCode, cableTypeIdFor, findCableType, type CableType } from "./cable-types.ts";
import { deviceField } from "./device.ts";
import type { PlotAction, PlotDocument } from "./model.ts";
import { loadedFeetOf, longestOf } from "./set-schedules/paging.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";
import type { SystemHost } from "./systems/host.ts";
import { cableCodesOf, gaugeOf, typicalOfDevice } from "./systems/host.ts";
import { isWork } from "./device-status.ts";
import { maxRunFt } from "./systems/paging-products.ts";
import { pagingZones } from "./systems/paging-zones.ts";

/**
 * The speaker wire a zone steps up to when its line fails Bogen's loss chart at the taps chosen: 18/2 (U1), then 16/2
 * (U1H), then 14/2 (U1L), the lightest that carries the line's loaded feet. EDC runs OWNCS's 25 V zones on 16/2 (Nyquist
 * PA Rev G, p.6, cable P1 = 16/2 on every zone, its loss worked on each tree), and the ClickUp rebuilds moved the zones
 * the chart failed to 16/2 (Saddle River 14 zones 3 and 6, Kent Place, Berkeley Heights 139). The loss figures are
 * Bogen's wire loss chart (paging-products.ts BOGEN_LOSS_FEET); its 14 AWG row is from Biamp's table. A zone too long
 * even on 14/2 keeps its wire, and the check says to split it.
 */
const STEPS: readonly { readonly gauge: number; readonly code: string }[] = [{ gauge: 16, code: "U1H" }, { gauge: 14, code: "U1L" }];
const SPEAKER_LINE = /^U1[HL]?$/;

/** The 14/2 speaker line, added to a job the first time a zone needs it. */
export const HEAVY_SPEAKER_LINE: Omit<CableType, "id"> = {
  code: "U1L", description: "14AWG – 2C", application: "Speaker Line, 25 V / 70 V, Longest Run", installation: "Plenum, Indoor", maker: "", partNumber: "",
};

/** The actions that put each failing zone's speakers on the wire its line needs. Empty when every zone passes. */
export function speakerWireSteps(doc: PlotDocument): PlotAction[] {
  if (!doc.devices.some((device) => deviceField(device, "zone").trim())) return [];
  const host = doc as unknown as SystemHost & SetScheduleHost;
  const out: PlotAction[] = [];
  let added = cableTypeByCode(doc.cableTypes, HEAVY_SPEAKER_LINE.code) !== undefined;
  for (const z of pagingZones(host)) {
    // One zone, one wire: a speaker added to a zone already stepped up to 16/2 takes 16/2, not its Typical's 18/2. The
    // zone's line ran two sizes and the BOM bought both (blind test 2, job 08 bug 2).
    const heaviest = heaviestLine(host, z);
    if (heaviest) {
      const before = out.length;
      for (const speaker of z.speakers) {
        if (speaker.ip || speaker.station || !isWork(speaker.device)) continue;
        const text = cableTextWith(doc, speaker.device, heaviest);
        if (text) out.push({ type: "setDeviceLinkText", deviceId: speaker.device.id, field: "cable", text });
      }
      if (out.length > before) continue;
    }
    if (!SPEAKER_LINE.test(z.code) || z.watts <= 0 || !z.amp) continue;
    const volts = z.lineVs.length === 1 && z.lineVs[0] === 25 ? 25 : 70;
    const feet = loadedFeetOf(host, z) ?? longestOf(host, z);
    const limit = maxRunFt(z.watts, z.gauge, volts);
    if (feet === null || limit === null || feet <= limit) continue;
    const step = STEPS.find((one) => one.gauge < z.gauge && feet <= (maxRunFt(z.watts, one.gauge, volts) ?? 0));
    if (!step) continue;
    if (step.code === HEAVY_SPEAKER_LINE.code && !added) {
      out.push({ type: "addCableType", cableType: { ...HEAVY_SPEAKER_LINE, id: cableTypeIdFor(HEAVY_SPEAKER_LINE.code) } });
      added = true;
    }
    for (const speaker of z.speakers) {
      if (speaker.ip || speaker.station) continue;
      const text = cableTextWith(doc, speaker.device, step.code);
      if (text) out.push({ type: "setDeviceLinkText", deviceId: speaker.device.id, field: "cable", text });
    }
  }
  return out;
}

/** The heaviest speaker line any new speaker of the zone runs ("U1H"), when the zone's new speakers run more than one size. */
function heaviestLine(host: SystemHost, z: ReturnType<typeof pagingZones>[number]): string | null {
  const codes = new Set(z.speakers.filter((s) => !s.ip && !s.station && isWork(s.device)).flatMap((s) => cableCodesOf(host, s.device)).filter((code) => SPEAKER_LINE.test(code)));
  if (codes.size < 2) return null;
  return [...codes].sort((a, b) => (gaugeOf(host, a) ?? 18) - (gaugeOf(host, b) ?? 18))[0]!;
}

/** The Device's cable list with each speaker line swapped for `code` ("A1,(2)U1" to "A1,(2)U1H"), or null if none is lighter. */
function cableTextWith(doc: PlotDocument, device: PlotDocument["devices"][number], code: string): string | null {
  const host = doc as unknown as SystemHost;
  const spec = device.cable ?? typicalOfDevice(host, device)?.defaultCable ?? null;
  if (!spec || spec.kind !== "list") return null;
  const want = gaugeOf(host, code) ?? 0;
  let swapped = false;
  const items = spec.items.map((item) => {
    const have = findCableType(doc.cableTypes, item.cableTypeId)?.code ?? "";
    if (!SPEAKER_LINE.test(have)) return { code: have, count: item.count };
    const lighter = (gaugeOf(host, have) ?? 18) > want || !cableTypeByCode(doc.cableTypes, have);
    if (lighter && have !== code) swapped = true;
    return { code: lighter ? code : have, count: item.count };
  });
  if (!swapped || items.some((item) => !item.code)) return null;
  return items.map((item) => (item.count > 1 ? `(${item.count})${item.code}` : item.code)).join(",");
}
