import { readFileSync } from "node:fs";
import { PDFDict, PDFDocument, PDFName } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { writeArchDPdf } from "../src/document/pdf-write.ts";
import { scaleHint } from "../src/document/sheet.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { drawingListItems, planList, RFI_ROWS } from "../src/document/front-layout-list.ts";
import { cableSchedule } from "../src/document/set-schedules/cable.ts";
import { act } from "./wall-fields-job.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { PANEL_TITLE_BASELINE_IN, panelPageDrawing, panelPages } from "../src/document/panel-layout/pages.ts";
import { detailColumns, detailItems } from "../src/document/detail-layout.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import type { Sheet } from "../src/document/sheet.ts";

/** UI and print audit, round 3 (docs/ui/audit-ui/ROUND-3.md): one test per fix. */

const css = (file: string) => readFileSync(file, "utf8");

describe("one type family on every page", () => {
  it("prints F1, F2, F5, the narrow face and the halo faces in embedded Liberation Sans", async () => {
    const bytes = await writeArchDPdf([{ operators: "BT /F1 12 Tf 72 300 Td (Words) Tj ET\nBT /F2 12 Tf 72 280 Td (Bold) Tj ET", images: [] }]);
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    const fonts = pdf.getPages()[0]!.node.Resources()!.lookup(PDFName.of("Font"), PDFDict);
    const face = (name: string) => pdf.context.lookup(fonts.get(PDFName.of(name))) as PDFDict;
    const base = (name: string) => face(name).get(PDFName.of("BaseFont"))!.toString();
    expect([base("F1"), base("F2"), base("F5"), base("ArialNarrow"), base("H1"), base("H2")]).toEqual([
      "/LiberationSans",
      "/LiberationSans-Bold",
      "/LiberationSans-Italic",
      // The narrow face is Liberation Sans Narrow, Arial Narrow's twin (UI audit 21).
      "/LiberationSansNarrow",
      "/LiberationSans",
      "/LiberationSans-Bold",
    ]);
    // Embedded, so every reader prints the same face: a TrueType font with its file.
    expect(face("F1").get(PDFName.of("Subtype"))!.toString()).toBe("/TrueType");
    const descriptor = pdf.context.lookup(face("F1").get(PDFName.of("FontDescriptor"))) as PDFDict;
    expect(descriptor.get(PDFName.of("FontFile2"))).toBeDefined();
    // The halo face reads as nothing, the ink face as its words.
    expect(face("H1").get(PDFName.of("ToUnicode"))).toBeDefined();
    expect(face("F1").get(PDFName.of("ToUnicode"))).toBeUndefined();
  });
});

describe("the Typicals panel", () => {
  it("sets each Typical's name over its facts, in a two-line row as wide as the pane", () => {
    const typicals = css("src/styles/typicals.css");
    expect(typicals).toMatch(/\.ty-list \{[^}]*grid-template-columns: auto minmax\(0, 1fr\);/);
    expect(typicals).toMatch(/\.ty-list \.ty-row \{[^}]*grid-template-rows: auto auto;[^}]*row-gap: 0;/);
    expect(typicals).toMatch(/\.ty-list \.ty-row \.ty-facts \{[^}]*grid-column: 2;[^}]*grid-row: 2;/);
  });
});

describe("the Sheets panel", () => {
  it("starts every title at one x after its number, as Rayon's rows", () => {
    const rule = css("src/styles/panels.css").match(/\n\.sl-title \{[^}]*\}/)![0];
    expect(rule).toContain("text-align: left;");
    expect(rule).not.toContain("text-align: right;");
  });
});

describe("the Scale hint", () => {
  it("names the word the Sheet prints with no scale: NTS on a floor plan, None elsewhere", () => {
    const doc = act(newProjectDocument({ name: "Hint" }), { type: "createSheet", section: "C", name: "System Diagram" });
    const sheets = doc.sections.flatMap((s) => s.sheets);
    const plan = sheets.find((s) => /^B\d+$/.test(s.id))!;
    expect(scaleHint(plan)).toContain("prints NTS");
    expect(scaleHint(sheets.find((s) => s.name === "System Diagram")!)).toContain("prints None");
    expect(scaleHint({ ...plan, id: "G1", kind: "schedule" } as Sheet)).toBe("This page has no scale, so it prints None.");
    expect(scaleHint({ ...plan, id: "L1", kind: "detail" } as Sheet)).not.toContain("NTS");
  });
});

describe("the Revision Log and the Pending RFI Log", () => {
  const list = {
    jobNumber: "26-204",
    issues: [{ id: "i0", number: "0", date: "10/04/26", description: "Issued for Submittal", basis: "Up to Addendum 2", by: "IC", sheetIds: ["A1"] }],
    rows: [{ number: "A01", title: "Cover Page", marks: [true] }],
  };
  const words = drawingListItems(list as never, 0, 32, 22).flatMap((item) => (item.kind === "text" ? [item.text] : []));

  it("take SE-011's headers and keep Reflects Changes Up To", () => {
    expect(words).toContain("Revision Log");
    for (const word of ["Revision", "Date", "Project", "Description", "Reflects"]) expect(words.some((w) => w.includes(word))).toBe(true);
    expect(words).not.toContain("Rev");
    // The job number prints in its own column on every row.
    expect(words).toContain("26-204");
  });

  it("add a Pending RFI Log with SE-011's three columns and blank rows to write in", () => {
    expect(words).toContain("Pending RFI Log");
    expect(words.join(" ")).toMatch(/GC RFI.*Number/);
    // fix 160 item 1: the contractor's column names no contractor (blind test 9 job 03 gaps.md item 4), owner OK 2026-12-02
    expect(words.join(" ")).toMatch(/Contractor RFI.*Number/);
    expect(words).toContain("RFI Description");
    expect(RFI_ROWS).toBeGreaterThanOrEqual(2);
  });
});

