// KAL-777: blind test round 4's Plot bugs (Del Campo gaps 7 and 8, Bellmawr's riser reply and old plan marks).
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { cameraSchedule } from "../src/document/set-schedules/camera.ts";
import { writeFileSync } from "node:fs";
import { PDFDocument, PDFName } from "pdf-lib";

/** A picture plan (one gray JPEG-sized image over the page) with one purple circle drawn on it in a PDF viewer. */
async function markedPlan(file: string): Promise<void> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 400]);
  const W = 60;
  const H = 40;
  const image = doc.context.register(doc.context.flateStream(new Uint8Array(W * H * 3).fill(230), { Type: "XObject", Subtype: "Image", Width: W, Height: H, ColorSpace: "DeviceRGB", BitsPerComponent: 8 }));
  page.node.setXObject(PDFName.of("Plan"), image);
  page.node.set(PDFName.of("Contents"), doc.context.register(doc.context.flateStream("q 600 0 0 400 0 0 cm /Plan Do Q")));
  const look = doc.context.register(doc.context.flateStream("0.5 0 0.8 RG 2 w 5 5 30 30 re S", { Type: "XObject", Subtype: "Form", BBox: [0, 0, 40, 40] }));
  const circle = doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Circle", Rect: [100, 100, 140, 140], F: 4, AP: { N: look } }));
  page.node.set(PDFName.of("Annots"), doc.context.obj([circle]));
  writeFileSync(file, await doc.save());
}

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
    // The riser tag asked for again where it stands changes nothing, and still names the riser tag.
    expect((await ok("closet", "spot", "R", "MDF", "--sheet", "B01", "--at", "6,4", "--riser")).label).toBe("Move riser tag for MDF on B01");
    // --label stands the words apart; the reply names the step, never the words' spot.
    expect((await ok("closet", "spot", "R", "MDF", "--sheet", "B01", "--at", "22,12", "--label", "25,10")).label).toBe("Add leader");
  });

  it("names the Customer marks Layer when Plan marks goes and the customer's marks still print (Bellmawr gap 2)", { timeout: 120_000 }, async () => {
    const file = path.join(root, "marked.pdf");
    await markedPlan(file);
    await ok("job", "new", "Marks", "--name", "Marks");
    await ok("sheet", "plan", "Marks", "B01", "--file", file, "--page", "1");
    const off = await ok("sheet", "layer", "Marks", "B01", "Plan marks", "--hide");
    expect(off.planMarks[0].customerMarks).toBe(1);
    expect(off.planMarks[0].note).toContain('plot sheet layer "Marks" B01 "Customer marks" --hide');
    await ok("sheet", "layer", "Marks", "B01", "Customer marks", "--hide");
    const again = await ok("sheet", "layer", "Marks", "B01", "Plan marks", "--hide");
    expect(again.planMarks[0].customerMarks).toBeUndefined();
    expect(again.planMarks[0].note ?? "").not.toContain("Customer marks");
  });
});

