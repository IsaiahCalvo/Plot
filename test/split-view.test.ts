import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  GUTTER_PX,
  RATIO_MAX,
  RATIO_MIN,
  SINGLE,
  clampRatio,
  insetsFor,
  paneCount,
  paneRects,
  parseLayout,
  readLayout,
  reconcile,
  serializeLayout,
  splitKey,
  stepPane,
  withActive,
  withMode,
  withoutPane,
  withPaneContent,
  withTable,
  writeLayout,
  type SplitContext,
  type SplitLayout,
} from "../src/shell/split-layout.ts";
import { CHROME_SURFACES } from "../src/shell/layout.ts";
import { splitButtonHtml } from "../src/shell/split-button.ts";
import { samePaper } from "../src/sheet/split-pane-paper.ts";
import type { PlotDocument } from "../src/document/model.ts";

const ids = ["A1", "B1", "B2", "C1", "D1"];
const ctx = (open: string | null = "B1"): SplitContext => ({ sheetIds: ids, openSheetId: open });

function memory(): Storage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => void map.delete(key),
    setItem: (key, value) => void map.set(key, String(value)),
  };
}

const sheet = (sheetId: string) => ({ kind: "sheet", sheetId }) as const;

describe("split layout: modes", () => {
  it("counts panes per mode", () => {
    expect([paneCount("single"), paneCount("columns"), paneCount("rows"), paneCount("quad")]).toEqual([1, 2, 2, 4]);
  });

  it("splits one view into the open Sheet and the next one", () => {
    const two = withMode(SINGLE, "columns", ctx());
    expect(two.panes).toEqual([sheet("B1"), sheet("B2")]);
    expect(two.active).toBe(0);
  });

  it("goes from two to four keeping both and adding the next Sheets", () => {
    const four = withMode(withMode(SINGLE, "columns", ctx()), "quad", ctx());
    expect(four.panes).toEqual([sheet("B1"), sheet("B2"), sheet("C1"), sheet("D1")]);
  });

  it("switches left and right to top and bottom without losing content", () => {
    const two = withPaneContent(withMode(SINGLE, "columns", ctx()), 1, { kind: "table", table: "camera" });
    const rows = withMode(two, "rows", ctx());
    expect(rows.mode).toBe("rows");
    expect(rows.panes).toEqual(two.panes);
  });

  it("goes from four to two keeping the active pane and one with content", () => {
    let four = withMode(withMode(SINGLE, "columns", ctx()), "quad", ctx());
    four = withPaneContent(four, 1, { kind: "empty" });
    four = { ...withActive(four, 2), panes: four.panes };
    const two = withMode(four, "columns", ctx("C1"));
    expect(two.panes).toEqual([sheet("B1"), sheet("C1")]);
    expect(two.active).toBe(1);
  });

  it("returns to one view with the desk's Sheet", () => {
    const four = withMode(withMode(SINGLE, "columns", ctx()), "quad", ctx());
    expect(withMode(four, "single", ctx("C1"))).toMatchObject({ mode: "single", panes: [sheet("C1")], active: 0 });
  });

  it("fills a pane with empty when the job has too few Sheets", () => {
    const four = withMode(SINGLE, "quad", { sheetIds: ["B1", "B2"], openSheetId: "B1" });
    expect(four.panes).toEqual([sheet("B1"), sheet("B2"), { kind: "empty" }, { kind: "empty" }]);
  });
});

