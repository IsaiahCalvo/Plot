import { describe, expect, it } from "vitest";
import { ENCLOSURE_SCHEDULE_PT, PANEL, titleBaselineIn, TYPE } from "../src/document/paper-tokens.ts";
import { DETAIL_TITLE_PT, detailItems } from "../src/document/detail-layout.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { panelPageDrawing, panelPages } from "../src/document/panel-layout/pages.ts";
import { PT } from "../src/document/panel-layout/draw-kit.ts";
import { TEXT } from "../src/document/typical-gen/geometry.ts";
import { SCHEDULE_LEFT_IN11 } from "../src/document/schedule-title.ts";
import { BUILTIN_A1 } from "../src/document/typicals-builtin.ts";
import { renderScheduleClashDialogHtml } from "../src/sheet/schedule-ui.ts";
import { panelJobDoc } from "./panel-job.ts";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { applyFrontEdit, defaultFrontMatter, parseFrontMatter } from "../src/document/front-matter.ts";
import { drawingListItems, RFI_ROWS } from "../src/document/front-layout-list.ts";

type Pages = Record<string, Record<string, { value: { size: number } }>>;
const tokens = JSON.parse(readFileSync(new URL("../docs/design/schneider-guide/tokens.json", import.meta.url), "utf8")) as { pages: Pages };

/** UI and print audit, round 5 (docs/ui/audit-ui/ROUND-5.md): one test per fix. */

describe("UI audit 5", () => {
  it("starts detail drawings 0.25 in under the last title line, so they move up with the band", () => {
    const typicals = builtinTypicalsLibrary().typicals;
    const byCode = (code: string) => typicals.find((t) => `${t.family}${t.number}` === code)!;
    const items = detailItems({ typicals: [byCode("A1"), byCode("A5"), byCode("A9")], cableTypes: [], columns: 3, w: 32.5, h: 22.9 });
    const titles = items.flatMap((item) => (item.kind === "text" && item.sizePt === DETAIL_TITLE_PT ? [item.y] : []));
    const last = Math.max(...titles);
    const tops = items.flatMap((item) => (item.kind === "generated" ? [item.y] : []));
    expect(tops.length).toBeGreaterThan(0);
    for (const top of tops) expect(top).toBeCloseTo(last + 0.25, 9);
    expect(Math.min(...titles)).toBeCloseTo(titleBaselineIn(TYPE.drawingTitle), 9);
  });

  it("starts a panel layout page's intro, Components and Notes on the one left edge", () => {
    const job = panelJob(panelJobDoc(4, BUILTIN_A1));
    const page = panelPages(job, () => null, 21.4).find((p) => p.kind === "type")!;
    const words = panelPageDrawing(job, page, 32.6, 21.4, () => null).prims.flatMap((p) => (p.t === "text" ? [p] : []));
    for (const s of ["Components", "Notes"]) expect(words.find((p) => p.s === s)?.x, s).toBeCloseTo(SCHEDULE_LEFT_IN11, 9);
    expect(words.find((p) => p.s.includes("Typical for:"))?.x).toBeCloseTo(SCHEDULE_LEFT_IN11, 9);
    expect(words.find((p) => p.s.startsWith("1. "))?.x).toBeCloseTo(SCHEDULE_LEFT_IN11, 9);
  });

  it("takes the panel, G01 and detail type sizes from the tokens", () => {
    const panel = tokens.pages.panelLayout!;
    expect(PANEL.title).toBe(panel.title!.value.size);
    expect(PANEL.partsKey).toBe(panel.partsKey!.value.size);
    const enclosure = tokens.pages.schedules!.enclosure!.value;
    expect(ENCLOSURE_SCHEDULE_PT).toBe(enclosure.size);
    expect(PT).toEqual({ title: PANEL.title, head: TYPE.legendHeading, body: TYPE.tableGH, small: TYPE.keyNote, part: PANEL.partsKey });
    expect(TEXT).toEqual({ body: TYPE.detailBody, name: TYPE.partLabel, title: TYPE.drawingTitle });
  });

  it("names Plot and Excel on the clash buttons, as the rows do", () => {
    const clash = { tag: "C-1-01", field: "location", mine: "Hall", excel: "Front Hall" };
    const html = renderScheduleClashDialogHtml({ clashes: [clash, { ...clash, tag: "C-1-02" }], choices: {} } as never);
    expect(html).toContain(">Keep Plot<");
    expect(html).toContain(">Keep Excel<");
    expect(html).toContain(">Keep Plot for all<");
    expect(html).not.toMatch(/Keep mine|Take Excel/);
  });
});

