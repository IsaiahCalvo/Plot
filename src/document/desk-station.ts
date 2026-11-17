import { deviceField, type Device } from "./device.ts";
import { productNamedIn } from "./systems/products.ts";

/**
 * A desk station Device is Verkada's iPad desk station unless its Model names another product. Verkada's desk station
 * is an iPad on a Stouchi stand running the Desk Station app, with one license (Hillsdale's calculator, S26-7). A
 * Nyquist staff phone (NQ-T1000, EDC's LENSNQPHONB on Amity's paging quote, 2025-05-27) placed with the same figure is
 * Bogen's phone: no Verkada stand and no desk station license (blind test 04, round 2 gap 8).
 *
 * A blank Model, a Verkada tablet number (ACCX-TBL-3) or words that name an iPad or tablet stay Verkada's.
 */
export function isVerkadaDeskModel(model: string): boolean {
  const typed = model.trim();
  if (!typed || /^ACCX-TBL/i.test(typed) || /\b(ipad|tablet)\b/i.test(typed)) return true;
  if (/\bverkada\b/i.test(typed)) return true;
  const product = productNamedIn(typed);
  if (product) return /verkada/i.test(product.maker);
  // Words, not a part ("Desk station by the front desk"): still the desk station EDC buys.
  return /\s/.test(typed) && /desk station/i.test(typed);
}

/** This desk station Device is Verkada's iPad station, by its Model. */
export function isVerkadaDesk(device: Device): boolean {
  return isVerkadaDeskModel(deviceField(device, "model"));
}
