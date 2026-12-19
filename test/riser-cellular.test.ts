import { describe, expect, it } from "vitest";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { textWidth } from "../src/document/riser/riser-items.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { act, riserSheets, schoolJob, withClosets } from "./riser-helpers.ts";

/** West Milford park (job 57): pole cameras on their own cellular gateways land in no closet. */
function parkJob() {
  let doc = schoolJob(1, { cameras: 4, doors: 0 });
  doc = withClosets(doc, [{ id: "idf", name: "IDF", floor: 1 }]);
  const cell = doc.devices.slice(0, 2).map((device) => device.id);
  doc = act(doc, { type: "setDevicesField", deviceIds: cell, field: "reach", value: "Cell" });
  return act(doc, { type: "setHomeCloset", deviceIds: cell, closetId: "none" });
}

describe("cell-linked Devices on the riser", () => {
  it("lists the cameras that reach the cloud by cell and land in no closet", () => {
    const doc = parkJob();
    const cellular = buildRiserModel(doc).cellular ?? [];
    expect(cellular).toHaveLength(1);
    expect(cellular[0]!.head).toBe("To Cameras (Typ. of 2):");
    expect(cellular[0]!.deviceIds).toEqual(doc.devices.slice(0, 2).map((device) => device.id));
  });

  it("draws them on a dashed run from a cell cloud, inside the Sheet", () => {
    const doc = parkJob();
    const sheet = riserSheets(doc)[0]!;
    const items = riserItemsForSheet(doc, sheet);
    const words = items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toContain("Cellular");
    expect(words).toContain("To Cameras (Typ. of 2):");
    expect(items.some((item) => item.kind === "path" && item.dash)).toBe(true);
    const box = viewportBoxInches(sheet);
    for (const item of items) if (item.kind === "text") expect(item.y).toBeGreaterThan(0), expect(item.y).toBeLessThan(box.h);
  });

  it("leaves a cell camera that is homed to a closet on its closet's branch", () => {
    let doc = parkJob();
    doc = act(doc, { type: "setHomeCloset", deviceIds: doc.devices.map((device) => device.id), closetId: "idf" });
    expect(buildRiserModel(doc).cellular).toBeUndefined();
  });
});

describe("closets side by side keep inside the Sheet", () => {
  it("widens a column for a box and name too wide for it, never past the Sheet's edge (West Milford park, job 57)", () => {
    let doc = schoolJob(1, { cameras: 6, doors: 0 });
    doc = withClosets(doc, [
      { id: "idf", name: "IDF", floor: 1 },
      { id: "p1", name: "Playground Pole", floor: 1, room: "Existing Pole near the Playground" },
      { id: "p2", name: "Parking Lot Pole", floor: 1, room: "Existing Pole near the Parking Lot" },
    ]);
    const ids = doc.devices.map((device) => device.id);
    doc = act(doc, { type: "setHomeCloset", deviceIds: ids.slice(0, 2), closetId: "idf" });
    doc = act(doc, { type: "setHomeCloset", deviceIds: ids.slice(2, 4), closetId: "p1" });
    doc = act(doc, { type: "setHomeCloset", deviceIds: ids.slice(4), closetId: "p2" });
    const sheet = riserSheets(doc)[0]!;
    const w = viewportBoxInches(sheet).w;
    for (const item of riserItemsForSheet(doc, sheet)) {
      const right = item.kind === "box" ? item.x + item.w : item.kind === "line" ? Math.max(item.x1, item.x2) : item.kind === "text" && item.anchor === "start" ? item.x + textWidth(item.text, item.sizePt, item.bold === true) : 0;
      expect(right).toBeLessThanOrEqual(w + 1e-6);
    }
  });
});

describe("a lock supply with no panel on the plan", () => {
  it("draws the intercom door's lock supply in its closet, its lock power landing on it (Harrington Park, job 54)", async () => {
    const fs = await import("node:fs");
    const file = "/mnt/project-files/clickup-rebuilds/jobs/Harrington Park/Borough of Harrington Park, Municipal Building Cameras and Intercom.plt";
    if (!fs.existsSync(file)) return;
    const { parsePlot } = await import("../src/document/index.ts");
    const doc = parsePlot(fs.readFileSync(file, "utf8"));
    const heads = buildRiserModel(doc).closets.flatMap((info) => info.headEnd);
    const supply = heads.find((head) => head.power);
    expect(supply?.name).toBe("LPS-1");
    expect(supply?.codes).toBe("L4,E1,E2");
    const words = riserItemsForSheet(doc, riserSheets(doc)[0]!).flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toContain("LPS-1");
    expect(words).toContain("L4,E1,E2");
  });
});
