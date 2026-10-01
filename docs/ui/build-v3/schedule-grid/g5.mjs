import { openJob, openSchedule, shot, log, wait, cell, plotState } from "./lib.mjs";

// Door Schedule keys and Type pick; rename a camera and look at the plan.
{
  const { browser, page, errors } = await openJob();
  await openSchedule(page, "door");
  await cell(page, 3, 0).click();
  await page.keyboard.type("Main entry");
  await page.keyboard.press("Tab");
  await wait(page, 500);
  const sel = await page.evaluate(() => document.querySelector("[data-schedule-grid] td.highlight-selected")?.dataset.x);
  log("door: type + Tab", { sel, d: await cell(page, 3, 0).textContent() });
  await cell(page, 1, 1).dblclick();
  await wait(page, 400);
  await shot(page, "g5-door-type-pick");
  await page.keyboard.press("Escape");
  await wait(page, 200);
  await openSchedule(page, "camera");
  await cell(page, 0, 8).click();
  await page.keyboard.type("C-LOBBY");
  await page.keyboard.press("Enter");
  await wait(page, 800);
  await page.click("[data-close-schedule]");
  await wait(page, 500);
  const label = await page.evaluate(() => {
    const hit = [...document.querySelectorAll("[data-viewport] *")].find((e) => e.children.length === 0 && e.textContent?.trim() === "C-LOBBY");
    const r = hit?.getBoundingClientRect();
    return r ? { x: Math.round(r.x), y: Math.round(r.y) } : null;
  });
  log("plan label C-LOBBY", label);
  if (label) {
    await page.screenshot({ path: "docs/ui/build-v3/schedule-grid/g5-plan-renamed.png", clip: { x: Math.max(0, label.x - 160), y: Math.max(0, label.y - 90), width: 320, height: 180 } });
  }
  log("errors", errors);
  await browser.close();
}

// Phone: readable and scrollable.
{
  const { browser, page, errors } = await openJob({ w: 390, h: 844, touch: true });
  const open = async (kind) => {
    const card = await page.$(`[data-open-schedule="${kind}"]`);
    if (!card || !(await card.isVisible())) {
      await page.evaluate(() => document.querySelector('[data-toggle-chrome="schedules"], [aria-label="Schedules"]')?.click());
      await wait(page, 400);
    }
    await page.evaluate((kind) => document.querySelector(`[data-open-schedule="${kind}"]`)?.click(), kind);
    await page.waitForSelector(`[data-schedule-grid="${kind}"]`);
    await wait(page, 400);
  };
  await open("patching");
  await shot(page, "g5-phone-patching");
  const wrap = await page.evaluate(() => {
    const w = document.querySelector("[data-schedule-grid-wrap]");
    const before = w.scrollLeft;
    w.scrollLeft = 400;
    w.scrollTop = 200;
    return { sw: w.scrollWidth, cw: w.clientWidth, sh: w.scrollHeight, ch: w.clientHeight, before, after: w.scrollLeft, top: w.scrollTop, page: document.documentElement.scrollWidth };
  });
  log("phone scroll", wrap);
  await wait(page, 200);
  await shot(page, "g5-phone-scrolled");
  await cell(page, 1, 0).tap();
  await wait(page, 300);
  log("phone tap focus", { st: await plotState(page), a: await page.evaluate(() => document.activeElement?.className) });
  await open("camera");
  await shot(page, "g5-phone-camera");
  log("errors", errors);
  await browser.close();
}
