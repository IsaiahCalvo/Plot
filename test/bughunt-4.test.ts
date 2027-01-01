import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { cameraOptics, deviceTypical } from "../src/document/view-cone-resolve.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { h01Tables } from "../src/document/panel-layout/schedules.ts";
import { BUILTIN_A1 } from "../src/document/typicals-builtin.ts";
import { typicalEditorHtml } from "../src/sheet/typical-editor.ts";
import { panelJobDoc } from "./panel-job.ts";

const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const camera = (document: PlotDocument) => document.devices.find((device) => device.name === "C-1-01")!;

/** The camera Typical's key with its Axis camera row typed over, as he does in the Typicals pane. */
function retype(document: PlotDocument, maker: string, partNumber: string): PlotDocument {
  const typical = deviceTypical(document, camera(document))!;
  const parts = typical.parts.map((row) => (`${row.maker} ${row.partNumber}` === "Axis P3265-LV" ? { ...row, maker, partNumber } : row));
  return { ...document, typicals: document.typicals.map((item) => (item.id === typical.id ? { ...item, parts } : item)) };
}

const hasNvr = (document: PlotDocument): boolean =>
  closetsOf(document).some((closet) => closetGear(document, closet, closetsOf(document).length).rack?.items.some((item) => item.tag === "NVR-1") ?? false);

describe("bughunt 4: the camera a Typical's key names", () => {
  it("follows the key when he types a different camera over the wiring's", () => {
    const before = cameraOptics(demo(), camera(demo()));
    expect(before.kind === "lens" && before.product).toBe("Axis P3265-LV");
    const verkada = retype(demo(), "Verkada", "CD43");
    const after = cameraOptics(verkada, camera(verkada));
    expect(after.kind).toBe("lens");
    if (after.kind === "lens") {
      expect(after.product).toBe("Verkada CD43");
      expect(after.heightM).toBeGreaterThan(2);
    }
    const unknown = retype(demo(), "Verkada", "CD52");
    expect(cameraOptics(unknown, camera(unknown))).toEqual({ kind: "noLens", product: "Verkada CD52" });
  });

  it("drops the NVR once every camera's key names a Verkada camera", () => {
    expect(hasNvr(demo())).toBe(true);
    expect(hasNvr(retype(demo(), "Verkada", "CD52"))).toBe(false);
  });
});

describe("bughunt 4: the Links pane's count", () => {
  it("counts a Switch Device on the plan as a switch", async () => {
    const { linksSummary } = await import("../src/sheet/links-panel.ts");
    const document = demo();
    expect(linksSummary(document)).toContain("0 switches");
    // A door's cables land on its panel, so the line counts data cables alone (KAL-1016).
    expect(linksSummary(document)).toMatch(/\d+ data cables? \(\d+ landed\)/);
    const sw = { ...camera(document), id: "dev-sw-test", name: "SW-1-01", blockId: "block-sw" };
    expect(linksSummary({ ...document, devices: [...document.devices, sw] })).toContain("1 switch.");
  });
});

describe("bughunt 4: a new Project and its printed set", () => {
  it("names the first floor plan, so the Drawing List does not print Sheet B01", () => {
    const doc = newProjectDocument({ name: "Riverside Dental" });
    expect(allSheets(doc).find((sheet) => sheet.id === "B1")!.name).toBe("First Floor Plan");
  });

  it("leaves the empty Power Distribution table off a Verkada job's H01", () => {
    const build = panelJob(panelJobDoc(2)).builds[0]!;
    expect(h01Tables([build], () => "A6").map((table) => table.title)).toEqual(["Access Control System Board Schedule", "Power Supply Board Schedule"]);
    const amag = panelJob(panelJobDoc(5, BUILTIN_A1, "AMAG")).builds[0]!;
    expect(h01Tables([amag], () => "A1").map((table) => table.title)).toContain("Power Distribution Board Schedule");
  });

  it("asks ingress, egress and fire alarm on a door Typical only", () => {
    const document = demo();
    const cameraTypical = deviceTypical(document, camera(document))!;
    expect(typicalEditorHtml(document, cameraTypical, true)).not.toContain("Ingress");
    const door = document.typicals.find((typical) => typical.kind === "door")!;
    expect(typicalEditorHtml(document, door, true)).toContain("Ingress");
  });
});
