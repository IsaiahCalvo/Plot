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

const { ok, root } = useJob();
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
