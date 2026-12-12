// Shared pieces of the open-source swap walk (`scripts/oss-swap-walk.mjs`).
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import { gotoApp, reloadApp } from "./app-boot.mjs";

/** One walk: where it saves, what it prints. */
export function walkContext({ baseUrl, outDir, label }) {
  mkdirSync(outDir, { recursive: true });
  const scratch = path.join(outDir, `.${label}-files`);
  mkdirSync(scratch, { recursive: true });
  const results = [];
  return {
    baseUrl,
    label,
    scratch,
    results,
    report(check, ok, detail = {}) {
      const line = { label, check, ok, ...detail };
      results.push(line);
      console.log(JSON.stringify(line));
    },
    shot(page, name, options = {}) {
      return page.screenshot({ path: path.join(outDir, `${label}-${name}.png`), ...options });
    },
  };
}

/** Write the walk's job afresh into the server's jobs root, so each width starts from blank cells. */
export async function resetJob(baseUrl) {
  const { jobsRoot } = await (await fetch(`${baseUrl}/api/jobs-root`)).json();
  const script = path.join(import.meta.dirname, "..", "oss-swap-job.ts");
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", script, jobsRoot], { stdio: "ignore" });
}

export async function openJob(page, baseUrl) {
  await gotoApp(page, baseUrl);
  // A page reused from an earlier walk may have reopened its last job from sessionStorage: forget
  // it and load again, to land on Home. A page in a fresh context has nothing stored (boot writes
  // neither storage), so the second load would boot the same app again: skip it. On the dev server
  // a load costs about 4 s, paid by every test that opens a job (PR 912).
  if (await page.evaluate(() => sessionStorage.length > 0)) {
    await page.evaluate(() => sessionStorage.clear());
    await reloadApp(page);
  }
  const documents = page.locator('[data-home-view="documents"]');
  if (await documents.isVisible()) await documents.click();
  // Home's rows open on a double-click (Survey's way, KAL-907); the older
  // landing list opens on one click.
  const row = page.locator("[data-home-pick], [data-open-path]:visible").first();
  await row.waitFor();
  if (await row.evaluate((node) => node.hasAttribute("data-home-pick"))) await row.dblclick();
  else await row.click();
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(400);
}

/**
 * Arm a tool from the dock by a real click. Each face is there twice: in its group's 2 x 2 grid
 * and as the group's one face when the dock folds (Small toolbars, the start since KAL-908, or a
 * narrow canvas). Click the copy on screen; a tool that is not its group's face comes from the
 * group's menu, as he would pick it.
 */
export async function armDockTool(page, tool) {
  const face = page.locator(`.dock-btn[data-desk-tool="${tool}"]:visible`);
  if (await face.count()) {
    await face.first().click();
    return;
  }
  await page.locator(`[data-dock-group]:has(.dock-menu [data-desk-tool="${tool}"]) [data-flyout]`).first().click();
  await page.locator(`.dock-menu:not([hidden]) [data-desk-tool="${tool}"]`).first().click();
}

/** A box on screen for the element standing now, read in one step: a repaint between finding it and measuring it gave null. */
export async function boxNow(page, selector) {
  await page.locator(selector).first().waitFor();
  return page.evaluate((sel) => {
    const box = document.querySelector(sel).getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height };
  }, selector);
}

/** Where focus is: inside the open modal, or which element. */
export function focusWhere(page) {
  return page.evaluate(() => {
    const active = document.activeElement;
    const modal = document.querySelector('[aria-modal="true"]');
    const name = active && typeof active.className === "string" && active.className ? `.${active.className.split(" ")[0]}` : "";
    return { inModal: Boolean(modal && active && modal.contains(active)), at: active ? `${active.tagName.toLowerCase()}${name}` : "none" };
  });
}

/** A rect, and whether it sits wholly in the window and clear of the phone's bottom bar. */
export function rectOf(page, selector) {
  return page.evaluate((sel) => {
    const node = document.querySelector(sel);
    if (!node) return null;
    const r = node.getBoundingClientRect();
    const bar = document.querySelector(".region-phone");
    const floor = bar && bar.getClientRects().length > 0 ? bar.getBoundingClientRect().top : window.innerHeight;
    const round = (v) => Math.round(v);
    return {
      left: round(r.left), top: round(r.top), right: round(r.right), bottom: round(r.bottom),
      inside: r.left >= -0.5 && r.top >= -0.5 && r.right <= window.innerWidth + 0.5 && r.bottom <= floor + 0.5,
    };
  }, selector);
}

/** A workbook with a cover sheet and a title row, the same as an old .xls, and a .csv. */
export function workbookFiles(scratch) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["Swap Walk job"], ["Issued for review"]]), "Cover");
  const table = XLSX.utils.aoa_to_sheet([
    ["Camera Schedule"],
    ["Tag", "Type", "Sheet", "Description"],
    ["C-1-01", "", "", "Lobby dome\nnorth wall"],
    ["C-1-02", "", "", 'Mount at 8" AFF'],
  ]);
  XLSX.utils.book_append_sheet(book, table, "Cameras");
  const xlsx = path.join(scratch, "cameras-with-cover.xlsx");
  writeFileSync(xlsx, XLSX.write(book, { type: "buffer", bookType: "xlsx" }));
  const xls = path.join(scratch, "cameras-old.xls");
  writeFileSync(xls, XLSX.write(book, { type: "buffer", bookType: "xls" }));
  const csv = path.join(scratch, "cameras.csv");
  writeFileSync(csv, "﻿Tag,Description\r\nC-1-03,\"Hall, east\"\r\nC-1-04,Stair 2\r\n");
  return { xlsx, xls, csv };
}
