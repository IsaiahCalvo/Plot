import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { VERKADA_CAMERA_BLOCK_IDS } from "../src/document/device.ts";
import { verkadaModelHint } from "../src/document/model-hint.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { CAMERAS } from "../src/document/typical-gen/camera-catalog.ts";
import { lensForProduct } from "../src/document/typical-gen/camera-lens.ts";
import { GEAR } from "../src/document/wall-fields/catalog.ts";

/** ClickUp rebuilds (2026-11-03): Saint James, YMCA Camp Mason, Varisco, Kent Place, Englewood Parks, Cape May. */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const drop = (blockId: string, xIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 5 }) as PlotAction;
const libraryRows = (code: string) => builtinTypicalsLibrary().typicals.find((t) => t.library?.id === `lib-camera-vk-${code.toLowerCase()}`)!.parts.map((p) => p.partNumber).filter(Boolean);

describe("the Verkada camera library", () => {
  it("ships a Typical for every Verkada Block, each once", () => {
    const library = builtinTypicalsLibrary().typicals;
    for (const [, , libraryId] of VERKADA_CAMERA_BLOCK_IDS) expect(library.filter((t) => t.library?.id === libraryId)).toHaveLength(1);
  });

  it("gives each new Block its own Typical", () => {
    const blocks = ["block-vk-ch52", "block-vk-cb62", "block-vk-cd53e", "block-vk-cd43e", "block-vk-cd63e", "block-vk-cd52e", "block-vk-cm41e"];
    const doc = act(newProjectDocument({ name: "Verkada" }), ...blocks.map((id, k) => drop(id, 2 + k)));
    const codes = doc.devices.map((d) => {
      const link = d.typical;
      const typical = link?.kind === "ref" ? doc.typicals.find((t) => t.id === link.typicalId) : undefined;
      return typical ? typicalCode(typical) : "";
    });
    expect(codes).toEqual(["R12", "Q5", "N19", "N16", "N18", "N20", "N23"]);
  });

  it("keys the mounts each job bought", () => {
    expect(libraryRows("R12")).toEqual(["CH52-E", "ACC-MNT-PEND-1", "ACC-MNT-XLARM-1"]);
    expect(libraryRows("R13")).toEqual(["CH53-E", "ACC-MNT-HPEND-1", "ACC-MNT-XLARM-1", "ACC-MNT-CORNER-1"]);
    expect(libraryRows("R14")).toEqual(["CH63-E", "ACC-MNT-HPEND-1", "ACC-MNT-XLARM-1", "ACC-MNT-CORNER-1"]);
    expect(libraryRows("N21")).toEqual(["CD53", "ACC-MNT-CJBOX-1"]);
    expect(libraryRows("N19")).toEqual(["CD53-E", "ACC-MNT-CJBOX-1"]);
    expect(libraryRows("N18")).toEqual(["CD63-E", "ACC-MNT-LBRAC-1", "ACC-MNT-SJBOX-1"]);
    expect(libraryRows("N22")).toEqual(["CM42", "ACC-MNT-MJBOX-1"]);
    // EDC's calculators (hub jobs 119 to 121): wall bullets on an SJBOX with no Ditek, the CM42 on its MJBOX.
    expect(libraryRows("Q6")).toEqual(["CB52-E", "DTK-MRJPOES", "ACC-MNT-SJBOX-1"]);
    expect(libraryRows("N7")).toEqual(["CM42", "ACC-MNT-MJBOX-1"]);
  });

  it("points a camera typed CD53-E at the CD53-E Block, not the indoor CD53", () => {
    let doc = act(newProjectDocument({ name: "Typed" }), drop("block-c", 3));
    doc = act(doc, { type: "editScheduleField", deviceId: doc.devices[0]!.id, field: "model", value: "CD53-E" } as PlotAction);
    expect(verkadaModelHint(doc, doc.devices[0]!)).toMatch(/^Use the Verkada CD53-E Block to give this camera its own Typical, N19/);
    doc = act(doc, { type: "editScheduleField", deviceId: doc.devices[0]!.id, field: "model", value: "CH52-E" } as PlotAction);
    expect(verkadaModelHint(doc, doc.devices[0]!)).toMatch(/Verkada CH52-E Block .* R12/);
  });

  it("knows each camera's lens and power from Verkada's sheets", () => {
    expect(lensForProduct("Verkada CH52-E")?.sensors).toBe(4);
    expect(lensForProduct("Verkada CD53-E")?.hfovDeg).toEqual([109, 39]);
    expect(lensForProduct("Verkada CB62-E")?.hfovDeg).toEqual([107, 43]);
    expect(lensForProduct("Verkada CM41-E")?.hfovDeg).toBe(97);
    expect(CAMERAS["CH52-E"]!.power).toMatch(/802\.3bt/);
    expect(GEAR.POE90!.partNumber).toBe("ACC-POE-90W-NA");
  });
});

