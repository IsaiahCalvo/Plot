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
import { readFileSync } from "node:fs";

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
