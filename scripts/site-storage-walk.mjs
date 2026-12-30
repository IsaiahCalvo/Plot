// The test site keeps a fresh job with a placed plan PDF, and its backups, in
// IndexedDB, asks for persistent storage, takes over jobs an older site left in
// localStorage, and says so on the page when a save cannot be written.
//   npm run site:build && (cd dist-site && python3 -m http.server 8811) &
//   node scripts/site-storage-walk.mjs http://localhost:8811/
import { chromium } from "playwright";

const [base = "http://localhost:8811/"] = process.argv.slice(2);
const PLAN = "references/schneider/Rockefeller Center Hotel/Supplemental Schneider Sheets/RCH - Security Floor 1 Plan - 1 page.pdf";
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const failed = [];
const check = (name, ok, detail = "") => {
  if (!ok) failed.push(name);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
};
const local = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k).length])));
const kept = () =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const req = indexedDB.open("plot-site");
        req.onsuccess = () => {
          const out = {};
          const tx = req.result.transaction("keeps", "readonly");
          const cursor = tx.objectStore("keeps").openCursor();
          cursor.onsuccess = () => {
            const at = cursor.result;
            if (!at) return resolve(out);
            out[at.key] = String(at.value).length;
            at.continue();
          };
        };
        req.onerror = () => resolve({});
      }),
  );
const settle = async () => {
  // Saves go down when the browser is idle, within 2 s.
  await wait(2600);
};
const ready = async () => {
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await wait(1500);
};

await page.goto(`${base}index.html?reset`);
await ready();
await page.click("[data-rail-file]");
await wait(300);
await page.click("[data-empty-create]");
await wait(500);
await page.fill("#job-folder", "Storage Walk");
await page.fill("#project-name", "Storage Walk");
await page.click("#create");
await wait(3000);
await page.locator("[data-underlay-file]").first().setInputFiles(PLAN);
await wait(4000);
await page.keyboard.press("Escape");
await wait(500);
// A second save makes a backup of the first.
await page.click('.icon-rail [data-left-panel="stencil"]');
await wait(400);
const vp = await page.locator("[data-viewport]").first().boundingBox();
await page.locator('[data-block-id="block-vk-cd43"] >> visible=true').first().click();
await page.mouse.click(vp.x + vp.width * 0.5, vp.y + vp.height * 0.5);
await wait(800);
await page.keyboard.press("Escape");
await settle();
const ls = await local();
const db = await kept();
check("the jobs are not in localStorage", !("plot.site.plots.v1" in ls), JSON.stringify(ls));
check("the backups are not in localStorage", !("plot.site.backups.v1" in ls));
check("the jobs are in IndexedDB", (db["plot.site.plots.v1"] ?? 0) > 1_000_000, JSON.stringify(db));
check("the backups are in IndexedDB", (db["plot.site.backups.v1"] ?? 0) > 1_000_000);
check("the site asked to keep its storage", await page.evaluate(() => typeof navigator.storage?.persisted === "function"));

await page.reload();
await ready();
const job = await page.evaluate(() => Object.values(globalThis.__plotSiteJobs?.() ?? {}).find((doc) => doc.project?.name === "Storage Walk"));
check("after a reload the job is still there", Boolean(job));
check("with its placed plan and camera", Boolean(job && job.devices?.length === 1 && JSON.stringify(job).length > 1_000_000), job ? `${job.devices?.length} devices` : "");

// A save the browser has no room for says so, and the banner goes once a save is written.
await page.evaluate(() => {
  globalThis.__realPut = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function () {
    throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
  };
});
await page.click('.icon-rail [data-left-panel="stencil"]');
await wait(400);
await page.locator('[data-block-id="block-vk-cd43"] >> visible=true').first().click();
await page.mouse.click(vp.x + vp.width * 0.6, vp.y + vp.height * 0.5);
await wait(800);
await page.keyboard.press("Escape");
await settle();
const banner = page.locator("[data-save-trouble]");
check("a save with no room left shows a plain banner", (await banner.count()) === 1, (await banner.textContent().catch(() => ""))?.slice(0, 90));
const word = () => page.locator("[data-save-state]").first().textContent();
check("the title says Not saved", (await word())?.includes("Not saved"), await word());
await page.screenshot({ path: `${process.env.SHOTS ?? "/tmp"}/storage-full-banner.png` });
// The next save while there is still no room fails out loud, through the app's own Not saved banner and retries.
await page.keyboard.press("Control+z");
await wait(1500);
const appBanner = await page.evaluate(() => document.body.innerText.match(/Not saved\. This browser has no room left[^\n]*/)?.[0] ?? "");
check("the next save says Not saved, with the reason, and retries", appBanner.includes("tries again"), appBanner.slice(0, 120));
await page.screenshot({ path: `${process.env.SHOTS ?? "/tmp"}/storage-full-retry.png` });
await page.evaluate(() => {
  IDBObjectStore.prototype.put = globalThis.__realPut;
});
await page.getByRole("button", { name: "Retry now" }).first().click().catch(() => {});
await wait(1500);
await settle();
check("once there is room the retry saves", (await word())?.includes("Saved"), await word());
check("and every banner about it goes", (await banner.count()) === 0 && !(await page.evaluate(() => /no room left/.test(document.body.innerText))));

// An older site's jobs in localStorage are taken over and their room given back.
await page.evaluate(async () => {
  const seed = await (await fetch("seed/sample-school.json")).json();
  seed.project.name = "From Before";
  localStorage.setItem("plot.site.plots.v1", JSON.stringify({ "From Before/From Before.plt": seed }));
  // The job this tab had open is not in that older store.
  localStorage.removeItem("plot.site.last-open.v1");
  sessionStorage.clear();
});
await page.reload();
await ready();
await settle();
check("an older site's job opens", await page.evaluate(() => Boolean(globalThis.__plotSiteJobs?.()["From Before/From Before.plt"])));
check("and leaves localStorage", !("plot.site.plots.v1" in (await local())));
check("and is in IndexedDB", ((await kept())["plot.site.plots.v1"] ?? 0) > 0);

console.log("errors", errors);
await browser.close();
if (failed.length) {
  console.log(`${failed.length} failed`);
  process.exit(1);
}
