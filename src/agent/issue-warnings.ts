import { doubleBuyWarnings } from "../document/double-buy.ts";
import type { PlotDocument } from "../document/model.ts";
import { issuedSheets } from "../document/print.ts";
import { titleBlockOverflows, titleBlockUnprintable } from "../document/title-block-fit.ts";
import { networkWarnings } from "../document/issue-network.ts";
import { tbdTypicals, tbdTypicalText, tbdWarnings, tbdWarningText } from "../document/typical-issue.ts";
import { modelProblems } from "../document/links/document.ts";
import { setWarnings, setWarningText, type SetWarning } from "../document/issue-checks.ts";
import { panelJob } from "../document/panel-layout/index.ts";
import { panelCommandRef } from "../document/wireless-panel-hint.ts";
import { typicalGaps, typicalGapText } from "../document/typical-numbers.ts";
import { preampPortClashes } from "../document/systems/preamp-ports.ts";

/**
 * One finding Issue lists. `owed`: the set prints the gap as TBD or field verify on purpose, so it is said, not a
 * fault (a TBD Typical or cable, a closet marked verify in field, a wall not yet surveyed; also a school-system
 * check's note, which is advice): job check passes it, as
 * its cables check passes a length printed TBD. Every other finding fails job check (blind tests 01, 03, 05: job
 * check said ok while Issue warned of a blank plan, three doors with no Typical and a 425 ft reader run).
 */
export type IssueFinding = { readonly text: string; readonly owed?: true };

const OWED_SET_KINDS = new Set<SetWarning["kind"]>(["closetToVerify", "wallNotSurveyed", "schematicPlan"]);

/**
 * A school-system check's "(note)" is advice, not a fault: the clock checker always notes where the bells come from
 * once a job has a master clock, so a clock job could never pass job check (Dover annex, job 175 gap 2).
 */
function owedSetWarning(item: SetWarning): boolean {
  return OWED_SET_KINDS.has(item.kind) || (item.kind === "switchFull" && item.cables <= item.open) || (item.kind === "noLength" && Boolean(item.asked || item.noSpot)) || (item.kind === "system" && (item.finding.level === "info" || item.finding.owed === true));
}

/**
 * Every finding the desk's Issue dialog lists before the PDF goes out
 * (src/sheet/print-ui.ts printPromptFrom), in the dialog's order: title block
 * fit, Patching cells, TBD Typicals, link problems, set gaps, panel findings
 * and Typical numbers that skip (CLI-E2E-2). `plot job issue` replies with
 * them as warnings, and `plot job check` reads the same list.
 */
export function issueFindings(document: PlotDocument): IssueFinding[] {
  const sheets = issuedSheets(document);
  const out: IssueFinding[] = [];
  const fault = (text: string) => out.push({ text });
  const owed = (text: string) => out.push({ text, owed: true });
  for (const item of titleBlockOverflows(sheets)) fault(`${item.sheetNumber} ${item.label} prints over the next box.`);
  const seen = new Set<string>();
  for (const item of titleBlockUnprintable(sheets)) {
    const key = `${item.field} ${item.letters.join("")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    fault(`${item.sheetNumber} ${item.label}: ${item.letters.join(" ")} ${item.letters.length === 1 ? "prints" : "print"} as ?.`);
  }
  for (const item of networkWarnings(document)) fault(`Patching Schedule, ${item.tag}: ${item.text}`);
  // "A warning, not a stop: a set can go out with a TBD" (typical-issue.ts).
  for (const item of tbdTypicals(document)) owed(tbdTypicalText(item));
  for (const item of tbdWarnings(document)) owed(tbdWarningText(item));
  for (const item of modelProblems(document)) fault(item.text);
  for (const text of preampPortClashes(document as never)) fault(text);
  for (const item of setWarnings(document)) (owedSetWarning(item) ? owed : fault)(setWarningText(item));
  // A finding that belongs to no panel yet (a wireless lock with no gateway) has no name to lead with (Daybright, hub job 143 gap 4).
  // Two buildings that each have an ACP-1-01 lead with the building, as the commands take it (blind test set 10 job 02
  // round 2 bug 2: "ACP-1-01:" twice, with no word of which school).
  const panels = panelJob(document);
  for (const item of panels.findings) {
    const build = item.panelId ? panels.builds.find((one) => one.panel.device.id === item.panelId) : undefined;
    const name = build ? panelCommandRef(document, panels.builds, build) : item.panel;
    fault(name ? `${name}: ${item.text}` : item.text);
  }
  // A line typed under Other Items for what Plot now buys itself (double-buy.ts; blind test 6 job 04 round 5).
  for (const text of doubleBuyWarnings(document as never)) fault(text);
  for (const gap of typicalGaps(document.typicals)) fault(`${typicalGapText(gap)} Run plot typical renumber to do it.`);
  return out;
}

/** The lines `plot job issue` replies with: every finding, as Issue lists it. */
export function issueWarnings(document: PlotDocument): string[] {
  return issueFindings(document).map((item) => item.text);
}
