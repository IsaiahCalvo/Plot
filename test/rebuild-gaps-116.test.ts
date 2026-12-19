import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** ClickUp rebuild job 116 (South River trailer) gap 5: a reader moved from the exterior door to an interior door had no way to say so. */
describe("rebuild gap 116-5: relocate from another door", () => {
  it("records where it came from, buys the new door's parts but not the reader, and prints the move", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { saveNewPlot } = await import("../src/document/files.ts");
    const { runCommand } = await import("../src/agent/commands.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-116-"));
    mkdirSync(path.join(root, "School"));
    saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: path.join(root, "School", "School.plt") });
    type Bom = { result: { groups: { heading: string; rows: { cells: Record<string, string> }[] }[] } };
    const parts = (bom: Bom) => bom.result.groups.filter((g) => g.heading !== "Relocate" && g.heading !== "Licenses").flatMap((g) => g.rows.map((r) => r.cells["Part Number"]));
    const before = (await runCommand(root, ["schedule", "show", "School", "bom"])) as unknown as Bom;
    expect((await runCommand(root, ["device", "status", "School", "CR-1-01", "owner", "--from", "x"])).ok).toBe(false);
    const reply = await runCommand(root, ["device", "status", "School", "CR-1-01", "relocate", "--from", "CR-1-02 (exterior door)"]);
    expect(reply.ok, JSON.stringify(reply)).toBe(true);
    const after = (await runCommand(root, ["schedule", "show", "School", "bom"])) as unknown as Bom;
    const moved = after.result.groups.find((g) => g.heading === "Relocate")!.rows[0]!.cells;
    expect(moved.Description).toBe("Existing Card Reader: move to the new door and run new cable");
    expect(moved.Where).toBe("CR-1-01 from CR-1-02 (exterior door)");
    // The door's lock and contact parts are still bought for CR-1-01's new door.
    const lost = parts(before).filter((p) => !parts(after).includes(p));
    expect(lost.every((p) => !/HES|9600|1500|GRI|Securitron|Von Duprin/i.test(p ?? ""))).toBe(true);
    const list = (await runCommand(root, ["device", "list", "School"])) as unknown as { result: { device: string; relocatedFrom?: string }[] };
    expect(list.result.find((d) => d.device === "CR-1-01")?.relocatedFrom).toBe("CR-1-02 (exterior door)");
  }, 120_000);
});
