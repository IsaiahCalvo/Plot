import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";

const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(server.resolvedUrls.local[0]);
  await page.evaluate(async () => {
    const { showTabularImport } = await import("/src/shell/tabular-import-modal.ts");
    const { inspectTabular, planTabularImport } = await import("/src/document/csv-import.ts");
    const { createProject } = await import("/src/document/model.ts");
    const data = inspectTabular([["Device", "Category", "Room"], ["C-1-01", "block-c", "103"]]);
    const document = createProject({ name: "Test job" });
    void showTabularImport("equipment.csv", data, (options) => {
      const preview = planTabularImport({ ...options, document, data, title: "Equipment", section: "G" });
      window.importPreview = preview;
      return preview;
    }, async () => { window.importCommit = window.importPreview; });
  });
  const dialog = page.getByRole("dialog", { name: "Review data import" });
  await dialog.getByLabel("Import into").selectOption("devices");
  await dialog.getByText("0 ready · 1 skipped · 0 warnings").waitFor();
  assert.equal(await dialog.getByRole("button", { name: "Import rows" }).isDisabled(), true);
  await dialog.getByLabel("Tag", { exact: true }).selectOption("0");
  await dialog.getByText("1 ready · 0 skipped · 0 warnings").waitFor();
  assert.equal(await page.evaluate(() => window.importCommit), undefined);
  await dialog.getByRole("button", { name: "Import rows" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => window.importCommit.imported), 1);
  const image = await page.evaluate(async () => {
    const { normalizePlanImage } = await import("/src/document/image-normalize.ts");
    const canvas = document.createElement("canvas");
    canvas.width = 16;
    canvas.height = 8;
    const webp = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp"));
    const normalized = await normalizePlanImage(new File([webp], "image.webp"));
    return { name: normalized.name, type: normalized.type };
  });
  assert.deepEqual(image, { name: "image.png", type: "image/png" });
  console.log("Column mapping, review, commit and browser WebP decoding passed");
} finally {
  await browser?.close();
  await server.close();
}
