import { deviceField, type Device, type Stencil } from "./device.ts";
import { isWork } from "./device-status.ts";
import { edcSoldAs, productNamedIn } from "./systems/products.ts";
import { tiesIntoExistingPaging } from "./systems/paging-tie-in.ts";
import type { CableType } from "./cable-types.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import { keyNumbers } from "./typical-gen/parts.ts";
import type { Typical } from "./typicals.ts";

/**
 * A paging speaker's detail as this job prints it (KAL-737, blind test 05 round 3 gap 2, NWR7):
 *
 * - The model the Bill of Materials buys. Every speaker typed LENSSPKR2 buys Bogen's S86T725PG8WVR (EDC's NWR7
 *   Elements list, SO 118541), but V01's key named the library's S86T725PG8WBR. When every speaker on the Typical
 *   carries one typed model that names a product of the key row's maker, that row names it.
 * - A speaker-only add-on (paging-tie-in.ts) has no amplifier, cabinet or zone of EDC's: EDC's NWR7 Layouts pp.1 to 4
 *   draw 24 speakers and nothing else, and Hazlet's scope (ClickUp rebuild 24) ties "the new speakers into existing
 *   loops". Its detail draws the speaker line from the owner's existing line, with tie-in words in place of the zone's.
 *
 * Only the printed detail changes; the job's Typical stays as it is. Made by Claude 2026-11-17; Isaiah may overrule.
 */

type Host = { readonly devices: readonly Device[]; readonly typicals?: readonly Typical[]; readonly stencil?: Stencil; readonly cableTypes?: readonly CableType[] };

export const TIE_IN_HOME = "From Existing Paging Line (Field Verify)";
export const TIE_IN_OPERATION = "The owner's existing paging system drives the new speakers. They hang in parallel on its speaker line; no end-of-line device.";
/** A tie-in speaker's cable takes the speaker's own tag (links/resolve.ts), so SPK-021 runs SPK-021: no zone rule. */
export const TIE_IN_LABEL_RULE = "The speaker's tag";
export const TIE_IN_NOTES = [
  "1. Loop the speaker line in and out on each speaker's terminals.",
  "2. Tie each new speaker into the nearest existing speaker line. Field verify the line's voltage (25 V or 70 V) and that its amplifier has the watts for the new taps.",
  "3. Set each speaker's tap for that voltage.",
  "4. 18/2 (U1) by default. Use 16/2 (U1H) where Bogen's wire loss chart says 18/2 is too long.",
];

const memo = new WeakMap<Typical, { key: string; out: Typical }>();

const onTypical = (host: Host, typical: Typical): Device[] => host.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id && isWork(device));

/** The part number every speaker's typed model buys, when they share one of the key row's maker; else null. */
function boughtNumber(devices: readonly Device[], maker: string): string | null {
  const models = new Set(devices.map((device) => deviceField(device, "model").trim().toUpperCase()));
  if (models.size !== 1) return null;
  const model = [...models][0]!;
  if (!model) return null;
  const product = edcSoldAs(model) ?? productNamedIn(model);
  return product && product.maker.trim().toLowerCase() === maker.trim().toLowerCase() ? product.model : null;
}

/** The wiring with its amplifier and cabinet gone: the line comes down from the owner's existing line. */
function tieInWiring(spec: TypicalSpec): TypicalSpec | null {
  const lines = spec.avLines ?? [];
  const fromAmp = (part: string | undefined): boolean => !!part && spec.parts.some((one) => one.id === part && one.kind === "amplifier");
  if (!lines.some((line) => fromAmp(line.from?.part))) return null;
  // The amplifier and the wall cabinet it hangs in; the speaker's own back can stays.
  const gone = new Set(spec.parts.filter((part) => part.kind === "amplifier" || (part.role === "enclosure" && part.slot === "backboard")).map((part) => part.id));
  const cables = new Set(lines.filter((line) => fromAmp(line.from?.part)).map((line) => line.cable));
  const { labelLegend: _legend, ...plain } = spec;
  return {
    ...plain,
    parts: spec.parts.filter((part) => !gone.has(part.id)),
    deviceOrder: spec.deviceOrder?.filter((id) => !gone.has(id)),
    avLines: lines.map((line) => (fromAmp(line.from?.part) ? { cable: line.cable, drops: line.drops, ...(line.end ? { end: line.end } : {}) } : line)),
    // A tie-in speaker's cable takes its own tag (resolve.ts): no amplifier or zone number to spell out.
    cables: spec.cables.map((cable) => {
      if (!cables.has(cable.id)) return cable;
      const { label: _label, ...rest } = cable;
      return { ...rest, home: TIE_IN_HOME };
    }),
    operation: { heading: "Tie-In Operation", paragraphs: [TIE_IN_OPERATION] },
    notes: { heading: spec.notes?.heading ?? "Notes:", paragraphs: TIE_IN_NOTES },
  };
}

/** The Typical as its detail prints on this job: the same object when nothing changes. */
export function withPagingSpeakerJob(host: Host, typical: Typical): Typical {
  if (typical.kind !== "av" || !host.stencil || !host.typicals) return typical;
  const devices = onTypical(host, typical);
  if (devices.length === 0) return typical;
  const lead = typical.parts.find((part) => part.key === 1);
  const number = lead ? boughtNumber(devices, lead.maker) : null;
  const swap = !!number && !!lead && number.toUpperCase() !== lead.partNumber.trim().toUpperCase();
  const wiring = typicalWiring(typical);
  const tieIn = wiring && devices.every((device) => tiesIntoExistingPaging(host as never, device)) ? tieInWiring(wiring) : null;
  if (!swap && !tieIn) return typical;
  const key = `${swap ? number : ""}|${tieIn ? "tie-in" : ""}`;
  const was = memo.get(typical);
  if (was?.key === key) return was.out;
  const parts = swap ? typical.parts.map((part) => (part === lead ? { ...part, partNumber: number! } : part)) : typical.parts;
  // The drawn speaker names the bought model too, so `typical show` reads one model (NWR7, blind test 05 round 4 gap 3).
  const drawn = tieIn ?? wiring;
  const named = swap && drawn ? withLeadModel(drawn, lead!.partNumber.trim(), number!) : drawn;
  // The Typical's own notes print over its wiring's (typical-gen-input.ts), so the tie-in words go on both.
  const out: Typical = {
    ...typical,
    parts,
    ...(named && named !== wiring ? { wiring: named } : {}),
    ...(tieIn ? { notes: TIE_IN_NOTES, cableLabelRule: TIE_IN_LABEL_RULE } : {}),
  };
  memo.set(typical, { key, out });
  return out;
}

/** The wiring with its key 1 part named as the model bought: "Bogen S86T725PG8WBR" becomes "Bogen S86T725PG8WVR". */
function withLeadModel(spec: TypicalSpec, was: string, now: string): TypicalSpec {
  const lead = [...keyNumbers(spec)].find(([, key]) => key === 1)?.[0];
  const part = spec.parts.find((one) => one.id === lead);
  if (!part || !was || !(part.productId ?? "").includes(was)) return spec;
  const renamed = (text: string | undefined) => text?.split(was).join(now);
  const next = { productId: renamed(part.productId)! };
  // The loop's other speakers draw the same product under the lead's key number.
  const same = (one: (typeof spec.parts)[number]) => one === part || one.productId === part.productId;
  return { ...spec, parts: spec.parts.map((one) => (same(one) ? { ...one, productId: next.productId, ...(one.keyText ? { keyText: renamed(one.keyText) } : {}), ...(one.nameLines ? { nameLines: one.nameLines.map((line) => renamed(line)!) } : {}) } : one)) };
}
