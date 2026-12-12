// Control sweep 7, round 9: what landed on 2026-10-14 (UI audits 37 and 38,
// bug hunts 35 and 36), used start to end the way Isaiah would.
// - The Calibrate card's plan-scale line ("The plan says 1/8" = 1'-0", so this
//   line is about 102'") marks a typed length that is far off it.
// - Issue's file-name hint and Description follow the revision he types, and
//   the issued PDF takes that name.
// - History names each step plainly; a row's tip says where a click goes, and
//   the click goes there.
// - A Layer renamed to a taken name keeps its field open and says why.
import { said, savedJob, wait } from "./control-sweep-r4-kit.mjs";
import { openSheet } from "./control-sweep-sheets.mjs";

const visible = (page, selector) => page.locator(`${selector}:visible`).first();

/** B01's plan page scales, as the saved job keeps them. */
const scalesOf = async (page) => {
  await page.evaluate(() => document.querySelector("#save-plot")?.click());
  await wait(page, 400);
  const job = await savedJob(page);
  const sheet = (job?.sections ?? []).flatMap((s) => s.sheets ?? []).find((s) => s.id === "B1");
  return JSON.stringify(sheet?.viewport?.underlay?.pageScales ?? null);
};

const calibrateLine = {
  control: "Calibrate card: the plan's own scale line",
  expected: "two points show what the plan's scale makes the line; a length far off it is marked, the plan's own length is not, and Set scale keeps it",
  run: async (page) => {
    const before = await scalesOf(page);
    await page.locator("[data-calibrate-start]").first().evaluate((el) => el.click());
    await wait(page, 800);
    const box = await page.locator("[data-underlay-host] .underlay-graphic").first().boundingBox();
    if (!box) return said(false, "no plan to calibrate on B01");
    await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.5);
    await wait(page, 400);
    await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.5);
    await wait(page, 700);
    const note = page.locator("[data-calibrate-printed]");
    const text = (await note.textContent().catch(() => "")) ?? "";
    const about = /about ([\d,]+)'/.exec(text)?.[1]?.replace(/,/g, "");
    if (!about) return said(false, `no plan-scale line after two points: "${text}"`);
    const off = async (typed) => {
      await page.locator("[data-calibrate-length]").fill(typed);
      await wait(page, 300);
      return note.evaluate((el) => el.classList.contains("is-off"));
    };
    const wrong = await off("10'");
    const right = await off(`${about}'`);
    await visible(page, "[data-calibrate-apply-btn]").click();
    await wait(page, 900);
    const after = await scalesOf(page);
    const open = await page.locator("[data-calibrate-form]:visible").count();
    return said(wrong && !right && after !== before && !open, `"${text}"; 10' marked: ${wrong}; ${about}' marked: ${right}; scale kept: ${after !== before}; card ${open ? "still open" : "closed"}`);
  },
};

const issueName = {
  control: "Issue: the file name follows the typed revision",
  expected: "the hint and Description follow the number typed; a Description he typed stays; the PDF takes the hint's name",
  run: async (page) => {
    await page.evaluate(() => (window.__sweepPdf.bytes = null));
    await visible(page, "#print-set, .region-right-rail button:has-text('Issue')").click();
    await page.waitForSelector("[data-print-rev-number]", { timeout: 8000 });
    const number = visible(page, "[data-print-rev-number]");
    const description = visible(page, "[data-print-rev-description]");
    const hint = () => visible(page, "[data-print-rev-hint]").textContent();
    await number.fill("7");
    const h7 = await hint();
    const d7 = await description.inputValue();
    await description.fill("Fire marshal");
    await number.fill("8");
    const h8 = await hint();
    const d8 = await description.inputValue();
    const line = ((await visible(page, "p:has([data-print-rev-hint])").textContent()) ?? "").replace(/\s+/g, " ");
    const name = /like "([^"]+)"/.exec(line)?.[1] ?? "";
    await visible(page, "[data-print-confirm]").click();
    await page.waitForFunction(() => window.__sweepPdf.bytes?.length > 0, null, { timeout: 180000, polling: 500 }).catch(() => {});
    await wait(page, 600);
    const title = ((await page.locator(".demo-preview-title").first().textContent().catch(() => "")) ?? "").replace(/\s+/g, " ");
    const ok = h7 === "7" && d7 === "Revision 7" && h8 === "8" && d8 === "Fire marshal" && name.endsWith("Rev 8.pdf") && title.includes(name);
    return said(ok, `typed 7: hint ${h7}, "${d7}"; own Description then 8: hint ${h8}, "${d8}"; hint "${name}"; issued as "${title.replace(/^.*Issued · /, "")}"`);
  },
};

/** The History rows' names and states, top to bottom. */
const rows = (page) => page.$$eval(".hl-row", (els) => els.map((el) => ({ label: el.querySelector(".hl-label")?.textContent?.trim(), step: el.dataset.historyStep })));
const inSet = (page) => visible(page, ".region-right-rail [data-pc-in-set]").isChecked();

