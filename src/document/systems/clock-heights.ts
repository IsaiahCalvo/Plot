/** A height typed the way a schedule says it ("8'-0\"", "96", "96 in", "8 ft") in inches, or null. */
export function parseHeightIn(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  const feetInches = /^(\d+(?:\.\d+)?)\s*(?:'|ft)\s*-?\s*(\d+(?:\.\d+)?)?\s*(?:"|in)?/i.exec(t);
  if (feetInches) return Number(feetInches[1]) * 12 + Number(feetInches[2] ?? 0);
  const inches = /^(\d+(?:\.\d+)?)\s*(?:"|in)?\b/i.exec(t);
  return inches ? Number(inches[1]) : null;
}
