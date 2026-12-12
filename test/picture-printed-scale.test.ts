import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { imageDpi } from "../src/agent/commands-plan.ts";

/**
 * St John's gap 10: `sheet plan --printed` did nothing for a PNG or JPEG, so a scanned plan's scale had to be set
 * off two points. A picture's pixels per inch (--dpi, or its header) turn the printed scale into a size.
 */

let root = "";
const JOB = "Picture Scale";
const PLAN = path.resolve("scripts/demo/demo-aerial.png");

/** A tiny PNG whose pHYs says 300 dpi. */
function png300(): Uint8Array {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (bytes: Buffer) => {
    let c = 0xffffffff;
    for (const b of bytes) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const head = Buffer.alloc(4);
    head.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc(body));
    return Buffer.concat([head, body, tail]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(4, 0);
  ihdr.writeUInt32BE(2, 4);
  ihdr[8] = 8;
  ihdr[9] = 0;
  const phys = Buffer.alloc(9);
  phys.writeUInt32BE(11811, 0);
  phys.writeUInt32BE(11811, 4);
  phys[8] = 1;
  const raw = Buffer.from([0, 255, 255, 255, 255, 0, 255, 255, 255, 255]);
  return new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("pHYs", phys), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-picture-scale-"));
  await runCommand(root, ["job", "new", JOB, "--name", JOB]);
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("a picture plan at its printed scale", { timeout: 120000 }, () => {
  it("reads a PNG's pixels per inch", () => {
    expect(imageDpi(png300())).toBe(300);
    expect(imageDpi(new Uint8Array(readFileSync(PLAN)))).toBeNull();
  });

  it("asks for --dpi when the picture does not say it", async () => {
    const reply = await runCommand(root, ["sheet", "plan", JOB, "B01", "--file", PLAN, "--printed", `1/8" = 1'-0"`]);
    expect(reply.ok).toBe(false);
    expect(String((reply as { error?: string }).error)).toMatch(/--dpi/);
  });

  it("places it at the scale: 1200 px at 100 dpi drawn at 1/8 in = 1 ft is 96 ft across", async () => {
    const reply = await runCommand(root, ["sheet", "plan", JOB, "B01", "--file", PLAN, "--printed", `1/8" = 1'-0"`, "--dpi", "100", "--scale", `1/16" = 1'-0"`]);
    expect(reply.ok).toBe(true);
    const doc = parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
    const sheet = doc.sections.flatMap((section) => section.sheets).find((one) => one.kind === "plan")!;
    const scale = sheet.viewport.underlay!.pageScales[0]!;
    expect(scale.worldInches).toBeCloseTo(96 * 12, 3);
  });

  it("takes the pixels per inch from the header", async () => {
    const file = path.join(root, "scan300.png");
    writeFileSync(file, png300());
    const reply = await runCommand(root, ["sheet", "plan", JOB, "B01", "--file", file, "--printed", `1/8" = 1'-0"`, "--scale", `1/8" = 1'-0"`]);
    expect(reply.ok).toBe(true);
    const doc = parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
    const sheet = doc.sections.flatMap((section) => section.sheets).find((one) => one.kind === "plan")!;
    // 4 px at 300 dpi is 1/75 in of paper, at 1/8 in = 1 ft: 1.28 in of floor.
    expect(sheet.viewport.underlay!.pageScales[0]!.worldInches).toBeCloseTo(1.28, 3);
  });
});
