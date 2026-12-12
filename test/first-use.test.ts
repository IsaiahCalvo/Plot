import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { devicePortView, equipmentOf } from "../src/document/links/index.ts";
import { modelFindings } from "../src/document/links/document.ts";
import { landAllPlans } from "../src/document/land-all.ts";
import { cameraOptics } from "../src/document/view-cone-resolve.ts";
import { allSheets } from "../src/document/sheet.ts";
import { frontOf, jobNumberLine } from "../src/document/front-matter.ts";
import { renderLinksListHtml } from "../src/sheet/links-panel.ts";
import { renderClosetsPaneHtml, insideWords } from "../src/sheet/closets-pane.ts";

/** First-use rulings (2026-10-03): docs/spec/v2/typicals-decisions.md. */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const drop = (blockId: string, xIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 5 }) as PlotAction;
const closet = (name: string, room: string): PlotAction => ({ type: "addCloset", closet: { buildingFloor: 1, name, room } }) as PlotAction;
const port = (doc: PlotDocument, name: string) => devicePortView(doc, doc.devices.find((device) => device.name === name)!.id);

describe("first use: land every camera on the closet's switch at once", () => {
  it("adds the closet's switch and lands each waiting data cable on its own port, in tag order", async () => {
    let doc = act(newProjectDocument({ name: "Riverside" }), drop("block-vk-cd43", 3), drop("block-vk-cd43", 4), drop("block-wap", 5), drop("block-cr", 8), closet("MDF", "120"));
    const plans = landAllPlans(doc);
    expect(plans.map((plan) => [plan.switchName, plan.isNew, plan.count])).toEqual([["SW-MDF", true, 3]]);
    expect(renderLinksListHtml(doc).replace(/<[^>]+>/g, "")).toContain("Land 3 cables on a new SW-MDF");
    doc = act(doc, plans[0]!.action as PlotAction);
    expect(equipmentOf(doc).map((item) => [item.name, item.kind, item.byOthers])).toEqual([["SW-MDF", "switch", true]]);
    expect([port(doc, "C-1-01"), port(doc, "C-1-02"), port(doc, "WAP-1-01")].map((view) => `${view.switch} ${view.switchPort}`)).toEqual(["SW-MDF 1", "SW-MDF 2", "SW-MDF 3"]);
    // The reader's L cable lands on the ACP by rule, not on a switch.
    expect(port(doc, "CR-1-01").switch).toBe("");
    expect(landAllPlans(doc)).toEqual([]);
    // G02's rack names the same switch the Patching Schedule does.
    const { closetsOf } = await import("../src/document/wall-fields/closets.ts");
    const { closetGear } = await import("../src/document/wall-fields/gear.ts");
    const closets = closetsOf(doc);
    expect(closetGear(doc, closets[0]!, closets.length, closets).rack?.items.find((item) => item.key === "sw1")?.tag).toBe("SW-MDF");
  });

  it("lands a camera or access point placed later on the next free port by itself", () => {
    let doc = act(newProjectDocument({ name: "Riverside" }), closet("MDF", "120"), drop("block-vk-cd43", 3));
    doc = act(doc, landAllPlans(doc)[0]!.action as PlotAction, drop("block-vk-cd53", 4), drop("block-wap", 5));
    expect([port(doc, "C-1-02"), port(doc, "WAP-1-01")].map((view) => view.switchPort)).toEqual(["2", "3"]);
    expect(modelFindings(doc).filter((finding) => finding.label === "Not landed")).toEqual([]);
  });

  it("uses a Switch Device homed to the closet, as a switch with ports", () => {
    // A camera placed after the switch lands by itself.
    const later = act(newProjectDocument({ name: "Riverside" }), closet("MDF", "120"), drop("block-sw", 2), drop("block-vk-cd43", 3));
    expect(port(later, "C-1-01")).toMatchObject({ switch: "SW-1-01", switchPort: "1" });
    let doc = act(newProjectDocument({ name: "Riverside" }), drop("block-vk-cd43", 3), closet("MDF", "120"), drop("block-sw", 2));
    const plan = landAllPlans(doc)[0]!;
    expect([plan.switchName, plan.isNew]).toEqual(["SW-1-01", false]);
    doc = act(doc, plan.action as PlotAction);
    expect(port(doc, "C-1-01")).toMatchObject({ switch: "SW-1-01", switchPort: "1" });
    expect(equipmentOf(doc).find((item) => item.name === "SW-1-01")?.kind).toBe("switch");
  });

  it("shows Land all in the closet's card too", () => {
    const doc = act(newProjectDocument({ name: "Riverside" }), drop("block-vk-cd43", 3), closet("MDF", "120"));
    const html = renderClosetsPaneHtml(doc, allSheets(doc).find((sheet) => sheet.id === "B1")!, true);
    expect(html).toContain("data-link-land-all");
    expect(html).toContain("Show on plan");
    expect(html).toContain('placeholder="Room no., like 120"');
  });
});

