import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import type { PlotSelection } from "../src/document/notes.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { applyAction } from "../src/document/index.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { renderRiserSheetSvg } from "../src/sheet/riser-sheet-view.ts";
import { missingVerbs, selectionBarButtons, selectionBarHtml, selectionWord, type SelectionBarFacts } from "../src/sheet/selection-bar-html.ts";
import { anchorBox, pagePickIds, riserLeftOut, spotSelector } from "../src/sheet/selection-bar-pick.ts";
import { withPicked } from "../src/shell/show-on.ts";

/** Slice 16 of docs/ui/ux-architecture/BUILD-PLAN.md: the selection bar on picks from any page. */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const sheet = (doc: PlotDocument, id: string): Sheet => doc.sections.flatMap((section) => section.sheets).find((one) => one.id === id)!;
const pick = (sheetId: string, ids: readonly string[]): PlotSelection => ({ kind: "pick", sheetId, items: ids.map((id) => ({ kind: "device" as const, id })) });

beforeAll(() => {
  sample();
}, 60000);

const five: SelectionBarFacts = { count: 5, devices: 5, canMoveSheet: true, hasClosets: true, onPlan: false };

describe("the bar's verbs off the plan", () => {
  it("gives a pick from a table or a page Plot draws Move to Sheet, Send to closet, Typical and Delete, not Duplicate", () => {
    expect(selectionBarButtons(five).map((b) => b.id)).toEqual(["move-sheet", "closet", "typical", "status", "delete"]);
    expect(selectionWord(five)).toBe("5 Blocks");
    expect(selectionBarButtons({ ...five, onPlan: true }).map((b) => b.id)).toEqual(["move-sheet", "duplicate", "closet", "typical", "status", "delete", "more"]);
    // Older callers pass no onPlan: the plan's bar is unchanged.
    const { onPlan: _skip, ...plan } = five;
    expect(selectionBarButtons(plan).map((b) => b.id)).toContain("duplicate");
  });

  it("says why a verb is missing, in plain words, on a small info mark", () => {
    expect(missingVerbs(five)).toBe("To duplicate, pick them on the plan.");
    expect(missingVerbs({ ...five, count: 1, devices: 1, oneName: "C-1-01" })).toBe("To duplicate, pick it on the plan.");
    expect(missingVerbs({ ...five, onPlan: true, canMoveSheet: false, hasClosets: false })).toBe("Move to Page shows once the job has a second plan Page. Send to closet shows once the job has a closet.");
    expect(missingVerbs({ ...five, onPlan: true })).toBe("");
    expect(missingVerbs({ count: 2, devices: 0, canMoveSheet: false, hasClosets: false, onPlan: false })).toBe("");
    expect(missingVerbs({ ...five, readOnly: true })).toBe("");
    const html = selectionBarHtml(five);
    expect(html).toContain('data-sel-bar-why data-tip="To duplicate, pick them on the plan."');
    expect(selectionBarHtml({ ...five, onPlan: true })).not.toContain("data-sel-bar-why");
  });
});

describe("what the bar acts on off the plan", () => {
  it("is the Devices picked on a plan Sheet while another page is open", () => {
    const doc = { ...sample(), selection: pick("B1", ["a", "b"]) } as PlotDocument;
    expect(pagePickIds(doc, "C1")).toEqual(["a", "b"]);
    expect(pagePickIds(doc, "B1")).toEqual([]);
    expect(pagePickIds({ ...doc, selection: { kind: "none" } } as PlotDocument, "C1")).toEqual([]);
  });

  it("sits by a riser group's spots on C01: the selector matches the group's lines and label", () => {
    const doc = sample();
    const group = buildRiserModel(doc).groups.find((one) => one.deviceIds.length > 3)!;
    const selector = spotSelector(doc, group.deviceIds);
    expect(selector).toContain("[data-riser-group=");
    const svg = renderRiserSheetSvg({ document: doc, sheet: sheet(doc, "C1") });
    const key = group.key.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
    expect(svg).toContain(`data-riser-group="${key}"`);
    // Cached for the same job and pick: the bar repaints on every camera move.
    expect(spotSelector(doc, group.deviceIds)).toBe(selector);
  });
});

