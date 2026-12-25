// Status Layers (Isaiah, 2026-11-16: "Everything should sit on its own layer"): Existing, Relocated, Demolition
// and Future hide their Devices per Sheet, follow Don't print, and print as their own PDF layer.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import {
  defaultLayers, deviceInkLayer, isDeviceHidden, isDeviceLocked, isDisplayOnlyLayer, parseLayers,
  LAYER_CAMERAS, LAYER_DEMOLITION, LAYER_EXISTING, LAYER_FUTURE, LAYER_RELOCATE,
} from "../src/document/layers.ts";

describe("status Layers in the model", () => {
  it("are built in, display only, and shown by default", () => {
    const ids = defaultLayers().map((l) => l.id);
    for (const id of [LAYER_EXISTING, LAYER_RELOCATE, LAYER_DEMOLITION, LAYER_FUTURE]) {
      expect(ids).toContain(id);
      expect(isDisplayOnlyLayer(id)).toBe(true);
    }
    expect(defaultLayers().find((l) => l.id === LAYER_DEMOLITION)!.name).toBe("Demolition");
  });

  it("come into an older job's Layers when it opens", () => {
    const old = parseLayers([{ id: LAYER_CAMERAS, name: "Cameras" }]);
    expect(old.map((l) => l.id)).toEqual(expect.arrayContaining([LAYER_EXISTING, LAYER_FUTURE]));
  });

  it("hide and lock a Device of their status, and leave new work alone", () => {
    const states = [{ layerId: LAYER_EXISTING, hidden: true, locked: false }, { layerId: LAYER_FUTURE, hidden: false, locked: true }];
    expect(isDeviceHidden(states, { layerId: LAYER_CAMERAS, status: "existing" })).toBe(true);
    expect(isDeviceHidden(states, { layerId: LAYER_CAMERAS })).toBe(false);
    expect(isDeviceHidden(states, { layerId: LAYER_CAMERAS, status: "owner" })).toBe(false);
    expect(isDeviceLocked(states, { layerId: LAYER_CAMERAS, status: "future" })).toBe(true);
    expect(isDeviceHidden([{ layerId: LAYER_CAMERAS, hidden: true, locked: false }], { layerId: LAYER_CAMERAS, status: "existing" })).toBe(true);
    expect(deviceInkLayer({ layerId: LAYER_CAMERAS, status: "remove" })).toBe(LAYER_DEMOLITION);
    expect(deviceInkLayer({ layerId: LAYER_CAMERAS })).toBe(LAYER_CAMERAS);
  });
});

let root = "";
const JOB = "Lay";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
/** The PDF layer names in a printed file, streams opened. */
function pdfLayerNames(file: string): string[] {
  const raw = readFileSync(file);
  let text = raw.toString("latin1");
  for (const m of text.matchAll(/stream\r?\n/g)) {
    const start = m.index! + m[0].length;
    const end = text.indexOf("endstream", start);
    try { text += inflateSync(raw.subarray(start, end)).toString("latin1"); } catch { /* not deflated */ }
  }
  return [...new Set([...text.matchAll(/\/Name\s*\(([^)]*)\)/g)].map((m) => m[1]!))];
}
const printed = async (name: string) => {
  await ok("sheet", "print", JOB, "B01", "--draft", "--out", name);
  return pdfLayerNames(path.join(root, JOB, name));
};
const act = (action: object) => ok("act", JOB, "--action", JSON.stringify(action));

describe("status Layers on a job", { timeout: 180000 }, () => {
  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-hf-layers-"));
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5", "--at", "8,5");
    await ok("device", "status", JOB, "C-1-02", "existing");
  }, 120000);
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  const b01 = () => docOf().devices.find((d) => d.name === "C-1-02")!.placement as { sheetId: string };

  it("print the existing Device on its own PDF layer, named Existing", async () => {
    expect(await printed("a.pdf")).toEqual(expect.arrayContaining(["Cameras", "Existing"]));
  });

  it("hidden on a Sheet, take the existing Device off that Sheet and Issue says so", async () => {
    await act({ type: "setSheetLayerHidden", sheetId: b01().sheetId, layerId: LAYER_EXISTING, hidden: true });
    const doc = docOf();
    const sheet = allSheets(doc).find((s) => s.id === b01().sheetId)!;
    const cam = doc.devices.find((d) => d.name === "C-1-02")!;
    expect(isDeviceHidden(sheet.layerStates, cam)).toBe(true);
    expect(isDeviceHidden(sheet.layerStates, doc.devices.find((d) => d.name === "C-1-01")!)).toBe(false);
    expect(issueWarnings(doc).join("\n")).toMatch(/Existing[\s\S]*C-1-02|C-1-02[\s\S]*Existing/);
    const names = await printed("b.pdf");
    expect(names).toContain("Cameras");
    expect(names).not.toContain("Existing");
    await act({ type: "setSheetLayerHidden", sheetId: b01().sheetId, layerId: LAYER_EXISTING, hidden: false });
  });

  it("set not to print, leave the existing Device off paper on every Sheet", async () => {
    await act({ type: "setLayerPrint", layerId: LAYER_EXISTING, print: false });
    expect(docOf().layers.find((l) => l.id === LAYER_EXISTING)!.noPrint).toBe(true);
    expect(issueWarnings(docOf()).join("\n")).toMatch(/C-1-02/);
    expect(await printed("c.pdf")).not.toContain("Existing");
  });
});
