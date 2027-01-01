// Control sweep 7, round 9: today's new controls (2026-10-14). The checks in
// control-sweep-r9-checks.mjs, the Libraries tab's placing bar, and the
// Projects page's damaged-job banner. The site keeps jobs in the browser, so a
// file can't be damaged there: the check answers the open of one made-up job
// ("Broken") as the local server answers a damaged file, and its backup as the
// server restores one. Everything on screen is Plot's own.
import { said, wait } from "./control-sweep-r4-kit.mjs";
import { shapeDiff, shapesNow } from "./control-sweep-r5-kit.mjs";
import { viewportCenter } from "./control-sweep-draw.mjs";
import { R9_CHECKS } from "./control-sweep-r9-checks.mjs";

const visible = (page, selector) => page.locator(`${selector}:visible`).first();

const openLibraries = async (page) => {
  // A second press on the panel's icon folds it: only press when it is shut.
  if (!(await page.locator("[data-stencil-tab]:visible").count())) {
    await page.click('.icon-rail [data-left-panel="stencil"]');
    await wait(page, 400);
  }
  await page.click('[data-stencil-tab="libraries"]');
  await wait(page, 500);
};
const armFirstCard = async (page) => {
  await openLibraries(page);
  await page.locator(".lib-card").first().click();
  await wait(page, 500);
};
const bar = (page) => page.locator("[data-place-stack]:visible").count();

const libraryPlacing = {
  control: "Libraries: the placing bar's Loop, Once and Done",
  expected: "a card arms the bar; Loop places on every click, Once places one and stops, Done stops",
  run: async (page) => {
    const before = await shapesNow(page);
    await armFirstCard(page);
    const armed = await bar(page);
    const c = await viewportCenter(page);
    await visible(page, '[data-place-repeat="loop"]').click();
    await page.mouse.click(c.x - 120, c.y - 60);
    await wait(page, 500);
    await page.mouse.click(c.x + 120, c.y - 60);
    await wait(page, 500);
    const loopStays = await bar(page);
    await visible(page, '[data-place-repeat="once"]').click();
    await page.mouse.click(c.x, c.y + 80);
    await wait(page, 600);
    const onceGone = !(await bar(page));
    await armFirstCard(page);
    await visible(page, "[data-place-done]").click();
    await wait(page, 400);
    const doneGone = !(await bar(page));
    const { made } = shapeDiff(before, await shapesNow(page));
    const ok = armed && loopStays && onceGone && doneGone && made.length === 3;
    return said(ok, `armed: ${Boolean(armed)}; Loop kept the bar: ${Boolean(loopStays)}; Once stopped: ${onceGone}; Done stopped: ${doneGone}; placed ${made.length}`);
  },
};

/** In the page, before the app: the made-up damaged job, its open, and its backup. */
function fakeDamaged() {
  const PATH = "Broken/Broken.plt";
  const BACKUP = { file: "Broken 2026-10-14 0900.plt", savedAt: "2026-10-14T09:00:00.000Z" };
  const WHY = "Broken.plt is damaged: the file ends before the job does.";
  let inner = window.fetch;
  let healed = false;
  // The backup he opens: the Sample School, under the damaged job's name.
  let school = "";
  const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const wrapped = async (input, init) => {
    const url = (typeof input === "string" ? input : input.url ?? String(input)).replace(/^https?:\/\/[^/]+/, "");
    // Save calls send a Blob; read it without using it up.
    const raw = init?.body instanceof Blob ? await init.body.text() : init?.body;
    let body = {};
    try {
      body = raw ? JSON.parse(String(raw)) : {};
    } catch {
      body = {};
    }
    if (url === "/api/plots" && (init?.method ?? "GET") === "GET") {
      const list = await (await inner(input, init)).json();
      school = list.plots.find((p) => /School/.test(p.path))?.path ?? school;
      return reply(200, { plots: [...list.plots, { name: "Broken.plt", path: PATH, jobFolder: "Broken", damage: WHY }] });
    }
    if (url === "/api/plots/open" && body.path === PATH) {
      if (!healed) return reply(422, { error: WHY, code: "damaged", fileName: "Broken.plt", backup: BACKUP, detail: null });
      const res = await inner("/api/plots/open", { method: "POST", body: JSON.stringify({ path: school }) });
      const opened = await res.json();
      return reply(200, { ...opened, path: PATH });
    }
    if (url === "/api/plots/restore-backup" && body.path === PATH && body.backup === BACKUP.file) {
      healed = true;
      window.__sweepRestored = true;
      return reply(200, { ok: true });
    }
    return inner(input, init);
  };
  Object.defineProperty(window, "fetch", { configurable: true, get: () => wrapped, set: (next) => (inner = next) });
  // This tab opens a job that is gone, so the Projects page shows, as it does when nothing opens.
  if (!sessionStorage.getItem("sweep9.started")) {
    sessionStorage.setItem("sweep9.started", "1");
    sessionStorage.setItem("plot.session.v1", JSON.stringify({ jobFolder: "Gone", openPath: "Gone/Gone.plt" }));
  }
}

