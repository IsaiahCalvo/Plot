// Bughunt 38: bughunt 37's left items 1 and 2, then a fresh workflow (docs/ui/build-v4/BUGHUNT-38.md).
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { parseSetIssues } from "../src/document/front-matter.ts";
import { allSheets } from "../src/document/sheet.ts";
import { isPatchingSheet } from "../src/document/patching.ts";
import { renderPatchingTableSvg } from "../src/sheet/patching-table.ts";
import { networkWarnings } from "../src/document/issue-network.ts";
import { modelFindings } from "../src/document/links/document.ts";

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const idsOf = (document: PlotDocument, ...names: string[]) => names.map((name) => document.devices.find((device) => device.name === name)!.id);
const mark = (document: PlotDocument, status: string, ...names: string[]) =>
  applyAction({ document, action: { type: "setDeviceStatus", deviceIds: idsOf(document, ...names), status } as PlotAction });
const issue = (document: PlotDocument, number: string) =>
  applyAction({ document, action: { type: "recordIssue", issue: { number, date: "10/14/26", description: "Revised", basis: "Sample drawings", by: "EDC" } } as PlotAction });

/** "Main Entry: MR52 B Reader 1, LPS1-1-01 3" for each door on a panel. */
function landings(document: PlotDocument, tag: string): Record<string, string> {
  const build = panelJob(document as never).builds.find((one) => one.panel.tag === tag)!;
  return Object.fromEntries(build.landings.map((l) => [l.door.lead.name, `${l.board?.product.model} ${l.board?.position}${l.port}, ${l.lockOutput?.supply.tag} ${l.lockOutput?.output}`]));
}
const boards = (document: PlotDocument, tag: string) => panelJob(document as never).builds.find((one) => one.panel.tag === tag)!.boards.map((b) => b.product.model);
const warnings = (document: PlotDocument, kind: string) => setWarnings(document as never).filter((w) => w.kind === kind).map(setWarningText);

describe("bughunt 37's left item 1: doors keep the ports that went out", { timeout: 120000 }, () => {
  beforeAll(() => {
    sample();
  }, 180000);

  it("keeps the Main Entry on MR52 Reader 1 when another door on its panel is removed after the issue", () => {
    expect(landings(sample(), "ACP-1-01")["CR-1-01"]).toBe("MR52 B1, LPS1-1-01 3");
    const types = panelJob(sample() as never).types.length;
    const removed = mark(sample(), "remove", "CR-1-04");
    expect(landings(removed, "ACP-1-01")).toEqual({ "CR-1-03": "LP1502 A1, LPS1-1-01 1", "CR-1-01": "MR52 B1, LPS1-1-01 3" });
    expect(boards(removed, "ACP-1-01")).toEqual(["LP1502", "MR52"]);
    // No new Panel Type page: ACP-1-01 still matches ACP-1-02.
    expect(panelJob(removed as never).types.length).toBe(types);
    expect(warnings(removed, "portMoved")).toEqual([]);
  });

  it("packs the doors as before when the set has not gone out", () => {
    const removed = mark({ ...sample(), issues: [] } as PlotDocument, "remove", "CR-1-04");
    expect(landings(removed, "ACP-1-01")["CR-1-01"]).toBe("LP1502 A2, LPS1-1-01 2");
    expect(boards(removed, "ACP-1-01")).toEqual(["LP1502"]);
  });

  it("lets the next issue pack them again, from the ports that went out then", () => {
    const next = issue(mark(sample(), "remove", "CR-1-04"), "1");
    expect(landings(next, "ACP-1-01")["CR-1-01"]).toBe("MR52 B1, LPS1-1-01 3");
    // A door added later takes the free port, not the Main Entry's.
    const cr = next.devices.find((device) => device.name === "CR-1-03")!;
    if (cr.placement.kind !== "placed") throw new Error("CR-1-03 is not placed");
    const added = applyAction({ document: next, action: { type: "dropDevice", sheetId: cr.placement.sheetId, blockId: "block-cr", xIn: cr.placement.xIn + 2, yIn: cr.placement.yIn } as PlotAction });
    const now = landings(added, "ACP-1-01");
    expect(now["CR-1-01"]).toBe("MR52 B1, LPS1-1-01 3");
    expect(Object.values(now)).toContain("LP1502 A2, LPS1-1-01 2");
  });

  it("names each door that still has to move, as when its panel is removed", () => {
    const out = mark(sample(), "remove", "ACP-1-01");
    // ACP-1-02 keeps to IDF 1's doors, so the MDF's three have no panel, and Issue asks for one there (KAL-1008).
    expect(warnings(out, "portMoved")).toEqual([]);
    expect(panelJob(out as never).findings.map((one) => one.text).join("\n")).toMatch(/No panel: 3 doors \(.*\) run to MDF, which has no access panel/);
    // Let it take every closet's doors, and each one's move is named.
    const gone = applyAction({ document: out, action: { type: "setPanelDoors", deviceId: out.devices.find((device) => device.name === "ACP-1-02")!.id, from: "any" } });
    const lines = warnings(gone, "portMoved");
    expect(lines.length).toBe(3);
    expect(lines.find((line) => line.startsWith("Main Entry (CR-1-01)"))).toBe("Main Entry (CR-1-01) moves to ACP-1-02, MR52 Position C, Reader 2, lock on LPS1-1-02 output 6. Revision 0 put it on ACP-1-01, MR52 Position B, Reader 1, lock on LPS1-1-01 output 3, so rewire it.");
  });

  it("keeps the ports through a save", () => {
    const saved = parseSetIssues(JSON.parse(JSON.stringify(sample().issues)))!;
    const ports = Object.values(saved.at(-1)!.doorPorts ?? {});
    expect(ports.length).toBe(6);
    expect(ports.some((port) => port.panelTag === "ACP-1-01" && port.model === "MR52" && port.port === 1 && port.lock?.output === 3)).toBe(true);
  });
});

