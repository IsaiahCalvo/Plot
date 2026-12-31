// The bench the scores run on: one built site, one browser, a fresh private window for every group of checks.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { TRANSLATE } from "./translated.mjs";
import { serveStatic } from "../lib/control-sweep-serve.mjs";

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Waits for menus, windows and glides to come to rest: with other windows at work a set wait is too short. */
export const rest = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity), null, { timeout: 5000, polling: 50 }).catch(() => {});

/** A browser with Chrome's own "Don't allow sites to save data on your device" on. It is a setting of the whole browser, so it is its own one. */
async function keepsNothing(how) {
  const profile = mkdtempSync(join(tmpdir(), "plot-eval-"));
  mkdirSync(join(profile, "Default"));
  writeFileSync(join(profile, "Default", "Preferences"), JSON.stringify({ profile: { default_content_setting_values: { cookies: 2 } } }));
  const context = await chromium.launchPersistentContext(profile, { ...how, args: ["--headless=new"], ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
  // The browser still writes there for a moment after it shuts.
  process.on("exit", () => { try { rmSync(profile, { recursive: true, force: true }); } catch { /* the computer clears it */ } });
  return context;
}

export async function bench(siteDir) {
  // A web address is scored as it stands: signed out, so nothing goes to an account.
  const site = /^https?:/.test(siteDir) ? { url: siteDir.replace(/\/$/, "") } : await serveStatic(siteDir);
  // The live site sends /index.html on to /, a wait nobody who types the address has.
  const start = `${site.url}/${site.close ? "index.html" : ""}`;
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const window = async ({ width = 1440, height = 900, light = false, still = false, touch = false, tablet = false, screen, keeps = !process.env.KEEPS_NOTHING, translate = process.env.TRANSLATE, locale } = {}) => {
    const how = { viewport: { width, height }, acceptDownloads: true, serviceWorkers: "block", ...(still ? { reducedMotion: "reduce" } : {}), ...(touch || tablet ? { hasTouch: true } : {}), ...(tablet ? { isMobile: true } : {}), ...(screen ? { screen } : {}), ...(locale ? { locale } : {}) };
    const context = keeps ? await browser.newContext(how) : await keepsNothing(how);
    await context.addInitScript((mode) => {
      try { localStorage.setItem("kalvoe.appearance", mode); } catch { /* about:blank */ }
      // A toast can be gone before a script looks, so each one's words are kept.
      globalThis.__evalToasts = [];
      new MutationObserver((changes) => {
        for (const change of changes) for (const node of change.addedNodes) if (node.nodeType === 1 && node.matches("[class*=toast]:not([class*=stack])")) globalThis.__evalToasts.push(node.innerText.trim());
      }).observe(document, { childList: true, subtree: true });
    }, light ? "light" : "dark");
    if (translate) await context.addInitScript(TRANSLATE, translate);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (line) => { if (line.type() === "error" && !/Failed to load resource|ERR_/.test(line.text())) errors.push(line.text()); });
    page.on("dialog", (dialog) => (dialog.type() === "beforeunload" ? dialog.accept() : dialog.dismiss()));
    const home = async () => {
      await page.goto(`${start}?reset`);
      await page.waitForSelector("html[data-booted]", { state: "attached" });
      await sleep(500);
    };
    const open = async (name = "Sample School") => {
      await home();
      await page.locator(`.landing-row-title:has-text("${name}")`).first().dblclick();
      await page.waitForSelector(".app.has-project", { timeout: 60_000 });
      await sleep(1500);
    };
    const calm = async () => { for (let i = 0; i < 4; i += 1) { await page.keyboard.press("Escape"); await sleep(50); } };
    const job = (name = "Sample School") => page.evaluate((name) => {
      const all = globalThis.__plotSiteJobs();
      const one = all[Object.keys(all).find((key) => key.includes(name)) ?? Object.keys(all)[0]];
      return JSON.parse(JSON.stringify(one.document ?? one));
    }, name);
    /** Opens a file through Home's New / Import, and says whether a document came of it, or the words Plot refused it with. */
    const bring = async (file, pageNumber) => {
      await home();
      await page.getByRole("button", { name: "New / Import" }).first().click();
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByText("Choose a file").click()]);
      await chooser.setFiles(file);
      const go = page.locator("[role=dialog]").last().getByRole("button", { name: /^(Create|Import)/ }).last();
      const said = () => page.evaluate(() => [...globalThis.__evalToasts, ...[...document.querySelectorAll("[role=alert],[role=status],.toast,.field-error")].filter((e) => e.getClientRects().length).map((e) => e.innerText.trim())].filter(Boolean).join(" "));
      const refused = page.waitForFunction(() => globalThis.__evalToasts.some((words) => !/^Reading /.test(words)), null, { timeout: 40_000 }).then(() => false, () => false);
      if (!(await Promise.race([go.waitFor({ timeout: 40_000 }).then(() => true, () => false), refused]))) return { opened: false, said: await said() };
      await go.click();
      const opened = await page.waitForSelector(".app.has-project", { timeout: 20_000 }).then(() => true, () => false);
      if (opened && pageNumber) {
        await page.locator(`.page-card[data-page="${pageNumber}"]`).click({ timeout: 20_000 });
        await sleep(400);
        const place = page.locator("[role=dialog]").last().getByRole("button", { name: /^(Place|Import|OK|Use)/ });
        if (await place.count()) await place.last().click();
      }
      await sleep(2500);
      return { opened, said: await said() };
    };
    const save = async (label) => {
      await page.locator('[data-head-menu="share"]').click();
      const got = page.waitForEvent("download", { timeout: 90_000 });
      got.catch(() => {});
      await page.locator("#head-menu-share .menu-item:not([data-head-item=issue])", { hasText: label }).first().click();
      const go = page.locator("[role=dialog]:visible button", { hasText: /^(Export|Download|Save file)/ });
      if (await go.last().waitFor({ timeout: 1500 }).then(() => true, () => false)) await go.last().click();
      return got;
    };
    return { page, context, errors, home, open, calm, job, bring, save, shut: () => context.close() };
  };
  return { window, url: site.url, start, shut: async () => { await browser.close(); site.close?.(); } };
}