describe("the Pending RFI Log fills from the job (UI audit 5)", () => {
  const rfi = { gc: "112", se: "7", description: "Ceiling height at the Gym doors" };

  it("adds, changes and removes a row, and reads it back from a saved job", () => {
    let front = applyFrontEdit(defaultFrontMatter(), { field: "rfi", index: 0, rfi });
    front = applyFrontEdit(front, { field: "rfi", index: 1, rfi: { gc: "", se: "8", description: "Door 104 hardware" } });
    expect(front.rfis).toEqual([rfi, { gc: "", se: "8", description: "Door 104 hardware" }]);
    front = applyFrontEdit(front, { field: "rfi", index: 0, rfi: { ...rfi, se: "9" } });
    expect(front.rfis![0]!.se).toBe("9");
    expect(parseFrontMatter(JSON.parse(JSON.stringify(front)))?.rfis).toEqual(front.rfis);
    front = applyFrontEdit(front, { field: "rfi", index: 0, rfi: { gc: " ", se: "", description: "" } });
    expect(front.rfis).toEqual([{ gc: "", se: "8", description: "Door 104 hardware" }]);
    expect(applyFrontEdit(front, { field: "rfi", index: 5, rfi: null })).toBe(front);
  });

  it("prints his RFIs on the log, then blank rows to write in", () => {
    const list = { jobNumber: "", issues: [{ id: "i0", number: "0", date: "10/06/26", description: "Issued for Submittal", basis: "", by: "", sheetIds: ["A1"] }], rows: [{ number: "A01", title: "Cover Page", marks: [true] }] };
    const cells = (given: object) => drawingListItems(given as never, 0, 32, 22).flatMap((item) => (item.kind === "text" ? [item.text] : []));
    const words = cells({ ...list, rfis: [rfi] });
    expect(words).toContain("Ceiling height at the Gym doors");
    expect(words).toContain("112");
    const many = cells({ ...list, rfis: Array.from({ length: RFI_ROWS + 1 }, (_, i) => ({ ...rfi, gc: `G${i}` })) });
    expect(many).toContain(`G${RFI_ROWS}`);
  });

  it("keeps the job number on one line in the Revision Log", () => {
    const list = { jobNumber: "SAMPLE-01", issues: [{ id: "i0", number: "0", date: "10/01/26", description: "Submittal", basis: "", by: "", sheetIds: ["A1"] }], rows: [{ number: "A01", title: "Cover Page", marks: [true] }] };
    const words = drawingListItems(list as never, 0, 32, 22).flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toContain("SAMPLE-01");
  });

  it("plot front rfi adds, edits and removes a row", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-audit-ui5-"));
    try {
      const run = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as { pendingRfis?: unknown };
      };
      await run("job", "new", "RFI", "--name", "RFI");
      await run("front", "rfi", "RFI", "--gc", "112", "--se", "7", "--description", "Ceiling height at the Gym doors");
      await run("front", "rfi", "RFI", "--edit", "1", "--se", "9");
      expect((await run("front", "show", "RFI")).pendingRfis).toEqual([{ row: 1, gc: "112", se: "9", description: "Ceiling height at the Gym doors" }]);
      const bad = await runCommand(root, ["front", "rfi", "RFI", "--delete", "3"]);
      expect(bad.ok ? "" : bad.error).toContain("--delete takes a row from 1 to 1");
      await run("front", "rfi", "RFI", "--delete", "1");
      expect((await run("front", "show", "RFI")).pendingRfis).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
