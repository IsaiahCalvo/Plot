/** A height typed the way a schedule says it ("8'-0\"", "96", "96 in", "8 ft") in inches, or null. */
export function parseHeightIn(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  const feetInches = /^(\d+(?:\.\d+)?)\s*(?:'|ft)\s*-?\s*(\d+(?:\.\d+)?)?\s*(?:"|in)?/i.exec(t);
  if (feetInches) return Number(feetInches[1]) * 12 + Number(feetInches[2] ?? 0);
  const inches = /^(\d+(?:\.\d+)?)\s*(?:"|in)?\b/i.exec(t);
  return inches ? Number(inches[1]) : null;
}

/** The tallest Mount Height Plot takes: 60 ft, above any pole or roof camera EDC mounts. */
export const MOUNT_HEIGHT_MAX_IN = 720;

/**
 * A camera's or a pole's typed Mount Height in inches. A bare number of 60 or less is feet: no camera hangs that few
 * inches up (its bottom keeps 80 in of headroom, ADA 307.4) and 60 ft is the most Plot takes, so `--mountHeight 12` is
 * 12 ft, as the Camera Schedule prints it (blind test 5 job 01, Red Bank round 8 bug 2: the cone used 12 in). A bigger
 * bare number ("96") and words with a unit read as parseHeightIn reads them.
 */
export function cameraMountIn(text: string): number | null {
  const feet = bareMountFeet(text);
  return feet !== null ? feet * 12 : parseHeightIn(text);
}

/** The feet a bare-number Mount Height means (cameraMountIn), else null. */
export function bareMountFeet(text: string): number | null {
  const bare = /^\s*(\d+(?:\.\d+)?)\s*$/.exec(text);
  const n = bare ? Number(bare[1]) : NaN;
  return n > 0 && n <= MOUNT_HEIGHT_MAX_IN / 12 ? n : null;
}

/**
 * Why a typed Mount Height can't be used, or null when it can (blank clears it).
 * Bughunt 22, made by Claude, Isaiah may overrule: "-3" printed on N01 while
 * Reach used the drawing's height, so Plot now refuses a height it can't read.
 */
/**
 * "Field verify": the sources give no height and the installer checks it on site. The one typed Mount Height
 * that is not a height; the cell prints the words, and reach and cable length use the Typical's height as an
 * empty cell does (hub, Hoboken and Clifton, 2026-11-12). Made by Claude; Isaiah may overrule.
 */
export const MOUNT_HEIGHT_VERIFY = /^(field verify|verify in field)$/i;

/**
 * A place in words, not a height: "Above ceiling, 10 ft coil" (Mt Vernon gap 10, a future-use outlet's coil),
 * "In ceiling", "On roof". The cell prints the words; reach and cable length use the Typical's height, as with
 * "Field verify". Made by Claude; Isaiah may overrule. A desk or counter top too ("Desk", "Desk top", "On counter",
 * "Under desk"): a desk paging mic or master station stands on the furniture, and its height is the furniture's
 * (KAL-612 set 10 job 03: "Desk" was refused for the office's paging mic).
 */
export const MOUNT_HEIGHT_PLACE = /^(?:(?:above|below|under|in|at|on)\s+(?:the\s+|finished\s+|a\s+)?(?:ceiling|roof|floor|slab|plenum|grade|pole|wall|desk|counter|table)|(?:ceiling|roof|plenum)(?:\s+mount(?:ed)?)?|(?:desk|counter|table)(?:[\s-]?top)?(?:\s+mount(?:ed)?)?)\b/i;

export function mountHeightProblem(text: string): string | null {
  const t = text.trim();
  if (!t || MOUNT_HEIGHT_VERIFY.test(t) || MOUNT_HEIGHT_PLACE.test(t)) return null;
  const inches = /^-/.test(t) ? null : parseHeightIn(t);
  if (inches === null || inches <= 0) return `Type a Mount Height above the floor, like 10 ft or 10'-0", a place like "Above ceiling", or "Field verify" when the drawings give none. Plot can't read "${t}".`;
  if (inches > MOUNT_HEIGHT_MAX_IN) return `Type a Mount Height of 60 ft or less. "${t}" is taller than Plot takes.`;
  return null;
}
