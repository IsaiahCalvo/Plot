// The Typicals walk, part 2: the Typicals panel. New Typical numbered next in
// its family, renumbered and closed up, put on a Device so its detail Sheet
// grows a column, a picture and a PDF crop, parts, pin, library, and refusals.
import path from "node:path";
import { bubbleOf, detailColumns, openPane, openSheetTab, pickDevice } from "./typicals-walk-kit.mjs";

const REPO = path.join(import.meta.dirname, "..", "..");

const codes = (page) => page.evaluate(() => [...document.querySelectorAll("[data-ty-open] .ty-code")].map((node) => node.textContent));

async function field(page, key, value, press = "Enter") {
  const input = page.locator(`[data-ty-key="${key}"]`).first();
  await input.fill(value);
  await input.press(press);
  await page.waitForTimeout(350);
}

export async function checkNewAndRenumber(ctx, page) {
  await openPane(page, "typicals");
  await page.selectOption("[data-ty-new-kind]", "door");
  await page.click("[data-ty-add]");
  await page.waitForTimeout(300);
  // New… opens the finder window; Blank Typical keeps the old blank one.
  await page.click("[data-tn-blank]");
  await page.waitForTimeout(400);
  ctx.report("pane-add-next-number", (await codes(page)).includes("A2"), { codes: await codes(page) });
  await field(page, "subtitle", "Pair of Doors, Magnetic Lock");
  await field(page, "number", "5");
  const renumbered = await codes(page);
  await field(page, "number", "1");
  const refused = (await page.locator("[data-ty-error]").first().textContent().catch(() => "")) ?? "";
  ctx.report("pane-renumber", renumbered.includes("A5") && /A1 is already a Typical; the next free A is A2/.test(refused), { renumbered, refused });
  await page.locator('[data-ty-key="number"]').first().press("Escape");
  await field(page, "family", "");
  const emptyFamily = (await page.locator("[data-ty-error]").first().textContent().catch(() => "")) ?? "";
  ctx.report("pane-empty-family-refused", /one letter/.test(emptyFamily), { emptyFamily });
  await page.locator('[data-ty-key="family"]').first().press("Escape");
  await page.click("[data-ty-renumber]");
  await page.waitForTimeout(400);
  ctx.report("pane-close-gaps", (await codes(page)).join(",") === "A1,A2,N1", { codes: await codes(page) });
  await ctx.shot(page, "pane-new-typical");
}

export async function checkDetailGrows(ctx, page) {
  await openSheetTab(page, "L1");
  const before = await detailColumns(page);
  await openSheetTab(page, "B1");
  await pickDevice(page, "CR-1-02");
  const option = await page.locator("[data-link-select='typical'] option", { hasText: "A2" }).first().getAttribute("value");
  await page.selectOption("[data-link-select='typical']", option);
  await page.waitForTimeout(400);
  const bubble = await bubbleOf(page, "CR-1-02");
  await openSheetTab(page, "L1");
  const after = await detailColumns(page);
  ctx.report("detail-grows", before.length === 1 && after.length === 2 && bubble?.typical === "A2", { before, after, bubble });
  await ctx.shot(page, "detail-l01-two");
  await openPane(page, "typicals");
  const row = page.locator('[data-ty-open]:has-text("A2")').first();
  if ((await row.getAttribute("aria-pressed")) !== "true") await row.click();
  await page.waitForTimeout(300);
  await page.click("[data-ty-delete]");
  await page.waitForTimeout(300);
  const refused = (await page.locator("[data-ty-error]").first().textContent().catch(() => "")) ?? "";
  ctx.report("pane-delete-refused-in-use", /A2 is set on CR-1-02/.test(refused), { refused });
}

export async function checkPictures(ctx, page) {
  await openPane(page, "typicals");
  const input = page.locator("[data-ty-import]").first();
  await input.setInputFiles(path.join(REPO, "scripts", "typicals", "se011-n1.jpg"));
  await page.waitForFunction(() => /se011-n1/.test(document.querySelector(".ty-drawing .ty-hint")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  const jpg = (await page.locator(".ty-drawing .ty-hint").first().textContent()) ?? "";
  ctx.report("picture-jpg", /se011-n1/.test(jpg), { jpg });
  await page.locator("[data-ty-import]").first().setInputFiles(path.join(REPO, "scripts", "demo", "demo-floor-plan.pdf"));
  await page.waitForSelector("[data-ty-crop]", { timeout: 15000 });
  await ctx.shot(page, "picture-pdf-crop");
  const stage = await page.locator("[data-ty-crop-stage] img").boundingBox();
  await page.mouse.move(stage.x + stage.width * 0.2, stage.y + stage.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(stage.x + stage.width * 0.6, stage.y + stage.height * 0.7, { steps: 6 });
  await page.mouse.up();
  await page.click("[data-ty-crop-use]");
  await page.waitForFunction(() => /demo-floor-plan\.pdf p\.1/.test(document.querySelector(".ty-drawing .ty-hint")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  const pdf = (await page.locator(".ty-drawing .ty-hint").first().textContent()) ?? "";
  ctx.report("picture-pdf-crop", /demo-floor-plan\.pdf p\.1/.test(pdf), { pdf });
  await ctx.shot(page, "pane-picture-cropped");
}

export async function checkPartsPinLibrary(ctx, page) {
  await openPane(page, "typicals");
  await page.click("[data-ty-part-add]");
  await page.waitForTimeout(300);
  const added = page.locator('[data-ty-part-field="description"]').last();
  await added.fill("Magnetic Lock");
  await added.press("Tab");
  await page.waitForTimeout(350);
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("data-ty-part-field"));
  ctx.report("part-tab-moves-on", focused === "maker", { focused });
  await page.check('[data-ty-key="pinned"]');
  await page.waitForTimeout(300);
  await page.click("[data-ty-save-library]");
  await page.waitForTimeout(800);
  await page.click('summary:has-text("EDC library")');
  await page.waitForTimeout(300);
  const library = await page.evaluate(() => [...document.querySelectorAll(".ty-lib-row .ty-code")].map((node) => node.textContent));
  ctx.report("library-saved-back", library.includes("A2"), { library });
  await ctx.shot(page, "pane-library");
}
