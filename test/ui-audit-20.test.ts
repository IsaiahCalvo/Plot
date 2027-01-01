import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { closetsOf } from "../src/document/links/types.ts";
import { deviceHome } from "../src/document/closet-homes.ts";
import { renamedRunLabel } from "../src/document/closet-rename.ts";
import { cameraSchedule } from "../src/document/set-schedules/camera.ts";
import { cameraOptics } from "../src/document/view-cone-resolve.ts";
import { detailColumnsOf, typicalsOnDetailSheet } from "../src/document/detail-sheets.ts";
import { detailItems, SCHNEIDER_BODY_SCALE } from "../src/document/detail-layout.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";

/** UI audit 20: round 19's Left list and the fresh pass (docs/ui/audit-ui/ROUND-20.md). */

let doc: PlotDocument;
beforeAll(() => {
  doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 60_000);

const homes = (d: PlotDocument) => d.devices.map((device) => `${device.name}:${deviceHome(d as never, device)?.closet.id ?? "-"}`);
const runWords = (d: PlotDocument) => d.sections.flatMap((s) => s.sheets).flatMap((sheet) => (sheet.pathways ?? []).filter((p) => p.kind === "homeRun").map((p) => p.toLabel ?? ""));

describe("renaming a closet carries its plan words with it", () => {
  it("keeps every Device on its closet when the MDF is renamed, and after save and reopen", () => {
    const mdf = closetsOf(doc).find((c) => c.name === "MDF")!;
    const after = applyAction({ document: doc, action: { type: "editCloset", closetId: mdf.id, patch: { name: "Main Distribution Frame" } } });
    expect(homes(after)).toEqual(homes(doc));
    expect(runWords(after)).not.toContain("MDF");
    expect(runWords(after)).toContain("Main Distribution Frame");
    const reopened = parsePlot(serializePlot(after));
    expect(homes(reopened)).toEqual(homes(doc));
  });

  it("puts the old words back in one undo step (the edit is one action)", () => {
    const mdf = closetsOf(doc).find((c) => c.name === "MDF")!;
    const once = applyAction({ document: doc, action: { type: "editCloset", closetId: mdf.id, patch: { name: "MDF East" } } });
    const back = applyAction({ document: once, action: { type: "editCloset", closetId: mdf.id, patch: { name: "MDF" } } });
    expect(runWords(back)).toEqual(runWords(doc));
    expect(homes(back)).toEqual(homes(doc));
  });

  it("leaves words that name another closet alone", () => {
    const was = { name: "MDF", room: "120" };
    const now = { name: "MDF East", room: "120" };
    expect(renamedRunLabel("MDF", was, now)).toBe("MDF East");
    expect(renamedRunLabel("mdf (120)", was, now)).toBe("MDF East (120)");
    expect(renamedRunLabel("IDF 1", was, now)).toBeNull();
    expect(renamedRunLabel("MDF 2", was, now)).toBeNull();
  });
});

describe("camera details print their words at Schneider's size", () => {
  it("sets up to three camera details to a Sheet, as SE-011 does, the pole camera's halves side by side, every word at 5.04 pt or more", () => {
    const sheets = doc.sections.find((s) => s.letter === "O")!.sheets.filter((s) => s.kind === "detail");
    // SE-011 fits two or three camera details on a page (O01 to O05; real-job-rock-center.md).
    expect(sheets.length).toBe(2);
    for (const sheet of sheets) {
      const typicals = typicalsOnDetailSheet(doc, sheet);
      expect(typicals.length).toBeLessThanOrEqual(3);
      const view = viewportBoxInches(sheet);
      const items = detailItems({ typicals, cableTypes: [], columns: detailColumnsOf(doc, sheet), w: view.w, h: view.h });
      for (const item of items) if (item.kind === "generated") expect(item.scale, sheet.id).toBeGreaterThanOrEqual(SCHNEIDER_BODY_SCALE * 0.999);
    }
    // The pole camera (library N12) is drawn as two halves on its Sheet.
    const pole = doc.typicals.find((t) => t.library?.id === "lib-camera-vk-n12")!;
    const on = sheets.find((sheet) => typicalsOnDetailSheet(doc, sheet).some((t) => t.id === pole.id))!;
    const view = viewportBoxInches(on);
    const items = detailItems({ typicals: typicalsOnDetailSheet(doc, on), cableTypes: [], columns: detailColumnsOf(doc, on), w: view.w, h: view.h });
    expect(items.filter((i) => i.kind === "generated" && i.typicalId === pole.id)).toHaveLength(2);
  });
});

describe("pole cameras mount at 14 ft", () => {
  it("prints 14 ft on N01 for the lot cameras, as the site plan's note says", () => {
    const table = cameraSchedule(doc as never);
    const text = JSON.stringify(table);
    for (const name of ["C-1-21", "C-1-22", "C-1-23"]) {
      const device = doc.devices.find((d) => d.name === name)!;
      const optics = cameraOptics(doc, device);
      expect(optics.kind).toBe("lens");
      if (optics.kind === "lens") expect(Math.round((optics.heightM! / 0.0254) * 10) / 10).toBe(168);
    }
    expect(text).toContain("14 ft");
  });

  it("uses a typed Mount Height for Reach", () => {
    const device = doc.devices.find((d) => d.name === "C-1-21")!;
    const typed = applyAction({ document: doc, action: { type: "editScheduleField", deviceId: device.id, field: "mountHeight", value: "20 ft" } });
    const optics = cameraOptics(typed, typed.devices.find((d) => d.id === device.id)!);
    expect(optics.kind === "lens" && Math.round(optics.heightM! / 0.0254)).toBe(240);
  });
});
