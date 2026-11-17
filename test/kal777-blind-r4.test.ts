// KAL-777: blind test round 4's Plot bugs (Del Campo gaps 7 and 8, Bellmawr's riser reply and old plan marks).
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { cameraSchedule } from "../src/document/set-schedules/camera.ts";

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};
/** Each camera's row as { header: cell }, by tag. */
function cameraRows(job: string): Record<string, Record<string, string>> {
  const table = cameraSchedule(docOf(job) as never);
  const rows: Record<string, Record<string, string>> = {};
  for (const row of table.groups.flatMap((g) => g.rows)) {
    const cells = Object.fromEntries(table.columns.map((c, k) => [c.header, String(row.cells[k] ?? "")]));
    rows[cells["Block Name"]!] = cells;
  }
  return rows;
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-kal777-"));
});
afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("KAL-777 blind test round 4", () => {
  it("prints an outdoor fisheye under a soffit as the detail draws it, not Open to Structure (Del Campo gap 7)", async () => {
    await ok("job", "new", "Dock", "--name", "Dock", "--systems", "Cameras");
    await ok("closet", "add", "Dock", "--floor", "1");
    await ok("device", "add", "Dock", "--block", "WV-S4576LA", "--floor", "1", "--location", "Exterior, loading dock canopy");
    await ok("device", "add", "Dock", "--block", "WV-S25500-V3LN", "--floor", "1", "--location", "Warehouse");
    const rows = Object.values(cameraRows("Dock"));
    const fisheye = rows.find((r) => r.Location === "Exterior, loading dock canopy")!;
    expect(fisheye.Surface).toBe("Ceiling");
    expect(fisheye["Ceiling Type"]).toBe("Exterior Soffit");
    // The warehouse dome beside it still hangs under the roof deck.
    expect(rows.find((r) => r.Location === "Warehouse")!["Ceiling Type"]).toBe("Open to Structure");
  });

  it("keeps a typed Ceiling Type over the soffit words", async () => {
    await ok("job", "new", "Dock2", "--name", "Dock2", "--systems", "Cameras");
    await ok("device", "add", "Dock2", "--block", "WV-S4576LA", "--floor", "1", "--location", "Exterior canopy");
    const tag = Object.keys(cameraRows("Dock2"))[0]!;
    await ok("device", "set", "Dock2", tag, "--ceilingType", "Metal Panel");
    expect(cameraRows("Dock2")[tag]!["Ceiling Type"]).toBe("Metal Panel");
  });

  it("fills Wall Type from the wall N42's detail draws (Del Campo gap 8)", async () => {
    await ok("job", "new", "Walls", "--name", "Walls", "--systems", "Cameras");
    await ok("device", "add", "Walls", "--block", "WV-S25500-V3LN", "--floor", "1", "--location", "Exterior wall", "--typical", "library:N42");
    const row = Object.values(cameraRows("Walls"))[0]!;
    expect(row.Surface).toBe("Wall");
    expect(row["Ceiling Type"]).toBe("N/A");
    expect(row["Wall Type"]).toBe("Masonry");
    // A typed wall still wins.
    await ok("device", "set", "Walls", row["Block Name"]!, "--wallType", "Concrete");
    expect(Object.values(cameraRows("Walls"))[0]!["Wall Type"]).toBe("Concrete");
  });

  it("says it added a riser tag, not that the closet moved (Bellmawr riser reply)", { timeout: 120_000 }, async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("sheet", "area", "add", "R", "B01", "--rect", "0,0,8,6", "--floor", "P1", "--name", "Basement");
    await ok("closet", "add", "R", "--floor", "1", "--room", "101");
    expect((await ok("closet", "spot", "R", "MDF", "--sheet", "B01", "--at", "20,12")).label).toBe("Show closet on plan");
    expect((await ok("closet", "spot", "R", "MDF", "--sheet", "B01", "--at", "5,4", "--riser")).label).toBe("Add riser tag for MDF on B01");
    expect((await ok("closet", "spot", "R", "MDF", "--sheet", "B01", "--at", "6,4")).label).toBe("Move riser tag for MDF on B01");
    expect((await ok("closet", "spot", "R", "MDF", "--sheet", "B01", "--at", "22,12")).label).toBe("Move MDF on B01");
    // --label stands the words apart; the reply names the step, never the words' spot.
    expect((await ok("closet", "spot", "R", "MDF", "--sheet", "B01", "--at", "22,12", "--label", "25,10")).label).toBe("Add leader");
  });
});