const damagedBanner = {
  control: "Projects page: a damaged job's banner",
  expected: "pressing a damaged job shows the banner under the Projects bar, not over its head; Close hides it; Open the latest backup opens the job",
  run: async (page) => {
    const base = page.url().replace(/\/index\.html.*$/, "");
    await page.addInitScript(fakeDamaged);
    await page.goto(`${base}/index.html`);
    await page.waitForSelector("[data-open-path='Broken/Broken.plt']", { timeout: 30000 });
    await wait(page, 600);
    const row = page.locator("[data-open-path='Broken/Broken.plt']").first();
    const badge = await row.locator(".ip-badge.is-error").count();
    await row.click();
    await wait(page, 900);
    const banner = page.locator("[data-save-banner]:visible");
    const shown = await banner.count();
    const room = await page.evaluate(() => {
      const b = document.querySelector("[data-save-banner]")?.getBoundingClientRect();
      const h = document.querySelector(".landing-title")?.getBoundingClientRect();
      return b && h ? Math.round(h.top - b.bottom) : null;
    });
    await banner.locator("button", { hasText: "Close" }).click();
    await wait(page, 400);
    const closed = !(await banner.count());
    await row.click();
    await wait(page, 900);
    await banner.locator("button", { hasText: /^Open the latest backup/ }).click();
    await page.waitForSelector("[data-desk='sheet']", { timeout: 30000 }).catch(() => {});
    await wait(page, 800);
    const opened = await page.locator("[data-desk='sheet']").count();
    const gone = !(await banner.count());
    const why = await page.evaluate(() => `restored: ${Boolean(window.__sweepRestored)}; desk: ${document.querySelector("[data-desk]")?.dataset.desk}; says: ${[...document.querySelectorAll(".toast, .landing-note, [data-save-banner]:not([hidden])")].map((n) => n.textContent.trim()).join(" | ").slice(0, 160)}`);
    const ok = badge && shown && room !== null && room >= 0 && closed && opened && gone;
    return said(ok, `badge: ${Boolean(badge)}; banner: ${Boolean(shown)}, ${room}px above the Projects head; Close hid it: ${closed}; the backup opened the job: ${Boolean(opened)}, banner gone: ${gone}${opened ? "" : `; ${why}`}`);
  },
};

export const ROUND9_SURFACES = [
  { name: "Today's new controls, used", where: "desk", round: 9, checks: [...R9_CHECKS, libraryPlacing, damagedBanner] },
  { name: "Stencil's Libraries tab", where: "left panel", root: "[data-left-panel-host]", round: 9, setup: openLibraries },
  { name: "The Libraries placing bar", where: "bottom dock", root: "[data-place-stack]", round: 9, deskShows: false, setup: armFirstCard },
];
