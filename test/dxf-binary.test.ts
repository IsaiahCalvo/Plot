import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BINARY_SENTINEL, kindOf } from "../src/document/dxf-binary.ts";
import { readDxf } from "../src/document/dxf-read.ts";
import { DXF_SAVE_AS_DXF, readDxfTags, type DxfTag } from "../src/document/dxf-tags.ts";
import { dxfToPdf } from "../src/document/dxf-to-pdf.ts";

/*
 * Binary DXF. ezdxf-bin-r12.dxf and ezdxf-bin-r2000.dxf are ezdxf's own samples
 * (integration_tests/data/bin_dxf_r12.dxf and bin_dxf_r2000.dxf, MIT, Copyright (c)
 * 2020 Manfred Moitzi): a real R12 binary file with 1-byte group codes, and an R2000
 * one with 2-byte codes.
 */

const ROOM = new Uint8Array(readFileSync("test/fixtures/dxf/room-feet.dxf"));

/** The text DXF's tags written as binary DXF: 2-byte codes from R13 on, 1 byte (255 escapes) before. */
function toBinary(tags: readonly DxfTag[], legacy = false): Uint8Array {
  const out: number[] = [...BINARY_SENTINEL].map((c) => c.charCodeAt(0));
  const bytes = (n: number, put: (v: DataView) => void): void => {
    const v = new DataView(new ArrayBuffer(n));
    put(v);
    out.push(...new Uint8Array(v.buffer));
  };
  for (const { code, value } of tags) {
    if (!legacy) bytes(2, (v) => v.setInt16(0, code, true));
    else if (code < 255) out.push(code);
    else {
      out.push(255);
      bytes(2, (v) => v.setInt16(0, code, true));
    }
    const kind = kindOf(code);
    if (kind === "real") bytes(8, (v) => v.setFloat64(0, Number(value), true));
    else if (kind === "i16") bytes(2, (v) => v.setInt16(0, Number(value), true));
    else if (kind === "i32") bytes(4, (v) => v.setInt32(0, Number(value), true));
    else if (kind === "i64") bytes(8, (v) => v.setBigInt64(0, BigInt(value), true));
    else if (kind === "bool") out.push(Number(value) ? 1 : 0);
    else if (kind === "hex") out.push(value.length / 2, ...(value.match(/../g) ?? []).map((h) => parseInt(h, 16)));
    else out.push(...new TextEncoder().encode(value), 0);
  }
  return new Uint8Array(out);
}

describe("binary DXF", () => {
  it("reads the room saved as binary exactly as the text file, in both layouts", () => {
    const text = readDxf(ROOM);
    const tags = readDxfTags(ROOM);
    for (const legacy of [false, true]) {
      const binary = toBinary(tags, legacy);
      expect(readDxfTags(binary).map((t) => t.code)).toEqual(tags.map((t) => t.code));
      const plan = readDxf(binary);
      expect(plan.paths).toEqual(text.paths);
      expect(plan.texts).toEqual(text.texts);
      expect(plan.units).toEqual(text.units);
    }
  });

  it("types each value by its group code: words, reals, ints, flags and byte chunks", () => {
    const tags: DxfTag[] = [
      { code: 0, value: "SECTION" },
      { code: 1, value: "Café ½" },
      { code: 10, value: "-12.5" },
      { code: 70, value: "-3" },
      { code: 90, value: "70000" },
      { code: 160, value: "123456789012" },
      { code: 290, value: "1" },
      { code: 310, value: "00FF7A" },
      { code: 1071, value: "42" },
      { code: 0, value: "EOF" },
      { code: 0, value: "after the end" },
    ];
    expect(readDxfTags(toBinary(tags))).toEqual(tags.slice(0, -1));
  });

  it("keeps what came before a cut, and refuses a DWG with words that say to save a DXF", () => {
    const full = toBinary(readDxfTags(ROOM));
    const cut = readDxfTags(full.slice(0, full.length - 40));
    expect(cut.length).toBeGreaterThan(20);
    expect(cut.length).toBeLessThan(readDxfTags(ROOM).length);
    expect(() => readDxf(new TextEncoder().encode("AC1015\0\0\0\0\0binary drawing"))).toThrow(DXF_SAVE_AS_DXF);
  });

  it("opens ezdxf's real R12 and R2000 binary files and draws them on a PDF", async () => {
    const r12 = readDxf(new Uint8Array(readFileSync("test/fixtures/dxf/ezdxf-bin-r12.dxf")));
    expect(r12.paths).toHaveLength(3);
    expect(r12.extents.minX).toBeCloseTo(335.7176, 3);
    expect(r12.extents.maxY).toBeCloseTo(439.7706, 3);
    const r2000 = new Uint8Array(readFileSync("test/fixtures/dxf/ezdxf-bin-r2000.dxf"));
    const plan = readDxf(r2000);
    expect(plan.texts.map((t) => t.lines.join(" "))).toEqual(["ezdxf"]);
    expect(plan.units.name).toBe("meters");
    const made = await dxfToPdf(r2000, "ezdxf-bin-r2000.dxf");
    expect(made.texts).toBe(1);
  });
});
