/**
 * A control that owns its keys: a popover or menu, a swatch radio group, a
 * slider, the color square. The desk's arrow nudge and Delete leave a key
 * pressed there alone (UI audit 20: the arrows in the color popover moved the
 * picked shape instead of the swatch). Duck-typed for the node tests.
 */
const OWNERS = '.fs-pop, [role="menu"], [role="radiogroup"], [role="slider"], [role="listbox"], hex-color-picker';

export function ownsKeys(target: unknown): boolean {
  const element = target as { closest?: (selector: string) => unknown } | null;
  return !!element && typeof element.closest === "function" && element.closest(OWNERS) !== null;
}
