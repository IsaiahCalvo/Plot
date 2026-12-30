// Run with Playwright's bundled Chromium: node --test test/plot-open-bugs-browser.mjs
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { openSchedule } from "../scripts/lib/schedules-walk-kit.mjs";
import { startWalkServer } from "../scripts/lib/walk-env.mjs";

let server;
let browser;

before(async () => {
  server = await startWalkServer();
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await server?.stop();
});

async function newJob(page, url, name) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.locator("[data-empty-create]").click({ timeout: 45000 });
  await page.fill("#job-folder", name);
  await page.fill("#project-name", name);
  await page.click("#create");
  await page.waitForSelector("[data-desk='sheet']");
}

async function openWalk(page, fixture) {
  const chooser = page.waitForEvent("filechooser");
  await page.evaluate(() => document.querySelector("[data-import-walk]").click());
  await (await chooser).setFiles(new URL(`./fixtures/kvjob/${fixture}.kvjob`, import.meta.url).pathname);
  await page.locator("[data-walk-review]").waitFor();
}

async function phonePage(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(8000);
  await newJob(page, `${server.baseUrl}/?nightly=1`, `Phone placement ${width}`);
  await openWalk(page, "walk-baseline");
  await page.locator("[data-wr-import]").tap();
  await page.getByText(/Imported 2 plan Sheets/).waitFor();
  return page;
}

async function armCamera(page) {
  await page.getByRole("button", { name: "Template", exact: true }).tap();
  await page.locator("[data-stencil-search]:visible").fill("Bullet camera");
  await page.getByRole("button", { name: "Bullet camera", exact: true }).tap();
  await page.locator("[data-place-done]").waitFor();
}

for (const [width, height] of [[360, 800], [390, 844], [430, 932]]) {
  test(`phone placement keeps Done usable and keeps details closed (#697, ${width}×${height})`, async () => {
    const page = await phonePage(width, height);
    try {
      const marks = page.locator(".device-layer .device-mark[data-device-id]");
      const old = await marks.evaluateAll((items) => items.map((item) => item.dataset.deviceId));
      await armCamera(page);
      const once = page.locator('[data-place-repeat="once"]');
      const loop = page.locator('[data-place-repeat="loop"]');
      assert.equal(await loop.getAttribute("aria-pressed"), "true");
      const plan = await page.locator("[data-viewport]").first().boundingBox();
      const drop = { x: plan.x + 0.52 * plan.width, y: plan.y + 0.30 * plan.height };
      await page.touchscreen.tap(drop.x, drop.y);
      await page.waitForFunction((count) => document.querySelectorAll(".device-layer .device-mark[data-device-id]").length === count, old.length + 1);
      assert.equal(await page.locator("[data-device-card]").count(), 0);
      const done = page.locator("[data-place-done]");
      await done.tap({ trial: true });
      await once.tap({ trial: true });
      const newId = (await marks.evaluateAll((items) => items.map((item) => item.dataset.deviceId))).find((id) => !old.includes(id));
      assert.ok(newId);
      const mark = page.locator(`.device-mark[data-device-id="${newId}"]`);
      for (const mode of [loop, once]) {
        await mode.tap();
        for (const control of [once, loop, done]) assert.ok((await control.boundingBox()).height >= 44);
        await mark.tap();
        assert.equal(await page.locator("[data-device-card]").count(), 0);
        assert.equal(await marks.count(), old.length + 1);
        await done.tap({ trial: true });
      }
      await done.tap();
      await done.waitFor({ state: "detached" });

      await mark.tap();
      if (!(await page.locator("[data-device-card]").count())) await mark.tap();
      const card = page.locator(`[data-device-card="${newId}"]`);
      await card.waitFor();
      await page.waitForFunction(() => document.activeElement?.matches("[data-dc-close]"));
      const description = card.locator('[data-dc-field="description"]');
      const location = card.locator('[data-dc-field="location"]');
      await description.fill("Updated on site");
      // Let the opening tap shield expire before exercising the save redraw.
      await page.waitForTimeout(450);
      const locationNode = await location.elementHandle();
      await locationNode.evaluate((field) => field.addEventListener("click", () => {
        field.auditTapped = true;
      }, { once: true }));
      await location.tap();
      await page.waitForFunction((field) => field === document.activeElement && field.auditTapped === true, locationNode);
      await page.waitForFunction(() => document.querySelector('[data-dc-field="description"]')?.defaultValue === "Updated on site");
      assert.ok(await locationNode.evaluate((field) => field === document.activeElement));
      await description.press("Escape");
      await card.waitFor({ state: "detached" });
      assert.equal(await marks.count(), old.length + 1);
    } finally {
      await page.close();
    }
  });
}

