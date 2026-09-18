// Pass 9 — what a 140-character Project name does, and where the name renders.
import { open, log, SHOTS, clickFirst } from "./p-lib.mjs";

const { browser, page, errors } = await open(1440, 900);
await page.waitForSelector("[data-desk='empty']");

const state = async (tag) =>
  log(tag, {
    desk: await page.evaluate(() => document.querySelector(".desk")?.dataset.desk ?? "no .desk"),
    dialogs: await page.locator(".dialog").count(),
    dialogText: await page.locator(".dialog").first().innerText().catch(() => ""),
    titleBar: await page.evaluate(() => document.querySelector("[data-region='title-bar']")?.innerText.replace(/\n/g, " | ").slice(0, 160)),
    err: errors.slice(-2),
  });

// 1. Normal name, for a baseline.
await page.click("[data-empty-create]");
await page.fill("#job-folder", `Audit-short-${Date.now()}`);
await page.fill("#project-name", "Woodland Park Public Library");
await page.click("#create");
await page.waitForTimeout(700);
await state("shortName");
log(
  "nameBox",
  await page.evaluate(() => {
    const el = [...document.querySelectorAll("[data-region='title-bar'] *")].find((n) => n.textContent?.trim() === "Woodland Park Public Library" && !n.children.length);
    if (!el) return "not found";
    const r = el.getBoundingClientRect();
    const c = getComputedStyle(el);
    return { cls: [...el.classList].join("."), w: +r.width.toFixed(1), maxW: c.maxWidth, ov: c.overflow, to: c.textOverflow, sw: el.scrollWidth, cw: el.clientWidth, colour: c.color, size: c.fontSize };
  }),
);

// 2. Long name, fresh session.
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(600);
await state("afterReloadFresh");
const openEmpty = await page.locator("[data-empty-create]").count();
if (openEmpty === 0) {
  log("note", "not on the landing screen after a fresh session — it reopened the last job");
}
await clickFirst(page, "[data-empty-create], [data-new-project]");
await page.waitForTimeout(400);
const long = "Woodland Park Free Public Library Access Control and Video Surveillance Phase Two Addendum Three Revision C";
log("longLen", long.length);
await page.fill("#job-folder", `Audit-long-${Date.now()}`);
await page.fill("#project-name", long);
await page.click("#create");
await page.waitForTimeout(900);
await state("longName");
log(
  "longNameBox",
  await page.evaluate((t) => {
    const el = [...document.querySelectorAll("[data-region='title-bar'] *")].find((n) => n.textContent?.trim() === t && !n.children.length);
    if (!el) return "not found in the title bar";
    const r = el.getBoundingClientRect();
    const c = getComputedStyle(el);
    return { cls: [...el.classList].join("."), w: +r.width.toFixed(1), maxW: c.maxWidth, ov: c.overflow, to: c.textOverflow, sw: el.scrollWidth, cw: el.clientWidth, truncated: el.scrollWidth > el.clientWidth };
  }, long),
);

// 3. Can a Sheet still be added?
const add = await clickFirst(page, '[data-add-sheet="B"]');
await page.waitForTimeout(900);
log("addSheetWithLongName", { clicked: add, desk: await page.evaluate(() => document.querySelector(".desk")?.dataset.desk), errors: errors.slice(-3) });

// 4. 140 W's — the tired-user case
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(700);
await clickFirst(page, "[data-empty-create], [data-new-project]");
await page.waitForTimeout(400);
await page.fill("#job-folder", `Audit-140-${Date.now()}`);
await page.fill("#project-name", "W".repeat(140));
await page.click("#create");
await page.waitForTimeout(1200);
await state("name140");
const add2 = await clickFirst(page, '[data-add-sheet="B"]');
await page.waitForTimeout(1200);
log("addSheetWith140", { clicked: add2, desk: await page.evaluate(() => document.querySelector(".desk")?.dataset.desk), errors: errors.slice(-3) });
log(
  "titleBarOverflow",
  await page.evaluate(() => {
    const tb = document.querySelector("[data-region='title-bar']");
    return { sw: tb.scrollWidth, cw: tb.clientWidth, pageSW: document.documentElement.scrollWidth, tabs: document.querySelectorAll("[data-sheet-tab]").length, issueVisible: Boolean(document.querySelector("[data-issue], [aria-label='Issue']")?.getBoundingClientRect().width) };
  }),
);
await page.screenshot({ path: `${SHOTS}/04-long-name-1440.png` });
log("errors", errors);
await browser.close();