describe("the Cable Schedule", () => {
  it("centers names and codes (Cable Tag, Cable, From, To) and keeps descriptions left", () => {
    const table = cableSchedule({ devices: [], cableTypes: [], typicals: [], sections: [], stencil: { blocks: [] } } as never);
    const align = Object.fromEntries(table.columns.map((column) => [column.header, column.align ?? "left"]));
    expect([align["Cable Tag"], align["Cable"], align["From"], align["To"], align["Typical"], align["Page"]]).toEqual(["center", "center", "center", "center", "center", "center"]);
    expect([align["Cable Type"], align["Terminations"]]).toEqual(["left", "left"]);
  });
});

describe("L01 with A1, A5 and A9", () => {
  it("prints every detail at one scale, even when a tall one sets it", () => {
    const library = builtinTypicalsLibrary();
    const byCode = (code: string) => library.typicals.find((t) => `${t.family}${t.number}` === code)!;
    const typicals = ["A1", "A5", "A9"].map(byCode);
    expect(detailColumns({ typicals, columns: 3, w: 32.5, h: 22.9 }).scale).not.toBeNull();
    const items = detailItems({ typicals, cableTypes: [], columns: 3, w: 32.5, h: 22.9 });
    const scales = new Set(items.flatMap((item) => (item.kind === "generated" ? [item.scale.toFixed(4)] : [])));
    expect(scales.size).toBe(1);
  });
});

describe("a long Drawing List", () => {
  it("wraps long titles to fit a third table across when two cannot hold the list", () => {
    // Longer than the widest Description column, so it wraps to two lines either way.
    const title = "Wall Layouts and Rack Elevations, Main Distribution Frame East and the Gymnasium Wing";
    const list = { issues: [], rows: Array.from({ length: 150 }, (_, i) => ({ number: `B${String(i + 1).padStart(2, "0")}`, title, marks: [] })) };
    const plan = planList(list as never, 32.5, 21, 1);
    expect(plan.pages[0]!.tables.length).toBe(3);
    expect(plan.descIn).toBeGreaterThanOrEqual(5);
    // A short list keeps its natural width.
    const short = planList({ ...list, rows: list.rows.slice(0, 10) } as never, 32.5, 21, 1);
    expect(short.descIn).toBeUndefined();
  });
});

describe("H02's drawing title", () => {
  it("sits on the one title band", () => {
    const library = builtinTypicalsLibrary();
    const a1 = library.typicals.find((t) => t.id === "lib-door-a1")!;
    let doc = act(newProjectDocument({ name: "Doors" }), { type: "copyLibraryTypical", typical: a1, cableTypes: library.cableTypes, id: "t-a1" });
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    for (const [blockId, x] of [["block-cr", 4], ["block-acp", 8]] as const) doc = act(doc, { type: "dropDevice", sheetId, blockId, xIn: x, yIn: 4 });
    doc = act(doc, { type: "setDeviceTypical", deviceIds: doc.devices.filter((d) => d.blockId === "block-cr").map((d) => d.id), value: { kind: "ref", typicalId: "t-a1" } });
    const panels = panelJob(doc as never);
    const page = panelPages(panels, () => "L01", 21.4).find((p) => p.kind === "type")!;
    const title = panelPageDrawing(panels, page, 32.6, 21.4, () => "L01").prims.find((p) => p.t === "text" && p.s.startsWith("Panel Type"));
    expect(title && title.t === "text" && title.y).toBe(PANEL_TITLE_BASELINE_IN);
    // UI audit 4 moved every first title onto one band: top 6 pt under the frame, so a 9.96 pt title sits 15.96 pt down.
    expect(PANEL_TITLE_BASELINE_IN).toBeCloseTo(15.96 / 72, 3);
  });
});

describe("the docked grid and the view card", () => {
  const panels = css("src/styles/panels.css");

  it("ends a long cell or header in an ellipsis, and a pick cell's words before its arrow", () => {
    expect(panels).toMatch(/\.sc-grid \.jss_worksheet > tbody > tr > td \{[^}]*text-overflow: ellipsis;/);
    expect(panels).toMatch(/\.sc-grid \.jss_worksheet > thead > tr > td \{[^}]*padding-right: 24px;[^}]*text-overflow: ellipsis;/);
    expect(panels).toMatch(/td\.jss_dropdown \{[^}]*padding-right: 26px;/);
  });

  it("stands the view card's Name box as tall as its picks", () => {
    expect(css("src/styles/enlarged-plans.css")).toMatch(/\.enlarged-plan-card select \{[^}]*box-sizing: border-box;[^}]*height: 28px;/);
  });

  it("shows Scale as plain words when there is nothing to calibrate", () => {
    // The page's rows moved to page-rail.ts with the right-rail redesign.
    expect(css("src/shell/page-rail.ts")).toContain("return row(\"Scale\", calibrate ? `<div class=\"pp-joined\">${words}${calibrate}</div>` : words);");
  });
});
