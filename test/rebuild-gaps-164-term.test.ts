import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { applyAction, parsePlot, serializePlot } from "../src/document/model.ts";
import { bomSettings } from "../src/shell/page-card.ts";

/**
 * Paterson, hub job 164 gap 3: EDC's calculator buys LIC-TD-5Y-CAP beside 3-year camera licenses. Verkada sells every
 * Command license in 1, 3, 5 and 10-year terms, each kind with its own SKU, so the intercoms (and their desk station)
 * and the doors can each take their own term. Missing, they follow the job's term, so an old job buys what it did.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-term-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv);
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const parts = (buys: string[]) => buys.map((line) => line.split(" ")[2]).sort();
const fileOf = (job: string) => path.join(root, job, readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!);

describe("rebuild gap 164-3: the intercom licence term apart from the camera term", () => {
  it("3-year cameras with 5-year intercoms and desk station, then back to the job's term", async () => {
    await ok("job", "new", "P", "--name", "P");
    await ok("device", "add", "P", "--block", "C", "--sheet", "B01", "--at", "3,5", "--typical", "library:Q1");
    await ok("device", "add", "P", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "library:A9");
    await ok("device", "add", "P", "--block", "DS", "--sheet", "B01", "--at", "7,5");
    const set = await ok("schedule", "licenses", "P", "3", "--intercom", "5");
    expect(parts(set.buys)).toEqual(["LIC-CAM-3Y-CAP", "LIC-TD-5Y-CAP", "LIC-TX-5Y-CAP"]);
    expect(await ok("schedule", "licenses", "P")).toMatchObject({ years: 3, intercomYears: 5, listed: true });
    // The job's term moves the cameras; the intercoms keep their own.
    expect(parts((await ok("schedule", "licenses", "P", "10")).buys)).toEqual(["LIC-CAM-10Y-CAP", "LIC-TD-5Y-CAP", "LIC-TX-5Y-CAP"]);
    // same puts them back on the job's term.
    expect(parts((await ok("schedule", "licenses", "P", "--intercom", "same")).buys)).toEqual(["LIC-CAM-10Y-CAP", "LIC-TD-10Y-CAP", "LIC-TX-10Y-CAP"]);
    expect((await ok("schedule", "licenses", "P")).intercomYears).toBeUndefined();
  }, 120_000);

  it("the BOM prints the intercom's own SKU and words", async () => {
    await ok("schedule", "licenses", "P", "3", "--intercom", "5");
    const table = await ok("schedule", "show", "P", "bom");
    const rows: Record<string, string>[] = table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));
    const td = rows.find((row) => row["Part Number"] === "LIC-TD-5Y-CAP");
    expect(td?.Description).toMatch(/5-Year Intercom License/);
    expect(rows.some((row) => row["Part Number"] === "LIC-CAM-3Y-CAP")).toBe(true);
    expect(rows.some((row) => /^LIC-TD-3Y/.test(row["Part Number"] ?? ""))).toBe(false);
  }, 120_000);

  it("a door term of its own: 3-year doors on a 5-year job", async () => {
    await ok("job", "new", "D", "--name", "D");
    await ok("device", "add", "D", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "library:A6");
    const before = parts((await ok("schedule", "licenses", "D", "5")).buys);
    expect(before).toContain("LIC-AC-5Y-CAP");
    const after = parts((await ok("schedule", "licenses", "D", "--door", "3")).buys);
    expect(after).toContain("LIC-AC-3Y-CAP");
    expect(after).not.toContain("LIC-AC-5Y-CAP");
    expect((await ok("schedule", "licenses", "D")).doorYears).toBe(3);
  }, 120_000);

  it("a line edit in the same call is checked against the intercom's own term", async () => {
    const set = await ok("schedule", "licenses", "P", "--intercom", "10", "--count", "LIC-TD-10Y-CAP=2");
    expect(set.buys).toContain("2 x LIC-TD-10Y-CAP (A9)");
  }, 120_000);

  it("refuses a term Verkada does not sell, and none with a system term", async () => {
    const bad = await run("schedule", "licenses", "P", "--intercom", "4");
    expect(bad.ok).toBe(false);
    expect(JSON.stringify(bad)).toMatch(/1, 3, 5 or 10 years, not \\"4\\" for --intercom/);
    expect((await run("schedule", "licenses", "P", "none", "--door", "3")).ok).toBe(false);
  }, 60_000);

  it("saves both terms, and a file from before opens on the job's term, unchanged", async () => {
    await ok("schedule", "licenses", "P", "3", "--intercom", "5", "--door", "10");
    const text = readFileSync(fileOf("P"), "utf8");
    const doc = parsePlot(text);
    expect(doc.intercomLicenseYears).toBe(5);
    expect(doc.doorLicenseYears).toBe(10);
    expect(parsePlot(serializePlot(doc)).intercomLicenseYears).toBe(5);
    const raw = JSON.parse(text);
    delete raw.intercomLicenseYears;
    delete raw.doorLicenseYears;
    const old = parsePlot(JSON.stringify(raw));
    expect(old.intercomLicenseYears).toBeUndefined();
    expect(old.doorLicenseYears).toBeUndefined();
    expect("intercomLicenseYears" in JSON.parse(serializePlot(old))).toBe(false);
    // A term Plot does not know is dropped, not kept.
    expect(parsePlot(JSON.stringify({ ...raw, intercomLicenseYears: 7 })).intercomLicenseYears).toBeUndefined();
  }, 60_000);

  it("the desk's licenses card picks door and intercom terms; Same as above follows the job", () => {
    const doc = parsePlot(readFileSync(fileOf("P"), "utf8"));
    const html = bomSettings(doc);
    expect(html).toMatch(/data-pc-license-system="intercom"/);
    expect(html).toMatch(/data-pc-license-system="door"/);
    expect(html).toMatch(/LIC-TD-5Y-CAP for intercoms/);
    // The card sends the system's term alone: the job keeps its own term.
    const same = applyAction({ document: doc, action: { type: "setLicenseYears", intercom: null } });
    expect(same.intercomLicenseYears).toBeUndefined();
    expect(same.licenseYears).toBe(doc.licenseYears);
    expect(bomSettings(same)).toMatch(/LIC-TD-3Y-CAP for intercoms/);
  });
});
