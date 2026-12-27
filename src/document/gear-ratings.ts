import { knownSpecs, poeSaid, supplyPoeOf, suppliesSaid, withKnown, type SupplyPoe } from "./part-ratings-known.ts";
import type { PartRatings } from "./part-ratings.ts";
import type { PartSpec } from "./typical-gen/types.ts";
import { findGear } from "./wall-fields/catalog.ts";
import type { TypedModel } from "./wall-fields/gear-overrides.ts";

/**
 * How much PoE a switch gives and how much a recorder holds, for a box in a closet or a Block on the plan (KAL-1014).
 * The number the user entered wins, then what Plot knows of the product. The words of the model or the description
 * ("370W", "20 TB") are the last place looked, by the check that asks. Undefined: nobody said.
 */

export type GearBox = { readonly maker?: string; readonly partNumber: string; readonly typed?: TypedModel };

function knownRatings(box: GearBox): PartRatings | undefined {
  const part = box.partNumber.trim();
  if (!part) return undefined;
  const named = knownSpecs({ productId: `${box.maker ?? ""} ${part}`.trim() }) ?? knownSpecs({ productId: part });
  // A bare part number ("JL675A") names a catalog box of any maker.
  const eq = named || box.maker?.trim() ? undefined : findGear(part);
  return (named ?? (eq ? knownSpecs({ productId: `${eq.maker} ${eq.partNumber}` }) : undefined))?.ratings;
}

export const boxPoeW = (box: GearBox): number | undefined => box.typed?.poeW ?? knownRatings(box)?.poeBudgetW;

/**
 * A switch's PoE budget from its model and its description: the number typed for it, then what its power supplies give
 * where the maker's figure depends on them, then what Plot knows of the model or its words say. `depends`: the budget
 * turns on the supplies fitted, and nobody said which.
 */
export function switchPoe(box: GearBox & { readonly description?: string }): { watts?: number; on?: string; depends?: SupplyPoe } {
  if (box.typed?.poeW) return { watts: box.typed.poeW };
  const words = `${box.partNumber} ${box.description ?? ""}`;
  const row = supplyPoeOf(words);
  const fitted = row && suppliesSaid(row, words);
  if (row && fitted) return { watts: fitted === 2 ? row.two : row.one, on: `${fitted === 2 ? "two" : "one"} ${row.supplyW} W ${fitted === 2 ? "supplies" : "supply"}` };
  const watts = poeSaid(box.partNumber) ?? boxPoeW(box) ?? poeSaid(box.description ?? "");
  return watts ? { watts } : row ? { depends: row } : {};
}
export const boxStorageTb = (box: GearBox): number | undefined => box.typed?.storageTb ?? knownRatings(box)?.storageTb;

/** The same number summed over a Typical's own parts: a switch or recorder Block whose Specs hold it. */
export function partsRating(parts: readonly PartSpec[], key: "poeBudgetW" | "storageTb"): number | undefined {
  const all = parts.filter((part) => part.role !== "remote" && !part.byOthers).flatMap((part) => withKnown(part).ratings?.[key] ?? []);
  return all.length ? all.reduce((sum, one) => sum + one, 0) : undefined;
}
