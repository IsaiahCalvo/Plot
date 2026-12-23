// Run from the Plot root with node scripts/open-platform-smoke.mjs.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";
import { execFileSync } from "node:child_process";
import { fixture } from "../test/fixtures/visio.ts";
import { chromium } from "playwright";
const root = mkdtempSync(join(tmpdir(), "plot-open-platform-"));
let server;
let browser;
try {
  writeFileSync(join(root, "smoke.vssx"), fixture("masters"));
  writeFileSync(join(root, "smoke.vsdx"), fixture("pages"));
  const svg = join(root, "Picture.svg");
  writeFileSync(svg, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="10" y="10" width="60" height="50" fill="#dc5050"/></svg>');
  process.env.PLOT_JOBS_ROOT = root;
  const plot = (...args) => execFileSync(process.execPath, ["bin/plot.mjs", ...args]);
  plot("job", "new", "Smoke", "--name", "Smoke");
  plot("shape", "svg", "Smoke", "B01", "--file", svg, "--at", "5,5");
  server = await createServer({ server: { host: "127.0.0.1", port: 0 }, configFile: "vite.config.ts" });
  await server.listen();
  const address = server.httpServer.address();
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    globalThis.plotSuiteOff = true;
    const tools = new Map();
    Object.defineProperty(navigator, "modelContext", { value: {
      registerTool: (tool) => tools.set(tool.name, tool),
      unregisterTool: (name) => tools.delete(name),
    } });
    globalThis.smokeTools = tools;
  });
  await page.goto(`http://127.0.0.1:${address.port}/?plot=Smoke%2FSmoke.plt`);
  await page.locator('[data-sheet-tab="B1"]').click();
  const list = (name) => page.waitForFunction(async (name) => {
    const reply = await globalThis.smokeTools.get("plot_list_symbols")?.execute({});
    return reply?.content.some((part) => part.text.includes(name));
  }, name, { timeout: 8000 });
  const drop = async (name) => {
    const data = await page.evaluateHandle(({ bytes, name }) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([Uint8Array.from(bytes)], name));
      return transfer;
    }, { bytes: [...readFileSync(`${root}/${name}`)], name });
    await page.locator("[data-viewport]").first().dispatchEvent("drop", { dataTransfer: data });
  };
  const shape = page.locator("[data-shape-layer] [data-shape-id]").first();
  await shape.dblclick();
  await shape.click();
  await page.locator('[data-sel-bar="save-block"]').click();
  await page.locator("#home-prompt-field").fill("Saved drawing");
  await page.locator("#home-prompt-field").press("Enter");
  await list("Saved drawing");
  console.log("Saved selected drawing as a block");
  await page.locator('[data-custom-block-file="image"]').setInputFiles(svg);
  await list("Picture");
  console.log("Uploaded image as a block");
  await drop("smoke.vssx");
  await list("Master 1");
  console.log("Dropped .vssx and imported blocks");
  await drop("smoke.vsdx");
  await page.locator("[data-page-picker]").waitFor({ timeout: 8000 });
  console.log("Dropped .vsdx and reached PDF page picker");
  assert.equal(await page.evaluate(() => globalThis.smokeTools.size), 22);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server?.close();
  rmSync(root, { recursive: true, force: true });
}
