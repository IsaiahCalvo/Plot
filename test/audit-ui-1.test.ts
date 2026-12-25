import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { layoutSchedule, PAGE_PAD_IN, schedulePageItems } from "../src/document/set-schedules/layout.ts";
import { fitName, table, widthOf, type FrontItem } from "../src/document/front-layout-kit.ts";
import { DETAIL_TITLE_PT, detailItems } from "../src/document/detail-layout.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { wrapHead } from "../src/document/riser/riser-items.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { wallPrims } from "../src/document/wall-fields/draw-wall.ts";
import { schoolJob } from "./wall-fields-job.ts";

/** UI and print audit, round 1 (docs/ui/audit-ui/ROUND-1.md): one test per fix. */

describe("schedule tables start on the set's left edge", () => {
  it("insets every set schedule 0.4 in, as the front Sheets, G01 and the H Sheets", () => {
    expect(PAGE_PAD_IN).toBeCloseTo(0.4, 9);
    const table = { title: "Cable Schedule", columns: [{ header: "Cable Tag", weight: 1 }, { header: "From", weight: 1 }], groups: [{ heading: "", rows: [{ deviceIds: [], cells: ["C-01-01", "C-1-01"] }] }] };
    const layout = layoutSchedule(table as never, { w: 33, h: 21 });
    const items = schedulePageItems(layout, 0);
    const title = items.find((item) => item.kind === "text" && item.text === "Cable Schedule");
    expect(title && title.kind === "text" && title.x).toBeCloseTo(0.4, 9);
    const lefts = items.flatMap((item) => (item.kind === "rule" ? [Math.min(item.x1, item.x2)] : []));
    expect(Math.min(...lefts)).toBeCloseTo(0.4, 6);
  });
});

describe("the Revision Log's headers", () => {
  it("centers every header over its column, as SE-011 does, while the words under it keep their side", () => {
    const out: FrontItem[] = [];
    table(out, { x: 0, y: 0, columns: [{ label: "Rev", w: 1, align: "middle" }, { label: "Description", w: 4 }], rows: [["0", "Submittal"]], sizePt: 10, rowH: 0.3 });
    const words = out.flatMap((item) => (item.kind === "text" ? [item] : []));
    expect(words.find((item) => item.text === "Description")!.anchor).toBe("middle");
    expect(words.find((item) => item.text === "Submittal")!.anchor).toBe("start");
  });
});

describe("legend names that run long", () => {
  it("drop their closing (...) before any word is cut", () => {
    const name = "Door Contact (Door Position Switch)";
    const room = widthOf("Door Contact", 12, false) + 0.2;
    expect(fitName(name, room, 12)).toBe("Door Contact");
    expect(fitName(name, 10, 12)).toBe(name);
    expect(fitName("Wireless Access Point", 0.6, 12)).toMatch(/\.\.\.$/);
  });
});

describe("detail Sheet titles", () => {
  const typicals = builtinTypicalsLibrary().typicals;
  const byCode = (code: string) => typicals.find((t) => `${t.family}${t.number}` === code)!;
  const items = detailItems({ typicals: [byCode("A1"), byCode("A5"), byCode("A9")], cableTypes: [], columns: 3, w: 32.5, h: 22.9 });

  it("break after the colon, never leaving one word on the second line", () => {
    const titles = items.flatMap((item) => (item.kind === "text" && item.sizePt === DETAIL_TITLE_PT ? [item.text] : []));
    const wrapped = titles.filter((title) => title.endsWith(":"));
    expect(wrapped.length).toBeGreaterThan(0);
    for (const title of titles) expect(title.split(" ").length, title).toBeGreaterThan(1);
  });

  it("start every drawing on one line under the tallest title", () => {
    const tops = items.flatMap((item) => (item.kind === "generated" ? [item.y] : []));
    // Three details; a tall one may stand its two halves side by side (UI audit 21).
    expect(tops.length).toBeGreaterThanOrEqual(3);
    expect(new Set(tops.map((y) => y.toFixed(4))).size).toBe(1);
  });
});

