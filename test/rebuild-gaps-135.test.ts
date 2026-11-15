import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { injectedCameras } from "../src/document/wall-fields/poe-injectors.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { isDataType } from "../src/document/links/slots.ts";

/** ClickUp rebuild job 135 (Collier NYC: Verkada cameras on existing RG59 coax through NVT EC-Link). */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

function roof(coax: boolean): PlotDocument {
  let doc = act(newProjectDocument({ name: "Collier" }), { type: "addCloset", closet: { id: "mdf", name: "MDF", buildingFloor: 1, room: "", building: "" } } as PlotAction);
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  const a1 = doc.cableTypes!.find((type) => type.code === "A1")!;
  const { id: _id, ...copy } = a1;
  doc = act(doc, { type: "addCableType", cableType: { ...copy, id: "x1", code: "X1", description: "Existing RG59 Coax (EC-Link)", existing: true } } as PlotAction);
  doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-c", xIn: 6, yIn: 6 } as PlotAction);
  const camera = doc.devices[0]!;
  doc = act(doc, { type: "editScheduleField", deviceId: camera.id, field: "model", value: "CH53-E" } as PlotAction);
  if (coax) doc = act(doc, { type: "setDeviceCable", deviceIds: [camera.id], value: { kind: "list", items: [{ cableTypeId: "x1", count: 1 }] } } as PlotAction);
  return act(doc, { type: "setHomeCloset", deviceIds: [camera.id], closetId: "mdf" } as PlotAction);
}

describe("rebuild gaps 135", () => {
  it("gap 2: a PoE++ camera on existing coax (EC-Link) hangs no injector in the closet", () => {
    const injected = (doc: PlotDocument) => injectedCameras(doc as never, closetsOf(doc as never).find((c) => c.name === "MDF")!).length;
    expect(injected(roof(false))).toBe(1);
    expect(injected(roof(true))).toBe(0);
  });

  it("gap 4: an NVT CLEER coax switch part stands in as a catalog switch", async () => {
    const { standInFor } = await import("../src/document/wall-fields/catalog.ts");
    expect(standInFor("NV-CLR-024-10G")?.id).toBe("SW24");
  });

  it("gap 3: existing coax is the camera's data cable, and each coax camera buys an EC-Link (Plus for PoE++)", () => {
    const doc = roof(true);
    expect(isDataType(doc.cableTypes!.find((type) => type.code === "X1"))).toBe(true);
    const rows = bomSchedule(doc as never).groups.flatMap((g) => g.rows.map((r) => r.cells as unknown as string[]));
    expect(rows.find((r) => r[4] === "NV-ECLK-PLS")?.[5]).toBe("1");
    expect(rows.some((r) => r[4] === "NV-ECLK")).toBe(false);
    expect(bomSchedule(roof(false) as never).groups.flatMap((g) => g.rows.map((r) => r.cells as unknown as string[])).some((r) => /NV-ECLK/.test(r[4] ?? ""))).toBe(false);
  });
});

describe("rebuild gaps 135 (CLI)", () => {
  it("gap 5: swap-part --as keeps the drawn box and names it as the typed part, so the drawing and row agree", async () => {
    const { mkdtempSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { runCommand } = await import("../src/agent/commands.ts");
    const { drawnPartClashes } = await import("../src/document/drawn-part-checks.ts");
    const { openJob } = await import("../src/agent/session.ts");
    const root = mkdtempSync(path.join(tmpdir(), "g135-"));
    const run = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await run("job", "new", "C", "--name", "C");
    await run("typical", "new", "C", "--from-library", "N16");
    const code = ((await run("typical", "list", "C")) as { typical: string }[])[0]!.typical;
    const shown = await run("typical", "show", "C", code);
    const box = (shown.wiring.parts as { id: string; kind: string; product: string }[]).find((p) => /ACC-MNT/i.test(p.product));
    expect(box, JSON.stringify(shown.wiring.parts)).toBeDefined();
    await run("typical", "swap-part", "C", code, box!.id, "--as", "Carlon E987NJ");
    const after = await run("typical", "show", "C", code);
    expect((after.parts as string[]).some((row) => /^\d+\. Carlon, .*E987NJ$/.test(row))).toBe(true);
    expect((after.wiring.parts as { product: string }[]).some((p) => p.product === "Carlon E987NJ")).toBe(true);
    const doc = (await openJob(root, "C")).document;
    await run("device", "add", "C", "--block", "C", "--typical", code);
    expect(drawnPartClashes((await openJob(root, "C")).document as never)).toEqual([]);
    void doc;
  }, 60_000);
});
