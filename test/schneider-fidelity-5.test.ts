import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BUILTIN_A1, BUILTIN_N1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { generatedColumn, typicalHasForm } from "../src/document/typical-drawing.ts";
import { detailColumns, detailItems, MAX_DETAIL_SCALE } from "../src/document/detail-layout.ts";
import { parseTypical } from "../src/document/typicals-parse.ts";
import { EDC_N4, EDC_N5 } from "../src/document/typical-gen/presets/camera-library.ts";
import type { Typical } from "../src/document/typicals.ts";
import { TEST_PICTURE } from "./test-picture.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { unpackedPdfText } from "../src/document/pdf-pack.ts";

/** Schneider fidelity, round 5 (docs/ui/build-v4/SCHNEIDER-FIDELITY.md, round 5): A1 and N1 drawn, one scale a Sheet. */

const OLD_PICTURE = (page: number) => ({ ...TEST_PICTURE, source: `SE-011 Rev2 p.${page}` });

describe("A1 and N1 are drawn by Plot, not pictures", () => {
  it("draws every shipped Typical from its wiring, A1 and N1 included", () => {
    for (const typical of [BUILTIN_A1, BUILTIN_N1]) {
      expect(typical.drawing.kind).toBe("generated");
      expect(generatedColumn(typical)?.ok).toBe(true);
      expect(typicalHasForm(typical)).toBe(true);
    }
    expect(builtinTypicalsLibrary().typicals.filter((t) => t.drawing.kind === "image")).toEqual([]);
  });

  it("keeps Schneider's words on the drawn A1 and N1", () => {
    const words = (typical: Typical) => {
      const result = generatedColumn(typical)!;
      if (!result.ok) throw new Error(result.reason);
      return result.column.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : [])).join(" | ");
    };
    const n1 = words(BUILTIN_N1);
    for (const word of ["Recessed Ceiling Mounted - Interior", "Surface Ceiling Mounted - Interior", "Ceiling Slab", "Finished Ceiling", "Telecom Outlet", "Junction Box", "CAT6 Patch Cord", "Axis, Fixed Camera, P3265-LV", "Axis, Recessed Mount Kit, TP3202", "Reference to SEC-N series drawings for mounting type.", "C-yy-zz", "IP Camera"]) {
      expect(n1).toContain(word);
    }
    const a1 = words(BUILTIN_A1);
    for (const word of ["Door Contact", "Card Reader", "Junction Box (by others)", "Conduit", "To Access Control Panel", "Door Operation", "CR-D-xx-yy", "LU-D-xx-yy", "REX-D-xx-yy", "When the door is open", "Lock"]) {
      expect(a1).toContain(word);
    }
  });

  it("opens a job copy that still carries the old SE-011 picture drawn; a picture he placed keeps", () => {
    const old = parseTypical(JSON.parse(JSON.stringify({ ...BUILTIN_N1, drawing: OLD_PICTURE(95) })));
    expect(old.drawing.kind).toBe("generated");
    const oldA1 = parseTypical(JSON.parse(JSON.stringify({ ...BUILTIN_A1, drawing: OLD_PICTURE(81) })));
    expect(oldA1.drawing.kind).toBe("generated");
    const his = parseTypical(JSON.parse(JSON.stringify({ ...BUILTIN_N1, drawing: TEST_PICTURE })));
    expect(his.drawing.kind).toBe("image");
    const noWiring = parseTypical(JSON.parse(JSON.stringify({ ...BUILTIN_N1, drawing: OLD_PICTURE(95), wiring: undefined })));
    expect(noWiring.drawing.kind).toBe("image");
  });
});

const camera = (number: number, wiring: Typical["wiring"]): Typical => ({ ...BUILTIN_N1, id: `t-n${number}`, number, library: undefined, wiring });
const VIEW = { w: 32.3, h: 23.2 };

describe("one scale on a detail Sheet", () => {
  it("gives N1's two mounting views a wider column so N1, N4 and N5 print at one scale", () => {
    const typicals = [BUILTIN_N1, camera(4, EDC_N4), camera(5, EDC_N5)];
    const layout = detailColumns({ typicals, columns: 3, ...VIEW });
    expect(layout.scale).not.toBeNull();
    expect(layout.scale!).toBeLessThanOrEqual(MAX_DETAIL_SCALE);
    const widths = layout.edges.map(([a, b]) => b - a);
    expect(widths[0]!).toBeGreaterThan(widths[1]! * 1.2);
    expect(layout.edges[2]![1]).toBeCloseTo(VIEW.w, 6);
    const items = detailItems({ typicals, cableTypes: [], columns: 3, ...VIEW });
    const scales = items.flatMap((item) => (item.kind === "generated" ? [item.scale] : []));
    expect(scales).toHaveLength(3);
    for (const scale of scales) expect(scale).toBeCloseTo(scales[0]!, 6);
    // The rules between the columns stand at the new edges.
    const rules = items.flatMap((item) => (item.kind === "rule" ? [item.x1] : []));
    expect(rules).toEqual([layout.edges[1]![0], layout.edges[2]![0]]);
  });

  it("keeps equal columns when the details already print at one scale, or a column is not drawn", () => {
    const same = [camera(4, EDC_N4), camera(5, EDC_N4), camera(6, EDC_N4)];
    expect(detailColumns({ typicals: same, columns: 3, ...VIEW }).scale).toBeNull();
    const picture = [BUILTIN_N1, camera(4, EDC_N4), { ...camera(5, EDC_N5), drawing: TEST_PICTURE }];
    const layout = detailColumns({ typicals: picture, columns: 3, ...VIEW });
    expect(layout.scale).toBeNull();
    expect(layout.edges.map(([a, b]) => b - a)).toEqual([VIEW.w / 3, VIEW.w / 3, VIEW.w / 3]);
    expect(detailColumns({ typicals: [BUILTIN_N1, camera(4, EDC_N4)], columns: 3, ...VIEW }).scale).toBeNull();
  });
});

const { ok, root } = useJob();

describe("a job built with plot prints A1 and N1 drawn", () => {
  it("issues L01 and O01 with no picture in the PDF", async () => {
    await ok("front", "add", JOB);
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,4", "--typical", "A1");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,4", "--typical", "N1");
    const shown = await ok("typical", "list", JOB);
    const drawn = (shown as { typical: string; drawing: string }[]).filter((t) => (t.typical === "A1" || t.typical === "N1") && t.drawing === "generated");
    expect(drawn).toHaveLength(2);
    const issued = await ok("job", "issue", JOB, "--out", "set.pdf");
    // The issued set is packed (pdf-pack.ts): read its pages unpacked.
    const raw = unpackedPdfText(readFileSync(path.join(root(), issued.pdf as string)));
    expect(raw).not.toContain("/DCTDecode");
    expect(raw).toMatch(/Door Type A1 Layout and Wiring/);
    expect(raw).toMatch(/Camera Type N1 Detail/);
  });
});