const historySteps = {
  control: "History: plain step names, row tips and clicks",
  expected: "a hidden Layer and a page taken out of the set read as they went; the older row's tip says Go back 1 step, a click goes back, a click on the grayed row goes forward",
  run: async (page) => {
    await page.click('[data-left-panel="layers"]');
    await wait(page, 400);
    const row = page.locator(".layer-row:has([data-layer-hide])").first();
    const layer = ((await row.locator(".layer-name").textContent()) ?? "").trim();
    await row.hover();
    await wait(page, 150);
    await row.locator("[data-layer-hide]").click();
    await wait(page, 500);
    await visible(page, ".region-right-rail [data-pc-in-set]").click();
    await wait(page, 600);
    await page.click('[data-left-panel="history"]');
    await wait(page, 500);
    const names = (await rows(page)).map((r) => r.label);
    const want = [`Hide ${layer} on B01`, "Take B01 out of the set"];
    const named = want.every((w) => names.includes(w));
    const older = page.locator(`.hl-row:has-text("Hide ${layer}")`).first();
    await page.mouse.move(5, 5);
    await older.hover();
    await wait(page, 1100);
    const tip = ((await page.locator(".tooltip:not([hidden])").first().textContent().catch(() => "")) ?? "").trim();
    await older.click();
    await wait(page, 700);
    const back = await inSet(page);
    await page.locator(`.hl-row:has-text("Take B01 out")`).first().click();
    await wait(page, 700);
    const forward = await inSet(page);
    return said(named && tip === "Go back 1 step" && back && !forward, `rows: ${names.join(" · ")}; tip "${tip}"; after the click In the set is ${back ? "on" : "off"}; after the grayed row ${forward ? "on" : "off"}`);
  },
};

const layerTaken = {
  control: "Layers: a taken name keeps the field open",
  expected: "Enter on another Layer's name keeps the field and says why; Esc puts the old name back; a new name then is kept in the job",
  run: async (page) => {
    await page.click('[data-left-panel="layers"]');
    await wait(page, 400);
    const names = (await page.locator(".layer-row .layer-name").allTextContents()).map((s) => s.trim());
    const first = page.locator(".layer-row").first();
    const id = await first.getAttribute("data-layer-id");
    const field = () => page.locator(`[data-layer-rename="${id}"]`);
    const rename = async (typed) => {
      await page.locator(`.layer-row[data-layer-id="${id}"] .layer-name`).dblclick();
      await wait(page, 300);
      await field().fill(typed);
      await field().press("Enter");
      await wait(page, 400);
    };
    await rename(names[1].toUpperCase());
    const stays = await field().count();
    const why = ((await page.locator(".layer-name-why").textContent().catch(() => "")) ?? "").trim();
    await field().press("Escape");
    await wait(page, 300);
    const put = ((await page.locator(`.layer-row[data-layer-id="${id}"] .layer-name`).textContent()) ?? "").trim();
    await rename(names[1]);
    await field().fill("Sweep 7 layer");
    const quiet = await page.locator(".layer-name-why").count();
    await field().press("Enter");
    await wait(page, 600);
    await page.evaluate(() => document.querySelector("#save-plot")?.click());
    await wait(page, 400);
    const kept = ((await savedJob(page))?.layers ?? []).some((l) => l.name === "Sweep 7 layer");
    return said(stays && why.includes("already exists") && put === names[0] && !quiet && kept, `field ${stays ? "stayed" : "closed"}: "${why}"; Esc put back "${put}"; the note went when the name was free: ${!quiet}; kept: ${kept}`);
  },
};

const scaleTypo = {
  control: "Set scale with a typo: Issue's warning and Show me",
  expected: "a scale set 10' on a line the plan makes about 102' gets a warning in Issue, and its Show me goes to B01",
  run: async (page) => {
    await page.locator("[data-calibrate-start]").first().evaluate((el) => el.click());
    await wait(page, 800);
    const box = await page.locator("[data-underlay-host] .underlay-graphic").first().boundingBox();
    await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.5);
    await wait(page, 400);
    await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.5);
    await wait(page, 700);
    await page.locator("[data-calibrate-length]").fill("10'");
    await visible(page, "[data-calibrate-apply-btn]").click();
    await wait(page, 900);
    await openSheet(page, "A2");
    await visible(page, "#print-set, .region-right-rail button:has-text('Issue')").click();
    await page.waitForSelector("[data-print-confirm]", { timeout: 8000 });
    const item = page.locator("[role=dialog] li", { hasText: "floor plan says" }).first();
    const words = ((await item.textContent().catch(() => "")) ?? "").replace(/\s+/g, " ").trim();
    if (!words) return said(false, "Issue shows no warning for the scale");
    await item.getByRole("button", { name: "Show me" }).click();
    await wait(page, 900);
    const sheet = await page.locator("[data-desk='sheet']").first().getAttribute("data-sheet-id");
    return said(sheet === "B1", `"${words.replace(/ Show me$/, "")}"; Show me opened ${sheet}`);
  },
};

export const R9_CHECKS = [calibrateLine, issueName, historySteps, layerTaken, scaleTypo];
