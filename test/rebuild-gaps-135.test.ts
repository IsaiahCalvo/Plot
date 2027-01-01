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

  it("re-check: land-all puts every coax camera on the coax switches in turn, none on the CAT6 switch, plan-less too", async () => {
    const { mkdtempSync, writeFileSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { runCommand } = await import("../src/agent/commands.ts");
    const root = mkdtempSync(path.join(tmpdir(), "g135c-"));
    const run = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await run("job", "new", "C", "--name", "C");
    await run("cable", "add", "C", "--code", "X1", "--description", "Existing RG59 Coax (EC-Link)", "--existing", "yes");
    await run("closet", "add", "C", "--floor", "1", "--name", "MDF");
    writeFileSync(path.join(root, "rows.json"), JSON.stringify(Array.from({ length: 26 }, () => ({ block: "C" }))));
    await run("device", "add", "C", "--from", path.join(root, "rows.json"));
    const tags = ((await run("device", "list", "C")) as { device: string }[]).map((d) => d.device);
    await run("device", "set", "C", ...tags, "--cable", "X1");
    const bomParts = async () => {
      const { openJob } = await import("../src/agent/session.ts");
      return bomSchedule((await openJob(root, "C")).document as never).groups.flatMap((g) => g.rows.map((r) => r.cells as unknown as string[])).filter((r) => /NV-ECLK/.test(r[4] ?? "")).map((r) => `${r[4]} ${r[5]}`);
    };
    // EC10 head ends alone: every coax camera takes the EC-Link Plus (Lodi, job 125).
    await run("gear", "add", "C", "MDF", "NV-EC-10");
    expect(await bomParts()).toEqual(["NV-ECLK-PLS 26"]);
    await run("gear", "add", "C", "MDF", "NV-CLR-024-10G");
    expect(await bomParts()).toEqual(["NV-ECLK 26"]);
    await run("closet", "land-all", "C", "MDF");
    const by = new Map<string, number>();
    for (const d of (await run("device", "list", "C")) as { patch: { switch?: string } }[]) by.set(d.patch.switch ?? "", (by.get(d.patch.switch ?? "") ?? 0) + 1);
    expect(Object.fromEntries(by)).toEqual({ "SW-1": 10, "SW-2": 16 });
    const gear = (await run("gear", "list", "C", "MDF")).closets[0] as { boxes: { tag: string; kind: string; maker: string; model: string; description: string; why: string }[]; warnings: string[] };
    const switches = gear.boxes.filter((b) => b.kind === "networkSwitch");
    expect(switches.find((b) => b.model === "NV-CLR-024-10G")).toMatchObject({ tag: "SW-2", maker: "NVT Phybridge", description: "CLEER 24-Port EoC PoE+ Switch, 10G Uplink", why: "You added it. Switches 16 drops" });
    expect(switches.find((b) => b.model === "NV-EC-10")).toMatchObject({ tag: "SW-1", why: "You added it. Switches 10 drops" });
    // KAL-677: an NVR EDC supplies for new cameras, with no model yet, now asks for its model (Isaiah OK'd this change, 2026-11-17).
    // fix 160 item 1: app words name no contractor (blind test 9 job 03 gaps.md item 4), owner OK 2026-12-02
    expect(gear.warnings).toEqual(["NVR-1 in MDF records new cameras, so you supply it, but it has no model yet. Pick its model: the Storage and Bandwidth table gives the storage it needs."]);
  }, 90_000);

  it("gap 1: --edc-visio reads C-1-01 tags beside filled camera symbols, not only round dots", async () => {
    const { edcVisioMarkersOf } = await import("../src/agent/edc-visio.ts");
    const fill = (x0: number, y0: number, w: number, h: number, color = "#ffff00") => ({ x0, y0, x1: x0 + w, y1: y0 + h, color, alpha: 1 });
    const fills = [fill(100, 100, 8, 16), fill(108, 104, 6, 6), fill(300, 200, 16, 8, "#92d050"), fill(600, 50, 6, 6)];
    const words = [{ text: "C-1-01", x: 112, y: 130 }, { text: "C-EL-04", x: 310, y: 222 }, { text: "C-C-09", x: 900, y: 700 }];
    const points = edcVisioMarkersOf(fills, words);
    expect(points.map((p) => [p.tag, Math.round(p.x), Math.round(p.y)])).toEqual([["C-1-01", 111, 107], ["C-EL-04", 308, 204]]);
  });
});
