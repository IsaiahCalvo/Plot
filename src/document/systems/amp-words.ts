import { productNamedIn, type SystemProduct } from "./products.ts";

const ampProduct = (model: string): SystemProduct | null => productNamedIn(model, (one) => one.system === "paging" && !!one.channels);

/** A paging amplifier's words as the drawing prints them: "Nyquist Amplifier, 2 x 240 W at 70 V", "(Bridged)" off. */
export const ampWords = (product: SystemProduct): string => product.description.replace(/\s*\(Bridged\)$/i, "");

/**
 * Words that name one amplifier with another's model and watts: "Nyquist Amplifier, 2 x 120 W at 70 V, NQ-A4060-G2"
 * becomes "Nyquist Amplifier, 2 x 240 W at 70 V, NQ-A4120-G2" (Amity, blind test 04 round 5 gap 2: V03 printed the
 * NQ-A4120-G2 with the NQ-A4060-G2's 2 x 120 W). Text that names no amplifier only takes the new model.
 */
export function withAmpModelWords(text: string, was: string, now: string): string {
  const swapped = text.split(was).join(now);
  const old = ampProduct(was);
  const next = ampProduct(now);
  if (!old || !next || old === next) return swapped;
  return swapped.split(ampWords(old)).join(ampWords(next));
}
