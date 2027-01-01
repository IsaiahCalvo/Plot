import { readdirSync } from "node:fs";
import { join } from "node:path";
import { readPlot } from "../../src/document/plot-store.ts";
import { allSheets, viewportBoxInches } from "../../src/document/sheet.ts";
import { paperTagsFor, shownDevices, taggedDevices, tagFitOf, sheetBubbleWordPt } from "../../src/document/print-devices.ts";

const root = process.env.PLOT_JOBS_ROOT!;
const only = process.argv[2];
for (const job of readdirSync(root)) {
  if (only && !job.includes(only)) continue;
  const plt = readdirSync(join(root, job)).find((f) => f.endsWith(".plt"));
  if (!plt) continue;
  const read = readPlot(join(root, job, plt));
  const document = process.env.FIT ? { ...read.document, tagFit: process.env.FIT } as typeof read.document : read.document;
  console.log(job, "fit", tagFitOf(document as never));
  for (const sheet of allSheets(document)) {
    const shown = shownDevices(document, sheet);
    if (shown.length === 0) continue;
    const t0 = Date.now();
    const tags = paperTagsFor(document as never, sheet);
    const ms = Date.now() - t0;
    const view = viewportBoxInches(sheet);
    let led = 0, far = 0, sumD = 0, dia = 0, overlap = 0;
    const circles: { x: number; y: number; r: number }[] = [];
    for (const d of shown) {
      const tag = tags.get(d.id);
      if (!tag) continue;
      const r = (tag.box.right - tag.box.left) / 2;
      dia = r * 2;
      const dx = (tag.box.left + tag.box.right) / 2, dy = (tag.box.top + tag.box.bottom) / 2;
      const dist = Math.hypot(dx, dy);
      sumD += dist / (2 * r);
      if (tag.leader) led++;
      if (dist > 4 * r) far++;
      circles.push({ x: d.placement.xIn + dx, y: d.placement.yIn + dy, r });
    }
    for (let i = 0; i < circles.length; i++) for (let j = i + 1; j < circles.length; j++) if (Math.hypot(circles[i]!.x - circles[j]!.x, circles[i]!.y - circles[j]!.y) < circles[i]!.r + circles[j]!.r - 0.002) overlap++;
    const xs = shown.map((d) => d.placement.xIn), ys = shown.map((d) => d.placement.yIn);
    const hull = (Math.max(...xs) - Math.min(...xs) + dia) * (Math.max(...ys) - Math.min(...ys) + dia);
    const cover = (circles.length * Math.PI * (dia / 2) ** 2) / hull;
    console.log(`${job} ${(sheet as { number?: string }).number ?? sheet.id} shown=${shown.length} tags=${tags.size} dia=${(dia * 34).toFixed(1)}pt sym=${(shown[0]!.placement.widthIn * 34).toFixed(1)}pt word=${(sheetBubbleWordPt(document as never, taggedDevices(document as never, shown), dia) * 0.472).toFixed(2)}pt led=${led} far=${far} meanDist=${(sumD / Math.max(1, tags.size)).toFixed(2)}D overlap=${overlap} cover=${(cover * 100).toFixed(0)}% view=${view.w.toFixed(1)}x${view.h.toFixed(1)} ${ms}ms`);
  }
}
