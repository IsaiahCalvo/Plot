import type { PlotDocument } from "../document/model.ts";
import { issuedSheets } from "../document/print.ts";
import { titleBlockOverflows, titleBlockUnprintable } from "../document/title-block-fit.ts";
import { networkWarnings } from "../document/issue-network.ts";
import { tbdTypicals, tbdTypicalText, tbdWarnings, tbdWarningText } from "../document/typical-issue.ts";
import { modelProblems } from "../document/links/document.ts";
import { setWarnings, setWarningText } from "../document/issue-checks.ts";
import { panelJob } from "../document/panel-layout/index.ts";
import { typicalGaps, typicalGapText } from "../document/typical-numbers.ts";

/**
 * Every warning the desk's Issue dialog lists before the PDF goes out
 * (src/sheet/print-ui.ts printPromptFrom), as plain lines, in the dialog's
 * order. `plot job issue` replies with them, so an agent sees what Isaiah
 * would: title block fit, Patching cells, TBD Typicals, link problems, set
 * gaps, panel findings and Typical numbers that skip (CLI-E2E-2).
 */
export function issueWarnings(document: PlotDocument): string[] {
  const sheets = issuedSheets(document);
  const out: string[] = [];
  for (const item of titleBlockOverflows(sheets)) out.push(`${item.sheetNumber} ${item.label} prints over the next box.`);
  const seen = new Set<string>();
  for (const item of titleBlockUnprintable(sheets)) {
    const key = `${item.field} ${item.letters.join("")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(`${item.sheetNumber} ${item.label}: ${item.letters.join(" ")} ${item.letters.length === 1 ? "prints" : "print"} as ?.`);
  }
  for (const item of networkWarnings(document)) out.push(`Patching Schedule, ${item.tag}: ${item.text}`);
  for (const item of tbdTypicals(document)) out.push(tbdTypicalText(item));
  for (const item of tbdWarnings(document)) out.push(tbdWarningText(item));
  for (const item of modelProblems(document)) out.push(item.text);
  for (const item of setWarnings(document)) out.push(setWarningText(item));
  // A finding that belongs to no panel yet (a wireless lock with no gateway) has no name to lead with (Daybright, hub job 143 gap 4).
  for (const item of panelJob(document).findings) out.push(item.panel ? `${item.panel}: ${item.text}` : item.text);
  for (const gap of typicalGaps(document.typicals)) out.push(`${typicalGapText(gap)} Run plot typical renumber to do it.`);
  return out;
}
