import { describe, expect, it } from "vitest";
import { edcVisioMarkersOf, ringIcons } from "../src/agent/edc-visio.ts";
import { pageFills, type Pdfjs, type PdfPage, type PdfViewport } from "../src/agent/system-surveyor.ts";
import { BUILTIN_NETWORK } from "../src/document/typicals-builtin-network.ts";
import { NET_W5 } from "../src/document/typical-gen/presets/net-index.ts";
import { netViews } from "../src/document/typical-gen/net-view.ts";
import type { NetContext } from "../src/document/typical-gen/types.ts";

/**
 * ClickUp rebuild job 172 (Trenton McKnight ES, EDC's Wi-Fi cabling design). Gap 1: EDC's WAP stencil is a white disc
 * with a black ring and black Wi-Fi arcs, its tag in a red box beside it, and Visio strokes the ring as its own op
 * after the fill. Gap 2: the scope ends each Cat 6A drop "at the WAP end in a single-port surface-mount biscuit".
 */

const WHITE = "#ffffff";
const BLACK = "#000000";
const box = (color: string, cx: number, cy: number, w: number, h: number, stroked = false) => ({ color, alpha: 1, x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2, ...(stroked ? { stroked: true } : {}) });
/** One WAP icon: the ringed white disc, the arcs' dark fill inside, and the dot. */
const wap = (cx: number, cy: number, d = 23.6) => [box(WHITE, cx, cy, d, d, true), box(BLACK, cx, cy - 2, d * 0.4, d * 0.2), box(BLACK, cx, cy + 4, 3, 3)];

describe("rebuild gap 172-1: --edc-visio on EDC's WAP ring stencil", () => {
  it("finds the repeated ringed discs with a dark mark, not a plain white box or an unringed disc", () => {
    const fills = [...wap(100, 100), ...wap(300, 100), box(WHITE, 500, 100, 23.6, 23.6), box(BLACK, 500, 98, 9, 4), box(WHITE, 700, 100, 23.6, 23.6, true)];
    expect(ringIcons(fills).map((f) => Math.round((f.x0 + f.x1) / 2))).toEqual([100, 300]);
  });

  it("puts each tag on its ring and names the kind from the legend's short word", () => {
    const fills = [...wap(100, 100), ...wap(300, 120), ...wap(60, 600, 30)];
    const words = [
      { text: "C-1-01", x: 100, y: 75 }, { text: "C-1-02", x: 300, y: 95 },
      { text: "Exisitng WAP", x: 110, y: 600 },
    ];
    const points = edcVisioMarkersOf(fills, words);
    expect(points.map((p) => [p.tag, p.category, Math.round(p.x), Math.round(p.y)])).toEqual([
      ["C-1-01", "WAP", 100, 100],
      ["C-1-02", "WAP", 300, 120],
    ]);
  });

  it("marks a fill stroked when Visio strokes the same path as its next op", async () => {
    const OPS = { fill: 1, eoFill: 2, fillStroke: 3, eoFillStroke: 4, closeFillStroke: 5, closeEOFillStroke: 6, stroke: 7, closeStroke: 8, save: 9, restore: 10, transform: 11, setFillRGBColor: 12, setGState: 13, constructPath: 14, paintFormXObjectBegin: 15, paintFormXObjectEnd: 16 };
    const view: PdfViewport = { width: 800, height: 800, convertToViewportPoint: (x, y) => [x, y] };
    const ops = {
      fnArray: [12, 14, 14, 12, 14],
      argsArray: [[WHITE], [OPS.fill, null, [88, 88, 112, 112]], [OPS.stroke, null, [88.2, 88.2, 111.8, 111.8]], [WHITE], [OPS.fill, null, [288, 88, 312, 112]]],
    };
    const page = { getViewport: () => view, getOperatorList: async () => ops, getTextContent: async () => ({ items: [] }) } as PdfPage;
    const fills = await pageFills({ OPS } as unknown as Pdfjs, page, view);
    expect(fills.map((f) => !!f.stroked)).toEqual([true, false]);
  });
});

describe("rebuild gap 172-2: W5, the owner's AP on a Cat 6A surface box", () => {
  it("keys the surface box and the CAT6A jack the BOM buys, and the AP as the owner's", () => {
    const w5 = BUILTIN_NETWORK.find((t) => t.id === "lib-net-w5")!;
    expect(w5.subtitle).toBe("Owner's Wi-Fi Access Point, Surface Box, CAT6A");
    expect(w5.parts.map((p) => [p.maker, p.partNumber, p.byOthers])).toEqual([
      ["", "", true],
      ["Leviton", "41089-1WP", false],
      ["Leviton", "6AUJK-RW6", false],
    ]);
    expect(w5.defaultCable).toEqual({ kind: "list", items: [{ cableTypeId: expect.any(String), count: 1 }] });
    expect(NET_W5.cables.map((c) => [c.code, c.label ?? c.tickText])).toEqual([["A4", "W-yy-zz"], ["PC", "CAT6A Patch Cord"]]);
  });

  it("draws the box under the ceiling with no ring cut, the jack in its face", () => {
    const { prims } = netViews(NET_W5, NET_W5.context as NetContext, {});
    const tags = prims.map((p) => (p as { tag?: string }).tag).filter(Boolean);
    expect(tags).toContain("surfaceBox");
    expect(tags).not.toContain("mudRing");
    expect(tags).not.toContain("faceplate");
  });
});

describe("rebuild gap 172-9: a CAT6A panel's riser words", () => {
  it("prints Plot's own patch panel words as PP (C6A) when every copper drop is CAT 6A, and leaves typed words alone", async () => {
    const { mkdtempSync, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { runCommand } = await import("../src/agent/commands.ts");
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { buildRiserModel } = await import("../src/document/riser/riser-model.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-172-9-"));
    try {
      const ok = async (...argv: string[]) => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); };
      const words = (job: string) => (buildRiserModel(readPlot(path.join(root, job, `${job}.plt`)).document as never).closets as readonly { closet: { contents: readonly string[] } }[]).map((c) => c.closet.contents.join(", "));
      for (const job of ["A", "B"]) {
        await ok("job", "new", job, "--name", job);
        await ok("closet", "add", job, "--floor", "1", "--name", "MDF", ...(job === "B" ? ["--contents", "PP (C6),SW (Owner)"] : []));
        for (const x of ["5", "6"]) await ok("device", "add", job, "--block", "WAP", "--sheet", "B01", "--at", `${x},5`, "--typical", "W5");
        await ok("closet", "land-all", job);
      }
      expect(words("A")).toEqual(["PP (C6A), SW (By Others)"]);
      // Words he typed are his: they stay as typed.
      expect(words("B")).toEqual(["PP (C6), SW (Owner)"]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 90_000);
});
