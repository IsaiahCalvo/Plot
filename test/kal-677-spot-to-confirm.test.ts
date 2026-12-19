import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { spotProblem, spotValue, type Device } from "../src/document/device.ts";
import { drawSpotMark } from "../src/document/print-device-status.ts";
import { spotRfis } from "../src/document/front-data.ts";
import { spotMarkHtml } from "../src/sheet/device-status-marks.ts";
import type { PdfPageBuilder } from "../src/document/pdf-write.ts";

/**
 * KAL-677 item 6, blind tests 01 and 04: EDC's layouts mark a spot "Assumption Per Seo" or "Location Unknown,
 * Not on Map". A Device's Spot (assumed or room unknown) prints a "?" by its symbol and lists it in the Pending
 * RFI Log, as a closet's verify in field does.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-677-spot-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };

/** A stand-in page that records the words and rings it is asked to draw. */
function recorder(): { page: PdfPageBuilder; texts: string[]; rings: number } {
  const out = { texts: [] as string[], rings: 0 };
  const page: Record<string, unknown> = {};
  for (const name of ["fillRgb", "strokeRgb", "lineWidthIn", "dashIn"]) page[name] = () => page;
  page.circleIn = () => { out.rings += 1; return page; };
  page.textIn = (item: { text: string }) => { out.texts.push(item.text); return page; };
  return { page: page as unknown as PdfPageBuilder, ...out, get texts() { return out.texts; }, get rings() { return out.rings; } };
}

const placed = (fields: Record<string, string>): Device =>
  ({ id: "d1", name: "WR-1-03", fields, placement: { kind: "placed", sheetId: "B1", xIn: 5, yIn: 5, widthIn: 0.3, heightIn: 0.3 } }) as unknown as Device;

describe("a Device's spot to confirm", () => {
  it("takes assumed or unknown, and blank or known clears it", () => {
    expect(spotValue("assumed")).toBe("Assumed");
    expect(spotValue("Room unknown")).toBe("Room unknown");
    expect(spotValue("verify in field")).toBe("Room unknown");
    expect(spotValue("known")).toBe("");
    expect(spotProblem("maybe")).toMatch(/^Spot takes "assumed"/);
    expect(spotProblem("")).toBeNull();
  });

  it("prints a ? ring on the plan and on the desk, and nothing for a known spot", () => {
    const marked = recorder();
    drawSpotMark(marked.page, placed({ spot: "Assumed" }) as never, { x: 1, y: 1 });
    expect(marked.texts).toEqual(["?"]);
    expect(marked.rings).toBe(1);
    const plain = recorder();
    drawSpotMark(plain.page, placed({}) as never, { x: 1, y: 1 });
    expect(plain.texts).toEqual([]);
    expect(spotMarkHtml(placed({ spot: "Room unknown" }))).toMatch(/device-spot-mark.*>\?<\/span>$/);
    expect(spotMarkHtml(placed({}))).toBe("");
  });

  it("lists each unconfirmed spot in the Pending RFI Log", () => {
    expect(spotRfis([placed({ spot: "Room unknown", location: "Exterior, east field" }), placed({})])).toEqual([
      { gc: "", se: "", description: "Name the room for WR-1-03 (Exterior, east field): the room is not known yet." },
    ]);
  });

  it("device set --spot writes it, and known takes it off", async () => {
    await ok("job", "new", "S", "--name", "S");
    await ok("device", "add", "S", "--block", "C", "--sheet", "B01", "--at", "5,5", "--location", "Gym");
    await ok("device", "set", "S", "C-1-01", "--spot", "assumed");
    expect((await ok("device", "list", "S"))[0].fields.spot).toBe("Assumed");
    const refused = await runCommand(root, ["device", "set", "S", "C-1-01", "--spot", "maybe"]) as any;
    expect(refused.ok).toBe(false);
    await ok("device", "set", "S", "C-1-01", "--spot", "known");
    expect((await ok("device", "list", "S"))[0].fields.spot ?? "").toBe("");
  }, 90_000);
});
