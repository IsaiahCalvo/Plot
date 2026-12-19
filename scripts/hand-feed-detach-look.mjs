// Leftovers of BUILD-PLAN slices 13 and 18, on the built site (npm run site:build, serve dist-site), the Sample School.
// A wall layout he draws himself feeds G01 and the riser: draw a rack and an access panel, pick "This is
// the wall for: MDF" on the page card, see ACP-1 on G01 and RACK-1 in MDF's box on C01, untie, Undo,
// reload. Then Detach on a wall page, the Enclosure Schedule, a schedule page and a detail page, and
// Compare on a locked G01 (clouds, and what is gone struck through in red). Tries to break it on the way.
//   node scripts/hand-feed-detach-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/hand-feed-detach-look.mjs <base url> <shots dir> [width height]");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${w}-feed-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const toast = () => page.locator(".toast").first().textContent().then((t) => t?.trim() ?? "").catch(() => "");
const school = async () => (await jobs(page))[SCHOOL];
const sheetIn = async (id) => (await school())?.sections.flatMap((s) => s.sheets).find((s) => s.id === id);
const deskText = () => page.evaluate(() => document.querySelector("[data-viewport-world]")?.textContent?.replace(/\s+/g, " ") ?? "");
const open = (id) => openSheetTab(page, id);
const card = () => page.evaluate(() => document.querySelector("[data-page-card]")?.textContent?.replace(/\s+/g, " ").trim() ?? "");

async function tile(part) {
  await page.locator(`[data-gear-stencil] .gear-tile[data-gear-part='${JSON.stringify({ id: part })}']`).first().click();
  await wait(500);
}

async function addHandWall() {
  await page.locator("[data-add-sheet-menu]:visible").first().click();
  await page.waitForSelector("[data-add-sheet-card]");
  await page.selectOption("[data-add-kind]", "handWall");
  await page.fill("[data-add-name]", "Owner Rack, MDF");
  await page.locator("[data-add-sheet-card] button[type=submit]").click();
  await wait(1200);
  return page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
}

async function pickCloset(label) {
  const select = page.locator("[data-pc-hand-closet]").first();
  const value = await select.evaluate((el, want) => [...el.options].find((o) => o.textContent.trim().startsWith(want))?.value ?? null, label);
  await select.selectOption(value ?? "");
  await wait(900);
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  const g = await addHandWall();
  check(/^G\d+$/.test(g), `the hand wall layout opens in G (${g})`);
  for (const part of ["PLY", "RACK12", "UPS", "SW48", "AC42"]) await tile(part);
  const layout = (await sheetIn(g))?.handLayout;
  check(layout?.boxes.some((b) => b.tag === "ACP-1"), "an access panel ACP-1 is on the wall");
  check(/This is the wall for/.test(await card()) && /No closet/.test(await page.locator("[data-pc-hand-closet]").first().textContent()), "the page card asks which closet this wall is for");
  check(/G01 lists its enclosures under this page/.test(await card()), "untied, the card says G01 lists it under this page");
  await shot("untied-card");
  await open("G1");
  check((await deskText()).includes("ACP-1"), "G01 lists ACP-1 while it is tied to no closet");
  await open("C1");
  check(!(await deskText()).includes("RACK-1"), "the riser leaves an untied layout out");
  await open(g);
  await pickCloset("MDF");
  check(/riser list this gear under MDF/.test(await toast()), `the toast says what changed (${await toast()})`);
  check(/G01 lists its enclosures under MDF/.test(await card()), "the card says where it shows now");
  await shot("tied-card");
  await open("G1");
  check((await deskText()).includes("ACP-1"), "G01 lists ACP-1 under MDF");
  await shot("g01-with-hand-row");
  await open("C1");
  const riser = await deskText();
  check(riser.includes("RACK-1") && riser.includes("ACP-1"), "MDF's box on the riser lists RACK-1 and shows ACP-1 as a panel");
  await shot("riser-with-hand-gear");
  await open(g);
  await pickCloset("No closet");
  await open("C1");
  check(!(await deskText()).includes("RACK-1"), "untied again, the riser drops it");
  await page.keyboard.press("Control+z");
  await wait(900);
  check((await deskText()).includes("RACK-1"), "Ctrl+Z ties it back");
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  check((await sheetIn(g))?.handLayout?.closet === "closet-mdf", "the tie survives a reload");
  const { default: walk } = await import("./hand-feed-detach-walk.mjs");
  await walk({ page, g, check, shot, wait, toast, sheetIn, deskText, open, card, pickCloset, tile });
} catch (error) {
  console.log("FAIL", error.message);
  failures += 1;
  await shot("error").catch(() => {});
}
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
