import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { makerOfModel } from "../src/document/set-schedules/bom.ts";

/** ClickUp rebuild job 160 (Brandywine: Eagle Eye domes typed on the generic C Block). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-160-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gap 160-2", () => {
  it("reads the maker from a camera model's shape", () => {
    expect(makerOfModel("EN-CDUM-008a")).toBe("Eagle Eye Networks");
    expect(makerOfModel("WV-S2236LA")).toBe("i-PRO");
    expect(makerOfModel("CD43-E")).toBe("Verkada");
    expect(makerOfModel("P3268-LVE")).toBe("Axis");
    expect(makerOfModel("Existing camera")).toBeUndefined();
  });

  it("an Eagle Eye model typed on the generic camera prints Eagle Eye and buys no Axis mount", async () => {
    await ok("job", "new", "B", "--name", "B");
    await ok("closet", "add", "B", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "B", "--block", "C", "--sheet", "B01", "--at", "5,5", "--model", "EN-CDUM-008a");
    const bom = rowsOf(await ok("schedule", "show", "B", "bom"));
    const cam = bom.find((row) => row["Part Number"] === "EN-CDUM-008a");
    expect(cam?.Manufacturer).toBe("Eagle Eye Networks");
    expect(bom.some((row) => row.Manufacturer === "Axis" && /mount/i.test(row.Description ?? ""))).toBe(false);
  }, 90_000);
});

describe("rebuild gap 159-2", () => {
  it("a typed model replaces the drawn model in the Device row's words", async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("closet", "add", "R", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "R", "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "library:S5", "--model", "WV-X66700-Z3S");
    const bom = rowsOf(await ok("schedule", "show", "R", "bom"));
    const ptz = bom.find((row) => row["Part Number"] === "WV-X66700-Z3S");
    expect(ptz?.Description).toMatch(/WV-X66700-Z3S 4K PTZ/);
    expect(ptz?.Description).not.toMatch(/S66700-Z3 /);
    // Note 6: the S PTZ hangs on the S version of its wall mount.
    expect(bom.map((row) => row["Part Number"])).toContain("WV-QWL506S-W");
    expect(bom.map((row) => row["Part Number"])).not.toContain("WV-QWL506-W");
  }, 90_000);
});

describe("rebuild gap 159-4", () => {
  it("an i-PRO 802.3bt PTZ takes i-PRO's WJ-PU201P, not a Verkada injector", async () => {
    await ok("job", "new", "I", "--name", "I");
    await ok("closet", "add", "I", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "I", "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "library:S5");
    const parts = rowsOf(await ok("schedule", "show", "I", "bom")).map((row) => row["Part Number"]);
    expect(parts).toContain("WJ-PU201P");
    expect(parts.some((p) => /^ACC-POE-/.test(p ?? ""))).toBe(false);
  }, 90_000);
});

describe("rebuild gap 159-3", () => {
  it("an i-PRO camera whose Surface says corner buys the corner mount, the S PTZ its S version", async () => {
    await ok("job", "new", "K", "--name", "K");
    await ok("closet", "add", "K", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "K", "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "library:S5", "--surface", "Building corner");
    await ok("device", "add", "K", "--block", "C", "--sheet", "B01", "--at", "8,5", "--typical", "library:S5", "--model", "WV-X66700-Z3S", "--location", "NE corner");
    await ok("device", "add", "K", "--block", "C", "--sheet", "B01", "--at", "11,5", "--typical", "library:S5");
    const bom = rowsOf(await ok("schedule", "show", "K", "bom"));
    expect(bom.find((row) => row["Part Number"] === "WV-QCN500-W")?.Qty).toBe("1");
    expect(bom.find((row) => row["Part Number"] === "WV-QCN500S-W")?.Qty).toBe("1");
  }, 90_000);
});

describe("rebuild gap 166-1", () => {
  it("an extender on an 802.3bt camera run is TRENDnet's PoE++ TI-BE200, a PoE+ camera keeps the TPE-P521ES", async () => {
    await ok("job", "new", "X", "--name", "X");
    await ok("closet", "add", "X", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "X", "--block", "CD43", "--sheet", "B01", "--at", "5,5", "--model", "CH63-E", "--extender", "yes");
    await ok("device", "add", "X", "--block", "CD43", "--sheet", "B01", "--at", "8,5", "--extender", "yes");
    const bom = rowsOf(await ok("schedule", "show", "X", "bom"));
    expect(bom.find((row) => row["Part Number"] === "TI-BE200")?.Qty).toBe("1");
    expect(bom.find((row) => row["Part Number"] === "TPE-P521ES")?.Qty).toBe("1");
  }, 90_000);
});

describe("rebuild gap 166-3", () => {
  it("a 4-space rack picked for a one-switch closet holds the switch and panel only", async () => {
    await ok("job", "new", "V", "--name", "V");
    await ok("closet", "add", "V", "--floor", "1", "--name", "MDF");
    await ok("closet", "wall", "V", "MDF", "--network", "edc", "--rack", "4");
    await ok("device", "add", "V", "--block", "CD43", "--sheet", "B01", ...Array.from({ length: 9 }, (_, k) => ["--at", `${2 + k},5`]).flat());
    const bom = rowsOf(await ok("schedule", "show", "V", "bom"));
    expect(bom.some((row) => row["Part Number"] === "VPM-4")).toBe(true);
    expect(bom.some((row) => /UPS|PDU|Cable Manager/.test(`${row.Item} ${row.Description}`))).toBe(false);
  }, 90_000);
});
