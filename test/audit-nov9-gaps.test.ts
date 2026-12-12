import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { resolutionOf, verkadaKbps } from "../src/document/set-schedules/storage.ts";
import { CAMERA_LENSES } from "../src/document/typical-gen/camera-lens.ts";
import { hasTrimArt, trimModelOf } from "../src/document/typical-gen/door-lock-art.ts";
import { LE_LOCK } from "../src/document/typical-gen/presets/door-wireless-le.ts";
import { AD400_LOCK } from "../src/document/typical-gen/presets/door-wireless-pim.ts";
import type { PartSpec } from "../src/document/typical-gen/types.ts";

/** The Nov 9 ClickUp audit's Plot-side gaps: storage table, part swap from the CLI, CB62-E part, LE trim, new riser page in the revision. */

const { ok, fails } = useJob(async (cli) => {
  // An i-PRO multi-sensor (3 x 2688 px heads) and a Verkada dome: only the i-PRO records to a recorder.
  await cli.ok("typical", "new", JOB, "--kind", "camera", "--from-library", "R10");
  await cli.ok("typical", "new", JOB, "--kind", "camera", "--from-library", "Q1");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "R10");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "8,5", "--typical", "R10");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "11,5", "--typical", "Q1");
});

const rowsOf = (table: any): any[] => table.groups.flatMap((group: any) => group.rows);

describe("Storage and Bandwidth", () => {
  it("groups the recorder cameras and works out bandwidth and storage as EDC's calculator does; a Verkada camera stores on itself", async () => {
    const table = await ok("schedule", "show", JOB, "storage");
    // Not in the set until he puts it there; then it prints under the Camera Schedule, on its Sheet.
    expect(table.sheets).toEqual([]);
    await ok("schedule", "sheets", JOB, "storage");
    expect((await ok("schedule", "show", JOB, "storage")).sheets).toEqual(["G01"]); // short, so it rides G01 with the Camera Schedule and the short G schedules
    const rows = rowsOf(table);
    expect(rows).toHaveLength(2);
    // Verkada's published default HQ rate for the CB53-E, and no recorder storage.
    expect(rows[1].cells).toMatchObject({ Qty: "1", "Data Rate (Kbps)": "3000", FPS: "", "Bandwidth (Mbps)": "3.00", "Storage (GB)": "On camera" });
    // 3 heads x 3010 Kbps (5M, H.265, 10 FPS); 2 cameras = 18.06 Mbps; 30 days at 100 % = 5,851.44 GB.
    expect(rows[0].cells).toMatchObject({ Qty: "2", Resolution: "5M x 3", "Data Rate (Kbps)": "9030", "Bandwidth (Mbps)": "18.06", "Storage (GB)": "5,851.44" });
    expect(table.total).toEqual(["3", "", "", "", "", "", "", "", "21.1 Mbps", "5.85 TB"]);
  });

  it("takes a typed data rate, motion and days per camera (the Calvary calculator's 4 x 3010 at 40 % = 1,560.38 GB)", async () => {
    await ok("device", "set", JOB, "C-1-01", "C-1-02", "--recordKbps", "6020", "--motion", "40");
    const rows = rowsOf(await ok("schedule", "show", JOB, "storage"));
    expect(rows[0].cells).toMatchObject({ Qty: "2", Compression: "", "Data Rate (Kbps)": "6020", "Motion %": "40", "Bandwidth (Mbps)": "12.04", "Storage (GB)": "1,560.38" });
  });

  it("knows Verkada's published HQ rate for every Verkada camera in the lens table", () => {
    for (const product of Object.keys(CAMERA_LENSES).filter((name) => name.startsWith("Verkada "))) expect(verkadaKbps(product), product).toBeGreaterThan(0);
    expect(verkadaKbps("Verkada CD63-E")).toBe(4500);
    expect(verkadaKbps("Verkada CD43-E")).toBe(3000);
    expect(verkadaKbps("Verkada CH53-E")).toBe(4500);
    expect(verkadaKbps("Verkada CP63-E")).toBe(5000);
    expect(verkadaKbps("Axis P3265-LV")).toBeNull();
  });

  it("names the calculator's resolutions from the lens table", () => {
    expect(resolutionOf({ hfovDeg: 95, hPixels: 3840, layout: "single" })).toBe("4K");
    expect(resolutionOf({ hfovDeg: 95, hPixels: 2592, layout: "single" })).toBe("5M");
    expect(resolutionOf({ hfovDeg: 95, hPixels: 1920, layout: "single" })).toBe("");
    expect(resolutionOf({ hfovDeg: 186, hPixels: 2992, layout: "fisheye" })).toBe("4K");
  });
});

describe("plot typical swap-part", () => {
  it("draws the CB62-E library part in place of Q1's CB53-E, and the key row follows", async () => {
    const before = await ok("typical", "show", JOB, "Q1");
    expect(before.parts[0]).toMatch(/CB53-E/);
    await ok("typical", "swap-part", JOB, "Q1", "CB53-E", "--part", "verkada-cb62-e");
    const after = await ok("typical", "show", JOB, "Q1");
    expect(after.parts[0]).toMatch(/CB62-E/);
    expect(after.wiring.parts.find((part: any) => part.id === "CAM").product).toBe("Verkada CB62-E");
  });

  it("takes the matching part from a library Typical's wiring with --from", async () => {
    await ok("typical", "swap-part", JOB, "Q1", "1", "--from", "Q5");
    expect((await ok("typical", "show", JOB, "Q1")).parts[0]).toMatch(/CB62-E/);
  });

  it("says what the wiring draws when the part is not there", async () => {
    const reply = await fails("typical", "swap-part", JOB, "Q1", "XYZ-99", "--part", "verkada-cb62-e");
    expect(reply.error).toMatch(/draws no part "XYZ-99"/);
  });
});

describe("New riser page in the recorded revision", () => {
  it("a riser page Plot adds after revision 0 goes out in revision 0", async () => {
    await ok("front", "revision", JOB, "--description", "Design", "--number", "0");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    const front = await ok("front", "show", JOB);
    const risers = front.drawingList.rows.filter((row: any) => /^C\d/.test(row.sheet));
    expect(risers.length).toBeGreaterThan(0);
    for (const row of risers) expect(row.issued).toEqual(["0"]);
  });
});

describe("Lock trim art", () => {
  it("draws the LE's own trim, and finds it for a job's old LE lock with no stencil", () => {
    expect(trimModelOf(LE_LOCK)).toBe("schlage/LE");
    expect(trimModelOf(AD400_LOCK)).toBe("schlage/AD-400");
    const old: PartSpec = { ...LE_LOCK, stencil: undefined, productId: "Schlage LEB" };
    expect(hasTrimArt(old)).toBe(true);
    expect(trimModelOf({ ...old, productId: "HES 9400" , keyText: "HES, Electric Strike, 9400" })).toBeNull();
  });
});
