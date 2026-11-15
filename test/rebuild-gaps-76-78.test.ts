import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/**
 * ClickUp rebuild jobs 76 (Lacey Twp: MG600DT maglock, U6-Pro APs), 78 and 129 (SV23/SV25 vape sensors): the drawn
 * parts the jobs typed by hand are library parts to swap onto a Typical, and a new job has an SV Block.
 */
describe("rebuild gaps 76-3, 78-2", () => {
  it("the library holds the MG600DT, U6-Pro and SV25 with their published sizes", async () => {
    const { builtinLibraryParts } = await import("../src/document/typicals-builtin-wiring.ts");
    const parts = new Map(builtinLibraryParts().map((one) => [one.id, one.part]));
    expect(parts.get("locknetics-mg600dt")).toMatchObject({ productId: "Locknetics MG600DT", drawMa: 500, size: { w: 9.88, h: 1.88 } });
    expect(parts.get("unifi-u6-pro")).toMatchObject({ productId: "Ubiquiti U6-Pro", size: { w: 7.8, h: 1.4 } });
    expect(parts.get("verkada-sv25")).toMatchObject({ productId: "Verkada SV25", size: { w: 6.69, h: 1.88 } });
  });

  it("swaps the MG600DT onto B5's M62 and the U6-Pro onto W1's AP-635; a new job's SV Block takes M5", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { saveNewPlot } = await import("../src/document/files.ts");
    const { runCommand } = await import("../src/agent/commands.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-76-"));
    mkdirSync(path.join(root, "School"));
    saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: path.join(root, "School", "School.plt") });
    const ok = async (...args: string[]) => {
      const reply = await runCommand(root, args);
      expect(reply.ok, JSON.stringify(reply)).toBe(true);
      return (reply as any).result;
    };
    await ok("typical", "swap-part", "School", "W1", "1", "--part", "unifi-u6-pro");
    expect((await ok("typical", "show", "School", "W1")).parts[0]).toMatch(/U6-Pro/);
    await ok("typical", "new", "School", "--kind", "door", "--from-library", "B5");
    await ok("typical", "swap-part", "School", "B5", "ML", "--part", "locknetics-mg600dt");
    expect((await ok("typical", "show", "School", "B5")).parts.join("\n")).toMatch(/Locknetics.*MG600DT/);

    // Coordinator Nov 15 (jobs 68, 69, 83): a Verkada BZ11 horn (V31) rides no paging zone, so no "Give HN a Zone".
    await ok("device", "add", "School", "--block", "HRN", "--sheet", "B01", "--at", "5,5", "--typical", "V31");
    const { parsePlot } = await import("../src/document/model.ts");
    const { pagingChecks } = await import("../src/document/systems/paging-check.ts");
    const school = parsePlot(readFileSync(path.join(root, "School", "School.plt"), "utf8"));
    expect(pagingChecks(school as never).filter((f) => /HRN-\S+ a Zone/.test(f.text))).toEqual([]);

    await ok("job", "new", "Fresh", "--name", "Fresh");
    const blocks = (await ok("block", "list", "Fresh")) as { block: string; defaultTypical?: string }[];
    expect(blocks.find((one) => one.block === "SV")?.defaultTypical).toBe("M5");
  }, 60_000);
});
