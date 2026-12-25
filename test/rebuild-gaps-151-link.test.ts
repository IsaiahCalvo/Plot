import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { estimatesOver } from "../src/document/max-run.ts";

/**
 * Hub job 151 gap 1 (Perth Amboy Housing): a new camera about 420 ft from the nearest DVR, beside a building whose
 * existing point-to-point radio links it to the DVR's building. The camera's Switch names that radio: its cable runs
 * to the radio and measures there, so the long-run warning goes, and the radio is no switch in the DVR closet.
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const { ok, root } = useJob(async (cli) => {
  await cli.ok("sheet", "plan", JOB, "B01", "--file", PLAN, "--printed", `1" = 20'-0"`, "--scale", `1" = 60'-0"`);
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "DVR-1");
  await cli.ok("closet", "spot", JOB, "DVR-1", "--sheet", "B01", "--at", "3,3");
  // The site's existing radios: one at the DVR's building, its mate across the site.
  await cli.ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "4,3", "--at", "25,18");
  await cli.ok("device", "status", JOB, "PTP-1-01", "PTP-1-02", "existing");
  await cli.ok("device", "add", JOB, "--block", "Verkada CD43", "--sheet", "B01", "--at", "27,19");
});

const rows = async (): Promise<Record<string, string>[]> => (await ok("schedule", "show", JOB, "cable")).groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
const feet = (cell: string | undefined) => Number.parseInt(cell ?? "", 10);

describe("a Device reaches its closet over an existing point-to-point link (hub job 151 gap 1)", () => {
  it("runs a short cable to the radio at its own building, with no long-run warning", async () => {
    const before = (await rows()).find((row) => row.From === "C-1-01")!;
    expect(before["Termination Location"]).toBe("DVR-1");
    expect(feet(before.Length)).toBeGreaterThan(295);
    expect(estimatesOver(readPlot(path.join(root(), FILE)).document as never).map((over) => over.tag)).toContain("C-1-01");

    await ok("device", "set", JOB, "C-1-01", "--switch", "PTP-1-02");
    const after = (await rows()).find((row) => row.From === "C-1-01")!;
    expect(after["Termination Location"]).toBe("PTP-1-02");
    expect(feet(after.Length)).toBeLessThan(150);
    expect(estimatesOver(readPlot(path.join(root(), FILE)).document as never)).toEqual([]);
  });

  it("does not stand the radio in the DVR closet as a switch", async () => {
    await ok("device", "set", JOB, "C-1-01", "--switch", "PTP-1-02");
    const document = readPlot(path.join(root(), FILE)).document as unknown as { equipment: { name: string; closetId: string | null; deviceId?: string }[]; devices: { id: string; name: string }[] };
    const radio = document.devices.find((device) => device.name === "PTP-1-02")!;
    const port = document.equipment.find((item) => item.name === "PTP-1-02")!;
    expect(port.closetId).toBeNull();
    expect(port.deviceId).toBe(radio.id);
    // A new radio's own cable still goes to the DVR closet's switch, not to itself.
    await ok("device", "status", JOB, "PTP-1-01", "PTP-1-02", "new");
    const radios = (await rows()).filter((row) => (row.From ?? "").startsWith("PTP-"));
    expect(radios.map((row) => row.To)).not.toContain("PTP-1-02");
  });
});
