// The agent's side of the proof: the playbook in docs/agents/plot-for-agents.md
// ("Rebuild an existing set"), walked with `plot` commands only. Every fact
// comes off the issued set through `plot plan text`; the architect's plan and
// the site aerial are the only other files.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { readSet, pageOf } from "./read-set.mjs";
import { readFacts } from "./read-facts.mjs";
import { placeDevices, settleDevices } from "./rebuild-devices.mjs";
import { rebuildSite } from "./rebuild-site.mjs";
import { snapToSymbols } from "./symbols.mjs";
import { checkLengths } from "./lengths.mjs";

export async function rebuild({ plot, job, handed, scratch }) {
  mkdirSync(scratch, { recursive: true });
  const steps = [];
  const step = (words) => steps.push(words);
  const set = path.join(handed, "set.pdf");
  const plan = path.join(handed, "Sample School Floor 1.pdf");
  const aerial = path.join(handed, "Site aerial.png");

  // 1. Read the set: every page's words and its drawing number.
  const pages = readSet(plot, set);
  const facts = readFacts(pages);
  step(`Read ${pages.length} pages; the Drawing List names ${facts.sheets.length} Sheets.`);

  // 2. The job and its title block, from the cover and any page's title block.
  const p = facts.project;
  plot("job", "new", job, "--name", p.name, "--systems", p.systems, "--job-number", p.jobNumber);
  plot("sheet", "title", job, "B01", "--field", "site", "--value", p.site);
  plot("sheet", "title", job, "B01", "--field", "address", "--value", p.address);
  // A status Plot does not list (front set --help) goes in as Custom with its own words.
  const preset = ["Submitted", "For Record", "As Built", "None"].includes(p.status);
  plot("front", "set", job, "--submittalNumber", p.submittal, ...(preset ? ["--status", p.status] : ["--status", "Custom", "--customStatus", p.status]));
  step(`Made ${p.name} (job ${p.jobNumber}, ${p.status}).`);

  // 3. Plan Sheets as the Drawing List names them, each floor plan under its Sheet.
  const plans = facts.sheets.filter((sheet) => sheet.number.startsWith("B"));
  for (const [i, sheet] of plans.entries()) {
    if (i > 0) plot("sheet", "add", job, "--section", "B", "--name", sheet.title, "--floor", 1);
    plot("sheet", "title", job, sheet.number, "--field", "drawingTitle", "--value", sheet.title);
  }
  plot("sheet", "plan", job, "B01", "--file", plan);
  step(`Placed the architect's plan on B01; ${plans.length} plan Sheets.`);

  // 4. Typicals: the Legend's table, each code matched to the EDC library by its title (rebuild-devices.mjs).
  step(`Typicals in the Legend: ${facts.typicals.map((t) => t.code).join(", ")}.`);

  // 5. Devices from the plan Sheets' tags, their Blocks from the schedules.
  const placed = placeDevices({ plot, job, pages, facts, scratch });
  step(`Placed ${placed.count} Devices from their tags on ${placed.sheets.join(", ")}.`);

  // 6. The site plan's aerial, its scale and its words.
  const site = rebuildSite({ plot, job, pages, facts, aerial, scratch });
  if (site) step(site);

  // 7. Closets, homes, patching, door names and Typical numbers; then the set's issue.
  const rest = await import("./rebuild-closets.mjs");
  for (const line of rest.rebuildClosets({ plot, job, pages, facts, scratch })) step(line);

  // 8. Each Device onto its symbol in the old set, then nudged until its tag prints where the old one did.
  const snap = () => {
    const moves = [];
    for (let pass = 0; pass < 4; pass += 1) {
      moves.push(snapToSymbols({ plot, job, pages, facts, scratch }));
      if (moves.at(-1) === 0) break;
    }
    return moves;
  };
  step(`Moved Devices onto their symbols in the old set (${snap().join(", ")} a pass).`);
  for (const line of rest.homeRuns({ plot, job, pages, facts, scratch })) step(line);
  step(settleDevices({ plot, job, pages, facts, scratch }));
  // The tags' nudges can leave a symbol off its old spot (a black-drawn access point has no colored symbol): check once more.
  const again = snap();
  if (again.some((n) => n > 0)) step(`Moved ${again.join(", ")} more onto their symbols; ${settleDevices({ plot, job, pages, facts, scratch })}`);
  // 9. The old Cable Schedule's lengths are facts too: a whole-foot run that rounds a foot long moves a hair.
  step(checkLengths({ plot, job, facts, scratch }));
  return steps;
}

export const norm = (text) => String(text ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export { pageOf };
