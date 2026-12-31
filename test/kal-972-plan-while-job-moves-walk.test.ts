import path from "node:path";
import { describe, expect, it } from "vitest";
import { drawRectangles, openSheet, pagesWalk, undoLabel } from "./broken-feel-pages-kit.ts";

/**
 * A plan that took over a second to read was refused with "The job or sheet changed. Pick the file again."
 * when anything wrote to the job in between: an edit of his, or Plot's own note of where each Tag settled
 * just after the job opened (found on plot.kalvoe.com, 2026-12-22). The plan goes on the job as it stands.
 */
describe("a floor plan placed while the job moves on (KAL-972)", () => {
  const walk = pagesWalk();

  it("lands, and keeps an edit made while it was being read", async () => {
    const page = await walk.open();
    await openSheet(page, "B1");
    // The plan's bytes wait until his edit is done.
    await page.evaluate(() => {
      const read = File.prototype.arrayBuffer;
      const held = new Promise<void>((resolve) => ((window as unknown as { readPlan: () => void }).readPlan = resolve));
      File.prototype.arrayBuffer = async function (this: File) {
        await held;
        return read.call(this);
      };
    });
    await page.locator("input[data-underlay-file]").first().setInputFiles(path.resolve(import.meta.dirname, "../scripts/demo/demo-floor-plan.pdf"));
    await drawRectangles(page, [0]);
    const edit = await undoLabel(page);
    expect(edit).toMatch(/^Undo /);
    await page.evaluate(() => (window as unknown as { readPlan: () => void }).readPlan());

    const answer = page.locator("[role=dialog] button:visible", { hasText: /^Keep/ });
    await expect.poll(async () => {
      if (await answer.count()) await answer.first().click();
      return undoLabel(page);
    }, { timeout: 30_000 }).toMatch(/Place floor plan/);
    expect(await page.locator(".toast", { hasText: "Pick the file again" }).count()).toBe(0);
    // His rectangle is still there, one Undo below the plan.
    await page.locator("[data-history=undo]").first().dispatchEvent("click");
    await expect.poll(() => undoLabel(page)).toBe(edit);
    await page.context().close();
  }, 120_000);
});
