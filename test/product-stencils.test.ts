import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PRODUCT_MODELS,
  PRODUCT_STENCILS,
  placeStencilView,
  productModel,
  productStencil,
} from "../src/document/typical-gen/symbols/products/index.ts";
import type { StencilView } from "../src/document/typical-gen/symbols/products/index.ts";

/** Product stencil library (scripts/typical-gen/extract-products.py, docs/reference/products/stencil-library.md). */

const DIR = join(import.meta.dirname, "../src/document/typical-gen/symbols/products");
type Pt = [number, number];
type Seg = (string | number)[];

function box(segs: Seg[]) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const sg of segs) for (let i = 1; i + 1 < sg.length; i += 2) { xs.push(sg[i] as number); ys.push(sg[i + 1] as number); }
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

/** Points along each subpath; curves are sampled, since their control points lie off the line work. */
function subpaths(segs: Seg[]): Pt[][] {
  const out: Pt[][] = [];
  for (const sg of segs) {
    if (sg[0] === "M" || !out.length) out.push([]);
    const cur = out[out.length - 1]!;
    const last = cur[cur.length - 1];
    if (sg[0] === "C" && last) {
      const [x1, y1, x2, y2, x3, y3] = sg.slice(1) as number[];
      for (const t of [0.25, 0.5, 0.75, 1]) {
        const u = 1 - t;
        cur.push([u ** 3 * last[0] + 3 * u * u * t * x1! + 3 * u * t * t * x2! + t ** 3 * x3!,
          u ** 3 * last[1] + 3 * u * u * t * y1! + 3 * u * t * t * y2! + t ** 3 * y3!]);
      }
      continue;
    }
    for (let i = 1; i + 1 < sg.length; i += 2) cur.push([sg[i] as number, sg[i + 1] as number]);
  }
  return out;
}

function segDist(p: Pt, a: Pt, b: Pt) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

/**
 * Leftover marks in a view: a lone straight stroke under 1/4 in that touches no other
 * line, or two short strokes crossing square at their middles (a crosshair).
 */
function strayMarks(v: StencilView): string[] {
  type Line = { a: Pt; b: Pt; i: number; len: number };
  const subs = v.prims.flatMap((p) => subpaths(p.segs as Seg[])).filter((s) => s.length > 0);
  const boxes = subs.map((s) => ({
    x0: Math.min(...s.map((q) => q[0])), y0: Math.min(...s.map((q) => q[1])),
    x1: Math.max(...s.map((q) => q[0])), y1: Math.max(...s.map((q) => q[1])),
  }));
  const near = (i: number, j: number) => {
    const p = boxes[i]!, q = boxes[j]!;
    return p.x0 - 0.03 <= q.x1 && q.x0 - 0.03 <= p.x1 && p.y0 - 0.03 <= q.y1 && q.y0 - 0.03 <= p.y1;
  };
  const lines: Line[] = [];
  subs.forEach((s, i) => {
    const [a, b] = s;
    if (s.length === 2 && a && b) lines.push({ a, b, i, len: Math.hypot(b[0] - a[0], b[1] - a[1]) });
  });
  const out: string[] = [];
  for (const ln of lines.filter((l) => l.len < 0.25)) {
    const touched = subs.some((s, j) => {
      if (j === ln.i || !near(ln.i, j)) return false;
      if (s.some((q) => segDist(q, ln.a, ln.b) < 0.03)) return true;
      for (let k = 1; k < s.length; k++) {
        if (Math.min(segDist(ln.a, s[k - 1]!, s[k]!), segDist(ln.b, s[k - 1]!, s[k]!)) < 0.03) return true;
      }
      return false;
    });
    if (!touched) out.push(`lone stroke at ${ln.a[0].toFixed(2)},${ln.a[1].toFixed(2)}`);
  }
  const short = lines.filter((l) => l.len <= 1 && l.len > 0);
  for (let m = 0; m < short.length; m++) {
    for (let n = m + 1; n < short.length; n++) {
      const p = short[m]!, r = short[n]!;
      if (!near(p.i, r.i)) continue;
      const ux = p.b[0] - p.a[0], uy = p.b[1] - p.a[1], wx = r.b[0] - r.a[0], wy = r.b[1] - r.a[1];
      if (Math.abs(ux * wx + uy * wy) > 0.1 * p.len * r.len) continue;
      const den = ux * wy - uy * wx;
      const t = ((r.a[0] - p.a[0]) * wy - (r.a[1] - p.a[1]) * wx) / den;
      const k = ((r.a[0] - p.a[0]) * uy - (r.a[1] - p.a[1]) * ux) / den;
      if (t >= 0.3 && t <= 0.7 && k >= 0.3 && k <= 0.7) out.push(`crosshair at ${p.a[0].toFixed(2)},${p.a[1].toFixed(2)}`);
    }
  }
  return out;
}

