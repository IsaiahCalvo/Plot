// The riser's status checklist (Isaiah, 2026-11-16; job 32 gap 20) and the camera by others Block (job 151 gap 3).
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { patchingRowsOf } from "../src/document/patching.ts";
import { legendRows } from "../src/document/front-data.ts";
import { aimOptics, deviceViewCone } from "../src/document/view-cone-resolve.ts";
import { allSheets } from "../src/document/sheet.ts";

let root = "";
const JOB = "Riser";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function refused(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} should refuse`);
  return reply.error;
}
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
const riser = async () => (await ok("riser", "show", JOB)) as { statuses: string[]; groups: { label: string; cables: string; devices: string[] }[] };
const labels = async () => (await riser()).groups.map((g) => g.label);

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-hf-riser-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5", "--at", "7,5", "--at", "9,5");
  await ok("device", "status", JOB, "C-1-02", "existing");
  await ok("device", "status", JOB, "C-1-03", "remove");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("the riser's status checklist", { timeout: 120000 }, () => {
  it("shows Existing by default, drawn as existing, and leaves removed Devices off", async () => {
    const now = await riser();
    expect(now.statuses).toEqual(["new", "existing", "relocate", "owner", "replace"]);
    expect(now.groups.map((g) => g.label).sort()).toEqual(["To Camera (Typ. of 1): C-1-01", "To Existing Camera (Typ. of 1): C-1-02"]);
  });

  it("hides and shows statuses from the command line, saved in the job", async () => {
    await ok("riser", "statuses", JOB, "--hide", "existing");
    expect(docOf().riser?.statuses).toEqual(["new", "relocate", "owner", "replace"]);
    expect(await labels()).toEqual(["To Camera (Typ. of 1): C-1-01"]);
    await ok("riser", "statuses", JOB, "--include", "remove");
    expect((await labels()).sort()).toEqual(["To Camera (Typ. of 1): C-1-01", "To Removed Camera (Typ. of 1): C-1-03"]);
    await ok("riser", "statuses", JOB, "--exclude", "new");
    expect(await labels()).toEqual(["To Removed Camera (Typ. of 1): C-1-03"]);
    await ok("riser", "statuses", JOB, "--show", "default");
    expect((await riser()).statuses).toEqual(["new", "existing", "relocate", "owner", "replace"]);
    await ok("undo", JOB);
    expect((await riser()).statuses).toEqual(["relocate", "remove", "owner", "replace"]);
    await ok("redo", JOB);
  });

  it("refuses a word that is not a status, and an empty ask", async () => {
    expect(await refused("riser", "statuses", JOB, "--show", "broken")).toMatch(/not a status/);
    expect(await refused("riser", "statuses", JOB)).toMatch(/--show/);
  });
});

describe("Existing camera (by others)", { timeout: 120000 }, () => {
  it("is a Camera Block of a new job's stencil with no Typical", async () => {
    const blocks = (await ok("block", "list", JOB)) as { block: string; category?: string; typical?: string | null }[];
    const block = (Array.isArray(blocks) ? blocks : (blocks as any).blocks).find((b: any) => b.block === "Existing camera (by others)");
    expect(block).toBeTruthy();
    expect(block.typical ?? null).toBeNull();
  });

  it("starts Existing, buys nothing, asks nothing, and draws as existing on the riser", async () => {
    await ok("device", "add", JOB, "--block", "Existing camera (by others)", "--sheet", "B01", "--at", "11,5");
    const doc = docOf();
    const cam = doc.devices.find((d) => d.blockId === "block-c-by-others")!;
    expect(cam.status).toBe("existing");
    expect(cam.typical ?? null).toBeNull();
    expect(patchingRowsOf(doc).map((r) => r.tag)).not.toContain(cam.name);
    const bom = (await ok("schedule", "show", JOB, "bom")) as { groups: { rows: { cells: Record<string, string> }[] }[] };
    expect(JSON.stringify(bom)).not.toContain(cam.name);
    expect(issueWarnings(doc).join("\n")).not.toContain(cam.name);
    const group = (await riser()).groups.find((g) => g.devices.includes(cam.name))!;
    expect(group.label).toMatch(/^To Existing Camera/);
    expect(group.cables).toBe("Existing");
  });

  it("draws no view cone, even aimed, and reads plainly on the Legend", async () => {
    const before = docOf();
    const cam = before.devices.find((d) => d.blockId === "block-c-by-others")!;
    const aimed = { ...cam, view: { headingDeg: 90 } } as typeof cam;
    const sheet = allSheets(before).find((s) => cam.placement.kind === "placed" && s.id === cam.placement.sheetId)!;
    expect(aimOptics(before as never, aimed).kind).not.toBe("lens");
    expect(deviceViewCone(before as never, sheet, aimed)).toBeNull();
    const row = legendRows(before as never).find((r) => r.blockId === "block-c-by-others")!;
    expect(row.name).toBe("Existing camera (by others)");
  });
});