describe("bughunt 37's left item 2: a door half-removed in an older job", { timeout: 120000 }, () => {
  beforeAll(() => {
    sample();
  }, 180000);

  it("names a contact still New on a door whose reader is Remove", () => {
    // As an older job saved it: only the reader marked Remove.
    const id = idsOf(sample(), "CR-1-04")[0];
    const half = { ...sample(), devices: sample().devices.map((device) => (device.id === id ? { ...device, status: "remove" as const } : device)) };
    expect(warnings(half, "halfRemoved")).toEqual(["DC-1-04 is New, but its reader CR-1-04 is Remove, so its cable is gone. Mark DC-1-04 Remove too, or CR-1-04 New."]);
    expect(warnings(mark(sample(), "remove", "CR-1-04"), "halfRemoved")).toEqual([]);
  });
});

// Part 2: the installer's Patching Schedule on a filled-in job.
const edit = (document: PlotDocument, name: string, field: string, value: string, type = "editPatchingField") =>
  applyAction({ document, action: { type, deviceId: idsOf(document, name)[0], field, value } as PlotAction });

describe("the Patching Schedule the installer reads", { timeout: 120000 }, () => {
  beforeAll(() => {
    sample();
  }, 180000);

  it("wraps a long Description and Location inside their own cells, so no words hide under the next cell", () => {
    const long = "Verkada CH52-E multisensor camera, 4 x 5MP, exterior pendant mount on the gym wall";
    const room = "Corridor outside Classroom 104 and the Science Lab";
    let doc = edit(sample(), "C-1-05", "description", long, "editScheduleField");
    doc = edit(doc, "C-1-05", "location", room, "editScheduleField");
    const sheet = allSheets(doc).filter(isPatchingSheet)[0]!;
    const words = [...renderPatchingTableSvg({ document: doc, sheet }).matchAll(/<text [^>]*>([^<]*)</g)].map((match) => match[1]!);
    expect(words).not.toContain(long);
    expect(words).not.toContain(room);
    const at = words.findIndex((text) => long.startsWith(text) && text.length > 8);
    expect(`${words[at]} ${words[at + 1]}`.replace(/\s+/g, " ")).toBe(long);
    // A short cell prints on one line, as before.
    expect(words).toContain("SW-1-01");
  });

  it("names whose patch cords share a switch port", () => {
    const port = sample().devices.find((device) => device.name === "C-1-05")!.patch.switchPort;
    let doc = edit(sample(), "C-1-05", "patchPanelPort", "PP-05");
    doc = edit(doc, "C-1-06", "patchPanelPort", "PP-06");
    doc = edit(doc, "C-1-06", "switchPort", port);
    const taken = modelFindings(doc).map((one) => one.text).filter((text) => text.includes("patch cord"));
    expect(taken).toEqual([`Port taken: C-1-05's patch cord and C-1-06's patch cord both land on SW-1-01 port ${port}.`]);
  });

  it("warns when two Devices have one MAC, as from a cell copied down in Excel", () => {
    let doc = edit(sample(), "C-1-05", "mac", "00:1A:2B:3C:4D:5E");
    doc = edit(doc, "C-1-06", "mac", "00-1a-2b-3c-4d-5e");
    expect(networkWarnings(doc).map((one) => `${one.tag}: ${one.text}`)).toContain("C-1-06: MAC 00-1a-2b-3c-4d-5e is also C-1-05's.");
  });
});