describe("product stencils", () => {
  it("every maker module is listed in the library", () => {
    const makers = readdirSync(DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    expect(makers.sort()).toEqual(expect.arrayContaining(["algo", "allegion", "assa-abloy", "axis", "bogen", "lens", "misc", "schlage", "verkada"]));
    for (const m of makers) {
      const files = readdirSync(join(DIR, m)).filter((f) => f.endsWith(".ts") && f !== "index.ts");
      expect(PRODUCT_STENCILS.filter((s) => s.id.startsWith(`${m}/`)).length, m).toBe(files.length);
    }
    expect(PRODUCT_STENCILS.length).toBeGreaterThan(45);
  });

  it("ids are unique and resolve", () => {
    const ids = PRODUCT_STENCILS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(productStencil(id).id).toBe(id);
  });

  it("every stencil parses: views with positive size, line work inside its box", { timeout: 60_000 }, () => {
    for (const s of PRODUCT_STENCILS) {
      expect(["vector", "traced", "fitted", "drawn"], s.id).toContain(s.method);
      expect(s.source.url.length, s.id).toBeGreaterThan(0);
      const views = Object.entries(s.views);
      expect(views.length, s.id).toBeGreaterThan(0);
      for (const [name, v] of views) {
        const tag = `${s.id} ${name}`;
        expect(v.size[0], tag).toBeGreaterThan(0);
        expect(v.size[1], tag).toBeGreaterThan(0);
        expect(v.prims.length, tag).toBeGreaterThan(0);
        for (const p of v.prims) {
          expect(p.t, tag).toBe("path");
          expect(p.fill, tag).toBeUndefined();
          expect(p.w, tag).toBeGreaterThan(0);
          expect(p.segs[0]?.[0], tag).toBe("M");
          for (const sg of p.segs) {
            expect(sg.length, tag).toBe({ M: 3, L: 3, C: 7, Z: 1 }[sg[0]]);
            for (const x of sg.slice(1)) expect(Number.isFinite(x), tag).toBe(true);
          }
          const b = box(p.segs as Seg[]);
          const tol = 0.05 * Math.max(...v.size) + 0.02;
          expect(b.x0, tag).toBeGreaterThanOrEqual(-tol);
          expect(b.y0, tag).toBeGreaterThanOrEqual(-tol);
          expect(b.x1, tag).toBeLessThanOrEqual(v.size[0] + tol);
          expect(b.y1, tag).toBeLessThanOrEqual(v.size[1] + tol);
        }
      }
    }
  });

  it("lifted and traced views carry no stray marks (lone short strokes, crosshairs)", () => {
    for (const s of PRODUCT_STENCILS.filter((x) => x.method !== "drawn")) {
      for (const [name, v] of Object.entries(s.views)) expect(strayMarks(v), `${s.id} ${name}`).toEqual([]);
    }
  }, 60_000);

  it("modules hold no raster or embedded images", () => {
    for (const m of readdirSync(DIR, { withFileTypes: true }).filter((d) => d.isDirectory())) {
      for (const f of readdirSync(join(DIR, m.name))) {
        expect(readFileSync(join(DIR, m.name, f), "utf8"), f).not.toMatch(/data:image|<image|base64|\.png|\.jpe?g/i);
      }
    }
  });

  it("one stencil per look: every model resolves to its shared stencil at its own size", () => {
    const all = PRODUCT_STENCILS.flatMap((s) => s.models.map((m) => `${s.id.split("/")[0]}/${m.model}`));
    expect(new Set(all).size).toBe(all.length);
    expect(PRODUCT_MODELS.size).toBe(all.length);
    for (const id of all) {
      const m = productModel(id);
      for (const [name, v] of Object.entries(m.views)) {
        expect(v.size[0], `${id} ${name}`).toBeGreaterThan(0);
        expect(v.size[1], `${id} ${name}`).toBeGreaterThan(0);
      }
    }
    const domes = ["CD43", "CD43-E", "CD53", "CD53-E"].map((m) => productModel(`verkada/${m}`).stencil.id);
    expect(new Set(domes)).toEqual(new Set(["verkada/dome-cd43"]));
    // Verkada draws CD63 / CD63-E with a taller, straight-sided dome: their own look.
    const tall = ["CD63", "CD63-E"].map((m) => productModel(`verkada/${m}`).stencil.id);
    expect(new Set(tall)).toEqual(new Set(["verkada/dome-cd63"]));
    expect(productModel("verkada/CM22").stencil.id).toBe(productModel("verkada/CM42").stencil.id);
    const cd43 = productStencil("verkada/dome-cd43").views.front!.size;
    const cd43e = productModel("verkada/CD43-E").views.front!.size;
    expect(cd43e[1] / cd43[1]).toBeCloseTo(4.39 / 4.29, 3);
    expect(productStencil("verkada/dome-cd63").views.front!.size[1]).toBeCloseTo(4.39, 1);
    // CR63-TE has its own drawing (longer housing, same arm), so it is its own look at its published 12 in length.
    expect(productModel("verkada/CR63-TE").stencil.id).not.toBe(productModel("verkada/CR63-E").stencil.id);
    expect(productModel("verkada/CR63-TE").views.side!.size[0]).toBeCloseTo(12, 1);
  });

  it("only current products: discontinued models are gone", () => {
    for (const m of ["CD42", "CD52", "CD62", "CB52-E", "CB62-E", "CF81-E", "CH52-E", "AC41", "AC42", "AD32", "AD33", "TD52", "BX21"]) {
      expect(PRODUCT_MODELS.has(`verkada/${m}`), m).toBe(false);
    }
  });

  it("has multi-sensor (4-lens and 2-lens) cameras and a full-body mortise strike", () => {
    for (const m of ["axis/P3737-PLE", "axis/P3747-PLVE", "verkada/CH53-E"]) expect(productModel(m).stencil.kind).toBe("camera-multisensor");
    for (const m of ["axis/P4705-PLVE", "verkada/CY53-E"]) expect(productModel(m).stencil.name).toMatch(/2-lens|two-lens/);
    expect(productStencil("allegion/6211").method).toBe("vector");
    expect(Object.keys(productStencil("assa-abloy/HES-1006").views)).toEqual(["face", "side", "top"]);
    expect(productStencil("allegion/6300").kind).toBe("strike-surface");
  });

  it("lifted art is near the published size", () => {
    expect(productStencil("verkada/dome-cd43").views.front!.size[0]).toBeCloseTo(6.1, 0);
    expect(productStencil("verkada/bullet-cb53").views.side!.size[0]).toBeCloseTo(11.85, 0);
    expect(productStencil("schlage/AD-400").views.front!.size[1]).toBeCloseTo(9.46, 2);
    expect(productStencil("schlage/L9000").views.edge!.size[0]).toBeCloseTo(1.25, 2);
    expect(productStencil("axis/dual-p470x").views.front!.size[1]).toBeCloseTo(4.98, 1);
  });

  it("places a view at a sheet scale", () => {
    const v = productStencil("assa-abloy/M62").views.front!;
    const b = box(placeStencilView(v, 1, 2, 0.25).flatMap((p) => p.segs as Seg[]));
    expect(b.x0).toBeCloseTo(1, 3);
    expect(b.x1).toBeCloseTo(1 + v.size[0] * 0.25, 2);
    expect(b.y0).toBeCloseTo(2, 3);
  });
});