describe("riser group words", () => {
  it("keep the count together: To Card Readers over (Typ. of 5):", () => {
    expect(wrapHead("To Card Readers (Typ. of 5):", 1.1, 9)).toEqual(["To Card Readers", "(Typ. of 5):"]);
    expect(wrapHead("To Cameras (Typ. of 4):", 5, 9)).toEqual(["To Cameras (Typ. of 4):"]);
  });
});

describe("the wall layout's plywood", () => {
  it("names each sheet in its own lower left corner, so no words cross a seam", () => {
    const plan = wallFieldPlan(schoolJob({ doors: 8, cameras: 20, aps: 6 }));
    for (const gear of plan.gear) {
      const prims = wallPrims(gear, () => undefined);
      const sheets = prims.flatMap((p) => (p.t === "rect" && p.tag === "plywood" ? [p] : []));
      const labels = prims.flatMap((p) => (p.t === "text" && p.tag === "plywoodLabel" ? [p] : []));
      expect(labels.length).toBe(sheets.length);
      labels.forEach((label, k) => {
        const sheet = sheets[k]!;
        // #709 revised the label (#843).
        expect(label.s).toBe(`3/4" Fire-Rated Plywood, 8' x 4' (HxW), by others`);
        expect(label.anchor ?? "start").toBe("start");
        expect(label.x).toBeGreaterThan(sheet.x);
        expect(label.x).toBeLessThan(sheet.x + sheet.w / 4);
      });
    }
  });
});

/** One rule's body in a stylesheet, by its exact selector line. */
function ruleOf(file: string, selector: string): string {
  const css = readFileSync(file, "utf8");
  const at = css.indexOf(`${selector} {`);
  expect(at, `${selector} in ${file}`).toBeGreaterThanOrEqual(0);
  return css.slice(at, css.indexOf("}", at));
}

describe("the desk's panels", () => {
  it("keeps every Section's + in one column in the Sheets panel", () => {
    expect(ruleOf("src/styles/sheets-history.css", ".sl-head .sl-add")).toContain("flex: 0 0 auto");
    expect(ruleOf("src/styles/sheets-history.css", ".sl-head .sl-add:last-child")).toContain("margin-right: calc(var(--h-icon-button) + var(--sp-15))");
  });

  it("stretches a flowed Block tile to its row, so tile bottoms line up", () => {
    expect(ruleOf("src/styles/panels.css", "[data-stencil] .cat-flow .cat")).toContain("flex-direction: column");
    expect(ruleOf("src/styles/panels.css", "[data-stencil] .cat-flow .tile")).toContain("flex: 1 1 auto");
  });

  it("keeps a panel select's words clear of its caret", () => {
    expect(ruleOf("src/styles/chrome.css", "#app .left-panel .pp-select select")).toContain("padding-right: 22px");
    expect(ruleOf("src/styles/closets.css", ".clo-floor-row")).toContain("minmax(0, 1.4fr)");
  });

  it("sets checkbox words at 12 px, not a label's 0.8rem", () => {
    expect(ruleOf("src/styles/panels.css", ".p-check")).toContain("font-size: var(--text-sm)");
  });

  it("mounts the Layers list flush, at the inset every other list uses", () => {
    expect(readFileSync("src/shell/left-panel.ts", "utf8")).toMatch(/head\("Layers"[^\n]*<div class="pane-body is-flush">/);
  });

  it("spaces the Issue dialog's record fields 6 px apart, as its Advanced rows", () => {
    expect(ruleOf("src/styles/panels.css", ".print-record-fields")).toContain("gap: var(--sp-15)");
  });

  it("sets a panel note flush with the labels and the fields", () => {
    expect(ruleOf("src/styles/annotate.css", ".pp .pp-note")).toContain("padding: 0 0 var(--sp-2)");
  });

  it("keeps the Issue dialog's footer in view when its warnings make it scroll", () => {
    const rule = ruleOf("src/styles/panels.css", ".print-dialog .print-footer");
    expect(rule).toContain("position: sticky");
    expect(rule).toContain("background: var(--chrome)");
  });
});
