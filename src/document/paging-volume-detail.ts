import type { Device, Stencil } from "./device.ts";
import { isWork } from "./device-status.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import type { Typical } from "./typicals.ts";
import { deviceTypical } from "./view-cone-resolve.ts";
import { isVolumeControl, pagingZones } from "./systems/paging-zones.ts";
import { lineVOf } from "./paging-speaker-detail.ts";

/**
 * A volume control's detail (V9) as this job prints it (KAL-612 fixes 139, blind test 8 job 01, Fox Lane HS):
 *
 * - Its sample speaker names the Typical the job's speakers after the volume controls use. The library labels it
 *   "Ceiling Speaker (Type V1)", the library's own speaker detail. After `typical renumber` the volume control itself
 *   became V1, so the label named the volume control; Fox Lane's speakers were V2 (round) and V4 (2x2).
 * - On a zone that runs at 25 V, the input lead reads 25V, not 70V. Bogen sells the AT10A and AT35A for 25 V or
 *   70 V speaker lines on the same leads ("Attenuators for 25V/70V Speaker Line", AT10A/AT35A installation sheet
 *   54-2126-01A: the red hot lead takes the cable from the amp or zone output, black COM, green out to the speakers).
 *   The detail read "70V RED" beside "25 V Zone Output". This overrules fixes 133's call to keep "70V RED".
 *
 * Only the printed detail changes; the job's Typical stays as it is.
 */

type Host = { readonly devices: readonly Device[]; readonly typicals?: readonly Typical[]; readonly stencil?: Stencil };

/** "Ceiling Speaker" or "Ceiling Speaker (Type V1)": the library's sample speaker label. */
const SAMPLE_LABEL = /^(Ceiling Speaker)(?: \((?:Type|Typical) [A-Z]{1,3}\d{1,3}(?: or [A-Z]{1,3}\d{1,3})?\))?$/;

const codeOf = (typical: Typical): string => `${typical.family}${typical.number}`;
const byCode = (a: string, b: string): number => a.localeCompare(b, undefined, { numeric: true });

/**
 * The Typicals the speakers on these volume controls' zones use, most used first: up to two are named
 * ("Type V2 or V4"); with more, the one most of them use.
 */
export function volumeSpeakerCodes(host: Host, controls: readonly Device[]): string[] {
  if (!host.stencil || !host.typicals) return [];
  const ids = new Set(controls.map((device) => device.id));
  const counts = new Map<string, number>();
  for (const zone of pagingZones(host as never)) {
    if (!zone.speakers.some((one) => one.attenuator && ids.has(one.device.id))) continue;
    for (const one of zone.speakers) {
      if (one.attenuator || one.onLine || !isWork(one.device)) continue;
      const typical = deviceTypical(host as never, one.device);
      if (typical) counts.set(codeOf(typical), (counts.get(codeOf(typical)) ?? 0) + 1);
    }
  }
  const codes = [...counts].sort((a, b) => b[1] - a[1] || byCode(a[0], b[0])).map(([code]) => code);
  return codes.length <= 2 ? [...codes].sort(byCode) : codes.slice(0, 1);
}

const memo = new WeakMap<Typical, { key: string; out: Typical }>();

/** The Typical as its detail prints on this job: the same object when nothing changes. */
export function withVolumeControlJob(host: Host, typical: Typical): Typical {
  if (typical.kind !== "av" || !host.stencil || !host.typicals) return typical;
  const devices = host.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id && isWork(device));
  if (devices.length === 0 || !devices.every((device) => isVolumeControl(host as never, device))) return typical;
  const wiring = typicalWiring(typical);
  if (!wiring) return typical;
  const codes = volumeSpeakerCodes(host, devices);
  const label = codes.length ? `Ceiling Speaker (Type ${codes.join(" or ")})` : "Ceiling Speaker";
  const at25 = devices.every((device) => lineVOf(host, device) === 25);
  const next = withSampleLabel(withLeadVolts(wiring, at25), label);
  if (next === wiring) return typical;
  const key = `${label}|${at25}`;
  const was = memo.get(typical);
  if (was?.key === key) return was.out;
  const out = { ...typical, wiring: next };
  memo.set(typical, { key, out });
  return out;
}

/** The attenuator's input lead at the line's voltage: "70V" reads "25V" on a 25 V zone. Its landings keep the name. */
function withLeadVolts(spec: TypicalSpec, at25: boolean): TypicalSpec {
  if (!at25) return spec;
  let changed = false;
  const parts = spec.parts.map((part) => {
    if (part.kind !== "attenuator" || part.role === "remote") return part;
    const terminals = part.terminals.map((t) => {
      if (!t.lead || (t.text ?? t.name) !== "70V") return t;
      changed = true;
      return { ...t, text: "25V" };
    });
    return terminals.some((t, at) => t !== part.terminals[at]) ? { ...part, terminals } : part;
  });
  return changed ? { ...spec, parts } : spec;
}

/** The sample speaker after the control named by the job's speaker Typical, or by none when the job has no such speaker. */
function withSampleLabel(spec: TypicalSpec, label: string): TypicalSpec {
  let changed = false;
  const parts = spec.parts.map((part) => {
    if (part.kind !== "speaker" || part.role !== "remote" || !part.label || !SAMPLE_LABEL.test(part.label) || part.label === label) return part;
    changed = true;
    return { ...part, label };
  });
  return changed ? { ...spec, parts } : spec;
}