describe("PoE++ injectors and the Camera Schedule", () => {
  it("hangs an injector per 802.3bt camera, lists it on the BOM, and warns when he hides it", async () => {
    const { runCommand } = await import("../src/agent/commands.ts");
    const { closetsOf } = await import("../src/document/wall-fields/closets.ts");
    const { closetGear } = await import("../src/document/wall-fields/gear.ts");
    const { cameraSchedule } = await import("../src/document/set-schedules/camera.ts");
    const { bomSchedule } = await import("../src/document/set-schedules/bom.ts");
    const root = mkdtempSync(path.join(tmpdir(), "vk-"));
    try {
      const run = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      };
      await run("job", "new", "Vk", "--name", "Vk");
      await run("closet", "add", "Vk", "--floor", "1", "--name", "MDF");
      await run("device", "add", "Vk", "--block", "Verkada CH63-E", "--floor", "1", "--typical", "R14");
      await run("device", "add", "Vk", "--block", "Verkada CD53-E", "--floor", "1");
      // Five drops, so the closet has its rack UPS (four or fewer take the small-site wall mount, hub job 155 gap 1).
      for (let k = 0; k < 3; k += 1) await run("device", "add", "Vk", "--block", "Verkada CD53-E", "--floor", "1");
      const doc = () => parsePlot(readFileSync(path.join(root, "Vk", "Vk.plt"), "utf8"));
      const gear = () => {
        const d = doc();
        const closets = closetsOf(d as never);
        return closetGear(d as never, closets[0]!, closets.length, closets);
      };
      expect(gear().wall.filter((g) => g.kind === "poeInjector").map((g) => [g.tag, g.partNumber, g.lands[0]?.tag])).toEqual([["INJ-1", "ACC-POE-60WHS-NA", "C-1-01"]]);
      // The rack has a UPS, so the injector plugs into it: the UPS row carries its amps and the wall lists it no more.
      const { currentRows, injectorsOnUps, injectorPowerRows } = await import("../src/document/wall-fields/draw-tables.ts");
      expect(injectorsOnUps(gear()).map((g) => g.tag)).toEqual(["INJ-1"]);
      expect(currentRows(gear()).rows.some(([name]) => /ACC-POE/.test(name))).toBe(false);
      expect(injectorPowerRows(injectorsOnUps(gear())).map((i) => i.row)).toEqual([["INJ-1, ACC-POE-60WHS-NA, for C-1-01", "0.50 A"]]);
      const bom = bomSchedule(doc() as never);
      expect(bom.groups.flatMap((g) => g.rows).some((row) => row.cells.includes("ACC-POE-60WHS-NA"))).toBe(true);
      const schedule = cameraSchedule(doc() as never);
      const col = (key: string) => schedule.columns.findIndex((c) => c.key === key);
      const [r14, n19] = schedule.groups[0]!.rows;
      expect(r14!.cells[col("part3")]).toBe("ACC-MNT-CORNER-1");
      expect(n19!.cells[col("surface")]).toBe("Ceiling");
      // YMCA Camp Mason bought the older 60 W one: a swap carries to the wall and the BOM.
      await run("gear", "set", "Vk", "MDF", "INJ-1", "--model", "ACC-POE-60W");
      expect(gear().wall.filter((g) => g.kind === "poeInjector").map((g) => g.partNumber)).toEqual(["ACC-POE-60W"]);
      expect(bomSchedule(doc() as never).groups.flatMap((g) => g.rows).some((row) => row.cells.includes("ACC-POE-60W"))).toBe(true);
      await run("gear", "hide", "Vk", "MDF", "INJ-1");
      expect(gear().warnings.some((w) => /C-1-01 needs 802\.3bt/.test(w))).toBe(true);
      // YMCA Camp Mason G01 (look pass 11): a Typical that keys its own injector buys it, and the wall still shows
      // where it hangs. The Bill of Materials counts it once, from the Typical.
      const keyed = doc();
      const dome = keyed.devices.find((d) => d.name === "C-1-02")!;
      const typicalId = dome.typical?.kind === "ref" ? dome.typical.typicalId : "";
      const own = { ...keyed, typicals: keyed.typicals.map((t) => (t.id === typicalId ? { ...t, parts: [...t.parts, { key: t.parts.length + 1, description: "60 W PoE++ Injector", maker: "Verkada", partNumber: "ACC-POE-60W", byOthers: false }] } : t)) };
      const closets = closetsOf(own as never);
      const hung = closetGear(own as never, closets[0]!, closets.length, closets).wall.filter((g) => g.kind === "poeInjector" && g.lands[0]?.tag === "C-1-02");
      expect(hung.map((g) => [g.partNumber, g.inTypical])).toEqual([["ACC-POE-60W", true]]);
      const bought = bomSchedule(own as never).groups.flatMap((g) => g.rows).filter((row) => row.cells.includes("ACC-POE-60W") && row.deviceIds?.includes(dome.id));
      expect(bought.map((row) => row.cells[5])).toEqual(["4"]) // the four CD53-E share the edited Typical;
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
