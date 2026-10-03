import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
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
const bomSwitch = (doc: PlotDocument): string => bomSchedule(doc).groups.flatMap((group) => group.rows).map((row) => row.cells[1]).find((cell) => /Network Switch/.test(cell ?? "")) ?? "";

describe("one setting says who furnishes a closet's switch", () => {
  it("reads the riser's words: SW (By Others) or SW (By EDC)", () => {
    expect(switchByOfContents(["PP (C6)", "SW (By Others)"])).toBe("others");
    expect(switchByOfContents(["PP (C6)", "SW"])).toBe("edc");
    expect(switchByOfContents(["PP (C6)"])).toBeNull();
    expect(withSwitchBy(["PP (C6)", "SW (By Others)"], "edc")).toEqual(["PP (C6)", "SW (By EDC)"]);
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

  it("choosing By EDC in the closet card rewrites the riser's words, and G02 and the parts list follow", () => {
    let doc = job();
    doc = act(doc, landAllPlans(doc)[0]!.action as PlotAction);
    const id = mdf(doc).id;
    doc = act(doc, { type: "setClosetSetting", closetKey: id, network: "edc" } as PlotAction);
    expect(mdf(doc).contents).toEqual(["PP (C6)", "SW (By EDC)"]);
    expect(closetPlanOf(doc).closets[0]!.contents).toEqual(["PP (C6)", "SW (By EDC)"]);
    expect(g02Others(doc)).toBe(false);
    expect(bomSwitch(doc)).toMatch(/^Network Switch/);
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

  it("an old job whose card said By EDC prints SW (By EDC) on its riser", () => {
    let doc = job();
    const id = mdf(doc).id;
    doc = { ...doc, closetSettings: [{ key: id, network: "edc" }] };
    expect(closetPlanOf(doc).closets[0]!.contents).toEqual(["PP (C6)", "SW (By EDC)"]);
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
