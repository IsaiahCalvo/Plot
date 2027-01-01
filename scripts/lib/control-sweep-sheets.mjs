// Control sweep 2: the right panel on every Sheet of the Sample School, the
// new kinds of Sheet (your own table, hand wall and panel layouts, a system
// diagram, the riser kinds), a locked Sheet, and every schedule's card at the
// bottom of the desk with its grid's first row. Each prints, so a change to
// the job is issued and compared (`pdf`).

const RIGHT = ".region-right-rail";
const SHEETS = ["A1", "A2", "A3", "B1", "B2", "C1", "D1", "D2", "G1", "G2", "G3", "G4", "G5", "G6", "H1", "H2", "I1", "K1", "L1", "N1", "O1", "O2", "T1"];

/** What sweep 1 already pressed on every Sheet: the Project settings (now in their window), Tool sets (now on the dock), the bottom bar. */
export const COMMON_SKIP = ["data-pp-edit=project-", "data-pp-symbol-set", "data-pp-black-symbols", "data-pp-paper", "data-toolset", "data-history", "data-snap", "data-flyout=", "data-pp-fold=project", "data-pp-fold=toolsets", "data-toast-close"];

export const openSheet = async (page, id) => {
  await page.locator(`[data-open-sheet="${id}"]:visible`).first().click();
  await page.waitForTimeout(900);
};

/** Add a Sheet from the tab card's + menu, the way he does. */
export const addSheet = async (page, kind) => {
  await page.locator("[data-add-sheet-menu]:visible").first().click();
  await page.waitForTimeout(300);
  await page.selectOption("[data-add-kind]", kind);
  await page.locator("[data-add-sheet-card] button[type=submit]").click();
  await page.waitForTimeout(1400);
  await page.locator("[data-toast-close]:visible").first().click({ timeout: 500 }).catch(() => {});
};

const panel = (name, setup, extra = {}) => ({ name, where: "right panel", root: RIGHT, round: 2, pdf: true, skip: COMMON_SKIP, setup, ...extra });

const NEW_KINDS = [
  ["table", "your own table"],
  ["handWall", "a wall layout you draw"],
  ["handPanel", "a panel layout you draw"],
  ["diagram", "a system diagram"],
  ["lens", "a LENS riser"],
  ["paging", "a paging riser"],
  ["clock", "a clock riser"],
];

export const SHEET_SURFACES = [
  ...SHEETS.map((id) => panel(`Right panel on ${id}`, (page) => openSheet(page, id))),
  ...NEW_KINDS.map(([kind, words]) => panel(`Right panel on ${words}`, (page) => addSheet(page, kind))),
  // Lock first: Update, Compare and Detach show on a locked Sheet.
  panel("Right panel on a locked G02", async (page) => {
    await openSheet(page, "G2");
    await page.locator("[data-pc-lock]:visible").first().click();
    await page.waitForTimeout(600);
  }),
  panel("Right panel on a locked C01", async (page) => {
    await openSheet(page, "C1");
    await page.locator("[data-pc-lock]:visible").first().click();
    await page.waitForTimeout(600);
  }),
  // A locked page whose sources changed since: Update and Compare show.
  panel("Right panel on a locked C01 that is out of date", async (page) => {
    await openSheet(page, "C1");
    await page.locator("[data-pc-lock]:visible").first().click();
    await page.waitForTimeout(600);
    // The right rail redesign put the riser's Main closet behind the rail's More (sweep 6).
    if (!(await page.locator("[data-pc-main]:visible").count())) await page.locator('[data-rail-more="page"]:visible').first().click();
    await page.selectOption("[data-pc-main]:visible", { index: 1 });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(800);
  }),
];

const SCHEDULES = ["camera", "door", "patching", "access", "cable", "av", "bom", "lens", "zones", "amps", "stations", "clocks", "intrusion", "enclosure", "board", "termination", "cableTypes"];

export const openSchedule = async (page, kind) => {
  await page.click('[data-left-panel="schedules"]');
  await page.waitForTimeout(400);
  await page.click(`[data-open-schedule="${kind}"]`);
  await page.waitForTimeout(1200);
};

// The grid's first row, its first eight cells: each is typed into, as he would.
const FIRST_ROW = ".schedule-card .jss_worksheet tbody tr:first-child td[data-x]:nth-child(-n+9)";
const card = (name, setup) => ({ name, where: "schedule card", root: ".schedule-card", round: 2, pdf: true, extra: FIRST_ROW, skip: ["jss_textarea", "sc-grid-sink"], setup });

export const SCHEDULE_SURFACES = [
  ...SCHEDULES.map((kind) => card(`Schedule card: ${kind}`, (page) => openSchedule(page, kind))),
  card("Schedule card: your own table", async (page) => {
    await addSheet(page, "table");
  }),
];
