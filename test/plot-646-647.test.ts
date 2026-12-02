import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { rawRunAllowanceFt, runAllowanceFt } from "../src/document/cable-allowances.ts";
import { runsOver } from "../src/document/max-run.ts";
import { applyAction, parsePlot, type PlotDocument } from "../src/document/model.ts";
import { deviceRunOn, planScaleOf, roundingOf } from "../src/document/pathways.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { closetPointOn } from "../src/document/set-schedules/route-estimate.ts";
import { serializeAllSchedulesBook, serializeModelTableXlsx, tableData } from "../src/document/tables/index.ts";
import { readXlsxSheet } from "../src/document/xlsx.ts";
import { deviceRunText } from "../src/sheet/cable-length-live.ts";

const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));

describe("#646: combined Excel export includes populated panel schedules", () => {
  it("adds Enclosure, Board and Power Supply, and Termination tabs on a panel job", async () => {
    const doc = demo();
    expect(tableData(doc, "enclosure").rows.length).toBeGreaterThan(0);
    expect(tableData(doc, "board").rows.length).toBeGreaterThan(0);
    expect(tableData(doc, "termination").rows.length).toBeGreaterThan(0);

    const bytes = serializeAllSchedulesBook(doc);
    const sheetjs = await import("xlsx");
    const book = sheetjs.read(bytes, { type: "array" });

    expect(book.SheetNames).toContain("Enclosure Schedule");
    expect(book.SheetNames).toContain("Board and Power Supply");
    expect(book.SheetNames).toContain("Termination Schedule");
    expect(book.SheetNames).toContain("Camera Schedule");
    expect(book.SheetNames).toContain("Cable Schedule");

    const trim = (row: string[]) => {
      let end = row.length;
      while (end > 0 && row[end - 1] === "") end -= 1;
      return row.slice(0, end);
    };
    const rowsOf = (name: string) =>
      sheetjs.utils.sheet_to_json<unknown[]>(book.Sheets[name]!, { header: 1 }).map((row) => trim(row.map((cell) => String(cell ?? ""))));

    expect(rowsOf("Enclosure Schedule")).toEqual((await readXlsxSheet(serializeModelTableXlsx(doc, "enclosure"))).map(trim));
    expect(rowsOf("Board and Power Supply")).toEqual((await readXlsxSheet(serializeModelTableXlsx(doc, "board"))).map(trim));
    expect(rowsOf("Termination Schedule")).toEqual((await readXlsxSheet(serializeModelTableXlsx(doc, "termination"))).map(trim));
  });

  it("omits empty panel schedule tabs on a job with no panels", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-646-nopanel-"));
    try {
      const ok = async (...argv: string[]) => {
        const reply = (await runCommand(root, argv)) as { ok: boolean; error?: string };
        if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      };
      await ok("job", "new", "CamOnly", "--name", "CamOnly");
      await ok("device", "add", "CamOnly", "--block", "C", "--sheet", "B01", "--at", "2,2");
      const doc = parsePlot(readFileSync(path.join(root, "CamOnly", "CamOnly.plt"), "utf8"));
      expect(tableData(doc, "enclosure").rows).toHaveLength(0);
      expect(tableData(doc, "board").rows).toHaveLength(0);
      expect(tableData(doc, "termination").rows).toHaveLength(0);

      const sheetjs = await import("xlsx");
      const book = sheetjs.read(serializeAllSchedulesBook(doc), { type: "array" });
      expect(book.SheetNames).not.toContain("Enclosure Schedule");
      expect(book.SheetNames).not.toContain("Board and Power Supply");
      expect(book.SheetNames).not.toContain("Termination Schedule");
      expect(book.SheetNames).toContain("Camera Schedule");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("#647: fractional slack follows the job's cable rounding", () => {
  let root = "";
  const JOB = "FracSlack";

  async function ok(...argv: string[]): Promise<unknown> {
    const reply = (await runCommand(root, argv)) as { ok: boolean; error?: string; result?: unknown };
    if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
    return reply.result;
  }

  const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
  const feetOf = (doc: PlotDocument, name: string): number | null => cableRunsOf(doc as never).find((row) => row.device === name)?.feet ?? null;

  beforeAll(() => {
    root = mkdtempSync(path.join(tmpdir(), "plot-647-"));
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("rounds allowance deltas with the job's rounding mode and estimate tolerance", () => {
    expect(rawRunAllowanceFt({ cableAllowances: { deviceSlackFt: 0.1 } }, "")).toBeCloseTo(0.1, 9);
    expect(runAllowanceFt({ cableRounding: "nearest", cableAllowances: { deviceSlackFt: 0.1 } }, "")).toBe(0);
    expect(runAllowanceFt({ cableRounding: "nearest", cableAllowances: { deviceSlackFt: 0.5 } }, "")).toBe(1);
    expect(runAllowanceFt({ cableRounding: "upTenth", cableAllowances: { deviceSlackFt: 0.1 } }, "")).toBe(0);
    expect(runAllowanceFt({ cableRounding: "upTenth", cableAllowances: { deviceSlackFt: 0.2 } }, "")).toBe(1);
    expect(runAllowanceFt({ cableRounding: "up", cableAllowances: { deviceSlackFt: 0.1 } }, "")).toBe(1);
    expect(runAllowanceFt({ cableAllowances: { deviceSlackFt: 0.1 } }, "", true)).toBe(5);
    expect(runAllowanceFt({ cableAllowances: { deviceSlackFt: 0.2 } }, "", true)).toBe(5);
  });

  it("rounds 120 ft home run + 10 ft closet slack + 0.1 ft device slack to 130 ft under nearest and upTenth", async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "scale", JOB, "B01", "--scale", `1" = 20'-0"`);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "2,2");
    await ok("device", "set", JOB, "C-1-01", "--mountHeight", "8 ft");
    const scale = planScaleOf(docOf().sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!)!;
    const endX = String(2 + 120 * 12 * scale);
    // Exact 120.0 ft home run to the MDF.
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", `2,2 ${endX},2`, "--to", "MDF", "--devices", "C-1-01", "--only");

    // Set Lengths to "To the nearest foot": 120 + 10 = 130 ft.
    let doc = applyAction({ document: docOf(), action: { type: "setCableRounding", rounding: "nearest" } });
    expect(feetOf(doc, "C-1-01")).toBe(130);

    // Add 0.1 ft device slack: 130.1 ft rounds to 130 ft under nearest (was 131 ft).
    const withTenth = applyAction({ document: doc, action: { type: "setCableAllowance", key: "deviceSlackFt", value: 0.1 } });
    expect(feetOf(withTenth, "C-1-01")).toBe(130);

    // The selection panel and live drag helper agree with the Cable Schedule.
    const sheet = withTenth.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!;
    const cam = withTenth.devices.find((d) => d.name === "C-1-01")!;
    expect(deviceRunOn(sheet, cam, roundingOf(withTenth), rawRunAllowanceFt(withTenth, "8 ft"))?.lengthFt).toBe(130);
    expect(deviceRunText(sheet, cam, roundingOf(withTenth), withTenth)).toBe("130 ft");

    // 0.5 ft device slack: 130.5 ft rounds to 131 ft under nearest.
    const withHalf = applyAction({ document: doc, action: { type: "setCableAllowance", key: "deviceSlackFt", value: 0.5 } });
    expect(feetOf(withHalf, "C-1-01")).toBe(131);

    // Under "Up, unless a tenth of a foot over": 130.1 -> 130, 130.2 -> 131.
    const upTenth = applyAction({ document: withTenth, action: { type: "setCableRounding", rounding: "upTenth" } });
    expect(feetOf(upTenth, "C-1-01")).toBe(130);
    const upTenthTwo = applyAction({ document: upTenth, action: { type: "setCableAllowance", key: "deviceSlackFt", value: 0.2 } });
    expect(feetOf(upTenthTwo, "C-1-01")).toBe(131);

    // Under "Up to the next foot": 130.1 -> 131.
    const up = applyAction({ document: withTenth, action: { type: "setCableRounding", rounding: "up" } });
    expect(feetOf(up, "C-1-01")).toBe(131);

    // Fractional ceiling drop (9.4 ft ceiling - 8 ft mount = 1.4 ft): 131.4 -> 131 under nearest.
    const withDrop = applyAction({ document: doc, action: { type: "setCableAllowance", key: "ceilingFt", value: 9.4 } });
    expect(feetOf(withDrop, "C-1-01")).toBe(131);
  });

  it("combines fractional route length and fractional slack before rounding once", async () => {
    const job = "FracRoute";
    await ok("job", "new", job, "--name", job);
    await ok("sheet", "scale", job, "B01", "--scale", `1" = 20'-0"`);
    await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
    await ok("device", "add", job, "--block", "C", "--sheet", "B01", "--at", "2,2");
    const pre = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
    const scale = planScaleOf(pre.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!)!;
    const endX = String(2 + 120.4 * 12 * scale);
    // Exact 120.4 ft home run to the MDF.
    await ok("pathway", "add", job, "--sheet", "B01", "--kind", "homeRun", "--points", `2,2 ${endX},2`, "--to", "MDF", "--devices", "C-1-01", "--only");

    const base = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
    // Under "up": 120.4 + 10 + 0.1 = 130.5 -> rounds once to 131 ft (not double-rounded to 132 ft).
    const upOne = applyAction({ document: base, action: { type: "setCableAllowance", key: "deviceSlackFt", value: 0.1 } });
    expect(feetOf(upOne, "C-1-01")).toBe(131);

    // Under "nearest": 120.4 + 10 + 0.2 = 130.6 -> rounds once to 131 ft (not 130 + 0 = 130 ft).
    const nearest = applyAction({ document: base, action: { type: "setCableRounding", rounding: "nearest" } });
    const nearestTwo = applyAction({ document: nearest, action: { type: "setCableAllowance", key: "deviceSlackFt", value: 0.2 } });
    expect(feetOf(nearestTwo, "C-1-01")).toBe(131);
  });

  it("keeps a cross-floor A1 run's unrounded total and CAT 6 max-run warning (271.4 + 14 + 10 + 0.2 = 295.6 -> 296 ft)", async () => {
    const job = "CrossFloor";
    await ok("job", "new", job, "--name", job);
    await ok("sheet", "scale", job, "B01", "--scale", `1" = 20'-0"`);
    await ok("sheet", "add", job, "--section", "B", "--floor", "2");
    await ok("sheet", "scale", job, "B02", "--scale", `1" = 20'-0"`);
    await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
    await ok("device", "add", job, "--block", "C", "--sheet", "B02", "--at", "2,2");
    const pre = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
    const scale = planScaleOf(pre.sections.flatMap((s) => s.sheets).find((s) => s.id === "B2")!)!;
    // 271.4 ft home run on Floor 2 to MDF on Floor 1 (+ 14 ft rise).
    const endX = String(2 + 271.4 * 12 * scale);
    await ok("pathway", "add", job, "--sheet", "B02", "--kind", "homeRun", "--points", `2,2 ${endX},2`, "--to", "MDF", "--devices", "C-2-01", "--only");

    let doc = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
    doc = applyAction({ document: doc, action: { type: "setCableRounding", rounding: "nearest" } });
    // Before device slack: 271.4 + 14 + 10 = 295.4 -> 295 ft (within 295 ft CAT 6 limit).
    expect(feetOf(doc, "C-2-01")).toBe(295);
    expect(runsOver(doc as never)).toHaveLength(0);

    // With 0.2 ft device slack: 271.4 + 14 + 10 + 0.2 = 295.6 -> 296 ft and triggers CAT 6 over-run warning.
    const over = applyAction({ document: doc, action: { type: "setCableAllowance", key: "deviceSlackFt", value: 0.2 } });
    expect(feetOf(over, "C-2-01")).toBe(296);
    expect(runsOver(over as never)).toEqual([expect.objectContaining({ tag: "C-2-01", lengthFt: 296, maxFt: 295, overFt: 1 })]);
  });

  it("applies fractional slack to an unrounded estimate before the 5 ft round-up rule (120.05 + 10 + 0.1 = 130.15 -> 135 ft)", async () => {
    const job = "EstFrac";
    await ok("job", "new", job, "--name", job);
    await ok("sheet", "scale", job, "B01", "--scale", `1" = 20'-0"`);
    await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
    const pre = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
    const closet = pre.closets!.find((c) => c.name === "MDF")!;
    let doc = applyAction({
      document: pre,
      action: { type: "placeClosetSpot", closetId: closet.id, sheetId: "B1", at: { xIn: 16, yIn: 2 } },
    });
    const sheet = doc.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!;
    const scale = planScaleOf(sheet)!;
    const spot = closetPointOn(doc as never, doc.closets!.find((c) => c.id === closet.id)!, sheet)!;
    // Place C-1-01 exactly 120.05 ft horizontally from the MDF tag center, with no drawn route.
    doc = applyAction({
      document: doc,
      action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: spot.xIn - 120.05 * 12 * scale, yIn: spot.yIn },
    });
    // Without device slack: 120.05 + 10 = 130.05 (within 0.1 ft tolerance) -> 130 ft.
    expect(feetOf(doc, "C-1-01")).toBe(130);

    // With 0.1 ft device slack: 120.05 + 10 + 0.1 = 130.15 -> rounds up to 135 ft.
    const withTenth = applyAction({ document: doc, action: { type: "setCableAllowance", key: "deviceSlackFt", value: 0.1 } });
    expect(feetOf(withTenth, "C-1-01")).toBe(135);
  });

  it("keeps the base 5 ft step behavior for undrawn estimates with whole-foot slack (121 + 10 + 2 -> 140 ft)", async () => {
    const job = "EstWhole";
    await ok("job", "new", job, "--name", job);
    await ok("sheet", "scale", job, "B01", "--scale", `1" = 20'-0"`);
    await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
    const pre = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
    const closet = pre.closets!.find((c) => c.name === "MDF")!;
    let doc = applyAction({
      document: pre,
      action: { type: "placeClosetSpot", closetId: closet.id, sheetId: "B1", at: { xIn: 16, yIn: 2 } },
    });
    const sheet = doc.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!;
    const scale = planScaleOf(sheet)!;
    const spot = closetPointOn(doc as never, doc.closets!.find((c) => c.id === closet.id)!, sheet)!;
    // Place C-1-01 121 ft horizontally from the MDF tag center, with no drawn route.
    doc = applyAction({
      document: doc,
      action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: spot.xIn - 121 * 12 * scale, yIn: spot.yIn },
    });
    // Without device slack: 121 + 10 = 131 -> 135 ft.
    expect(feetOf(doc, "C-1-01")).toBe(135);

    // With 2 ft device slack: base adds 5 ft step on top -> 140 ft.
    const withTwo = applyAction({ document: doc, action: { type: "setCableAllowance", key: "deviceSlackFt", value: 2 } });
    expect(feetOf(withTwo, "C-1-01")).toBe(140);
  });
});
