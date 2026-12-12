import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { closetPlanOf } from "../src/document/closets.ts";
import { closetNetworkBy, withSwitchBy, switchByOfContents } from "../src/document/closet-network.ts";
import { closetsOf as wallClosetsOf } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";
import { landAllPlans } from "../src/document/land-all.ts";
import { patchingLinesOf } from "../src/document/patching.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";

/** First-use rulings, second round (2026-10-03): docs/spec/v2/typicals-decisions.md. */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const drop = (blockId: string, xIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 5 }) as PlotAction;
const closet = (name: string, room: string): PlotAction => ({ type: "addCloset", closet: { buildingFloor: 1, name, room } }) as PlotAction;

function job(): PlotDocument {
  return act(newProjectDocument({ name: "Riverside" }), drop("block-vk-cd43", 3), drop("block-vk-cd43", 4), closet("MDF", "120"));
}

const mdf = (doc: PlotDocument) => doc.closets!.find((item) => item.name === "MDF")!;
const g02Others = (doc: PlotDocument): boolean => {
  const closets = wallClosetsOf(doc);
  const rack = closetGear(doc, closets[0]!, closets.length, closets).rack;
  return (rack?.items ?? []).filter((item) => item.kind === "networkSwitch").every((item) => item.byOthers);
};
const bomSwitch = (doc: PlotDocument): string => bomSchedule(doc).groups.flatMap((group) => group.rows).map((row) => row.cells[2]).find((cell) => /Switch/.test(cell ?? "")) ?? "";

describe("one setting says who furnishes a closet's switch", () => {
  it("reads the riser's words: SW (By Others) or SW (By EDC)", () => {
    expect(switchByOfContents(["PP (C6)", "SW (By Others)"])).toBe("others");
    expect(switchByOfContents(["PP (C6)", "SW"])).toBe("edc");
    expect(switchByOfContents(["PP (C6)"])).toBeNull();
    // Plot is sold to any contractor (fix 160; KAL-612 fix 168, set 1 replay typed --by edc); owner OK 2026-12-02.
    expect(withSwitchBy(["PP (C6)", "SW (By Others)"], "edc")).toEqual(["PP (C6)", "SW (By Contractor)"]);
    expect(withSwitchBy(["PP (C6)"], "others")).toEqual(["PP (C6)", "SW (By Others)"]);
  });

  it("a new closet's riser, G02, the card, Land all and the parts list all say by others", () => {
    let doc = job();
    const id = mdf(doc).id;
    expect(closetNetworkBy(doc, id)).toBe("others");
    expect(closetPlanOf(doc).closets[0]!.contents).toContain("SW (By Others)");
    expect(wallClosetsOf(doc)[0]!.setting.network).toBe("others");
    expect(g02Others(doc)).toBe(true);
    doc = act(doc, landAllPlans(doc)[0]!.action as PlotAction);
    expect(bomSwitch(doc)).toMatch(/\(by others\)/);
  });

  it("choosing By EDC in the closet card rewrites the riser's words, and G02 and the parts list follow", async () => {
    let doc = job();
    doc = act(doc, landAllPlans(doc)[0]!.action as PlotAction);
    const id = mdf(doc).id;
    doc = act(doc, { type: "setClosetSetting", closetKey: id, network: "edc" } as PlotAction);
    // Plot is sold to any contractor (fix 160; KAL-612 fix 168, set 1 replay typed --by edc); owner OK 2026-12-02.
    expect(mdf(doc).contents).toEqual(["PP (C6)", "SW (By Contractor)"]);
    expect(closetPlanOf(doc).closets[0]!.contents).toEqual(["PP (C6)", "SW (By Contractor)"]);
    const { insideWords } = await import("../src/sheet/closets-pane.ts");
    // Plot is sold to any contractor (fix 160; KAL-612 fix 168, set 1 replay typed --by edc); owner OK 2026-12-02.
    expect(insideWords(mdf(doc).contents!)).toBe("The riser shows: Patch panel on C6 cable; Switch by contractor.");
    expect(g02Others(doc)).toBe(false);
    expect(bomSwitch(doc)).toMatch(/Switch$/);
    expect(bomSwitch(doc)).not.toMatch(/by others/);
  });

  it("typing SW (By Others) in the Inside words sets the closet card's choice", () => {
    let doc = job();
    const id = mdf(doc).id;
    doc = act(doc, { type: "setClosetSetting", closetKey: id, network: "edc" } as PlotAction);
    doc = act(doc, { type: "editCloset", closetId: id, patch: { contents: ["PP (C6)", "SW (By Others)"] } } as PlotAction);
    expect(closetNetworkBy(doc, id)).toBe("others");
    expect(wallClosetsOf(doc)[0]!.setting.network).toBe("others");
    expect(g02Others(doc)).toBe(true);
  });

  it("an old job whose card said By EDC prints SW (By Contractor) on its riser", () => {
    let doc = job();
    const id = mdf(doc).id;
    doc = parsePlot(JSON.stringify({ ...JSON.parse(serializePlot(doc)), closetSettings: [{ key: id, network: "edc" }] }));
    // Plot is sold to any contractor (fix 160; KAL-612 fix 168, set 1 replay typed --by edc); owner OK 2026-12-02.
    expect(closetPlanOf(doc).closets[0]!.contents).toEqual(["PP (C6)", "SW (By Contractor)"]);
    expect(g02Others(doc)).toBe(false);
  });

  it("the Patching Schedule's closet heading says the switch is by others", () => {
    let doc = act(job(), { type: "addCloset", closet: { buildingFloor: 1, name: "IDF 1", room: "130" } } as PlotAction);
    const bands = patchingLinesOf(doc).flatMap((line) => (line.kind === "band" ? [line.heading] : []));
    expect(bands[0]).toBe("MDF (120), switch by others");
    doc = act(doc, { type: "setClosetSetting", closetKey: mdf(doc).id, network: "edc" } as PlotAction);
    expect(patchingLinesOf(doc).flatMap((line) => (line.kind === "band" ? [line.heading] : []))[0]).toBe("MDF (120)");
  });
});

