// UI audit 12 look (docs/ui/audit-ui/ROUND-12.md), on the built site (npm run site:build, serve dist-site):
// the paper Notes frame's chip, D01 filled before it breaks, "No scale" on D01 after a plan, and the
// page card's words whole at 1440.
//   node scripts/audit-ui-12-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openSheetTab } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: Number(w) < 1000 ? 1 : 2 })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const shot = (name, opts = {}) => page.screenshot({ path: path.join(outDir, `${name}.png`), ...opts });
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  check((await sideways()) <= 0, `no sideways page scroll at ${w} (${await sideways()} px)`);
  if (Number(w) < 1000) {
    await shot("d-phone-390");
    throw new Error("phone");
  }
  // Left 2: the paper's note shows the chip while you type, the printed words after.
  await openSheetTab(page, "B1");
  await wait(800);
  const field = page.locator("[data-note-text]").first();
  await field.click();
  await page.keyboard.type(" See {");
  await wait(300);
  await page.keyboard.type("ris");
  await wait(300);
  await page.keyboard.press("Enter");
  await wait(600);
  const typing = await page.evaluate(() => {
    const f = document.querySelector("[data-note-text]");
    return { value: f.value, chips: [...f.closest(".nl-field").querySelectorAll(".nl-chip")].map((n) => n.getAttribute("data-chip")) };
  });
  check(typing.value.includes("{sheet:riser}") && typing.chips.includes("Riser · C01"), `paper note: the token reads as the chip "Riser · C01" (${typing.chips.join(", ")})`);
  const frame = await page.locator("[data-notes-frame]").first().boundingBox();
  await shot("d01-paper-note-chip", { clip: { x: frame.x - 8, y: frame.y - 8, width: Math.min(620, frame.width + 16), height: Math.min(260, frame.height + 16) } });
  await page.mouse.click(700, Number(h) - 40);
  await wait(500);
  const after = await page.evaluate(() => document.querySelector("[data-note-text]").closest(".nl-field").className);
  check(!/has-chips/.test(after), "paper note: after you leave it, it shows the printed words, no chip");
  await page.keyboard.press("Control+z");
  await wait(400);
  // Left 3 and 6: D01 fills its page; the strip says No scale after a plan; the card's words are whole.
  await openSheetTab(page, "D1");
  await wait(1200);
  const d01 = await page.evaluate(() => {
    const scale = document.querySelector("[data-scale-word]")?.textContent ?? "";
    const cut = [...document.querySelectorAll(".made-card .pp-static, .made-card .pc-words")].filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent.trim());
    const tags = [...new Set([...document.querySelectorAll("[data-paper] text")].map((n) => n.textContent).filter((t) => /^[A-Z]{1,4}-\d-\d\d$/.test(t)))];
    return { scale, cut, rows: tags.length };
  });
  check(d01.scale === "No scale", `D01: the strip says "No scale" after B01 ("${d01.scale}")`);
  check(d01.cut.length === 0, `D01: the page card's words are whole (${d01.cut.join(" | ")})`);
  check(d01.rows >= 26, `D01: the page holds ${d01.rows} rows before D02`);
  await shot("d02-d01-filled");
} catch (error) {
  if (error.message !== "phone") {
    console.log("FAIL", error.message);
    failures += 1;
  }
}
check(errors.length === 0, `no console errors (${errors.join(" | ")})`);
await browser.close();
process.exit(failures ? 1 : 0);
