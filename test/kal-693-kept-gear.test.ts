import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { doorPartRole, keepsRow, keptProblem, keptValue } from "../src/document/door-kept.ts";
import { retrofitHint } from "../src/document/retrofit-hint.ts";
import { openJob } from "../src/agent/session.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";

/**
 * KAL-693, blind test 01 (Lopatcong MS, access control): EDC's answer replaces the controllers ("AC42 installed above
 * drop ceiling. Replacing existing controllers") and keeps the doors' hardware and wiring ("AC12 for the gym reader.
 * With existing wiring"). Plot bought every lock, contact, REX and cable new.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-693-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => (table.groups ?? [{ rows: table.rows }]).flatMap((group: any) => group.rows.map((row: any) => row.cells));
const parts = async (job: string): Promise<string[]> => rowsOf(await ok("schedule", "show", job, "bom")).map((row) => row["Part Number"] ?? "");

describe("the Kept field reads plain words", () => {
  it("normalizes the parts and refuses a word it does not know", () => {
    expect(keptValue("rex, lock and contact")).toBe("Lock, Contact, REX");
    expect(keptValue("all")).toBe("Reader, Lock, Contact, REX");
    expect(keptValue("none")).toBe("");
    expect(keptProblem("lock, hinge")).toMatch(/"hinge" is none of them/);
    expect(keptProblem("strike, dps")).toBeNull();
  });

  it("names each door row by its own head words", () => {
    expect(doorPartRole({ description: "Electrified Mortise Lock with REX Switch", partNumber: "" })).toBe("lock");
    expect(doorPartRole({ description: "Door Position Switch, lock option DPS", partNumber: "" })).toBe("contact");
    expect(doorPartRole({ description: "Request-to-exit Push Button, Pneumatic Time Delay", partNumber: "TS-14" })).toBe("rex");
    expect(doorPartRole({ description: "Electric Power Transfer, 10 Wires", partNumber: "EPT-10" })).toBe("lock");
    expect(doorPartRole({ description: "Card Reader", partNumber: "AD34" })).toBeNull();
    const door = { fields: { kept: "Lock, Contact" } };
    expect(keepsRow(door, { description: "Junction Box", partNumber: "" })).toBe(false);
    expect(keepsRow({ fields: { kept: "Lock, Contact, REX" } }, { description: "Junction Box", partNumber: "" })).toBe(true);
  });
});

describe("device status --keep on an access retrofit", () => {
  it("a new reader on the old door buys the reader and license only, and still lands the door", async () => {
    await ok("job", "new", "L", "--name", "L");
    await ok("closet", "add", "L", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "5,5", "--at", "9,5");
    await ok("device", "add", "L", "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
    await ok("device", "status", "L", "all", "replace", "--keep", "lock,contact,rex,cable");
    const bought = await parts("L");
    expect(bought).toContain("AD34");
    expect(bought.some((p) => /^LIC-AC/.test(p))).toBe(true);
    for (const gone of ["DS160", "4460A"]) expect(bought).not.toContain(gone);
    const bom = rowsOf(await ok("schedule", "show", "L", "bom"));
    // Only the Block row (the new reader) names the strike, in its Typical's title: no parts row buys one, or a box.
    expect(bom.some((row) => row["Part Number"] !== "AD34" && /strike|junction box/i.test(row.Description ?? ""))).toBe(false);
    expect(bom.some((row) => /^L\d?$/.test(row.Item ?? ""))).toBe(false);
    const list = await ok("device", "list", "L");
    expect(list.filter((d: any) => d.block === "CR").map((d: any) => [d.device, d.fields.kept, d.cable])).toEqual([["CR-1-01", "Lock, Contact, REX", "LX"], ["CR-1-02", "Lock, Contact, REX", "LX"]]);
    // The new controller still lands both doors, on their reused cable.
    const term = rowsOf(await ok("schedule", "show", "L", "termination"));
    expect(term.map((row) => row.Door)).toEqual(["D-1-01", "D-1-02"]);
    const cable = rowsOf(await ok("schedule", "show", "L", "cable")).filter((row) => row.From === "CR-1-01");
    expect(cable.length).toBeGreaterThan(0);
    for (const row of cable) expect(row["Cable Type"]).toMatch(/\(existing, reused\)$/);
    // Reused cable asks for no length: Issue names none of its legs.
    const said = issueWarnings(openJob(root, "L").document).join("\n");
    for (const row of cable) expect(said).not.toContain(row["Cable Tag"]);
    const riser = await ok("riser", "show", "L");
    expect(riser.groups.find((g: any) => g.devices.includes("CR-1-01")).cables).toBe("(2) LX, existing");
    const model = buildRiserModel(openJob(root, "L").document as never);
    expect(model.groups.find((g) => g.deviceIds.length === 2)?.codeText).toBe("LX (Typ., existing)");
    const demo = rowsOf(await ok("schedule", "show", "L", "demo"));
    expect(demo.find((row) => row["Block Name"] === "CR-1-01")?.Work).toBe("Remove the existing reader and turn it over to the owner. Keep the door's lock, contact and REX: the new controller lands them.");
  }, 120_000);

  it("a controller swap keeps the readers too: listed, not bought, and still licensed", async () => {
    await ok("job", "new", "S", "--name", "S");
    await ok("closet", "add", "S", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "S", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "5,5");
    await ok("device", "status", "S", "B01", "new", "--keep", "all");
    const bom = rowsOf(await ok("schedule", "show", "S", "bom"));
    expect(bom.find((row) => row["Part Number"] === "AD34")?.Description).toMatch(/\(existing reader, kept\)/);
    expect(bom.some((row) => /^LIC-AC/.test(row["Part Number"] ?? ""))).toBe(true);
    expect((await ok("device", "list", "S"))[0].cable).toBe("LX");
  }, 120_000);

  it("refuses what does not fit", async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("device", "add", "R", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "5,5");
    await ok("device", "add", "R", "--block", "C", "--sheet", "B01", "--at", "8,5");
    expect((await run("device", "status", "R", "CR-1-01", "replace", "--keep", "reader,lock")).error).toMatch(/cannot keep its old one/);
    expect((await run("device", "status", "R", "C-1-01", "replace", "--keep", "lock")).error).toMatch(/for access control doors/);
    expect((await run("device", "status", "R", "CR-1-01", "existing", "--keep", "lock")).error).toMatch(/Use it with new/);
    expect((await run("device", "status", "R", "CR-1-01", "new", "--keep", "lock,hinge")).error).toMatch(/"hinge" is none of them/);
  }, 120_000);
});

describe("job check hints at a retrofit with every access Device New", () => {
  it("fires on the scope's words and goes once a door says what stays", async () => {
    await ok("job", "new", "H", "--name", "H");
    await ok("device", "add", "H", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "5,5");
    expect(retrofitHint(openJob(root, "H").document)).toBeNull();
    await ok("front", "rfi", "H", "--description", "Confirm whether the existing door hardware and wiring stay.");
    expect(retrofitHint(openJob(root, "H").document)?.words).toBe("existing door hardware");
    expect(retrofitHint(openJob(root, "H").document)?.text).toMatch(/every access control Device is New/);
    await ok("device", "status", "H", "CR-1-01", "replace", "--keep", "lock,contact,rex");
    expect(retrofitHint(openJob(root, "H").document)).toBeNull();
  }, 120_000);
});
