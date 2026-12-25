/**
 * A Cable Type's use and words as one phrase: "Fiber Optic Backbone, 12 Strand, OM3 Multimode". Words typed that
 * already open with the use print it once: N1 edited to "Fiber Optic Backbone, 12 Strand, ..." printed "Fiber Optic
 * Backbone, Fiber Optic Backbone, 12 Strand" on the parts list (blind test set 8, job 03 bug 5).
 */
export function cableWords(type: { readonly application: string; readonly description: string }, join = ", "): string {
  const use = type.application.trim();
  const words = type.description.trim();
  if (!use) return words;
  if (!words) return use;
  const bare = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (bare(words) === bare(use) || bare(words).startsWith(`${bare(use)} `)) return words;
  if (bare(use).endsWith(` ${bare(words)}`)) return use;
  return `${use}${join}${words}`;
}
