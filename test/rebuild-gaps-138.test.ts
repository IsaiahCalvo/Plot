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
