import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 145 (Rumson-Fair Haven HS: a Nyquist head end swap on existing 70 V zones). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-145-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gaps 145-1, 3, 4, 5 and 6", () => {
  it("amps in the existing rack buy no cabinet and warn on the UPS; wing-numbered zones count by channel; the admin phone comes along", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { patchingRowsOf } = await import("../src/document/patching.ts");
    const { pagingChecks } = await import("../src/document/systems/paging-check.ts");
    await ok("job", "new", "R", "--name", "R");
    await ok("closet", "add", "R", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "R", "--block", "PA", "--sheet", "B01", "--at", "5,5", "--typical", "V17");
    await ok("typical", "new", "R", "--from-library", "V18");
    const v18 = (await ok("typical", "list", "R")).typicals?.find?.((t: any) => /Amplifier/.test(t.subtitle ?? "") && t.typical !== "V17")?.typical ?? "V18";
    await ok("typical", "edit", "R", v18, "--subtitle", "Nyquist Amplifier in Existing PA Rack");
    const zones = ["300 Classrooms, 500 Wing", "Upper Gym, Outdoor", "100 Wing, 200 Wing"];
    for (const [k, z] of zones.entries()) await ok("device", "add", "R", "--block", "AMP", "--sheet", "B01", "--at", `${7 + k},5`, "--typical", v18, "--zone", z);
    const bom = rowsOf(await ok("schedule", "show", "R", "bom"));
    // 145-1: only the head end's cabinet is bought.
    expect(bom.find((row) => row["Part Number"] === "MA-EWR-10-17SD")?.Qty).toBe("1");
    // 145-6: the admin phone, with no stations on the job.
    expect(bom.some((row) => row["Part Number"] === "NQ-T1100")).toBe(true);
    await ok("closet", "land-all", "R");
    const doc = readPlot(path.join(root, "R", "R.plt")).document as never;
    // 145-4: the head end reads as the AV schedule names it.
    expect(patchingRowsOf(doc).find((row) => row.tag === "PA-1-01")?.blockName).toBe("System Controller");
    // 145-3: "300 Classrooms" counts by its channel, as "Upper Gym" does.
    const tags = rowsOf(await ok("schedule", "show", "R", "cable")).map((row) => row["Cable Tag"]).filter((tag) => /^ZN-/.test(tag ?? ""));
    expect(tags.some((tag) => /-300$|-500$|-100$|-200$/.test(tag!))).toBe(false);
    // 145-5: the amps the V18 note sends to the UPS outrun the head end's 1500 VA one only when they draw past 10 A.
    expect(pagingChecks(doc).some((f) => f.text.includes("plug into the UPS"))).toBe(true);
  }, 120_000);
});
