// The agent's side of the proof: the thirteen steps of "Rebuild an existing set
// (AI-pointed)" in docs/agents/plot-for-agents.md, walked with `plot` commands
// only. Every fact comes off the issued set through `plot plan text`; the
// architect's plan and the site aerial are the only other files.
import { mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { readSet } from "./read-set.mjs";
import { readFacts } from "./read-facts.mjs";
import { placeDevices, settleDevices } from "./rebuild-devices.mjs";
import { rebuildSite } from "./rebuild-site.mjs";
import { homeRuns, rebuildClosets } from "./rebuild-closets.mjs";
import { snapToSymbols } from "./symbols.mjs";
import { checkLengths } from "./lengths.mjs";

export async function rebuild({ plot, job, handed, scratch }) {
  mkdirSync(scratch, { recursive: true });
  const steps = [];
  const step = (words) => steps.push(words);
  // What he handed over: the old set, the architect's floor plan (the other PDF) and the site aerial (a picture).
  const files = readdirSync(handed);
  const set = path.join(handed, "set.pdf");
  const plan = path.join(handed, files.find((f) => /\.pdf$/i.test(f) && f !== "set.pdf"));
  const aerial = path.join(handed, files.find((f) => /\.(png|jpe?g)$/i.test(f)));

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

  // 3. Plan Sheets as the Drawing List names them; the architect's plan under the first.
  const plans = facts.sheets.filter((sheet) => sheet.number.startsWith("B"));
  for (const [i, sheet] of plans.entries()) {
    if (i > 0) plot("sheet", "add", job, "--section", "B", "--name", sheet.title, "--floor", 1);
    plot("sheet", "title", job, sheet.number, "--field", "drawingTitle", "--value", sheet.title);
  }
  plot("sheet", "plan", job, "B01", "--file", plan);
  step(`Placed the architect's plan on B01; ${plans.length} plan Sheets.`);

  // 4 and 5. Typicals matched to the library by the Legend's titles, each Block's set first; then the Devices from their tags.
  const placed = placeDevices({ plot, job, pages, facts, scratch });
  step(`Typicals in the Legend: ${facts.typicals.map((t) => `${t.code} (library ${facts.libraryCodes[t.code] ?? "none"})`).join(", ")}.`);
  step(`Placed ${placed.count} Devices from their tags on ${placed.sheets.join(", ")}.`);

  // 6. The site plan's aerial, its scale and the lines and notes over it.
  const site = rebuildSite({ plot, job, pages, facts, aerial, scratch });
  if (site) step(site);

  // 7 to 9. Closets and each Device's closet, switch ports by CSV, door names and Typical numbers.
  for (const line of rebuildClosets({ plot, job, pages, facts, scratch })) step(line);

  // 10. Each Device onto its symbol in the old set, until none moves.
  const snap = () => {
    const moves = [];
    for (let pass = 0; pass < 4; pass += 1) {
      moves.push(snapToSymbols({ plot, job, pages, facts, scratch }));
      if (moves.at(-1) === 0) break;
    }
    return moves;
  };
  step(`Moved Devices onto their symbols in the old set (${snap().join(", ")} a pass).`);

  // 11. Home runs, once the Devices sit where they belong.
  for (const line of homeRuns({ plot, job, pages, facts, scratch })) step(line);

  // 12. Check against the old set: tags where the old tags print, symbols again, cable lengths.
  step(settleDevices({ plot, job, pages, facts, scratch }));
  const again = snap();
  if (again.some((n) => n > 0)) step(`Moved ${again.join(", ")} more onto their symbols; ${settleDevices({ plot, job, pages, facts, scratch })}`);
  step(checkLengths({ plot, job, facts, scratch }));
  // 13. The old set's issue, once every Device sits where the old set has it: an issue keeps the
  // door numbers and cable tags it went out with (bughunt 32), so it goes on last.
  const r = facts.revision;
  if (r) {
    plot("front", "revision", job, "--number", r.number, "--date", r.date, "--description", r.description, "--basis", r.basis, "--by", r.by);
    step(`Issue ${r.number} on ${r.date}: ${r.description}.`);
  }
  return steps;
}
