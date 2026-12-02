import type { Device, Stencil } from "./device.ts";
import { isWork } from "./device-status.ts";
import { cableTypeByCode, type CableType } from "./cable-types.ts";
import { isStationLine } from "./links/resolve.ts";
import { cableCodesOf } from "./systems/host.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import type { Typical } from "./typicals.ts";

/**
 * A speaker detail drawn with the cable its speakers really run. Fox Lane's spec runs every speaker on West Penn 25357
 * (the job's classroom station cable, U5), and the speakers land on the Typical's speaker line (links/resolve.ts); the
 * details still printed "18/2 Speaker Cable (U1)" and U1 tags, so the tester edited three Typicals' wiring by hand
 * (blind test 8 job 01). When every Device on the Typical runs one such cable, the printed line takes its code and words.
 * Only the printed detail changes. Made by Claude 2026-12-02; Isaiah may overrule.
 */

type Host = { readonly devices: readonly Device[]; readonly typicals?: readonly Typical[]; readonly stencil?: Stencil; readonly cableTypes?: readonly CableType[] };

const memo = new WeakMap<Typical, { key: string; out: Typical }>();

/** "West Penn 25357B": the cable's maker and part, else its gauge words. */
const cableWords = (type: CableType): string => [type.maker.trim(), type.partNumber.trim()].filter(Boolean).join(" ") || type.description.trim();

export function withSpeakerCable(host: Host, typical: Typical): Typical {
  if (typical.kind !== "av" || !host.typicals || !host.stencil || !host.cableTypes) return typical;
  const wiring = typicalWiring(typical);
  if (!wiring || !wiring.cables.some((cable) => cable.code === "U1")) return typical;
  const devices = host.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id && isWork(device));
  if (devices.length === 0) return typical;
  const drawn = new Set(wiring.cables.map((cable) => cable.code.toUpperCase()));
  const station = (code: string): boolean => !drawn.has(code.toUpperCase()) && !!cableTypeByCode(host.cableTypes!, code) && isStationLine(cableTypeByCode(host.cableTypes!, code)!);
  const codes = new Set(devices.map((device) => { const own = cableCodesOf(host as never, device).filter(station); return own.length === 1 ? own[0]! : ""; }));
  const code = codes.size === 1 ? [...codes][0]! : "";
  if (!code) return typical;
  const was = memo.get(typical);
  if (was?.key === code) return was.out;
  const words = cableWords(cableTypeByCode(host.cableTypes, code)!);
  const out: Typical = { ...typical, notes: typical.notes.map((note) => cableNote(note, code, words)), wiring: withCode(wiring, code, words) };
  memo.set(typical, { key: code, out });
  return out;
}

/** V11's note on the default cable, for the job's own: "18/2 (U1) by default" on a job that runs U5. */
function cableNote(note: string, code: string, words: string): string {
  return note.replace(/^(\d+\.\s*)18\/2 \(U1\) by default\. Use 16\/2 \(U1H\) where Bogen's wire loss chart says 18\/2 is too long for the zone's watts, or split the zone\.$/, `$1${words} (${code}), the job's speaker cable. Split the zone where Bogen's wire loss chart says the line is too long for the zone's watts.`);
}

function withCode(spec: TypicalSpec, code: string, words: string): TypicalSpec {
  const ctx = spec.context;
  const callout = ctx.kind === "av" ? ctx.cableCallout : undefined;
  // A count after the words ("18/2 Speaker Cables (2)", V9) keeps its place; the drawn lines carry the code.
  const first = callout?.[0]?.replace(/^18\/2 Speaker (Cables?)(?: \(U1\))?(?=( \(\d+\))?$)/, (_all, noun: string, count?: string) => `${words} Speaker ${noun}${count ? "" : ` (${code})`}`);
  const paragraphs = spec.notes?.paragraphs.map((note) => cableNote(note, code, words));
  return {
    ...spec,
    ...(callout && first !== undefined && first !== callout[0] ? { context: { ...ctx, cableCallout: [first, ...callout.slice(1)] } as TypicalSpec["context"] } : {}),
    cables: spec.cables.map((cable) => (cable.code === "U1" ? { ...cable, code } : cable)),
    ...(spec.notes && paragraphs ? { notes: { ...spec.notes, paragraphs } } : {}),
  };
}
