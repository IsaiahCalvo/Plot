import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** ClickUp rebuild job 122 (First NJ Realty, Warren cameras) gap 2. */
describe("rebuild gap 122-2: a typed switch part goes in with gear add, and rack none sizes it in inches", () => {
  it("standInFor maps switch families to a catalog switch by port count", async () => {
    const { standInFor } = await import("../src/document/wall-fields/catalog.ts");
    expect(standInFor("GSM4212UX")?.id).toBe("SW24");
    expect(standInFor("NV-CLR-024-10G")?.id).toBe("SW24");
    expect(standInFor("NV-CLR-008")?.id).toBe("SW8");
    expect(standInFor("GSM4248UX")?.id).toBe("SW48");
    expect(standInFor("GS108PP")?.id).toBe("SW8");
    expect(standInFor("JL684B")).toBeUndefined();
    expect(standInFor("JL684A")?.id).toBe("SW24");
    expect(standInFor("LENS-UPS")).toBeUndefined();
  });

  it("gear add GSM4212UX adds a switch typed GSM4212UX; gear set on a rack-none closet takes inches", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { saveNewPlot } = await import("../src/document/files.ts");
    const { runCommand } = await import("../src/agent/commands.ts");
    const { parsePlot } = await import("../src/document/model.ts");
    const { wallFieldPlan } = await import("../src/document/wall-fields/columns.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-122-"));
    try {
      mkdirSync(path.join(root, "School"));
      const file = path.join(root, "School", "School.plt");
      saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: file });
      const add = await runCommand(root, ["gear", "add", "School", "MDF", "GSM4212UX", "--tag", "SW-9"]);
      expect(add.ok, JSON.stringify(add)).toBe(true);
      const mdf = wallFieldPlan(parsePlot(readFileSync(file, "utf8"))).gear.find((g) => g.closet.key === "closet-mdf")!;
      const all = [...mdf.wall, ...(mdf.rack?.items ?? [])];
      expect(all.find((g) => g.tag === "SW-9")?.partNumber).toBe("GSM4212UX");

      expect((await runCommand(root, ["closet", "wall", "School", "MDF", "--rack", "none"])).ok).toBe(true);
      const after = wallFieldPlan(parsePlot(readFileSync(file, "utf8"))).gear.find((g) => g.closet.key === "closet-mdf")!;
      expect(after.wall.some((g) => g.tag === "SW-9")).toBe(true);
      const set = await runCommand(root, ["gear", "set", "School", "MDF", "SW-9", "--model", "GSM4212UX", "--maker", "Netgear", "--size", "13x1.7"]);
      expect(set.ok, JSON.stringify(set)).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 90_000);
});
