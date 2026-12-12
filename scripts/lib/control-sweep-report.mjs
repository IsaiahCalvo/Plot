// The control sweep's verdicts and its Markdown table.

/**
 * ok: something moved that fits the surface. dead: nothing moved.
 * unseen: a pick on a selected thing changed the saved job but not the desk.
 * broken: the sweep could not use it. skip: disabled or a file chooser.
 * quiet: only the DOM moved, nothing on screen: often a dead control with a focus mark.
 * offpaper: on a surface that prints, the job changed but the issued PDF did not.
 */
export function verdict(surface, row) {
  if (row.action === "disabled") return "skip";
  if (row.note.startsWith("could not")) return "broken";
  // Sweep 3: a valid value the app turned down, or a typed cell that shows something else.
  if (row.said) return "refused";
  if (row.took === false) return "nottaken";
  if (row.signals.length === 0) return "dead";
  if (row.signals.length === 1 && row.signals[0] === "dom") return "quiet";
  if (surface.deskShows && !row.action.startsWith("clicked") && row.signals.includes("saved") && !row.signals.includes("desk")) return "unseen";
  if (row.paper === "") return "offpaper";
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
    ...look.map((r) => `| ${r.verdict} | ${cell(r.surface)} | ${cell(r.control)} | ${cell(r.action)} | ${cell(r.signals?.join(", ") || "nothing")} | ${cell([r.note || r.domPeek, r.said ? `said: ${r.said}` : "", r.saved?.length ? `saved: ${r.saved.join(", ")}` : "", r.paper ? `PDF: ${r.paper}` : ""].filter(Boolean).join(" · "))} |`),
    "",
    "## Every try",
    "",
    "| Verdict | Where | Control | Did | What moved | PDF |",
    "| --- | --- | --- | --- | --- | --- |",
    // Sweep 5: a check moves no signals; what it found is its note.
    ...rows.map((r) => `| ${r.verdict} | ${cell(r.surface)} | ${cell(r.control)} | ${cell(r.action)} | ${cell(r.signals?.join(", ") || r.note || "nothing")} | ${cell(r.paper === undefined ? "" : r.paper || "no change")} |`),
    "",
  ];
  return lines.join("\n");
}
