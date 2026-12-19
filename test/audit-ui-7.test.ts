import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawWallScene } from "../src/document/print-walls.ts";
import { wallScene } from "../src/document/wall-scene.ts";
import { detailItems } from "../src/document/detail-layout.ts";
import { typicalHeading } from "../src/document/typicals.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { clearBarSpot, type Box } from "../src/sheet/selection-bar-pick.ts";

/** UI and print audit, round 7 (docs/ui/audit-ui/ROUND-7.md): one test per fix. */

type Action = Parameters<typeof applyAction>[0]["action"];
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (doc: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);

function wallOps(fill: "solid" | "hatch" | "none"): string {
  let doc = apply(createProject({ name: "Edge" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  doc = apply(doc, { type: "drawWalls", sheetId: "B1", points: [P(2, 2), P(12, 2), P(12, 8), P(2, 8)], closed: true, thicknessIn: 0.2 });
  const ids = findSheet(doc, "B1")!.shapes.filter((s) => s.geom.kind === "wall").map((s) => s.id);
  doc = apply(doc, { type: "editWalls", sheetId: "B1", edit: { op: "fill", shapeIds: ids, fill } });
  const sheet = findSheet(doc, "B1")!;
  const page = new PdfPageBuilder();
  drawWallScene(page, sheet, wallScene(sheet));
  return page.build().operators;
}

const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom });

describe("UI audit 7", () => {
  it("prints a Solid wall's faces a step darker than its gray poche, as the desk draws them", () => {
    const edge = "0.549 0.549 0.549 RG";
    expect(wallOps("solid")).toContain(edge);
    expect(wallOps("hatch")).not.toContain(edge);
    expect(wallOps("none")).not.toContain(edge);
  });

  it("keeps the selection bar off a page's title when the pick sits under it", () => {
    const view = box(0, 0, 1000, 800);
    const title = box(300, 70, 700, 82);
    const rows = [100, 112, 124, 136].map((top) => box(300, top, 700, top + 10));
    const tabs = box(0, 8, 900, 38);
    const pick = rows[0]!;
    const spot = clearBarSpot({ box: pick, view, left: 400, w: 280, h: 38, gap: 8, words: [title, ...rows.slice(1)], blocks: [tabs] });
    const bar = box(spot.left, spot.top, spot.left + 280, spot.top + 38);
    const covers = (word: Box) => bar.right > word.left && bar.left < word.right && bar.bottom > word.top && bar.top < word.bottom;
    expect([title, tabs, ...rows.slice(1)].some(covers)).toBe(false);
  });

  it("leaves the bar plain above the pick when nothing is in the way", () => {
    const spot = clearBarSpot({ box: box(400, 300, 500, 310), view: box(0, 0, 1000, 800), left: 310, w: 280, h: 38, gap: 8, words: [] });
    expect(spot).toEqual({ left: 310, top: 254 });
  });

  it("breaks a long detail subtitle at its comma, never inside a part", () => {
    const library = builtinTypicalsLibrary();
    const long = library.typicals.find((t) => typicalHeading(t).includes("Main-Entrance Intercom Door, Electric Strike, REX Motion Sensor"));
    expect(long).toBeDefined();
    const items = detailItems({ typicals: [long!, long!, long!], cableTypes: [], columns: 3, w: 32.5, h: 22.9 });
    const titles = items.flatMap((item) => (item.kind === "text" && item.bold ? [item.text] : [])).slice(0, 3);
    expect(titles[1]).toMatch(/Intercom Door,$/);
    expect(titles[2]).toBe("Electric Strike, REX Motion Sensor");
  });
});
