import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { applyAction, applyActionsInOneSync, parsePlot, serializePlot } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { planWalkImport, type WalkFile } from "../src/document/walk-import.ts";
import { pageRailHtml } from "../src/shell/page-rail.ts";

describe("Walkthru floor labels (#530)", () => {
  it("keeps the floor words through a save and an export and still reads Plot floor codes", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([612, 792]);
    const floors = ["Cellar", "Second Floor", "Penthouse", "Cellar mezzanine", 'Upper "Hall"', "2", "P1", "LL", "G", "M1", "R", 1.5];
    const pages = floors.map((floor, index) => ({
      floor, pageId: `P${index + 1}`, file: "plan.pdf", building: `Building ${index + 1}`, title: "Walk plan",
    }));
    const walk: WalkFile = {
      pkg: {
        format: "kalvoe.job", version: 1, sourceApp: "walkthru", pages,
        items: [{ pageId: "P3", suiteId: "penthouse-camera", tag: "PENT-CAM", library: { categoryName: "Camera", typeName: "C" }, position: { x: 0.5, y: 0.5 } }],
      },
      files: { "plan.pdf": await pdf.save() },
    };
    const document = newProjectDocument({ name: "Walk floors" });
    const plan = await planWalkImport(document, walk);
    const saved = parsePlot(serializePlot(applyActionsInOneSync(document, plan.actions)));
    const imported = allSheets(saved).filter((sheet) => sheet.suitePage);
    expect(imported.map((sheet) => sheet.buildingFloor)).toEqual([-1, 2, 1, 1, 1, 2, -1, -0.5, -0.25, 1.5, 1000, 1.5]);
    expect(imported[2]!.name).toBe("Walk plan — Penthouse");
    expect(pageRailHtml(saved, imported[4]!)).toContain('value="Upper &quot;Hall&quot;"');
    expect(plan.notes.filter((note) => note.includes("can't read"))).toHaveLength(3);
    expect(plan.notes.join(" ")).toContain('keeps the label');

    const printed = imported.map((sheet) => ({ title: `${drawingNumber(sheet.id)} ${sheet.name}`, widthPt: 2592, heightPt: 1728 }));
    const exported = kvjobPackage(saved, printed, "2026-11-25T12:00:00Z");
    expect(exported.pages.map((page) => page.floor)).toEqual([...floors.slice(0, -1), "M1"]);
    expect(exported.items).toMatchObject([{ suiteId: "penthouse-camera", floor: "Penthouse" }]);

    const corrected = applyAction({ document: saved, action: { type: "setSheetBuildingFloor", sheetId: imported[2]!.id, buildingFloor: 3 } });
    const afterEdit = kvjobPackage(corrected, printed, "2026-11-25T12:00:00Z");
    expect(afterEdit.pages[2]!.floor).toBe("3");
    expect(afterEdit.items[0]!.floor).toBe("3");
  });
});