describe("Typical numbers on a job", () => {
  it("keeps library numbers, warns about the gap at Issue, and Renumber Typicals closes it up in one step", async () => {
    const { typicalGaps, typicalGapText, renumberTypicalActions, libraryCodeOf } = await import("../src/document/typical-numbers.ts");
    const { typicalCode } = await import("../src/document/typicals.ts");
    const { typicalCodeOf } = await import("../src/document/systems/host.ts");
    const { typicalGapsHtml, printPromptFrom } = await import("../src/sheet/print-ui.ts");
    const doc = act(job(), drop("block-vk-cd53", 6));
    const cams = doc.typicals.filter((item) => item.family === "N").map(typicalCode).sort();
    expect(cams).toEqual(["N1", "N14"]);
    const gap = typicalGaps(doc.typicals).find((item) => item.family === "N")!;
    expect(typicalGapText(gap)).toBe("N Typicals skip numbers: N1, N14. Renumber Typicals makes them N1, N2.");
    expect(typicalGapsHtml(printPromptFrom(doc))).toContain("Renumber Typicals");
    const after = act(doc, ...(renumberTypicalActions(doc.typicals) as PlotAction[]));
    expect(typicalGaps(after.typicals)).toEqual([]);
    const cd53 = after.devices.find((device) => device.blockId === "block-vk-cd53")!;
    const { deviceTypical } = await import("../src/document/view-cone-resolve.ts");
    const typical = deviceTypical(after, cd53)!;
    expect(typicalCode(typical)).toBe("N2");
    // The link to the library stays: the systems still know it as N14.
    expect(libraryCodeOf(typical)).toBe("N14");
    expect(typicalCodeOf(after, cd53)).toBe("N14");
    const { findTypicalRef } = await import("../src/agent/refs.ts");
    expect(findTypicalRef(after, "N14").id).toBe(typical.id);
    expect(typicalGapsHtml(printPromptFrom(after))).toBe("");
  });
});

describe("the closet's tag on the plan", () => {
  it("prints half again the job's tag size, centered, and follows the Tags size", async () => {
    const { allSheets } = await import("../src/document/sheet.ts");
    let doc = job();
    doc = act(doc, { type: "placeClosetSpot", closetId: mdf(doc).id, sheetId: "B1" } as PlotAction);
    const tag = () => {
      const spot = mdf(doc).spot!;
      const shape = allSheets(doc).find((sheet) => sheet.id === spot.sheetId)!.shapes.find((item) => item.id === spot.shapeId)!;
      return shape.geom.kind === "text" ? shape.geom : null;
    };
    expect(tag()).toMatchObject({ text: "MDF (120)", sizePt: 20.25 });
    // A new job's tags are 13.5 pt (11x17 sizes, 2026-10-04), so the room title is 20.25 pt; its box is at least that tall.
    expect(tag()!.heightIn).toBeGreaterThanOrEqual(20.25 / 72);
    const { wrapShapeText } = await import("../src/document/print-text.ts");
    expect(wrapShapeText(tag()!.text, tag()!.widthIn - 0.1, 20.25)).toHaveLength(1);
    const { renderIssuePdf } = await import("../src/document/print.ts");
    const raw = Buffer.from(await renderIssuePdf(doc)).toString("latin1");
    const at = raw.indexOf("(MDF \\(120\\)) Tj");
    expect(at).toBeGreaterThan(0);
    expect([...raw.slice(0, at).matchAll(/([\d.]+) Tf/g)].at(-1)?.[1]).toBe("20.25");
    doc = act(doc, { type: "setSymbolStyle", tagSizePt: 12 } as PlotAction);
    expect(tag()!.sizePt).toBe(18);
  });
});

describe("the Blocks panel's long Cameras group", () => {
  it("shows six cameras, the job's most used first, and folds the rest under More cameras", async () => {
    const { topBlockIds, moreWords, SHOWN_TILES } = await import("../src/sheet/stencil.ts");
    const doc = job();
    const cameras = doc.stencil.blocks.filter((block) => block.categoryId === "cameras");
    expect(cameras.length).toBeGreaterThan(SHOWN_TILES + 1);
    const top = topBlockIds(doc, cameras, null)!;
    expect(top.size).toBe(6);
    expect(top.has("block-vk-cd43")).toBe(true);
    // A camera he uses climbs into the six.
    const last = cameras[cameras.length - 1]!;
    expect(top.has(last.id)).toBe(false);
    const used = act(doc, drop(last.id, 6), drop(last.id, 7));
    expect(topBlockIds(used, cameras, null)!.has(last.id)).toBe(true);
    // The armed camera always shows.
    expect(topBlockIds(doc, cameras, cameras[10]!.id)!.has(cameras[10]!.id)).toBe(true);
    expect(topBlockIds(doc, cameras.slice(0, 7), null)).toBeNull();
    expect(moreWords("Cameras", 7, false)).toBe("More cameras (7)");
    expect(moreWords("Cameras", 7, true)).toBe("Fewer cameras");
  });
});
