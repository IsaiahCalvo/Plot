import { deviceField, type Device } from "../device.ts";
import { withKnown } from "../part-ratings-known.ts";
import { tapList } from "../part-ratings.ts";
import type { PartSpec } from "../typical-gen/types.ts";
import type { SystemHost } from "./host.ts";
import { speakerPart } from "./paging-zones.ts";
import { edcSoldAs, productNamedIn, squashModel } from "./products.ts";
import { wattsText } from "./tap-text.ts";

/**
 * The watt settings a speaker or horn has, from its own part (KAL-1035). Isaiah, 2026-12-29: "Wouldn't the speaker be
 * able to tell us ... the documentation of that crash bar says what it needs."
 *
 * They come from the maker's sheet: what the user or their AI filled in on the part, else what Plot knows of the product
 * (part-ratings-known.ts), else the watt terminals drawn on it. A speaker none of these cover is "not known": Plot says
 * so and never guesses.
 */
export type SpeakerTaps = {
  /** The speaker as he buys it: "Bogen SPT15A". */
  readonly product: string;
  /** Its settings on a 70 V line, biggest first. Null: not known. */
  readonly at70: readonly number[] | null;
  readonly at25: readonly number[] | null;
};

/** The part he buys: a Model typed on the Device that names another product replaces the Typical's. */
function boughtPart(part: PartSpec, model: string): PartSpec {
  const typed = model.trim();
  if (!typed) return part;
  const product = edcSoldAs(typed) ?? productNamedIn(typed, (one) => one.system === "paging");
  const now = product ? `${product.maker} ${product.model}` : typed;
  if (squashModel(part.productId).endsWith(squashModel(product?.model ?? typed))) return part;
  return { id: part.id, kind: part.kind, label: part.label, productId: now, terminals: [] } as unknown as PartSpec;
}

/** An 8 ohm speaker (JBL's AC599, the Bogen S86 with no transformer) hangs on its own amplifier channel: no watts to set. */
const lowImpedance = (part: PartSpec): boolean => /Ω|\bohms?\b/i.test(`${part.label} ${part.keyText ?? ""}`) && !part.tapText;

/** Null when the Device has no speaker or horn of its own to set. */
export function speakerTaps(host: SystemHost, device: Device): SpeakerTaps | null {
  const drawn = speakerPart(host, device);
  if (!drawn) return null;
  const part = boughtPart(drawn, deviceField(device, "model"));
  if (lowImpedance(part)) return null;
  const { taps70, taps25 } = withKnown(part).ratings ?? {};
  const strip = part.terminals.flatMap((t) => (/W$/i.test(t.name) ? wattsText(t.name) ?? [] : []));
  const known = taps70 || taps25 ? { at70: taps70 ? tapList(taps70) : null, at25: taps25 ? tapList(taps25) : null } : strip.length ? { at70: strip, at25: strip } : { at70: null, at25: null };
  return { product: part.productId || part.label, ...known };
}

/** Two sheets of one maker print 0.46 and 0.48, or 3.7 and 3.8, for one setting. */
export const sameTap = (a: number, b: number): boolean => Math.abs(a - b) <= 0.05 * Math.max(a, b) + 1e-9;

export const tapsAt = (taps: SpeakerTaps | null, lineV: 70 | 25): readonly number[] | null => (lineV === 25 ? taps?.at25 : taps?.at70) ?? null;
export const hasTap = (settings: readonly number[], watts: number): boolean => settings.some((one) => sameTap(one, watts));
/** The setting he means by these watts, or the next one down. Undefined when every setting is bigger. */
export const tapUpTo = (settings: readonly number[], watts: number): number | undefined => settings.find((one) => sameTap(one, watts)) ?? [...settings].sort((a, b) => b - a).find((one) => one < watts);
