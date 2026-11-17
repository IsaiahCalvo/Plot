import { deviceField, type Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { homeClosetOf, type HomeClosetDoc } from "./links/closets.ts";
import { headEndAmpUnused, isAmplifier, zoneFeeds } from "./systems/paging-zones.ts";
import { productNamedIn } from "./systems/products.ts";
import { ampWords, withAmpModelWords } from "./systems/amp-words.ts";
import { libraryCodeOf } from "./typical-numbers.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import type { Typical } from "./typicals.ts";

/**
 * The head end's amplifier as this job fills its cabinet (blind test 04 round 5 gap 2, Amity): V17 draws its own
 * NQ-A4060-G2 and "Space for a Second Amplifier". When AMP Devices replace that amplifier (headEndAmpUnused: the Bill
 * of Materials buys only the AMPs), they ride in its cabinet, the amplifier's space first and then the spare
 * (bom-cabinets.ts). Amity buys two NQ-A4120 a school ("Amps, Quantity 2 - LENSNQA4120", EDC's PAGING Bethany p3),
 * yet V02 drew an NQ-A4060-G2 the job does not buy. The printed V17 now draws the AMPs' model in both spaces it fills.
 * Only the printed detail changes. Made by Claude 2026-11-17; Isaiah may overrule.
 */

const HEAD = "V17";
const SPARE = "Space for a Second Amplifier";

type Host = { readonly devices: readonly Device[]; readonly typicals?: readonly Typical[] };

const memo = new WeakMap<Typical, { key: string; out: Typical }>();

export function withHeadEndAmps(host: Host, typical: Typical): Typical {
  if (typical.kind !== "av" || !host.typicals || libraryCodeOf(typical) !== HEAD) return typical;
  const sys = host as never;
  const heads = host.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id && isWork(device));
  if (heads.length === 0 || !heads.every((device) => headEndAmpUnused(sys, device))) return typical;
  const closet = (device: Device): string => homeClosetOf(host as unknown as HomeClosetDoc, device)?.closet.id ?? "";
  const amps = host.devices.filter((device) => !heads.includes(device) && isWork(device) && isAmplifier(sys, device));
  const each = heads.map((head) => amps.filter((amp) => closet(amp) === closet(head)));
  if (each.some((list) => list.length === 0)) return typical;
  const models = new Set(each.flat().map((amp) => deviceField(amp, "model").trim().toUpperCase()));
  if (models.size !== 1) return typical;
  const product = productNamedIn([...models][0]!, (one) => one.system === "paging" && !!one.channels);
  const wiring = typicalWiring(typical);
  const amp = wiring?.parts.find((part) => part.kind === "amplifier" && part.role !== "remote");
  const was = amp?.productId?.replace(/^Bogen\s+/i, "") ?? "";
  if (!product || !wiring || !amp || !was || product.model.toUpperCase() === was.toUpperCase()) return typical;
  const both = each.every((list) => list.length >= 2);
  const key = `${product.model}|${both}`;
  const cached = memo.get(typical);
  if (cached?.key === key) return cached.out;
  const words = ampWords(product);
  const parts = typical.parts.map((part) => (part.partNumber.trim().toUpperCase() === was.toUpperCase() ? { ...part, partNumber: product.model, description: words } : part));
  const out: Typical = { ...typical, parts, wiring: withAmpModel(wiring, amp.id, was, product.model, words, both) };
  memo.set(typical, { key, out });
  return out;
}

/** The wiring with its amplifier named as the AMPs, and the spare space holding a second one when the closet has it. */
function withAmpModel(spec: TypicalSpec, id: string, was: string, now: string, words: string, both: boolean): TypicalSpec {
  const swap = (text: string | undefined) => text?.split(was).join(now);
  const parts = spec.parts.map((part) =>
    part.id !== id ? part : { ...part, productId: swap(part.productId)!, ...(part.keyText ? { keyText: `Bogen, ${words}, ${now}` } : {}), nameLines: [words, `(Bogen ${now}, Bridged)`] },
  );
  const context = spec.context as { views?: { layout?: { part?: string; words: string; w: number; h: number }[][] }[] };
  const views = context.views?.map((view) =>
    !view.layout ? view : { ...view, layout: view.layout.map((row) => row.map((cell) => (cell.part === id ? { ...cell, words: now } : both && !cell.part && cell.words === SPARE ? { ...cell, words: now } : cell))) },
  );
  return { ...spec, parts, ...(views ? { context: { ...spec.context, views } as TypicalSpec["context"] } : {}) };
}

const feedMemo = new WeakMap<Typical, { key: string; out: Typical }>();

/**
 * A speaker detail's far amplifier as the amplifiers that feed its speakers: Amity's V01 drew "Nyquist Amplifier,
 * 2 x 120 W at 70 V (Bogen NQ-A4060-G2)" over speakers that hang on NQ-A4120 AMPs (blind test 04 round 5 gap 2).
 * When every speaker on the Typical is fed by an amplifier of one model, the drawn far amplifier names it.
 */
export function withFeedingAmps(host: Host, typical: Typical): Typical {
  if (typical.kind !== "av" || !host.typicals) return typical;
  const wiring = typicalWiring(typical);
  const far = wiring?.parts.find((part) => part.kind === "amplifier" && part.role === "remote");
  const was = far?.productId?.replace(/^Bogen\s+/i, "") ?? "";
  if (!wiring || !far || !was) return typical;
  const speakers = host.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id && isWork(device));
  if (speakers.length === 0) return typical;
  const feeds = zoneFeeds(host as never);
  const fed = speakers.map((device) => feeds.get(device.id));
  if (fed.some((amp) => !amp)) return typical;
  const models = new Set(fed.map((amp) => deviceField(amp!, "model").trim().toUpperCase()));
  if (models.size !== 1) return typical;
  const product = productNamedIn([...models][0]!, (one) => one.system === "paging" && !!one.channels);
  if (!product || product.model.toUpperCase() === was.toUpperCase()) return typical;
  const cached = feedMemo.get(typical);
  if (cached?.key === product.model) return cached.out;
  const renamed = (text: string) => withAmpModelWords(text, was, product.model);
  const parts = wiring.parts.map((part) => (part !== far ? part : { ...part, productId: renamed(part.productId!), ...(part.keyText ? { keyText: renamed(part.keyText) } : {}), ...(part.nameLines ? { nameLines: part.nameLines.map(renamed) } : {}) }));
  const out: Typical = { ...typical, wiring: { ...wiring, parts } };
  feedMemo.set(typical, { key: product.model, out });
  return out;
}