describe("split layout: panes", () => {
  it("never puts a table on the desk's pane", () => {
    const two = withMode(SINGLE, "columns", ctx());
    expect(withPaneContent(two, 0, { kind: "table", table: "camera" })).toBe(two);
    expect(withPaneContent(two, 1, { kind: "table", table: "camera" }).panes[1]).toEqual({ kind: "table", table: "camera" });
  });

  it("moves the desk only to a Sheet pane", () => {
    const two = withPaneContent(withMode(SINGLE, "columns", ctx()), 1, { kind: "table", table: "door" });
    expect(withActive(two, 1)).toBe(two);
    const sheets = withMode(SINGLE, "columns", ctx());
    expect(withActive(sheets, 1).active).toBe(1);
  });

  it("closes a pane: two to one, four to two", () => {
    const two = withMode(SINGLE, "columns", ctx());
    expect(withoutPane(two, 1, ctx()).mode).toBe("single");
    const four = withMode(two, "quad", ctx());
    const back = withoutPane(four, 1, ctx());
    expect(back.mode).toBe("columns");
    expect(back.panes).toEqual([sheet("B1"), sheet("C1")]);
    expect(back.active).toBe(0);
  });

  it("opens a table from the strip in a bottom pane", () => {
    const rows = withTable(SINGLE, "camera", ctx());
    expect(rows.mode).toBe("rows");
    expect(rows.panes).toEqual([sheet("B1"), { kind: "table", table: "camera" }]);
    const four = withMode(withMode(SINGLE, "columns", ctx()), "quad", ctx());
    expect(withTable(four, "door", ctx()).panes[3]).toEqual({ kind: "table", table: "door" });
    expect(withTable(withTable(four, "door", ctx()), "door", ctx()).panes.filter((p) => p.kind === "table")).toHaveLength(1);
  });

  it("keeps the desk's Sheet in the active pane and empties a deleted Sheet", () => {
    const four = withMode(withMode(SINGLE, "columns", ctx()), "quad", ctx());
    const next = reconcile(four, { sheetIds: ["A1", "B1", "B2", "D1"], openSheetId: "A1" });
    expect(next.panes).toEqual([sheet("A1"), sheet("B2"), { kind: "empty" }, sheet("D1")]);
    expect(reconcile(next, { sheetIds: ["A1", "B1", "B2", "D1"], openSheetId: "A1" })).toBe(next);
  });

  it("walks the panes with F6 and wraps", () => {
    expect([stepPane(4, 3, 1), stepPane(4, 0, -1), stepPane(2, 0, 1)]).toEqual([0, 3, 1]);
  });
});

describe("split layout: geometry", () => {
  const area = { x: 44, y: 0, w: 1132, h: 900 };

  it("splits the area around one gutter", () => {
    const [left, right] = paneRects({ mode: "columns", ratioX: 0.5, ratioY: 0.5 }, area);
    expect(left!.x).toBe(44);
    expect(left!.w + GUTTER_PX + right!.w).toBe(1132);
    expect(right!.x).toBe(44 + left!.w + GUTTER_PX);
    expect(left!.h).toBe(900);
  });

  it("puts four panes around two crossing gutters", () => {
    const rects = paneRects({ mode: "quad", ratioX: 0.25, ratioY: 0.75 }, area);
    expect(rects).toHaveLength(4);
    expect(rects[0]!.w).toBe(Math.round((1132 - GUTTER_PX) * 0.25));
    expect(rects[0]!.h).toBe(Math.round((900 - GUTTER_PX) * 0.75));
    expect(rects[3]!.x + rects[3]!.w).toBe(44 + 1132);
    expect(rects[3]!.y + rects[3]!.h).toBe(900);
  });

  it("keeps every pane at least a fifth of the area", () => {
    expect(clampRatio(0)).toBe(RATIO_MIN);
    expect(clampRatio(1)).toBe(RATIO_MAX);
    expect(clampRatio(Number.NaN)).toBe(0.5);
  });

  it("gives the desk the insets of its pane", () => {
    const rects = paneRects({ mode: "quad", ratioX: 0.5, ratioY: 0.5 }, area);
    const inset = insetsFor(area, rects[3]!);
    expect(inset.top).toBe(rects[3]!.y);
    expect(inset.left).toBe(rects[3]!.x - 44);
    expect(inset.right).toBe(0);
    expect(inset.bottom).toBe(0);
    expect(insetsFor(area, area)).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });
});

