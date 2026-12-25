/**
 * The rail's word for one Device of a Stencil group: "Switches" reads "Switch",
 * "Cameras" "Camera", "Clocks IP" "Clock IP" (bughunt 21: it read "Switche").
 * A word in capitals (LENS) is a name, not a plural, and stays.
 */
export function kindWord(category: string): string {
  const words = category.trim().split(/\s+/);
  const at = words.findIndex((word) => /[a-z]s$/.test(word));
  if (at < 0) return category.trim();
  const word = words[at]!;
  words[at] = /(ch|sh|x|ss)es$/i.test(word) ? word.slice(0, -2) : word.slice(0, -1);
  return words.join(" ");
}
