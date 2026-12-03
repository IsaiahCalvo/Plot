import { typicalCode, type Typical } from "./typicals.ts";
import { builtinTypicalsLibrary } from "./typicals-builtin.ts";
import { drawnReaderWire, hidReader } from "./reader-models.ts";

/**
 * The door Typical a card reader typed with another maker's model takes, when the Block's own door is a Verkada door.
 *
 * A Verkada door (A6) buys Verkada's own reader backplate, its card box and a door license: those parts serve a Verkada
 * AD reader only (Verkada AD34 data sheet: the reader lands on a Verkada controller; licenses are per Verkada door).
 * Fox Lane MS (blind test set 9 job 01, round 5 bug 2): `device add --block CR --model "HID R40"` stayed on A6 and the
 * BOM bought ACC-AD-BP, ACC-EV3-1 and LIC-AC-5Y-CAP for an HID reader; the tester moved the doors to A5 by hand.
 * So the reader takes the library door with the same parts (contact, reader, REX, strike, box) and a reader that
 * names no maker: A6 gives A5. A door wired for the typed reader's own wire wins when one has the same parts.
 */

/** Card reader makers other than Verkada, by the first word of a typed model. */
const OTHER_MAKER = /^(HID|Signo|iCLASS|multiCLASS|Schlage|Allegion|Lenel|LenelS2|Farpointe|Honeywell|Paxton|Mercury|Identiv|Keri|AWID|Indala)\b/i;

/** A typed model that is a card reader by a maker other than Verkada. */
export function otherMakerReader(model: string | undefined): boolean {
  const words = (model ?? "").trim();
  if (!words || /\bVerkada\b|^AD\s?\d{2}\b/i.test(words)) return false;
  return !!hidReader(words) || OTHER_MAKER.test(words);
}

const reader = (typical: Typical) => typical.wiring?.parts.find((part) => part.kind === "cardReader");
const kinds = (typical: Typical): string => (typical.wiring?.parts ?? []).map((part) => part.kind).join(",");
const verkadaDoor = (typical: Typical): boolean => typical.kind === "door" && /\bVerkada\b/i.test(reader(typical)?.productId ?? "");
/** A reader that names no maker: "OSDP card reader (e.g. HID Signo, Verkada AD34)". */
const plainReader = (typical: Typical): boolean => /^(OSDP|Wiegand)?\s*card reader\b/i.test(reader(typical)?.productId ?? "");

export function readerModelTwinCode(block: { readonly defaultTypicalId?: string }, typicals: readonly Typical[], model: string | undefined): string | null {
  if (!otherMakerReader(model)) return null;
  const library = builtinTypicalsLibrary().typicals;
  const id = block.defaultTypicalId;
  const own = typicals.find((one) => one.id === id) ?? library.find((one) => one.id === id);
  if (!own || !verkadaDoor(own)) return null;
  const want = hidReader(model ?? "")?.wire ?? null;
  const twins = library.filter((one) => one.kind === "door" && plainReader(one) && kinds(one) === kinds(own));
  const wired = want ? twins.find((one) => drawnReaderWire(reader(one)!) === want) : undefined;
  const twin = wired ?? twins[0];
  return twin ? typicalCode(twin) : null;
}

const WIRE: Record<string, string> = { osdp: "OSDP on RS-485", wiegand: "Wiegand" };

/**
 * The hint for a reader typed with a model whose wire the door Typical does not land: an HID iCLASS SE R40 ships on
 * Wiegand, and talks OSDP only once HID's set-up card turns it on (reader-models.ts). Null when they agree or either is
 * unknown. `code` is the Typical's code.
 */
export function typedReaderWireHint(tag: string, code: string, typical: Typical | null | undefined, model: string): string | null {
  const part = typical ? reader(typical) : undefined;
  const typed = hidReader(model)?.wire ?? null;
  const drawn = part ? drawnReaderWire(part as never) : null;
  if (!typed || !drawn || typed === drawn) return null;
  const name = model.trim();
  return `${tag}: ${code} wires its reader for ${WIRE[drawn]}, but the ${name} ships set to ${WIRE[typed]}. Set the reader to ${WIRE[drawn]} with the maker's set-up card, or put the door on a Typical wired for ${WIRE[typed]}.`;
}
