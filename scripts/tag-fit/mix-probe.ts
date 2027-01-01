import { readdirSync } from "node:fs";
import { join } from "node:path";
import { readPlot } from "../../src/document/plot-store.ts";
import { bubbleTextOf, bubblesOn, loneHalfOf } from "../../src/document/tag-bubble.ts";

// Per job: tags with no cable, tags with no Typical, and who they are when the job has both.
const root = process.env.PLOT_JOBS_ROOT!;
for (const job of readdirSync(root)) {
  const plt = readdirSync(join(root, job)).find((f) => f.endsWith(".plt"));
  if (!plt) continue;
  const { document } = readPlot(join(root, job, plt));
  if (!bubblesOn(document as never)) continue;
  const noC: string[] = [], noT: string[] = [];
  let n = 0;
  for (const d of document.devices) {
    if (d.placement.kind !== "placed") continue;
    const t = bubbleTextOf(document as never, d);
    if (t.nameOnly) continue;
    n++;
    if (!t.cable) noC.push(`${d.name}|${t.typical}`);
    if (!t.typical) noT.push(`${d.name}|${t.cable}`);
  }
  if (noC.length || noT.length) console.log(`${job}: ${n} tags, lone=${loneHalfOf(document as never)}, noCable ${noC.length} [${noC.slice(0, 4).join(" ")}], noTypical ${noT.length} [${noT.slice(0, 6).join(" ")}]`);
}