describe("first use: Verkada cameras in the Blocks panel", () => {
  it("lists Verkada's cameras first, each with its own detail and key rows", () => {
    let doc = newProjectDocument({ name: "Riverside" });
    expect(doc.stencil.blocks.slice(0, 3).map((block) => block.name)).toEqual(["Verkada CD43", "Verkada CD53", "Verkada CD63"]);
    doc = act(doc, drop("block-vk-cd53", 3), drop("block-vk-ch63", 4), drop("block-vk-cf83", 5));
    const typical = (name: string) => {
      const device = doc.devices.find((item) => item.name === name)!;
      return doc.typicals.find((item) => item.id === doc.stencil.blocks.find((block) => block.id === device.blockId)!.defaultTypicalId)!;
    };
    expect(typical("C-1-01").parts[0]).toMatchObject({ maker: "Verkada", partNumber: "CD53" });
    expect(typical("C-1-02").parts[0]).toMatchObject({ maker: "Verkada", partNumber: "CH63-E" });
    expect(typical("C-1-03").parts[0]).toMatchObject({ maker: "Verkada", partNumber: "CF83-E" });
    expect(doc.devices.map((device) => cameraOptics(doc, device)).map((optics) => optics.kind)).toEqual(["lens", "lens", "lens"]);
    expect(typical("C-1-01").notes).toEqual(["The N details show each way to mount the camera."]);
  });

  it("gives a job from before the Verkada Blocks the same Blocks and defaults", () => {
    const raw = JSON.parse(serializePlot(newProjectDocument({ name: "Old" }))) as { stencil: { blocks: { id: string }[] } };
    raw.stencil.blocks = raw.stencil.blocks.filter((block) => !block.id.startsWith("block-vk-"));
    const doc = parsePlot(JSON.stringify(raw));
    const blocks = doc.stencil.blocks.filter((block) => block.categoryId === "cameras");
    expect(blocks[0]).toMatchObject({ id: "block-vk-cd43", defaultTypicalId: "lib-camera-vk-n1" });
    // The generic C, then the Existing camera (by others) Block after it, as a new job has them (job 151 gap 3).
    expect(blocks.slice(-2).map((block) => block.id)).toEqual(["block-c", "block-c-by-others"]);
  });
});

describe("first use: a closet's tag on the plan", () => {
  it("puts MDF (120) on the plan, follows the closet's name and room, and goes with the closet", () => {
    let doc = act(newProjectDocument({ name: "Riverside" }), closet("MDF", ""));
    const id = doc.closets![0]!.id;
    const words = () => allSheets(doc).find((sheet) => sheet.id === "B1")!.shapes.flatMap((shape) => (shape.geom.kind === "text" ? [shape.geom.text] : []));
    doc = act(doc, { type: "placeClosetSpot", closetId: id, sheetId: "B1" });
    expect(words()).toEqual(["MDF"]);
    expect(doc.closets![0]!.spot?.sheetId).toBe("B1");
    doc = act(doc, { type: "editCloset", closetId: id, patch: { room: "120" } } as PlotAction);
    expect(words()).toEqual(["MDF (120)"]);
    doc = act(doc, { type: "placeClosetSpot", closetId: id, sheetId: "B1" });
    expect(words()).toEqual(["MDF (120)"]);
    doc = act(doc, { type: "deleteCloset", closetId: id } as PlotAction);
    expect(words()).toEqual([]);
  });
});

describe("first use: New Project asks for the Systems Description and job number", () => {
  it("prints both when typed, and no job number when not", () => {
    const doc = newProjectDocument({ name: "Riverside", systemsDescription: "Access Control and Video", jobNumber: " 24-117 " });
    expect(allSheets(doc).every((sheet) => sheet.titleBlock.systemsDescription === "Access Control and Video")).toBe(true);
    expect(jobNumberLine(doc)).toBe("Job Number: 24-117");
    const blank = newProjectDocument({ name: "Riverside", jobNumber: "  " });
    expect(frontOf(blank).jobNumber).toBe("");
    expect(jobNumberLine(blank)).toBe("");
  });
});

describe("first use: plain words", () => {
  it("says what PP (C6) and SW (By Others) mean", () => {
    expect(insideWords(["PP (C6)", "SW (By Others)"])).toBe("The riser shows: Patch panel on C6 cable; Switch by others.");
  });

  it("names the demo's typed sources and hints plainly", async () => {
    const { sourceWords } = await import("../src/sheet/typical-editor.ts");
    expect(sourceWords("SE-011 Rev2 p.95")).toBe("SE-011 Rev 2, page 95");
    const { CABLE_HINT } = await import("../src/sheet/typical-fields.ts");
    expect(CABLE_HINT).toBe("Like A1, or L, D1");
    expect(readFileSync("src/sheet/typicals-pane.ts", "utf8")).not.toContain("· Section ");
  });
});
