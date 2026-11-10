import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { newDeviceCloudActions, newDeviceCloudsText, uncloudedNewDevices } from "../src/document/new-device-clouds.ts";
import { allSheets } from "../src/document/sheet.ts";

/** A plan Sheet with two Devices, issued as revision 0. */
function issuedJob() {
  let document = createProject({ name: "Cloud Site" });
  document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  const sheetId = allSheets(document).find((sheet) => sheet.id.startsWith("B"))!.id;
  const blockId = document.stencil.blocks[0]!.id;
  const drop = (xIn: number, yIn: number) => {
    document = applyAction({ document, action: { type: "dropDevice", sheetId, blockId, xIn, yIn } });
  };
  drop(2, 2);
  drop(3, 2);
  document = applyAction({ document, action: { type: "recordIssue", issue: { number: "0", date: "", description: "", basis: "", by: "" } } });
  return { document, sheetId, drop: (xIn: number, yIn: number) => { drop(xIn, yIn); return document; } };
}

describe("Devices added since the last issue get a revision cloud", () => {
  it("keeps the Devices an issue went out with and finds none new right after it", () => {
    const { document } = issuedJob();
    expect(document.issues!.at(-1)!.deviceIds).toHaveLength(2);
    expect(uncloudedNewDevices(document)).toEqual([]);
  });

  it("groups new Devices that sit together and clouds each group as the revision typed, in the Viewport", () => {
    const job = issuedJob();
    job.drop(6, 4);
    job.drop(6.8, 4.3);
    const document = job.drop(0.2, 7);
    const list = uncloudedNewDevices(document);
    expect(list).toHaveLength(1);
    expect(list[0]!.count).toBe(3);
    expect(list[0]!.boxes).toHaveLength(2);
    // The Device near the left edge keeps its cloud on the page.
    expect(Math.min(...list[0]!.boxes.map((box) => box.a.xIn))).toBe(0);
    expect(newDeviceCloudsText(list, "0")).toBe(`3 Devices on ${list[0]!.number} are new since revision 0 and have no revision cloud.`);
    const actions = newDeviceCloudActions(list, " 1 ");
    expect(actions.map((action) => action.revision)).toEqual(["1", "1"]);
    const clouded = actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
    const sheet = allSheets(clouded).find((item) => item.id === job.sheetId)!;
    expect(sheet.shapes.filter((shape) => shape.geom.kind === "cloud" && shape.revision === "1")).toHaveLength(2);
    // Once a cloud is around them they are asked about no more.
    expect(uncloudedNewDevices(clouded)).toEqual([]);
  });

  it("offers no cloud on a Sheet that joined the set after the last issue", () => {
    const job = issuedJob();
    const document = job.drop(6, 4);
    expect(uncloudedNewDevices(document)).toHaveLength(1);
    const other = { ...document, issues: document.issues!.map((issue) => ({ ...issue, sheetIds: ["A1"] })) };
    expect(uncloudedNewDevices(other)).toEqual([]);
  });

  it("finds a Device moved, deleted since the last issue, and clouds the deleted one where it was", () => {
    const job = issuedJob();
    const [first, second] = job.document.devices.map((device) => device.id) as [string, string];
    expect(Object.keys(job.document.issues!.at(-1)!.deviceMarks!)).toHaveLength(2);
    // A nudge is not a move.
    let document = applyAction({ document: job.document, action: { type: "moveDevices", sheetId: job.sheetId, deviceIds: [first], dxIn: 0.1, dyIn: 0 } });
    expect(uncloudedNewDevices(document)).toEqual([]);
    document = applyAction({ document, action: { type: "moveDevices", sheetId: job.sheetId, deviceIds: [first], dxIn: 5, dyIn: 3 } });
    document = applyAction({ document, action: { type: "deleteDevice", deviceId: second, mode: "gap" } });
    const list = uncloudedNewDevices(document);
    expect(list).toHaveLength(1);
    expect(list[0]!.kinds).toEqual({ moved: 1, deleted: 1 });
    expect(list[0]!.boxes).toHaveLength(2);
    // The deleted one's cloud is around where it sat (3, 2).
    expect(list[0]!.boxes.some((box) => box.a.xIn < 3 && box.b.xIn > 3 && box.a.yIn < 2 && box.b.yIn > 2)).toBe(true);
    expect(newDeviceCloudsText(list, "0")).toBe(`2 Devices on ${list[0]!.number} (1 moved, 1 deleted) have no revision cloud since revision 0.`);
    const clouded = newDeviceCloudActions(list, "1").reduce((doc, action) => applyAction({ document: doc, action }), document);
    expect(uncloudedNewDevices(clouded)).toEqual([]);
    // The next issue starts from where things are now, and the older issue gives up its marks.
    const again = applyAction({ document: clouded, action: { type: "recordIssue", issue: { number: "1", date: "", description: "", basis: "", by: "" } } });
    expect(uncloudedNewDevices(again)).toEqual([]);
    expect(again.issues!.map((issue) => Boolean(issue.deviceMarks))).toEqual([false, true]);
  });

  it("clouds the spot a Device left when it moved to another Sheet", () => {
    let { document, sheetId } = issuedJob();
    document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 2 } });
    const other = allSheets(document).find((sheet) => sheet.id.startsWith("B") && sheet.id !== sheetId)!.id;
    document = applyAction({ document, action: { type: "moveDevicesToSheet", sheetId: other, deviceIds: [document.devices[0]!.id] } });
    const list = uncloudedNewDevices(document);
    // The new Sheet is new as a whole; the old one marks where the Device was (2, 2).
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ sheetId, count: 1, kinds: { moved: 1 } });
    expect(list[0]!.boxes[0]!.a.xIn).toBeLessThan(2);
    expect(list[0]!.boxes[0]!.b.xIn).toBeGreaterThan(2);
  });

  it("counts a Typical changed by hand as a change, and reads an older mark with no Typical as unchanged", () => {
    const job = issuedJob();
    const first = job.document.devices[0]!.id;
    const changed = applyAction({ document: job.document, action: { type: "setDeviceTypical", deviceIds: [first], value: { kind: "tbd" } } });
    const list = uncloudedNewDevices(changed);
    expect(list[0]?.kinds).toEqual({ changed: 1 });
    const older = { ...changed, issues: changed.issues!.map((issue) => ({ ...issue, deviceMarks: Object.fromEntries(Object.entries(issue.deviceMarks!).map(([id, mark]) => [id, mark.split("|").slice(0, 4).join("|")])) })) };
    expect(uncloudedNewDevices(older)).toEqual([]);
  });

  it("reads an older issue by order: Devices past the last one it knew are new, and an old one that gained a cable is not", () => {
    const job = issuedJob();
    const document = job.drop(6, 4);
    // The older record knew only the second Device (the first had no cable tag then).
    const old = { ...document, issues: document.issues!.map(({ deviceIds: _gone, ...issue }) => ({ ...issue, cableTags: { [document.devices[1]!.id]: ["X-01"] } })) };
    expect(uncloudedNewDevices(old)[0]!.count).toBe(1);
    expect(newDeviceCloudActions(uncloudedNewDevices(old), "")).toEqual([]);
    const none = { ...old, issues: old.issues.map((issue) => ({ ...issue, cableTags: {} })) };
    expect(uncloudedNewDevices(none)).toEqual([]);
  });
});

describe("the next revision after a lettered one", () => {
  it("takes the next letter, and one past the last number otherwise", async () => {
    const { nextIssueNumber } = await import("../src/document/revision-actions.ts");
    const issue = (number: string) => ({ id: number, number, date: "", description: "", basis: "", by: "", sheetIds: [] });
    expect(nextIssueNumber({ issues: [] })).toBe("0");
    expect(nextIssueNumber({ issues: [issue("A")] })).toBe("B");
    expect(nextIssueNumber({ issues: [issue("H")] })).toBe("J");
    expect(nextIssueNumber({ issues: [issue("A"), issue("B"), issue("0")] })).toBe("1");
    expect(nextIssueNumber({ issues: [issue("0"), issue("1")] })).toBe("2");
  });
});
