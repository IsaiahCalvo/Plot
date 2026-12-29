import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { pageDxf } from "../src/document/dxf-page.ts";
import { readDxf } from "../src/document/dxf-read.ts";
import { parsePlot } from "../src/document/model.ts";
import { loadPlanText } from "../src/document/plan-text-read.ts";
import { paperTagsFor } from "../src/document/print-devices.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";
import { sheetPlanScale } from "../src/document/view-cone-resolve.ts";

/**
 * The DXF put CR-1-06 on the Sample School's first floor 13 ft from where the Page and the PDF show it: its
 * tags were laid out without the floor plan's own words (KAL-1016, Dec 29).
 */
it("puts every tag in the DXF where the Page prints it", async () => {
  const doc = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
  const sheet = allSheets(doc).find((one) => one.id === "B1")!;
  const words = await loadPlanText(sheet);
  expect(words.length).toBeGreaterThan(5);
  const { text } = pageDxf(doc, "B1", words);
  expect(() => readDxf(new TextEncoder().encode(text))).not.toThrow();
  // A tag is an ATTRIB: its place is codes 10 and 20, its words code 1, its name code 2.
  const lines = text.split("\r\n");
  const at = new Map<string, { x: number; y: number }>();
  let record: Record<string, string> = {};
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const [code, value] = [lines[i]!.trim(), lines[i + 1]!];
    if (code === "0") {
      if (record["0"] === "ATTRIB" && record["2"] === "TAG") at.set(record["1"]!, { x: Number(record["11"] ?? record["10"]), y: Number(record["21"] ?? record["20"]) });
      record = {};
    }
    record[code] ??= value;
  }
  const k = sheetPlanScale(sheet)!;
  const h = viewportBoxInches(sheet).h;
  const tags = paperTagsFor(doc, sheet, words);
  const off: string[] = [];
  for (const [id, tag] of tags) {
    const device = doc.devices.find((one) => one.id === id)!;
    if (device.placement.kind !== "placed") continue;
    const drawn = at.get(device.name);
    if (!drawn) { off.push(`${device.name} missing`); continue; }
    const x = drawn.x * k;
    const y = h - drawn.y * k;
    const box = { l: device.placement.xIn + tag.box.left, r: device.placement.xIn + tag.box.right, t: device.placement.yIn + tag.box.top, b: device.placement.yIn + tag.box.bottom };
    if (x < box.l || x > box.r || y < box.t || y > box.b) off.push(device.name);
  }
  expect(tags.size).toBeGreaterThan(5);
  expect(off).toEqual([]);
});