/** A share of things that are right, with the first few that are not. */
export const share = (all, wrong) => ({ score: all ? Math.max(0, 1 - wrong.length / all) : 0, note: `${all - wrong.length} of ${all}${wrong.length ? `; ${wrong.slice(0, Number(process.env.SHOW ?? 6)).join(" | ")}` : ""}` });

/** Full marks at the target or under, none at four times the target. */
export const within = (ms, target) => ({ score: Math.max(0, Math.min(1, 1 - (ms - target) / (3 * target))), note: `${Math.round(ms)} ms, target ${target} ms` });

/** Every panel of the left rail, by its name. */
export const PANELS = ["Pages", "Search text", "Layers", "Blocks", "Schedules", "Typicals", "Closets", "Links", "Keynotes", "Annotations"];
const SHARED = ["Blocks and Typicals", "Closets and Links", "Keynotes and Annotations"];
/** The rail button that opens a panel: some panels share one, each with a tab in the open panel (src/shell/pane-families.ts). */
export const railButton = (page, name) => page.locator(`.icon-rail .rail-btn[aria-label="${SHARED.find((one) => one.split(" and ").includes(name)) ?? name}"]`);
/** Opens a panel as a person does. A panel that is gone is an error, never one check fewer. */
export async function openPanel(page, name) {
  const button = railButton(page, name);
  if (await button.getAttribute("aria-pressed", { timeout: 5000 }) !== "true") await button.click();
  const tab = page.locator(".left-panel [data-pane-tab], .left-panel .stencil-tab").filter({ hasText: new RegExp(`^${name}$`) });
  if (SHARED.some((one) => one.split(" and ").includes(name)) && await tab.first().getAttribute("aria-pressed", { timeout: 5000 }) !== "true") await tab.first().click();
}
