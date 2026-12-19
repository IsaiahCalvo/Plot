import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 138 (Our Lady Star of the Sea, Atlantic City: Verkada doors, TD53 intercoms, DPI-only points). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-138-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = (...argv: string[]) => runCommand(root, argv);
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };

describe("rebuild gap 138-3: an edited library copy is not the library's", () => {
  it("library:A8 brings in a clean copy beside the edited one, and --from-library A8 is allowed", async () => {
    await ok("job", "new", "E", "--name", "E");
    await ok("device", "add", "E", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "A8");
    await ok("typical", "edit", "E", "A8", "--patch", JSON.stringify({ parts: [{ key: 3, description: "Electric Strike, fail-secure", maker: "HES", partNumber: "5000", byOthers: false }] }));
    expect((await run("typical", "new", "E", "--from-library", "A8")).ok).toBe(true);
    await ok("device", "add", "E", "--block", "CR", "--sheet", "B01", "--at", "8,5");
    await ok("device", "set", "E", "CR-1-02", "--typical", "library:A8");
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { typicalOfDevice } = await import("../src/document/systems/host.ts");
    const doc = readPlot(path.join(root, "E", "E.plt")).document;
    const typical = typicalOfDevice(doc, doc.devices.find((device) => device.name === "CR-1-02")!)!;
    expect(typical.library?.id).toBe("lib-door-a8");
    expect(typical.parts.some((row) => row.partNumber === "5000")).toBe(false);
    expect(doc.typicals.filter((t) => t.library?.id === "lib-door-a8").length).toBe(2);
  }, 60_000);

  it("an unedited copy is still the one library:A8 names", async () => {
    await ok("job", "new", "F", "--name", "F");
    await ok("device", "add", "F", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "A8");
    await ok("device", "add", "F", "--block", "CR", "--sheet", "B01", "--at", "8,5", "--typical", "library:A8");
    const list = await ok("typical", "list", "F");
    expect((list.typicals ?? list).filter((t: any) => /^A\d+$/.test(t.typical)).length).toBe(1);
    expect((await run("typical", "new", "F", "--from-library", "A8")).ok).toBe(false);
  }, 60_000);
});

describe("rebuild gap 138-4: a part patched to qty 0 leaves spec from", () => {
  it("A6's REX at qty 0: spec from has no REX and no L2", async () => {
    await ok("job", "new", "Q", "--name", "Q");
    await ok("device", "add", "Q", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "A6");
    await ok("typical", "edit", "Q", "A6", "--patch", JSON.stringify({ parts: [{ key: 3, qty: 0 }] }));
    const spec = await ok("spec", "from", "Q", "A6");
    expect(spec.parts.some((part: any) => part.id === "REX")).toBe(false);
    expect(spec.cables.some((cable: any) => cable.id === "L2")).toBe(false);
    expect(spec.cables.map((cable: any) => cable.id)).toEqual(expect.arrayContaining(["L1", "L3", "L4"]));
  }, 60_000);
});

describe("rebuild gap 138-1: a DPI-only door on a Verkada panel is a monitor point", () => {
  it("library E2 lands on the AC42's AUX inputs and takes no door port and no door license", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { panelJob } = await import("../src/document/panel-layout/index.ts");
    await ok("job", "new", "M", "--name", "M");
    await ok("closet", "add", "M", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "M", "--block", "ACP", "--sheet", "B01", "--at", "5,5", "--model", "AC42");
    await ok("device", "add", "M", "--block", "CR", "--sheet", "B01", "--at", "6,8", "--door", "A", "--typical", "A6");
    await ok("device", "add", "M", "--block", "CR", "--sheet", "B01", "--at", "7,8", "--door", "B", "--typical", "A6");
    for (const [x, door] of [["8", "C"], ["9", "D"], ["10", "E"]] as const) await ok("device", "add", "M", "--block", "DC", "--sheet", "B01", "--at", `${x},8`, "--door", door, "--typical", "E2");
    const doc = readPlot(path.join(root, "M", "M.plt")).document;
    const build = panelJob(doc).builds[0]!;
    const inputs = build.landings.filter((landing) => landing.input);
    expect(inputs.map((landing) => landing.door.name).sort()).toEqual(["C", "D", "E"]);
    expect(inputs.filter((landing) => landing.board && !landing.rex2).map((landing) => landing.port)).toEqual([1, 2]);
    // The third point takes a door port's spare REX2 (hub job 167 gap 2), not a fault.
    expect(inputs.filter((landing) => landing.rex2).length).toBe(1);
    expect(build.landings.filter((landing) => !landing.input).map((landing) => landing.port).sort()).toEqual([1, 2]);
    expect(JSON.stringify(build.handNotes ?? [])).not.toMatch(/No free input/);
    const bom = await ok("schedule", "show", "M", "bom");
    const rows: string[] = bom.groups.flatMap((group: any) => group.rows.map((row: any) => Object.values(row.cells).join(" | ")));
    const lic = rows.find((row) => /LIC-AC/.test(row));
    expect(lic).toMatch(/\|\s*2\s*\|/);
  }, 60_000);
});

describe("rebuild gap 138-2: a TD53 strike powered at the door", () => {
  it("Lock Power at door takes the intercom's strike off the panel's lock supply and runs its power a few feet", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { panelJob } = await import("../src/document/panel-layout/index.ts");
    await ok("job", "new", "T", "--name", "T");
    await ok("closet", "add", "T", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "T", "--block", "ACP", "--sheet", "B01", "--at", "5,5", "--model", "AC42");
    await ok("device", "add", "T", "--block", "IC", "--sheet", "B01", "--at", "40,30", "--door", "Gym", "--typical", "A9");
    const file = path.join(root, "T", "T.plt");
    const locks = () => panelJob(readPlot(file).document).builds.flatMap((build) => build.intercomLocks ?? []);
    expect(locks().length).toBe(1);
    await ok("device", "set", "T", "IC-1-01", "--lockPower", "at door");
    expect(locks().length).toBe(0);
    const cables = await ok("schedule", "show", "T", "cable");
    const rows: string[] = cables.groups.flatMap((group: any) => group.rows.map((row: any) => Object.values(row.cells).join(" | ")));
    expect(rows.some((row) => /Lock power supply at/.test(row))).toBe(true);
    expect((await run("device", "set", "T", "IC-1-01", "--lockPower", "maybe")).ok).toBe(false);
  }, 60_000);
});
