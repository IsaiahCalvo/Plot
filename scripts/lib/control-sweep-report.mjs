// The control sweep's verdicts and its Markdown table.

/**
 * ok: something moved that fits the surface. dead: nothing moved.
 * unseen: a pick on a selected thing changed the saved job but not the desk.
 * broken: the sweep could not use it. skip: disabled or a file chooser.
 * quiet: only the DOM moved, nothing on screen: often a dead control with a focus mark.
 */
export function verdict(surface, row) {
  if (row.action === "disabled" || row.action === "file") return "skip";
  if (row.note.startsWith("could not")) return "broken";
  if (row.signals.length === 0) return "dead";
  if (row.signals.length === 1 && row.signals[0] === "dom") return "quiet";
  if (surface.deskShows && !row.action.startsWith("clicked") && row.signals.includes("saved") && !row.signals.includes("desk")) return "unseen";
  return "ok";
}

const cell = (value) => String(value ?? "").replaceAll("|", "\\|").replace(/\s+/g, " ").trim();

export function reportMarkdown(rows) {
  const look = rows.filter((r) => r.verdict !== "ok" && r.verdict !== "skip");
  const lines = [
    "# Control sweep, last run",
    "",
    `Made by scripts/control-sweep.mjs. ${rows.length} tries, ${look.length} to look at.`,
    "",
    "| Verdict | Where | Control | Did | What moved | Note |",
    "| --- | --- | --- | --- | --- | --- |",
    ...look.map((r) => `| ${r.verdict} | ${cell(r.surface)} | ${cell(r.control)} | ${cell(r.action)} | ${cell(r.signals?.join(", ") || "nothing")} | ${cell(r.note || r.domPeek)} |`),
    "",
    "## Every try",
    "",
    "| Verdict | Where | Control | Did | What moved |",
    "| --- | --- | --- | --- | --- |",
    ...rows.map((r) => `| ${r.verdict} | ${cell(r.surface)} | ${cell(r.control)} | ${cell(r.action)} | ${cell(r.signals?.join(", ") || "nothing")} |`),
    "",
  ];
  return lines.join("\n");
}
