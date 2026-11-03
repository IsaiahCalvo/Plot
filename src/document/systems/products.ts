import { LENS_PRODUCTS } from "./lens-products.ts";
import { PAGING_PRODUCTS } from "./paging-products.ts";
import { CLOCK_PRODUCTS } from "./clock-products.ts";

/**
 * The parts Plot knows for EDC's school systems: LENS lockdown, paging and
 * clocks. Each row says where its numbers come from. A number nobody
 * publishes is marked `estimate` and the checker says so in its words.
 * Sources: docs/reference/lens-design.md, paging-design.md, clock-design.md.
 */

export type SystemName = "lens" | "paging" | "clock" | "alarm";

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
  /** Why a number is a guess, when it is one. */
  readonly estimate?: string;
  readonly source: string;
};



/** Every system part, by id. */
export const SYSTEM_PRODUCTS: ReadonlyMap<string, SystemProduct> = new Map([...LENS_PRODUCTS, ...PAGING_PRODUCTS, ...CLOCK_PRODUCTS].map((p) => [p.id, p]));

export function systemProduct(id: string): SystemProduct {
  const hit = SYSTEM_PRODUCTS.get(id);
  if (!hit) throw new Error(`No system product ${id}`);
  return hit;
}
