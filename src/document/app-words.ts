/**
 * A check's words as the app shows them. The same line serves the command line, where it ends in the command that
 * mends it ("Pick a bigger rack: plot closet wall <job> "MDF" --rack auto."). In the app that is code he can't type,
 * so the command goes and the advice stays: "Pick a bigger rack."
 */
const GROUPS = "block|bom|cable|closet|cover|device|equipment|front|gear|job|keynote|labor|legend|link|override|paging|panel|pathway|riser|schedule|sheet|typical|view";
const COMMAND = new RegExp(`\\bplot (?:${GROUPS})\\b`);
/** A command, up to the end of its sentence, a ";", a ")" or the next choice (", or …"). Quoted names and "x,y" stay part of it. */
const REST = `plot (?:${GROUPS})\\b(?:"[^"]*"|\\([^)]*\\)|\\.(?=\\S)|,(?! or )|[^".,;)(])*`;

const STEPS: readonly (readonly [RegExp, string])[] = [
  // "(plot panel place <job> MDF)", "(--existing on --cables N1)".
  [new RegExp(` \\((?:\`?plot (?:${GROUPS})\\b|--)(?:"[^"]*"|[^)"])*\\)`, "g"), ""],
  // A sentence that is a command: "Run plot panel assign …."
  [new RegExp(`(?<=\\. |^)(?:Run )?${REST}(?:\\.(?= |$)|$)`, "g"), ""],
  // "give it its CAT6, plot device set <job> W --cable A1, and land it on"
  [new RegExp(`, plot (?:${GROUPS})\\b(?:"[^"]*"|[^",.])*(?=, and )`, "g"), ""],
  // "from their card, or with plot device set --closet."
  [new RegExp(`,? (?:or|then)(?: with)? ${REST}(?:; for a part the library lacks, --as (?:"[^"]*"|[^)".])*)?`, "g"), ""],
  // "Pick one with plot panel supply.", "Pick a bigger rack: plot closet wall …"
  [new RegExp(`(?:[:;,]| with)? \`?${REST}\`?`, "g"), ""],
];

export function appWords(text: string): string {
  if (!COMMAND.test(text)) return text;
  let out = text;
  for (const [find, put] of STEPS) out = out.replace(find, put);
  // A sentence left that only explains a typed switch ("Give --at twice when …") goes too.
  const sentences = out.replace(/ from the command line/g, "").split(/(?<=[.!?]) +(?=[A-Z])/);
  const plain = sentences.filter((one) => !/(?:^|\s)--[a-z]/i.test(one));
  out = (plain.length > 0 ? plain : sentences).join(" ").replace(/ {2,}/g, " ").replace(/ ([.,;)])/g, "$1").replace(/[:,;]\s*$/, "").trim();
  if (!out) return text;
  return /[.!?)]$/.test(out) ? out : `${out}.`;
}
