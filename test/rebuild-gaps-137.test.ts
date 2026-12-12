import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 137 (Guardian, Moonachie: Verkada doors, maglocks, yard gates). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-137-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const bomRows = async (job: string): Promise<string[]> => {
  const bom = await ok("schedule", "show", job, "bom");
  return bom.groups.flatMap((group: any) => group.rows.map((row: any) => Object.values(row.cells).join(" | ")));
};

describe("rebuild gap 137-2: the Typical's own by-others lock typed on the door is bought", () => {
  it("Securitron M62 on library B5 prints with no (by others)", async () => {
    await ok("job", "new", "G", "--name", "G");
    await ok("device", "add", "G", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "B5");
    const before = (await bomRows("G")).find((row) => /M62/.test(row));
    expect(before).toMatch(/by others/);
    await ok("device", "set", "G", "CR-1-01", "--lockModel", "Securitron M62");
    const after = (await bomRows("G")).find((row) => /M62/.test(row));
    expect(after).toBeDefined();
    expect(after).not.toMatch(/by others/i);
  }, 60_000);
});

describe("rebuild gap 137-1: an exit reader lands on its door's panel", () => {
  it("a door whose panel has one port left moves with its exit reader to a panel with two", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { panelJob } = await import("../src/document/panel-layout/index.ts");
    await ok("job", "new", "X", "--name", "X");
    await ok("closet", "add", "X", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "X", "--block", "ACP", "--sheet", "B01", "--at", "5,5", "--model", "AC42");
    await ok("device", "add", "X", "--block", "ACP", "--sheet", "B01", "--at", "30,5", "--model", "AC42");
    for (const [x, door] of [["6", "A"], ["6.5", "B"], ["7", "C"], ["7.5", "D"]] as const) await ok("device", "add", "X", "--block", "CR", "--sheet", "B01", "--at", `${x},8`, "--door", door);
    await ok("device", "add", "X", "--block", "CR", "--sheet", "B01", "--at", "7.5,8.3", "--door", "D", "--typical", "A13");
    const file = path.join(root, "X", "X.plt");
    const landings = panelJob(readPlot(file).document).builds.flatMap((build) => build.landings.map((landing) => ({ panel: build.panel.tag, door: landing.door.name })));
    const panelOf = (name: string) => landings.find((landing) => landing.door === name)?.panel;
    expect(panelOf("D Exit")).toBeDefined();
    expect(panelOf("D Exit")).toBe(panelOf("D"));
  }, 60_000);
});

describe("rebuild gaps 137-3 and 137-4: Verkada pair maglock door, gate with a panic bar, a push button part", () => {
  it("library B8 puts two maglocks wet on the door relay and two contacts in series on DPI", async () => {
    const { builtinTypicalsLibrary } = await import("../src/document/typicals-builtin.ts");
    const b8 = builtinTypicalsLibrary().typicals.find((t) => t.id === "lib-door-b8")!;
    expect(b8.wiring!.parts.filter((p) => p.kind === "maglock").map((p) => p.id)).toEqual(["ML", "ML2"]);
    expect(b8.wiring!.cables.find((c) => c.id === "L4")!.homeTerminals).toEqual({ Red: "NC", Black: "COM" });
    expect(b8.wiring!.cables.find((c) => c.id === "L3")!.conductors.map((k) => k.to[0]!.part)).toEqual(["DC", "DC2"]);
    expect(b8.parts.find((row) => /Push Button/.test(row.description))).toMatchObject({ maker: "Alarm Controls", partNumber: "TS-14" });
  });

  it("library A30 is a rim-strike gate whose panic bar RX switch is the REX, no motion sensor", async () => {
    const { builtinTypicalsLibrary } = await import("../src/document/typicals-builtin.ts");
    const a30 = builtinTypicalsLibrary().typicals.find((t) => t.id === "lib-door-a30")!;
    expect(a30.wiring!.parts.some((p) => p.id === "REX" || /motion/i.test(p.label))).toBe(false);
    expect(a30.wiring!.cables.find((c) => c.id === "L2")!.conductors.flatMap((k) => k.to.map((to) => to.terminal))).toEqual(["RX NO", "RX C"]);
    expect(a30.wiring!.cables.find((c) => c.id === "L4")!.conductors.map((k) => k.to[0]!.part)).toEqual(["ES", "ES"]);
  });

  it("the TS-14 push button is a library part, and B5, B6, B7 name it", async () => {
    const { builtinTypicalsLibrary } = await import("../src/document/typicals-builtin.ts");
    const lib = builtinTypicalsLibrary();
    expect(lib.parts?.some((part) => part.id === "alarm-controls-ts-14")).toBe(true);
    for (const id of ["lib-door-b5", "lib-door-b6", "lib-door-b7"]) {
      expect(lib.typicals.find((t) => t.id === id)!.parts.find((row) => /Push Button/.test(row.description))?.partNumber).toBe("TS-14");
    }
  });
});
