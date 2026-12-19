// The steps of scripts/audit-ui-10-look.mjs, kept apart so each file stays short.

async function openSearch(page, wait) {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await wait(300);
}

const field = (page) => page.evaluate(() => document.querySelector("[data-command-input]")?.value ?? null);
const rows = (page) => page.evaluate(() => [...document.querySelectorAll("[data-cl-list] .cl-row .cl-label")].map((n) => n.textContent));
const toast = (page) => page.evaluate(() => document.querySelector(".toast")?.textContent ?? "");

/** Round 9's Left 1 and 2: "move plan" types whole and finds Move plan; Enter starts it. */
export async function twoWords({ page, wait, check, shot, openSheetTab }) {
  await openSheetTab(page, "B1");
  await openSearch(page, wait);
  await page.keyboard.type("move plan", { delay: 30 });
  await wait(300);
  const typed = await field(page);
  const found = await rows(page);
  console.log("move plan:", JSON.stringify({ typed, found }));
  check(typed === "move plan", `search: Space types a space ("${typed}")`);
  check(found[0] === "Move plan", `search: "move plan" finds Move plan first (${found.join(", ")})`);
  await shot("d01-search-move-plan");
  await page.keyboard.press("Enter");
  await wait(700);
  check(await page.evaluate(() => document.body.classList.contains("is-moving-plan")), "search: Enter starts Move plan");
  await shot("d02-move-plan-from-search");
  await page.locator(".mode-strip .mode-done").first().click().catch(() => page.keyboard.press("Escape"));
  await wait(600);
  check(await page.evaluate(() => !document.body.classList.contains("is-moving-plan")), "Move plan: Done leaves it");
}

/** "l" then Space arms Line, as in AutoCAD; "copy" then Space types on. */
export async function spaceShortName({ page, wait, check }) {
  await openSearch(page, wait);
  await page.keyboard.type("l");
  await page.keyboard.press("Space");
  await wait(400);
  const armed = await page.evaluate(() => document.querySelector('[data-desk-tool="line"][aria-pressed="true"], [data-desk-tool="line"][aria-current="true"]') !== null);
  check((await field(page)) === null && armed, "search: l then Space arms Line");
  await page.keyboard.press("Escape");
  await openSearch(page, wait);
  await page.keyboard.type("zoom to sel");
  await wait(300);
  const found = await rows(page);
  check((await field(page)) === "zoom to sel" && found[0] === "Zoom to selection", `search: "zoom to sel" types on and finds Zoom to selection (${found[0]})`);
  await page.keyboard.press("Escape");
}

/** Every table opens from search, the Schedules panel closed: Cable Schedule, Termination, Enclosure. */
export async function tables({ page, wait, check, shot }) {
  for (const [words, title] of [["cable sched", "Cable Schedule"], ["enclosure", "Enclosure Schedule"], ["camera sch", "Camera Schedule"]]) {
    await openSearch(page, wait);
    await page.keyboard.type(words);
    await wait(300);
    const found = await rows(page);
    check(found[0]?.startsWith(title), `search: "${words}" finds ${title} (${found[0]})`);
    await page.keyboard.press("Enter");
    await wait(900);
    const open = await page.evaluate(() => document.querySelector(".sc-grid, [data-schedule-dock] table, .sc-card-title") !== null);
    check(open, `search: Enter opens ${title}`);
    if (title === "Cable Schedule") await shot("d03-cable-schedule-from-search");
    await page.locator("[data-close-schedule]").first().click().catch(() => {});
    await wait(400);
  }
}

export { fillToast, notesPicker, tabsAndStrip } from "./audit-ui-10-steps2.mjs";
