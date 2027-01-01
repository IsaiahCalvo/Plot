import { LENS_PRODUCTS } from "./lens-products.ts";
import { PAGING_PRODUCTS } from "./paging-products.ts";
import { CLOCK_PRODUCTS } from "./clock-products.ts";
import { INTERCOM_PRODUCTS } from "./intercom-products.ts";

/**
 * The parts Plot knows for EDC's school systems: LENS lockdown, paging and
 * clocks. Each row says where its numbers come from. A number nobody
 * publishes is marked `estimate` and the checker says so in its words.
 * Sources: docs/reference/lens-design.md, paging-design.md, clock-design.md.
 */

export type SystemName = "lens" | "paging" | "clock" | "alarm" | "access";

export type SystemProduct = {
  readonly id: string;
  readonly system: SystemName;
  readonly maker: string;
  readonly model: string;
  /** EDC's own part number, when it has one (LENSRECT37B). */
  readonly edcPart?: string;
  readonly description: string;
  /** Current at 12 VDC with the device on (a strobe running its pattern), amps: what Plot loads a supply with. */
  readonly steadyA?: number;
  /** Average current while flashing, amps. */
  readonly flashA?: number;
  /** Most current the maker states (LEDs lit), amps. */
  readonly peakA?: number;
  /** PoE budget the switch must hold for it, watts (the class figure, not the typical draw). */
  readonly poeW?: number;
  /** A supply's or output's rating, amps (or watts for an amplifier channel). */
  readonly rating?: number;
  /** An amplifier's 70 V lines (channels at the mode Plot uses): 2 on the NQ-A4060-G2 bridged, 1 on a TPU. */
  readonly channels?: number;
  /**
   * An amplifier that also runs its channels one by one at half the watts: the NQ-A G2 four-channel amps (4 x 120 W
   * unbridged, 2 x 240 W bridged, or one bridged pair and two single channels). Its Typical drawing more lines than
   * `channels` sets the mode (New Hanover, hub job 107 gap 1).
   */
  readonly unbridged?: number;
  /** Other names the maker sells it under: finishes (A6TBLK, A6TWHT) and short names (C126WT). */
  readonly aliases?: readonly string[];
  /** Made for outdoors (an all-weather cabinet speaker): the Legend calls it exterior on any Typical. */
  readonly outdoor?: true;
  /** Why a number is a guess, when it is one. */
  readonly estimate?: string;
  readonly source: string;
};



/** Every system part, by id. */
export const SYSTEM_PRODUCTS: ReadonlyMap<string, SystemProduct> = new Map([...LENS_PRODUCTS, ...PAGING_PRODUCTS, ...CLOCK_PRODUCTS, ...INTERCOM_PRODUCTS].map((p) => [p.id, p]));

export function systemProduct(id: string): SystemProduct {
  const hit = SYSTEM_PRODUCTS.get(id);
  if (!hit) throw new Error(`No system product ${id}`);
  return hit;
}

/** "TPU600-G2" and "tpu600g2" are one model: case, spaces and hyphens aside. */
/** "CSD-2X2VR" and "csd2x2vr" are one model. */
export const squashModel = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, "");

/**
 * The names a model goes by on a drawing or a quote: its own, without a trailing "-G2" (Bogen's second generation
 * keeps the first's name in speech) and, for a legacy TPU, without its "B" (TPU60 is the TPU60B).
 */
function modelNames(model: string, aliases: readonly string[] = []): string[] {
  const own = squashModel(model);
  return [...new Set([own, own.replace(/G2$/, ""), /^TPU\d+B$/.test(own) ? own.slice(0, -1) : own, ...aliases.map(squashModel)])];
}

const productNames = new WeakMap<SystemProduct, readonly string[]>();
/** A part's names, worked out once: every schedule asks for each Device's (KAL-973). */
function namesOf(product: SystemProduct): readonly string[] {
  let names = productNames.get(product);
  if (!names) productNames.set(product, (names = modelNames(product.model, product.aliases)));
  return names;
}

/**
 * The system part a piece of text names as a whole word ("Bogen TPU600-G2", "Bogen, 600 W Telephone Paging
 * Amplifier, 70/25 V, TPU600-G2"), among `among` (every part when not given). A word must be the whole model:
 * "TPU600-G2" is never the TPU60B (Specialty Steel gap 1, the old /TPU-?60/ read it so). Null when none matches.
 */
/**
 * The maker's part behind EDC's own number, when EDC sells a maker's product under it: LENSSPKR2 is Bogen's
 * S86T725PG8WVR (NWR7 Elements list, blind test 05). Typed as EDC's number or as the survey tool's "BOG-" name, the
 * Bill of Materials prints the maker's part and EDC's number both. Null for a model that is not such a part, and for
 * EDC's own stock (LENSSPKR8), whose maker part no source names.
 */
export function edcSoldAs(model: string): SystemProduct | null {
  const typed = squashModel(model);
  if (!typed) return null;
  for (const product of SYSTEM_PRODUCTS.values()) {
    if (!product.edcPart || /^eastern datacomm$/i.test(product.maker)) continue;
    if (squashModel(product.edcPart) === typed || (product.aliases ?? []).some((alias) => squashModel(alias) === typed)) return product;
  }
  return null;
}

export function productNamedIn(text: string, among?: (product: SystemProduct) => boolean): SystemProduct | null {
  const named = productsNamedIn(text);
  return (among ? named.find(among) : named[0]) ?? null;
}

const namedIn = new Map<string, readonly SystemProduct[]>();
const NO_PRODUCTS: readonly SystemProduct[] = [];

/** Every part the text names, in the list's order. A job types the same few models on hundreds of Devices, and each schedule asks for each (KAL-981). */
function productsNamedIn(text: string): readonly SystemProduct[] {
  if (!text) return NO_PRODUCTS;
  let named = namedIn.get(text);
  if (!named) {
    named = findProductsNamedIn(text);
    if (namedIn.size >= 2000) namedIn.clear();
    namedIn.set(text, named);
  }
  return named;
}

function findProductsNamedIn(text: string): readonly SystemProduct[] {
  // Hyphens join a model's parts ("NQ-A4060-G2"); any other mark parts words.
  const words = new Set(text.toUpperCase().split(/[^A-Z0-9-]+/).map((word) => word.replace(/-/g, "")).filter(Boolean));
  if (words.size === 0) return NO_PRODUCTS;
  const whole = squashModel(text);
  return [...SYSTEM_PRODUCTS.values()].filter((product) => namesOf(product).some((name) => words.has(name) || whole === name));
}
