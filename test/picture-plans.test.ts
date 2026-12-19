import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { headlessNotesSpot } from "../src/agent/notes-settle-cli.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";

/**
 * Shared gap W2 (Hazlet B01): Hazlet's plans are scanned JPEGs, and a set
 * issued from the command line left the notes top right, over the plan's own
 * title, because it could not read a picture's ink. It reads the pixels now,
 * cell by cell, as the desk reads its canvas.
 */

const { ok, fails, root } = useJob();
const docNow = () => readPlot(path.join(root(), FILE)).document as never;
const b01 = () => allSheets(docNow()).find((s) => s.id === "B01" || s.id === "B1")!;

describe("notes on a picture plan, issued from plot (W2)", () => {
  it("moves the notes off a scanned plan's title in the top right", async () => {
    await ok("sheet", "plan", JOB, "B01", "--file", path.resolve("test/fixtures/titled-plan.jpg"), "--fit");
    const sheet = b01();
    expect(sheet.notes?.placed).toBe(false);
    const spot = await headlessNotesSpot(docNow(), sheet);
    expect(spot).toBeDefined();
    // The title is the black block top right; the notes leave that corner.
    // Notes sit in paper inches; the plan's placement is in Viewport inches.
    const plan = sheet.viewport.underlay!.placement;
    const frame = viewportBoxInches(sheet);
    const titleLeft = frame.x + plan.xIn + plan.widthIn * (860 / 1200);
    const titleFoot = frame.y + plan.yIn + plan.heightIn * (200 / 800);
    expect(sheet.notes!.xIn + sheet.notes!.widthIn).toBeGreaterThan(titleLeft);
    expect(spot!.xIn + sheet.notes!.widthIn < titleLeft || spot!.yIn > titleFoot).toBe(true);
  });
});

describe("sheet display (Watchung 18: zone colors in print)", () => {
  it("sets Color at an opacity on the named Sheets and reads it back", async () => {
    await ok("sheet", "plan", JOB, "B01", "--file", path.resolve("test/fixtures/grass.jpg"), "--fit");
    const set = await ok("sheet", "display", JOB, "B01", "--tone", "faded", "--opacity", "40");
    // The picture's own line tone was measured when it was placed (look gap 5); Contrast reads it back.
    expect(set.display).toEqual([{ sheet: "B01", tone: "faded", opacity: 40, contrast: 46 }]);
    await ok("sheet", "display", JOB, "all", "--tone", "color");
    expect(b01().viewport.underlay!.display).toEqual({ tone: "color", opacity: 0.4, levels: 0.46, measured: true });
    expect(await ok("sheet", "display", JOB, "B01")).toEqual([{ sheet: "B01", tone: "color", opacity: 40, contrast: 46 }]);
    const byHand = await ok("sheet", "display", JOB, "B01", "--contrast", "0");
    expect(byHand.display).toEqual([{ sheet: "B01", tone: "color", opacity: 40, contrast: 0 }]);
    const auto = await ok("sheet", "display", JOB, "B01", "--contrast", "auto");
    expect(auto.display).toEqual([{ sheet: "B01", tone: "color", opacity: 40, contrast: 46 }]);
  });

  it("--tone auto gives a photo the Photo tone and a scanned line plan Faded (look pass 2, item 4)", async () => {
    await ok("sheet", "plan", JOB, "B01", "--file", path.resolve("test/fixtures/grass.jpg"), "--fit");
    // A photo goes in as Photo, measured as it is placed.
    expect(b01().viewport.underlay!.display).toMatchObject({ tone: "photo", measured: true });
    await ok("sheet", "display", JOB, "B01", "--tone", "color");
    const auto = await ok("sheet", "display", JOB, "all", "--tone", "auto");
    expect(auto.display[0]).toMatchObject({ sheet: "B01", tone: "photo" });
    await ok("sheet", "plan", JOB, "B01", "--file", path.resolve("test/fixtures/titled-plan.jpg"), "--fit");
    await ok("sheet", "display", JOB, "B01", "--tone", "color");
    expect((await ok("sheet", "display", JOB, "B01", "--tone", "auto")).display[0]).toMatchObject({ tone: "faded" });
    expect((await fails("sheet", "display", JOB, "B01", "--tone", "sepia")).error).toMatch(/auto, faded, photo or color/);
  });

  it("refuses a Sheet with no plan and an opacity out of range", async () => {
    expect((await fails("sheet", "display", JOB, "B01", "--tone", "color")).error).toMatch(/no floor plan/);
    expect((await fails("sheet", "display", JOB, "B01", "--opacity", "5")).error).toMatch(/10 to 100/);
    expect((await fails("sheet", "display", JOB, "B01", "--contrast", "95")).error).toMatch(/0 to 90/);
  });
});

describe("shape picture (Englewood 14: a photo key)", () => {
  it("places a photo in its own shape, and it prints as a picture", async () => {
    const made = await ok("shape", "picture", JOB, "B01", "--file", path.resolve("test/fixtures/titled-plan.jpg"), "--box", "2,3,6");
    const shape = b01().shapes.find((s) => s.id === made.picture.id)!;
    expect(shape.geom.kind).toBe("image");
    const geom = shape.geom as { a: { xIn: number; yIn: number }; b: { xIn: number; yIn: number }; widthPx: number; heightPx: number; mimeType: string };
    expect(geom.mimeType).toBe("image/jpeg");
    expect([geom.widthPx, geom.heightPx]).toEqual([1200, 800]);
    expect(geom.b.xIn - geom.a.xIn).toBeCloseTo(6, 5);
    expect(geom.b.yIn - geom.a.yIn).toBeCloseTo(4, 5);
  });

  it("refuses a file that is not a photo", async () => {
    expect((await fails("shape", "picture", JOB, "B01", "--file", path.resolve("package.json"), "--box", "2,3,6")).error).toMatch(/not a JPEG or a PNG/);
  });
});