describe("Shift adds to a pick from a page Plot draws", () => {
  it("adds a second spot, takes it back out, and replaces without Shift", () => {
    const doc = sample();
    const onB1 = doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === "B1").map((device) => device.id);
    const [a, b, c] = onB1;
    const current = pick("B1", [a!, b!]);
    expect(withPicked(doc, current, [c!], false)).toEqual([c]);
    expect(withPicked(doc, current, [c!], true)).toEqual([a, b, c]);
    expect(withPicked(doc, pick("B1", [a!, b!, c!]), [c!], true)).toEqual([a, b]);
    expect(withPicked(doc, { kind: "none" }, [c!], true)).toEqual([c]);
  });

  it("counts only a riser group's Devices on the pick's plan Sheet, so a group on two floors toggles too", () => {
    const doc = sample();
    const onB1 = doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === "B1").map((device) => device.id);
    const offB1 = doc.devices.filter((device) => device.placement.kind !== "placed" || device.placement.sheetId !== "B1").map((device) => device.id);
    expect(offB1.length).toBeGreaterThan(0);
    const group = [onB1[3]!, offB1[0]!];
    const added = withPicked(doc, pick("B1", [onB1[0]!]), group, true);
    expect(added).toEqual([onB1[0], onB1[3]]);
    expect(withPicked(doc, pick("B1", added), group, true)).toEqual([onB1[0]]);
  });
});

describe("five rows in the Camera grid, Send to closet", () => {
  it("is one undo step for all five", () => {
    const doc = sample();
    const cameras = doc.devices.filter((device) => device.name.startsWith("C-1-")).slice(0, 5);
    expect(cameras).toHaveLength(5);
    const mdf = doc.closets!.find((closet) => closet.name === "MDF")!;
    const history = createHistory();
    history.reset(doc);
    const ids = cameras.map((device) => device.id);
    const sent = applyWithHistory({ history, document: doc, action: { type: "setHomeCloset", deviceIds: ids, closetId: mdf.id }, label: "Set Home Closet" });
    expect(ids.map((id) => sent.devices.find((device) => device.id === id)?.homeClosetId)).toEqual(ids.map(() => mdf.id));
    expect(history.depth().past).toBe(1);
    const undone = history.undo()!.document;
    expect(ids.map((id) => undone.devices.find((device) => device.id === id)?.homeClosetId ?? null)).toEqual(cameras.map((device) => device.homeClosetId ?? null));
    expect(history.canUndo()).toBe(false);
  });
});

describe("where the bar sits", () => {
  const rect = (left: number, top: number, right: number, bottom: number) => ({ getBoundingClientRect: () => ({ left, top, right, bottom, width: right - left, height: bottom - top }) }) as unknown as Element;
  const view = { left: 0, top: 0, right: 1000, bottom: 600 };

  it("wraps every spot in view, and skips the ones out of it", () => {
    expect(anchorBox([rect(100, 100, 200, 120), rect(150, 200, 260, 220), rect(2000, 10, 2100, 20)], view)).toEqual({ left: 100, top: 100, right: 260, bottom: 220 });
    expect(anchorBox([rect(2000, 10, 2100, 20)], view)).toBeNull();
    expect(anchorBox([], view)).toBeNull();
  });

  it("takes the top spot when a riser group's lines run taller than half the view", () => {
    expect(anchorBox([rect(100, 50, 102, 580), rect(300, 120, 380, 132), rect(320, 400, 360, 410)], view)).toEqual({ left: 300, top: 120, right: 380, bottom: 132 });
  });
});

describe("a riser group on two floors", () => {
  it("says how many of its Devices the pick left out, and where", () => {
    const doc = sample();
    const sheetOf = (id: string) => {
      const placement = doc.devices.find((device) => device.id === id)?.placement;
      return placement?.kind === "placed" ? placement.sheetId : "";
    };
    const group = buildRiserModel(doc).groups.find((one) => one.deviceIds.some((id) => sheetOf(id) === "B1") && one.deviceIds.some((id) => sheetOf(id) === "B2"))!;
    expect(group).toBeTruthy();
    const onB1 = group.deviceIds.filter((id) => sheetOf(id) === "B1");
    const rest = group.deviceIds.length - onB1.length;
    expect(riserLeftOut(doc, onB1)).toEqual({ count: rest, sheets: "B02" });
    expect(riserLeftOut(doc, group.deviceIds)).toBeNull();
    expect(missingVerbs({ ...five, elsewhere: { count: 7, sheets: "B02" } })).toBe("To duplicate, pick them on the plan. 7 more are on B02.");
    expect(missingVerbs({ ...five, onPlan: true, elsewhere: { count: 1, sheets: "B02" } })).toBe("1 more is on B02. Pick it there.");
  });
});

describe("a pick that changes", () => {
  it("keeps the selection when a row pick is replaced by a riser pick", () => {
    const doc = sample();
    const ids = doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === "B1").slice(0, 2).map((device) => device.id);
    const picked = applyAction({ document: doc, action: { type: "selectItems", sheetId: "B1", items: ids.map((id) => ({ kind: "device" as const, id })) } });
    expect(pagePickIds(picked, "C1")).toEqual(ids);
  });
});
