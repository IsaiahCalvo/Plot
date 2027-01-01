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
    const sheets = [["Notes", [["About", "Date"], ["Issued", "May 1"]]], ["Devices", [["Device", "Category", "Room"], ["C-1-01", "block-c", "103"]]]]
      .map(([name, rows]) => ({ name, data: inspectTabular(rows) }));
    const document = createProject({ name: "Test job" });
    void showTabularImport("equipment.xlsx", sheets, 0, (options) => {
      const preview = planTabularImport({ ...options, document, title: "Equipment", section: "G" });
      window.importPreview = preview;
      return preview;
    }, async () => { window.importCommit = window.importPreview; });
  });
  const dialog = page.getByRole("dialog", { name: "Import data" });
  const choose = async (label, words) => {
    await dialog.getByRole("button", { name: new RegExp(`^${label}: `) }).click();
    await dialog.getByRole("listbox").getByRole("option", { name: words, exact: true }).click();
  };
  // The first sheet has no Tag column, so it comes in as a schedule and asks for no columns.
  await dialog.getByText("Plot will import 1 row.").waitFor();
  assert.equal(await dialog.getByText("Pick the column for each field").isVisible(), false);
  await choose("Sheet", "Devices (1 row)");
  await choose("Import as", "Devices in this job");
  await dialog.getByText("Plot can't import any rows yet. It will leave out 1 row.").waitFor();
  assert.equal(await dialog.getByRole("button", { name: "Import", exact: true }).isDisabled(), true);
  await choose("Tag", "Device");
  await dialog.getByText("Plot will import 1 row.").waitFor();
  assert.equal(await page.evaluate(() => window.importCommit), undefined);
  await dialog.getByRole("button", { name: "Import", exact: true }).click();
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
