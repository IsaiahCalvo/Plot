import { afterAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { generateTypical } from "../src/document/typical-gen/index.ts";
import { takesSecurityRelay, withSecurityRelay } from "../src/document/typical-gen/presets/security-relay.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/**
 * Blind test 2 job 09 bug 2 (KAL-612 fixes 36): the Bill of Materials bought Verkada's ACC-IOX-RELAY for an A9
 * intercom door (as EDC does: Berje Carteret, hub job 136 gap 5), but the detail did not draw it. Now the printed detail
 * draws the relay in the door's box on the intercom's RS-485, its dry output on the release pair, and keys it.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-36-r-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true); return r.result; };
const relays = async (job: string) => (await ok("schedule", "show", job, "bom")).groups.flatMap((g: any) => g.rows).filter((row: any) => row.cells["Part Number"] === "ACC-IOX-RELAY").reduce((n: number, row: any) => n + Number(row.cells.Qty), 0);
const library = builtinTypicalsLibrary().typicals;
const wiringOf = (code: string) => library.find((one) => one.wiring?.code === code)!.wiring!;

describe("the relay drawn on each library intercom door", () => {
  const doors = library.filter((one) => one.kind === "door" && one.wiring && takesSecurityRelay(one.wiring)).map((one) => one.wiring!.code);
  it("covers the Verkada intercom doors, not A39 (it draws its own) or A40 (an existing intercom)", () => {
    for (const code of ["A9", "A11", "A17", "A22", "D2"]) expect(doors).toContain(code);
    for (const code of ["A39", "A40", "A23"]) expect(doors).not.toContain(code);
  });

  for (const code of ["A9", "A11", "A17", "A20", "A22", "A26", "D2", "D3"]) {
    it(`${code} passes the circuit checker and draws with no conflict`, () => {
      const drawn = withSecurityRelay(wiringOf(code));
      expect(checkCircuit(drawn).problems.filter((p) => !p.excepted)).toEqual([]);
      expect(generateTypical(drawn).report.conflicts).toEqual([]);
      expect(drawn.jumpers?.filter((j) => j.b.part === "SR").map((j) => `${j.a.terminal}=${j.b.terminal}`)).toEqual([expect.stringMatching(/^RS-485 A-?=A$/), expect.stringMatching(/^RS-485 B\+?=B$/)]);
    });
  }
});

describe("an A9 door's printed detail and its parts list agree", () => {
  it("keys and draws the relay the Bill of Materials buys", async () => {
    await ok("job", "new", "X", "--name", "X");
    await ok("device", "add", "X", "--block", "IC", "--sheet", "B01", "--at", "5,5", "--typical", "A9");
    expect(await relays("X")).toBe(1);
    const shown = await ok("typical", "show", "X", "A9");
    expect(shown.partsAsPrinted).toContain("5. Verkada, Security Relay, for the Intercom's Door Release, ACC-IOX-RELAY");
    expect(shown.partsAsPrinted.at(-1)).toBe("6. Junction Box (by others)");
    expect(shown.wiringAsPrinted.cables.find((c: any) => c.id === "E1")).toMatchObject({ home: "To Lock Power Supply", conductors: ["Red -> SR.NO", "Black -> SR.COM"] });
    expect(shown.notesAsPrinted.join(" ")).toContain("Security Relay Power: 12 VDC");
    // What the Typical holds stays A9's: the Cable Schedule's E1 still runs to the lock power supply.
    expect(shown.wiring.cables.find((c: any) => c.id === "E1").conductors).toEqual(["Red -> IC.Relay 1 NO", "Black -> IC.Relay 1 COM"]);
  }, 90_000);

  it("draws none where the door has no lock, as the Bill of Materials buys none", async () => {
    await ok("device", "set", "X", "IC-1-01", "--hardware", "No lock");
    expect(await relays("X")).toBe(0);
    expect((await ok("typical", "show", "X", "A9")).partsAsPrinted ?? []).not.toContain("5. Verkada, Security Relay, for the Intercom's Door Release, ACC-IOX-RELAY");
  }, 90_000);
});
