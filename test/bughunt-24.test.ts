// Bughunt 24: bughunt 23's left list, then a small two-floor job from scratch (docs/ui/build-v4/BUGHUNT-24.md).
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { applyAction, parsePlot, type PlotDocument } from "../src/document/model.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { typicalGenInput } from "../src/document/typical-gen-input.ts";
import { allIntercoms, libraryChoices, typicalKindsOf } from "../src/sheet/rail-typical.ts";
import { deviceLinksSection } from "../src/sheet/typical-fields.ts";
import { panelAction } from "../src/shell/selection-panel.ts";
import { hiddenDeviceWords } from "../src/shell/find-commands.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { setWarnings } from "../src/document/issue-checks.ts";
import { typicalIndexTitle } from "../src/document/front-data.ts";

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};
const library = (code: string) => builtinTypicalsLibrary().typicals.find((t) => typicalCode(t) === code)!;

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh24-"));
  panelAction.provide(() => undefined);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 24: bughunt 23's left list", () => {
  it("heads D2's notes Gate Operation, and every other door Typical Door Operation (Left 1)", () => {
    expect(typicalGenInput(library("D2"))!.notes!.heading).toBe("Gate Operation");
    for (const code of ["A1", "A6", "A9", "D1", "C1"]) expect(typicalGenInput(library(code))!.notes!.heading).toBe("Door Operation");
  });

  it("offers an intercom A9 and D2 from the library before the job has them (Left 2)", async () => {
    const JOB = "Intercom";
    await ok("job", "new", JOB, "--name", "Intercom");
    await ok("device", "add", JOB, "--block", "IC", "--sheet", "B01", "--at", "4,8");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,8");
    // An older job: its IC Block names no default Typical, and A9 is not in it yet (bughunt 23's gate yard).
    const saved = docOf(JOB);
    const icBlock = saved.devices.find((d) => d.name.startsWith("IC-"))!.blockId;
    const doc: PlotDocument = {
      ...saved,
      typicals: saved.typicals.filter((t) => typicalCode(t) !== "A9"),
      stencil: { ...saved.stencil, blocks: saved.stencil.blocks.map((b) => (b.id === icBlock ? { ...b, defaultTypicalId: undefined } : b)) },
      devices: saved.devices.map((d) => (d.blockId === icBlock ? { ...d, typical: null } : d)),
    };
    const ic = doc.devices.find((d) => d.name.startsWith("IC-"))!;
    const cam = doc.devices.find((d) => d.name.startsWith("C-"))!;
    expect(allIntercoms(doc, [ic])).toBe(true);
    const codes = libraryChoices(doc, typicalKindsOf(doc, [ic]), true).map(typicalCode);
    expect(codes).toContain("A9");
    expect(codes).toContain("D2");
    // Only the door Typicals an intercom runs: not A1 or A6.
    expect(codes).not.toContain("A1");
    expect(codes).not.toContain("A6");
    // fix 160 item 1: app words name no contractor (blind test 9 job 03 gaps.md item 4), owner OK 2026-12-02
    expect(deviceLinksSection(doc, ic)).toMatch(/<optgroup label="From the library \(adds it to this job\)">.*A9 .*D2 /s);
    // A camera, or a pick of an intercom and a camera, gets no door Typicals.
    expect(allIntercoms(doc, [ic, cam])).toBe(false);
    expect(deviceLinksSection(doc, cam)).not.toContain("A9 ");
  });
});

describe("bughunt 24: the two-floor office", () => {
  it("says why a Device found by Search shows nothing: its Layer is hidden on its Sheet", async () => {
    const JOB = "Office";
    await ok("job", "new", JOB, "--name", "Office");
    await ok("device", "add", JOB, "--block", "WAP", "--sheet", "B01", "--at", "4,8");
    const wap = docOf(JOB).devices.find((d) => d.name.startsWith("WAP-"))!;
    expect(hiddenDeviceWords(docOf(JOB), wap.id)).toBeNull();
    await ok("sheet", "layer", JOB, "B01", "Cameras", "--isolate");
    expect(hiddenDeviceWords(docOf(JOB), wap.id)).toBe(`${wap.name} is on the WAPs Layer, hidden on B01. Show WAPs in the Layers panel to see it.`);
    await ok("sheet", "layer", JOB, "B01", "--unisolate");
    expect(hiddenDeviceWords(docOf(JOB), wap.id)).toBeNull();
  });

  it("puts a Sheet back as it was when the only Layer its Isolate kept is deleted", () => {
    const start = docOf("Office");
    const hiddenBefore = allSheets(start).find((s) => s.id === "B1")!.layerStates.filter((s) => s.hidden).map((s) => s.layerId);
    const run = (doc: PlotDocument, action: unknown) => applyAction({ document: doc, action: action as never });
    let doc = run(start, { type: "addLayer", id: "layer-conduit", name: "Conduit" });
    doc = run(doc, { type: "isolateLayers", sheetId: "B1", layerIds: ["layer-conduit"] });
    expect(allSheets(doc).find((s) => s.id === "B1")!.layerStates.filter((s) => s.hidden).length).toBeGreaterThan(10);
    doc = run(doc, { type: "deleteLayer", layerId: "layer-conduit", moveTo: null });
    const b1 = allSheets(doc).find((s) => s.id === "B1")!;
    expect(b1.layerIsolation).toBeUndefined();
    expect(b1.layerStates.filter((s) => s.hidden).map((s) => s.layerId)).toEqual(hiddenBefore);
  });

  it("lists W1, U1 and M4 in the Legend's Typicals by what they are, not their detail heading", () => {
    expect(typicalIndexTitle(library("W1"))).toBe("Wi-Fi Access Point, Ceiling (Grid and Hard Lid), CAT6");
    expect(typicalIndexTitle(library("U1"))).toBe("IDF Rack, Two-Post");
    expect(typicalIndexTitle(library("M4"))).toBe("Wireless Lock Gateway (Schlage PIM400-485)");
    expect(typicalIndexTitle(library("A6"))).toBe("Verkada Door, Electric Strike, REX Motion Sensor");
    // A title he typed still leads.
    expect(typicalIndexTitle({ ...library("W1"), title: "Lobby" })).toBe("Lobby, Wi-Fi Access Point, Ceiling (Grid and Hard Lid), CAT6");
  });

  it("copies an isolated Sheet isolated, so its copy keeps Unisolate and Issue's warning", async () => {
    const JOB = "Office";
    await ok("sheet", "layer", JOB, "B01", "Cameras", "--isolate");
    await ok("sheet", "duplicate", JOB, "B01", "--floor", "2");
    const doc = docOf(JOB);
    const copy = allSheets(doc).find((s) => s.buildingFloor === 2)!;
    expect(copy.layerIsolation?.layerIds).toEqual(["layer-cameras"]);
    expect(setWarnings(doc as never).filter((w) => w.kind === "isolated").map((w) => (w as { number: string }).number)).toEqual(["B01", drawingNumber(copy.id)]);
    await ok("sheet", "layer", JOB, drawingNumber(copy.id), "--unisolate");
    const back = allSheets(docOf(JOB)).find((s) => s.id === copy.id)!;
    expect(back.layerIsolation).toBeUndefined();
    expect(back.layerStates.filter((s) => s.hidden).map((s) => s.layerId)).toEqual(allSheets(docOf(JOB)).find((s) => s.id === "B1")!.layerIsolation!.before.filter((s) => s.hidden).map((s) => s.layerId));
  });
});
