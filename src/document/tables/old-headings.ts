/**
 * Column headings Plot wrote before the suite words (KAL-592), each with the
 * heading it writes now. A schedule exported or pasted from then still reads:
 * its "Sheet" column is the Page column, its "Device Name" the Block Name.
 * Only headings that were renamed are here, so no two columns meet (a paging
 * "Zone" stays a Zone).
 */
const NEW_FOR_OLD: { readonly [old: string]: string } = {
  sheet: "page",
  device: "block",
  "device name": "block name",
  "device description": "block description",
  "device tag": "block tag",
  "device type": "block type",
  "device list": "block list",
};

/** A heading as Plot compares it: trimmed, lower case, one space between words, an old word read as its new one. */
export function headingKey(text: string): string {
  const folded = text.replace(/\s+/g, " ").trim().toLowerCase();
  return NEW_FOR_OLD[folded] ?? folded;
}

/** True when two headings name the same column, old words or new. */
export function sameHeading(a: string, b: string): boolean {
  return headingKey(a) === headingKey(b);
}

/** The heading a renamed one had before ("Block Name" was "Device Name"), for a copy saved under it; null when it kept its name. */
export function oldHeadingOf(text: string): string | null {
  const old = text.replace(/^(\s*)Page\b/, "$1Sheet").replace(/^(\s*)Block\b/, "$1Device");
  return old !== text && headingKey(old) === headingKey(text) ? old : null;
}
