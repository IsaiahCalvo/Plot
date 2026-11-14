import { describe, expect, it } from "vitest";
import { pageSources } from "../src/document/page-sources.ts";
import { rightFeedLabel } from "../src/document/riser/riser-draw-links.ts";
import { unitsFor } from "../src/document/riser/riser-geom.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { riserSheets, schoolJob, withClosets } from "./riser-helpers.ts";

const JOBS = "/mnt/project-files/clickup-rebuilds/jobs";

async function job(file: string) {
  const fs = await import("node:fs");
  if (!fs.existsSync(file)) return null;
  const { parsePlot } = await import("../src/document/index.ts");
  return parsePlot(fs.readFileSync(file, "utf8"));
}

describe("the riser page card's Closets row", () => {
  it("names the closets this page draws", () => {
    const doc = withClosets(schoolJob(1, { cameras: 2, doors: 0 }), [
      { id: "mdf", name: "MDF", floor: 1 },
      { id: "idf", name: "IDF 1", floor: 1 },
    ]);
    const row = pageSources(doc, riserSheets(doc)[0]!).from.find((link) => link.label === "Closets");
    expect(row?.words).toBe("MDF, IDF 1");
  });

  it("counts them past four, and only this page's (Adelphi: 30 closets on the job, 6 on C02)", async () => {
    const doc = await job(`${JOBS}/Adelphi University/Adelphi University Garden City Campus.plt`);
    if (!doc) return;
    const sheet = riserSheets(doc).find((one) => one.id === "C2")!;
    expect(pageSources(doc, sheet).from.find((link) => link.label === "Closets")?.words).toBe("6 closets");
  });
});

describe("words after edits keep off the lines", () => {
  const u = unitsFor(36, 24);
  const trace = { kind: "closet", id: "c" } as const;
  const texts = (items: ReturnType<typeof rightFeedLabel>) => items.flatMap((item) => (item.kind === "text" ? [item] : []));

  it("a count under the feed stops short of another trunk below it (St Leos after a send)", () => {
    // The own trunk leaves upward; another trunk 40 u right of the tick runs down past the feed.
    const words = texts(rightFeedLabel(u, 100, 200, "(3) L1, (3) L3, (3) L4", { x: 112, lo: 100, hi: 200 }, trace, { underTo: 140 }));
    expect(words.length).toBeGreaterThan(1);
    for (const item of words) expect(item.x).toBeLessThan(u.x(140));
  });

  it("a campus page's wireless words stay inside the building's box after sends (Paramus)", async () => {
    let doc = await job(`${JOBS}/Paramus Schools Poles/Paramus Public Schools Camera Poles.plt`);
    if (!doc) return;
    const { applyAction } = await import("../src/document/index.ts");
    const { buildRiserModel } = await import("../src/document/riser/riser-model.ts");
    const { closetPlanOf } = await import("../src/document/closets.ts");
    const { textWidth } = await import("../src/document/riser/riser-items.ts");
    // Every third group sent to the next closet round, as the collision probe's --resend does.
    const plan = closetPlanOf(doc);
    for (const [i, group] of buildRiserModel(doc).groups.entries()) {
      if (i % 3) continue;
      const at = plan.closets.findIndex((c) => c.id === group.closetId);
      doc = applyAction({ document: doc, action: { type: "setHomeCloset", deviceIds: group.deviceIds, closetId: plan.closets[(at + 1) % plan.closets.length]!.id } });
    }
    const campus = riserSheets(doc).map((sheet) => riserItemsForSheet(doc!, sheet)).find((items) => items.some((item) => item.kind === "text" && item.text === "Backbone cables between closets"))!;
    const buildings = campus.flatMap((item) => (item.kind === "box" && item.dash && !item.trace ? [item] : []));
    const radio = campus.flatMap((item) => (item.kind === "text" && /Wireless|PTP-/.test(item.text) ? [item] : []));
    expect(radio.length).toBeGreaterThan(0);
    for (const item of radio) {
      const end = item.x + textWidth(item.text, item.sizePt, item.bold);
      expect(buildings.some((box) => item.x >= box.x && end <= box.x + box.w)).toBe(true);
    }
  });
});
