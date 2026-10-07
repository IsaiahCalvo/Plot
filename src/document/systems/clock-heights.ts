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
 * Why a typed Mount Height can't be used, or null when it can (blank clears it).
 * Bughunt 22, made by Claude, Isaiah may overrule: "-3" printed on N01 while
 * Reach used the drawing's height, so Plot now refuses a height it can't read.
 */
export function mountHeightProblem(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  const inches = /^-/.test(t) ? null : parseHeightIn(t);
  if (inches === null || inches <= 0) return `Type a Mount Height above the floor, like 10 ft or 10'-0". Plot can't read "${t}".`;
  if (inches > MOUNT_HEIGHT_MAX_IN) return `Type a Mount Height of 60 ft or less. "${t}" is taller than Plot takes.`;
  return null;
}
