import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { titleBlockDrawingTitleText, titleBlockSiteText } from "../src/document/title-block-place.ts";
import { cableSchedule } from "../src/document/set-schedules/cable.ts";
import { titleStripHtml } from "../src/sheet/title-block.ts";
import { pageRailHtml } from "../src/shell/page-rail.ts";

const run = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

function createPlanDoc(name: string) {
  let doc = createProject({ name });
  doc = run(doc, { type: "createSheet", section: "B" });
  const plan = allSheets(doc).find((s) => s.kind === "plan")!;
  return { doc, plan };
}

describe("Plot place fields: Wing UI (#560), Title block Building & Floor (#570), Cable Schedule Location (#571)", () => {
  it("shows Wing on Your Page and updates it through setSuiteFields (#560)", () => {
    let { doc, plan } = createPlanDoc("Place Test");
    doc = run(doc, { type: "setSheetBuilding", sheetId: plan.id, building: "Zephyr Hall" });
    doc = run(doc, { type: "setSuiteFields", sheetId: plan.id, wing: "North Wing" });
    const updated = allSheets(doc).find((s) => s.id === plan.id)!;
    expect(updated.building).toBe("Zephyr Hall");
    expect(updated.wing).toBe("North Wing");

    const html = pageRailHtml(doc, updated);
    expect(html).toContain('data-pp-edit="sheet-building"');
    expect(html).toContain('value="Zephyr Hall"');
    expect(html).toContain('data-pp-edit="sheet-wing"');
    expect(html).toContain('value="North Wing"');

    doc = run(doc, { type: "setSuiteFields", sheetId: plan.id, wing: "" });
    expect(allSheets(doc).find((s) => s.id === plan.id)!.wing).toBeUndefined();
  });

  it("shows Building and Floor on the desk title block and Issue PDF when not typed by hand (#570)", async () => {
    let { doc, plan } = createPlanDoc("Quokka Import");
    doc = run(doc, {
      type: "editTitleBlockField",
      sheetId: plan.id,
      edit: { field: "drawingTitle", value: "Quokka Plan" },
    });
    doc = run(doc, { type: "setSheetBuildingFloor", sheetId: plan.id, buildingFloor: 1.5 });
    doc = run(doc, { type: "setSheetBuilding", sheetId: plan.id, building: "Quokka Annex" });
    doc = run(doc, { type: "setSuiteFields", sheetId: plan.id, wing: "East" });

    const updated = allSheets(doc).find((s) => s.id === plan.id)!;
    expect(titleBlockSiteText(updated)).toBe("Quokka Annex — East");
    expect(titleBlockDrawingTitleText(updated)).toBe("Quokka Plan — Floor M1");

    const strip = titleStripHtml({ document: doc, sheet: updated });
    expect(strip).toContain("Quokka Annex — East");
    expect(strip).toContain("Quokka Plan — Floor M1");

    const pdfBytes = await renderIssuePdf(doc);
    const pdfLatin = new TextDecoder("latin1").decode(pdfBytes);
    expect(pdfLatin).toContain("Quokka Annex");
    expect(pdfLatin).toContain("Floor M1");

    // Explicit Site wins, and a title that already names a floor is not duplicated.
    const explicit = {
      ...updated,
      titleBlock: { ...updated.titleBlock, site: "Custom Campus", drawingTitle: "First Floor Plan" },
    };
    expect(titleBlockSiteText(explicit)).toBe("Custom Campus");
    expect(titleBlockDrawingTitleText(explicit)).toBe("First Floor Plan");
  });

  it("fills Cable Schedule Location from page Building, Wing, and Floor when room Location is blank (#571)", () => {
    let { doc, plan } = createPlanDoc("Quokka Import");
    doc = run(doc, { type: "setSheetBuildingFloor", sheetId: plan.id, buildingFloor: 1.5 });
    doc = run(doc, { type: "setSheetBuilding", sheetId: plan.id, building: "Quokka Annex" });

    const camBlock = doc.stencil.blocks.find((b) => b.categoryId === "cameras")!;
    const a1 = doc.cableTypes.find((c) => c.code.toUpperCase() === "A1")!;
    doc = run(doc, {
      type: "dropDevice",
      blockId: camBlock.id,
      sheetId: plan.id,
      xIn: 6,
      yIn: 6,
    });
    const device = doc.devices[0]!;
    doc = {
      ...doc,
      devices: doc.devices.map((d) =>
        d.id === device.id ? { ...d, cable: { kind: "list" as const, items: [{ cableTypeId: a1.id, count: 1 }] } } : d,
      ),
    };

    const table = cableSchedule(doc);
    const locIdx = table.columns.findIndex((c) => c.key === "location");
    const row = table.groups.flatMap((g) => g.rows)[0]!;
    expect(row.cells[locIdx]).toBe("Quokka Annex, Floor M1");

    // Adding a Wing includes it too.
    doc = run(doc, { type: "setSuiteFields", sheetId: plan.id, wing: "North" });
    const withWing = cableSchedule(doc);
    expect(withWing.groups.flatMap((g) => g.rows)[0]!.cells[locIdx]).toBe("Quokka Annex, North, Floor M1");

    // Typing an explicit room Location overrides the page place fallback.
    doc = run(doc, {
      type: "editScheduleField",
      deviceId: device.id,
      field: "location",
      value: "Main Lobby",
    });
    const withRoom = cableSchedule(doc);
    expect(withRoom.groups.flatMap((g) => g.rows)[0]!.cells[locIdx]).toBe("Main Lobby");

    // Confirm sheet drawing number is still intact.
    expect(drawingNumber(plan.id)).toMatch(/^B\d+/);
  });
});
