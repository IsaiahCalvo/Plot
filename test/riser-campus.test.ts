import { describe, expect, it } from "vitest";
import { deviceHome } from "../src/document/closet-homes.ts";
import { closetPlanOf } from "../src/document/closets.ts";
import { fiberBackboneCables } from "../src/document/closet-actions.ts";
import { inspectIssuePdf } from "../src/document/pdf-write.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { act, riserSheets, schoolJob, withClosets } from "./riser-helpers.ts";

/** A campus: the main school on B1..B2, the gym on B3 (its own floor 1), linked by single-mode fiber. */
function campus() {
  let doc = schoolJob(3, { cameras: 3, doors: 1 });
  doc = act(doc, { type: "setSheetBuildingFloor", sheetId: "B3", buildingFloor: 1 });
  doc = act(doc, { type: "setSheetBuilding", sheetId: "B3", building: "Gym" });
  doc = withClosets(doc, [
    { id: "mdf", name: "MDF", floor: 1, room: "1-03" },
    { id: "idf2", name: "IDF 2", floor: 2 },
    { id: "gym", name: "IDF G", floor: 1, building: "Gym" },
  ]);
  // EDC installs this campus's backbone, so the gym takes the fiber option.
  const gym = closetPlanOf(doc).backbones.find((item) => item.fromClosetId === "gym")!;
  return act(doc, { type: "editBackbone", backboneId: gym.id, cables: fiberBackboneCables(doc.cableTypes, true) });
}

describe("a campus linked by fiber", () => {
  it("homes the gym's Devices to the gym closet and links it to the MDF by single-mode fiber", () => {
    const doc = campus();
    const gymCams = doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === "B3");
    expect(gymCams.every((device) => deviceHome(doc, device)?.closet.id === "gym")).toBe(true);
    const plan = closetPlanOf(doc);
    const gymRun = plan.backbones.find((item) => item.fromClosetId === "gym")!;
    expect(doc.cableTypes.find((type) => type.id === gymRun.cables[0]!.cableTypeId)?.code).toBe("N2");
  });

  it("stands the campus drawing in the middle of the Sheet's height, its heading over it", () => {
    const doc = campus();
    const sheet = riserSheets(doc)[0]!;
    const box = viewportBoxInches(sheet);
    const items = riserItemsForSheet(doc, sheet);
    const boxes = items.flatMap((item) => (item.kind === "box" && item.dash ? [item] : []));
    const heading = items.find((item) => item.kind === "text" && item.text === "Backbone cables between closets")!;
    if (heading.kind !== "text") throw new Error("no heading");
    const top = Math.min(...boxes.map((item) => item.y));
    const low = Math.max(...items.map((item) => (item.kind === "box" ? item.y + item.h : item.kind === "text" ? item.y : item.kind === "path" ? Math.max(item.y, ...item.segments.map((seg) => seg.y)) : 0)));
    // As much Sheet over the heading as under the lowest line, give or take a little.
    expect(Math.abs(heading.y - (box.h - low))).toBeLessThan(box.h * 0.08);
    expect(heading.y).toBeLessThan(top);
    expect(heading.y).toBeGreaterThan(top - box.h * 0.12);
  });

  it("keeps no room under the buildings for a bus when every backbone stays inside one building", async () => {
    const { campusExtent } = await import("../src/document/riser/riser-pages.ts");
    const model = buildRiserModel(campus());
    const inside = { ...model, backbones: model.backbones.filter((backbone) => backbone.fromClosetId !== "gym" && backbone.toClosetId !== "gym") };
    expect(inside.backbones.length).toBeGreaterThan(0);
    expect(campusExtent(inside, 1068).bottom).toBeLessThan(campusExtent(model, 1068).bottom);
  });

  it("draws a campus Sheet first, then one riser per building", () => {
    const doc = campus();
    const titles = riserSheets(doc).map((sheet) => sheet.titleBlock.drawingTitle);
    expect(titles).toEqual(["Campus Backbone Riser", "Security Systems Riser, Main Building", "Security Systems Riser, Gym"]);
    const campusItems = riserItemsForSheet(doc, riserSheets(doc)[0]!);
    expect(campusItems.some((item) => item.kind === "text" && item.text === "Gym (See C03)")).toBe(true);
    expect(campusItems.some((item) => item.kind === "text" && item.text === "(1) N2")).toBe(true);
    const gymItems = riserItemsForSheet(doc, riserSheets(doc)[2]!);
    expect(gymItems.some((item) => item.kind === "text" && item.text.startsWith("To MDF (1-03), 1st Floor, Main Building (See C02)"))).toBe(true);
  });

  it("follows a gym camera moved to the main building's plan", () => {
    let doc = campus();
    const cam = doc.devices.find((device) => device.placement.kind === "placed" && device.placement.sheetId === "B3")!;
    doc = act(doc, { type: "setHomeCloset", deviceIds: [cam.id], closetId: "mdf" });
    const group = buildRiserModel(doc).groups.find((item) => item.deviceIds.includes(cam.id))!;
    expect(group.closetId).toBe("mdf");
    expect(group.building).toBe("Gym");
  });

  it("prints every riser Sheet with its words", async () => {
    const doc = campus();
    const bytes = await renderIssuePdf(doc);
    const raw = Buffer.from(bytes).toString("latin1");
    expect(inspectIssuePdf(bytes).pageCount).toBeGreaterThanOrEqual(5);
    expect(raw).toContain("(To Cameras \\(Typ. of 3\\):) Tj");
    expect(raw).toContain("(C-1-01 thru C-1-03) Tj");
    expect(raw).toContain("(Backbone cables between closets) Tj");
  });
});

describe("a tall building splits bottom up", () => {
  it("cuts twenty-four floors into Sheets, lowest floors first, with continuation notes", () => {
    let doc = schoolJob(24, { cameras: 3, doors: 2 });
    doc = withClosets(doc, [1, 4, 7, 10, 13, 16, 19, 22].map((floor, index) => ({ id: `c${floor}`, name: index === 0 ? "MDF" : `IDF ${floor}`, floor })));
    const sheets = riserSheets(doc);
    expect(sheets.length).toBeGreaterThan(1);
    const first = riserItemsForSheet(doc, sheets[0]!);
    const floors = first.filter((item) => item.kind === "text" && /^\d+\w\w Floor$/.test(item.text)).map((item) => (item as { text: string }).text);
    expect(floors.at(-1)).toBe("1st Floor");
    // Schneider's note over the run that goes on up: "To 7th Floor / (See C02 / for Continuation)".
    const words = first.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    const at = words.findIndex((one) => /^To \d+\w\w Floor$/.test(one));
    expect(words.slice(at, at + 3)).toEqual([expect.stringMatching(/^To 7th Floor$/), "(See C02", "for Continuation)"]);
  });
});
