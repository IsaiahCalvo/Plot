import { describe, expect, it } from "vitest";
import { PAGE_FIT, generateTypical } from "../src/document/typical-gen/detail.ts";
import { avWiringDiagram } from "../src/document/typical-gen/av-wiring.ts";
import { avRows } from "../src/document/typical-gen/av-wiring-rows.ts";
import { CELLULAR_M7 } from "../src/document/typical-gen/presets/cellular.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";

/** Wide AV wiring rows wrap (ClickUp rebuild jobs 103, 106, 108; library M7 printed 4.26 pt). */
const fit = (d: { width: number; height: number }) => Math.min(PAGE_FIT.w / d.width, PAGE_FIT.h / d.height);

describe("wide AV wiring wraps onto rows", () => {
  it("M7's booster row wraps and its detail fits a Page at 4.5 pt", () => {
    expect(avRows(CELLULAR_M7, 1, 7)?.length).toBeGreaterThan(1);
    const out = generateTypical(CELLULAR_M7);
    expect(fit(out.drawing)).toBeGreaterThanOrEqual(1);
    expect(out.report.undrawn).toEqual([]);
  });

  it("a cable between rows passes through no device box and lands on both ends", () => {
    const one = avWiringDiagram(CELLULAR_M7);
    const wrapped = avWiringDiagram(CELLULAR_M7, 6);
    const rows = wrapped.segments.filter((s) => s.net.includes("-row"));
    expect(rows.length).toBeGreaterThan(0);
    for (const s of rows) {
      for (const { box } of wrapped.deviceBoxes) {
        const [x0, x1] = [Math.min(s.x1, s.x2), Math.max(s.x1, s.x2)];
        const [y0, y1] = [Math.min(s.y1, s.y2), Math.max(s.y1, s.y2)];
        const inside = x1 > box.x + 1e-6 && x0 < box.x + box.w - 1e-6 && y1 > box.y + 1e-6 && y0 < box.y + box.h - 1e-6;
        expect(inside).toBe(false);
      }
    }
    // Every device is still drawn, once.
    expect(wrapped.deviceBoxes.map((d) => d.id).sort()).toEqual(one.deviceBoxes.map((d) => d.id).sort());
    expect(wrapped.width).toBeLessThan(one.width);
  });

  it("a library Typical that already fits a Page is drawn exactly as before", () => {
    for (const t of builtinTypicalsLibrary().typicals) {
      const spec = t.wiring as TypicalSpec | undefined;
      if (!spec || typeof spec !== "object" || !spec.avLines) continue;
      const base = generateTypical(spec, { avRowW: Infinity });
      if (fit(base.drawing) < 1) continue;
      expect(JSON.stringify(generateTypical(spec).drawing.prims), spec.code).toBe(JSON.stringify(base.drawing.prims));
    }
  });
});

describe("a detail too big for one Page continues on the next", () => {
  const words = (prims: { t: string; s?: string }[]) => prims.filter((p) => p.t === "text").map((p) => p.s ?? "").join(" | ");

  it("its two halves name each other's Page and draw every device once between them", () => {
    const one = generateTypical({ ...CELLULAR_M7, sheetPart: { part: 1, other: "M02" } });
    const two = generateTypical({ ...CELLULAR_M7, sheetPart: { part: 2, other: "M01" } });
    expect(words(one.drawing.prims)).toMatch(/Wiring (continues on|diagram on) M02/);
    expect(words(two.drawing.prims)).toContain("Wiring continued from M01");
    // The first half keeps the views, keys and notes; the second is wiring only.
    expect(words(one.drawing.prims)).toContain("Notes:");
    expect(words(two.drawing.prims)).not.toContain("Notes:");
    const ids = [...one.wiring.deviceBoxes, ...two.wiring.deviceBoxes].map((d) => d.id).sort();
    expect(ids).toEqual(avWiringDiagram(CELLULAR_M7).deviceBoxes.map((d) => d.id).sort());
    // A cable that crosses the break ends in words naming the other Page, on both sides.
    const crossed = /See M0\d/.test(words(one.drawing.prims));
    if (crossed) expect(words(two.drawing.prims)).toMatch(/From .*See M01|See M01/);
    expect(fit(one.drawing)).toBeGreaterThanOrEqual(1);
    expect(fit(two.drawing)).toBeGreaterThanOrEqual(1);
  });
});
