/**
 * The placeholders in a cable label rule: a doubled letter on its own ("yy" in
 * CR-D-yy-zz, "YY" in C-YY-ZZ), or lower-case pairs run together after a
 * letter or digit, as Galaxy writes them ("yy" and "zz" in CR-310-Ryyzz).
 * Before bughunt 16 the run-together pairs were read as plain words, so every
 * D2 door printed the same tag, CR-310-Ryyzz.
 */

const TOKEN = /\b([a-zA-Z])\1\b|[a-z]+/g;
const PAIRS = /^(?:([a-z])\1)+$/;

/** The text with each placeholder replaced, in order. */
export function replacePlaceholders(text: string, fill: (placeholder: string) => string): string {
  return text.replace(TOKEN, (match: string, single: string | undefined) => {
    if (single !== undefined) return fill(match);
    return PAIRS.test(match) ? (match.match(/([a-z])\1/g) ?? []).map(fill).join("") : match;
  });
}

/** Each placeholder once, lower case, in the order the rule writes them. */
export function placeholderOrder(text: string): string[] {
  const out: string[] = [];
  replacePlaceholders(text, (placeholder) => {
    out.push(placeholder.toLowerCase());
    return placeholder;
  });
  return [...new Set(out)];
}
