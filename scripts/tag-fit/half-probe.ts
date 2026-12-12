import { readdirSync } from "node:fs";
import { join } from "node:path";
import { readPlot } from "../../src/document/plot-store.ts";
import { allSheets } from "../../src/document/sheet.ts";
import { shownDevices, taggedDevices, sheetBubbleIn, sheetBubbleWordPt } from "../../src/document/print-devices.ts";
import { bubbleWordsIn, bubbleWordsOf, bubblesOn } from "../../src/document/tag-bubble.ts";

// Per job: how many bubbles print "--" in one half, which half, and how hard words are pressed.
const root = process.env.PLOT_JOBS_ROOT!;
const only = process.argv[2];
for (const job of readdirSync(root)) {
  if (only && !job.includes(only)) continue;
  const plt = readdirSync(join(root, job)).find((f) => f.endsWith(".plt"));
  if (!plt) continue;
  const { document } = readPlot(join(root, job, plt));
  if (!bubblesOn(document as never)) { console.log(job, "no bubbles"); continue; }
  let n = 0, noCable = 0, noTyp = 0, nameOnly = 0, pressed = 0, hard = 0, minPress = 1, minPt = 99;
  const samples = new Map<string, number>();
  for (const sheet of allSheets(document)) {
    const tagged = taggedDevices(document as never, shownDevices(document as never, sheet));
    if (!tagged.length) continue;
    const d = sheetBubbleIn(document as never, tagged);
    if (!d) continue;
    const wordPt = sheetBubbleWordPt(document as never, tagged, d);
    for (const device of tagged) {
      const raw = bubbleWordsOf(document as never, device);
      const w = bubbleWordsIn(raw, d, (document as never as { tagSizePt?: number }).tagSizePt ?? 13.5, wordPt);
      n++;
      if (raw.nameOnly) { nameOnly++; continue; }
      if (w.cable === "--" || w.cable === "") noCable++;
      if (w.typical === "--" || w.typical === "") noTyp++;
      const p = Math.min(w.squeeze?.name ?? 1, w.squeeze?.cable ?? 1, w.squeeze?.typical ?? 1);
      if (p < 1) { pressed++; if (p < 0.75) { hard++; const k = `${raw.cable}|${raw.typical}`; samples.set(k, (samples.get(k) ?? 0) + 1); } }
      minPress = Math.min(minPress, p);
      minPt = Math.min(minPt, w.sizePt ?? 13.5);
    }
  }
  const top = [...samples].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, c]) => `${k} x${c}`).join("; ");
  console.log(`${job}: tags ${n}, nameOnly ${nameOnly}, no cable ${noCable}, no typical ${noTyp}, pressed ${pressed} (hard ${hard}, least ${minPress.toFixed(2)}), least pt ${minPt.toFixed(1)} | ${top}`);
}
