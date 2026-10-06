import { describe, expect, it } from "vitest";
import { followMark, pressRoute } from "../src/shell/press-handoff.ts";
import { stillDeviceLayerHtml } from "../src/sheet/enlarged-plan-ui.ts";
import { SECTION_GUTTER, boardBounds, layoutGrid, sectionAcross, sectionRows, type SetPageInput } from "../src/shell/whole-set-layout.ts";
import { SYNC_KEY, planSyncKey, readSync, writeSync } from "../src/shell/split-layout.ts";
import type { Sheet } from "../src/document/model.ts";

// Views polish (docs/ui/split-view, viewports, whole-set DESIGN.md "Polish"). The walk on the built
// site is scripts/views-polish-look.mjs; these are the pure rules under it.

describe("one press on a page or pane that is not the desk", () => {
  it("a tool armed hands the press to the desk at once", () => {
    expect(pressRoute({ button: 0, current: false, armed: true, deviceId: null })).toBe("now");
    expect(pressRoute({ button: 0, current: false, armed: true, deviceId: "d1" })).toBe("now");
  });

  it("a Device with Select waits to see a click or a drag", () => {
    expect(pressRoute({ button: 0, current: false, armed: false, deviceId: "d1" })).toBe("on-drag");
  });

  it("empty paper, the middle button and the current page keep their own press", () => {
    expect(pressRoute({ button: 0, current: false, armed: false, deviceId: null })).toBe("own");
    expect(pressRoute({ button: 1, current: false, armed: true, deviceId: "d1" })).toBe("own");
    expect(pressRoute({ button: 0, current: true, armed: true, deviceId: "d1" })).toBe("own");
  });

  it("the press keeps its place on the Device's mark when the mark moved", () => {
    expect(followMark({ x: 100, y: 50 }, { x: 98, y: 52 }, { x: 140, y: 80 })).toEqual({ x: 142, y: 78 });
    expect(followMark({ x: 100, y: 50 }, null, { x: 140, y: 80 })).toEqual({ x: 100, y: 50 });
  });
});

describe("the main view as a picture while an added view is live", () => {
  const live = `<div class="device-layer" data-device-layer><button type="button" class="device-mark" style="left:1px" data-device-id="d1" data-block-id="b1" data-width-in="0.25" data-height-in="0.25"><span class="device-label is-bubble" data-bubble-px="27">C-1-01</span></button></div>`;

  it("keeps the marks and full bubbles but no hook a desk lookup reads", () => {
    const still = stillDeviceLayerHtml(live);
    expect(still).toContain('class="device-layer"');
    expect(still).toContain('data-tag-for="d1"');
    expect(still).toContain('data-bubble-px="27"');
    expect(still).toContain('data-width-in="0.25"');
    expect(still).not.toContain("data-device-id");
    expect(still).not.toContain("data-device-layer");
    expect(still).not.toContain("data-block-id");
  });
});

const page = (sheetId: string, section: string): SetPageInput => ({ sheetId, section, widthIn: 36, heightIn: 24 });
const SCHOOL = ["A1", "A2", "A3", "B1", "B2", "C1", "D1", "D2", "G1", "G2", "G3", "G4", "G5", "G6", "H1", "H2", "I1", "K1", "N1", "O1", "O2"].map((id) => page(id, id[0]!));

describe("the whole set grid by Section", () => {
  it("starts a new row at each Section and wraps a long one", () => {
    const rows = sectionRows(SCHOOL, 4);
    expect(rows.map((row) => row.map((p) => p.sheetId).join(" "))).toEqual(["A1 A2 A3", "B1 B2", "C1", "D1 D2", "G1 G2 G3 G4", "G5 G6", "H1 H2", "I1", "K1", "N1", "O1 O2"]);
  });

  it("picks how many across so the board fills a wide window", () => {
    const across = sectionAcross(SCHOOL);
    expect(across).toBeGreaterThanOrEqual(2);
    expect(across).toBeLessThanOrEqual(6);
    expect(sectionAcross([])).toBe(2);
  });

  it("names each Section once, beside its first row, and the fit takes the names in", () => {
    const { rects, sections } = layoutGrid(SCHOOL);
    expect(sections.map((s) => s.section)).toEqual(["A", "B", "C", "D", "G", "H", "I", "K", "N", "O"]);
    const g = sections.find((s) => s.section === "G")!;
    expect(g.y).toBe(rects.find((r) => r.sheetId === "G1")!.y);
    expect(g.x).toBe(0);
    expect(g.w).toBe(SECTION_GUTTER);
    expect(boardBounds(rects).x).toBe(0);
  });
});

describe("zoom plans together", () => {
  const sheet = (id: string, kind: string): Sheet =>
    ({ id, kind, template: { paper: { widthIn: 36, heightIn: 24 } }, viewport: { underlay: null } }) as unknown as Sheet;

  it("leaves a plan with no scale and anything not a plan on their own zoom", () => {
    expect(planSyncKey(sheet("B1", "plan"))).toBeNull();
    expect(planSyncKey(sheet("C1", "riser"))).toBeNull();
  });

  it("is off until he turns it on, and survives blocked storage", () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    expect(readSync(storage)).toBe(false);
    writeSync(true, storage);
    expect(store.get(SYNC_KEY)).toBe("1");
    expect(readSync(storage)).toBe(true);
    writeSync(false, storage);
    expect(readSync(storage)).toBe(false);
    const fail = (): never => {
      throw new Error("blocked");
    };
    const broken = { getItem: fail, setItem: fail, removeItem: fail };
    expect(readSync(broken)).toBe(false);
    expect(() => writeSync(true, broken)).not.toThrow();
  });
});