describe("split layout: saved per job, per browser", () => {
  const four: SplitLayout = { mode: "quad", ratioX: 0.4, ratioY: 0.6, panes: [sheet("B1"), { kind: "table", table: "camera" }, sheet("A1"), { kind: "empty" }], active: 0 };

  it("round-trips a layout", () => {
    expect(parseLayout(serializeLayout(four))).toEqual(four);
  });

  it("rejects anything malformed", () => {
    for (const bad of [null, "", "{", "[]", '{"mode":"five","panes":[]}', '{"mode":"columns","panes":[{"kind":"sheet","sheetId":"B1"}]}', '{"mode":"columns","panes":[{"kind":"table","table":"nope"},{"kind":"empty"}]}']) {
      expect(parseLayout(bad)).toBeNull();
    }
  });

  it("clamps ratios and a bad active pane", () => {
    const text = JSON.stringify({ ...four, ratioX: 5, ratioY: -1, active: 9 });
    expect(parseLayout(text)).toMatchObject({ ratioX: RATIO_MAX, ratioY: RATIO_MIN, active: 0 });
  });

  it("keeps each job's layout under its own key", () => {
    const storage = memory();
    writeLayout("Sample School/Sample School.plt", four, storage);
    expect(storage.map.has(splitKey("Sample School/Sample School.plt"))).toBe(true);
    expect(readLayout("Sample School/Sample School.plt", storage)).toEqual(four);
    expect(readLayout("Other/Other.plt", storage)).toBeNull();
    writeLayout("Sample School/Sample School.plt", SINGLE, storage);
    expect(storage.map.size).toBe(0);
  });

  it("never throws when storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readLayout("job.plt", blocked)).toBeNull();
    expect(() => writeLayout("job.plt", four, blocked)).not.toThrow();
    expect(readLayout("job.plt", null)).toBeNull();
  });
});

describe("split view: a view pane repaints only when its paper changed", () => {
  const devices = [{ id: "d1", placement: { kind: "placed", sheetId: "B1" } }, { id: "d2", placement: { kind: "placed", sheetId: "B2" } }];
  const base = { devices, sections: [], project: {}, selection: { kind: "none" }, scheduleView: null } as unknown as PlotDocument;
  const pick = (sheetId: string, id: string) => ({ ...base, selection: { kind: "pick", sheetId, items: [{ kind: "device", id }] } }) as unknown as PlotDocument;

  it("skips a pick on another Sheet and an open schedule", () => {
    expect(samePaper(base, null, pick("B1", "d1"), "d1", "C1")).toBe(true);
    expect(samePaper(base, null, { ...base, scheduleView: "camera" } as unknown as PlotDocument, null, "B1")).toBe(true);
  });

  it("repaints for a pick on its Sheet and for any edit", () => {
    expect(samePaper(base, null, pick("B1", "d1"), "d1", "B1")).toBe(false);
    expect(samePaper(base, null, { ...base, devices: [...devices] } as unknown as PlotDocument, null, "C1")).toBe(false);
  });
});

describe("split view: wiring", () => {
  it("counts the split host as chrome, so a press there never clears the desk's pick", () => {
    expect(CHROME_SURFACES).toContain(".split-host");
  });

  it("puts a labelled Views button by the page tabs", () => {
    const html = splitButtonHtml();
    expect(html).toContain("data-split-menu");
    expect(html).toContain('aria-label="Views"');
  });

  it("paints the view panes after every paint of the app", () => {
    const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
    const render = main.match(/^function render\(\): void \{([\s\S]*?)^\}/m)?.[1];
    expect(render).toMatch(/^  paintSerial \+= 1;[\s\S]*?^  syncSplitView\(\);/m);
    expect(main).toContain("installSplitView(");
  });

  it("offers every split on the command line", () => {
    const view = readFileSync(new URL("../src/shell/split-view.ts", import.meta.url), "utf8");
    for (const label of ["One view", "Split left and right", "Split top and bottom", "Split in four", "Next pane", "Previous pane"]) {
      expect(view).toContain(`"${label}"`);
    }
  });

  it("vendors split-grid with its license", () => {
    const license = readFileSync(new URL("../vendor/split-grid/LICENSE.txt", import.meta.url), "utf8");
    expect(license).toMatch(/Nathan Cahill/);
    expect(license).toMatch(/Permission is hereby granted/);
  });
});