test("Fill the canvas returns both Schedule edges in the same motion (#693)", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await newJob(page, server.baseUrl, "Schedule motion");
    await openWalk(page, "walk-baseline");
    await page.getByLabel("Block for Camera").selectOption({ label: "Verkada CD43" });
    await page.getByText("Camera comes in as Verkada CD43").waitFor();
    await page.locator("[data-wr-import]").click();
    await page.getByText(/Imported 2 plan Sheets/).waitFor();
    await openSchedule(page, "camera");
    const dock = page.locator(".schedule-dock");
    const target = await dock.boundingBox();
    await page.getByLabel("More schedule actions").click();
    await page.getByRole("menuitem", { name: "Fill the canvas", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".schedule-dock").getAnimations().length === 0);
    const full = await dock.boundingBox();
    assert.ok(target.x - full.x > 150, JSON.stringify({ target, full }));

    const frames = await dock.evaluate(async (node) => {
      const samples = [];
      node.querySelector('[aria-label="Put the table back under the plan"]').click();
      for (let i = 0; i < 24; i++) {
        await new Promise(requestAnimationFrame);
        const rect = node.getBoundingClientRect();
        const clip = getComputedStyle(node).clipPath;
        samples.push({ x: rect.left, y: rect.top, clip, transitions: node.getAnimations().filter((a) => a instanceof CSSTransition).length });
      }
      return samples;
    });
    const halfway = frames.find((frame) => frame.y > full.y + 12 && frame.y < target.y - 10);
    assert.ok(halfway && halfway.x > full.x + 12 && halfway.x < target.x - 5, JSON.stringify(frames));
    assert.ok(frames.every((frame) => frame.transitions === 0), JSON.stringify(frames));
    const settled = await dock.boundingBox();
    assert.ok(Math.abs(settled.x - target.x) < 1 && Math.abs(settled.y - target.y) < 1);
  } finally {
    await page.close();
  }
});

test("large walk shows progress before landing and avoids multi-second tasks (#692)", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await newJob(page, server.baseUrl, "Large walk progress");
    await openWalk(page, "walk-large");
    await page.getByLabel("Block for Camera").selectOption({ label: "Verkada CD43" });
    await page.getByText("Camera comes in as Verkada CD43").waitFor();
    await page.getByLabel("Block for Door").selectOption({ label: "CR" });
    await page.getByText("Door comes in as CR").waitFor();

    const immediate = await page.evaluate(() => {
      window.importTasks = [];
      new PerformanceObserver((list) => window.importTasks.push(...list.getEntries().map((entry) => entry.duration))).observe({ type: "longtask" });
      const button = document.querySelector("[data-wr-import]");
      button.click();
      return { busy: button.disabled, words: document.querySelector(".wr-progress")?.textContent };
    });
    assert.deepEqual(immediate, { busy: true, words: "Importing 640 devices…" });
    await page.getByRole("status").filter({ hasText: "Importing 640 devices…" }).waitFor();
    await page.getByText(/Imported 16 plan Sheets and 65 other Sheets and 640 devices/).waitFor({ timeout: 45000 });
    const longest = await page.evaluate(() => Math.max(0, ...window.importTasks));
    assert.ok(longest < 1200, `Longest import task was ${longest} ms`);
    console.log(`Longest import task: ${longest} ms`);
    await page.locator("[data-walk-review]").waitFor({ state: "detached" });
  } finally {
    await page.close();
  }
});


test("the Issue PDF button loads the offline Unicode fonts (#694)", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  let pdf;
  try {
    const name = "Offline glyphs 🚧 日本";
    await newJob(page, server.baseUrl, name);
    await page.click('[data-head-menu="share"]');
    await page.click("#print-set");
    const download = page.waitForEvent("download", { timeout: 45000 });
    await page.locator("[data-print-confirm]").click();
    const file = await download;
    const bytes = new Uint8Array(await readFile(await file.path()));
    pdf = await getDocument({ data: bytes, disableFontFace: true, isEvalSupported: false }).promise;
    const content = await (await pdf.getPage(1)).getTextContent();
    const words = content.items.map((item) => item.str ?? "").join("");
    assert.ok(words.includes(name), words);
    assert.equal(words.includes("??"), false);
  } finally {
    await pdf?.destroy();
    await page.close();
  }
});
