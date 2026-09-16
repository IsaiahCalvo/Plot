import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const OUT = "C:/Users/icalvo/Projects/Plot/docs/ui/design-v2";
const URL = "http://127.0.0.1:8931/desk-v2.html";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

for (const [name, viewport] of [
  ["mock-desktop", { width: 1440, height: 900 }],
  ["mock-phone", { width: 390, height: 844 }],
  ["mock-1024", { width: 1024, height: 768 }],
  ["mock-768", { width: 768, height: 900 }],
]) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(URL, { waitUntil: "load" });
  await page.mouse.move(viewport.width / 2, viewport.height / 2);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${name}.png` });

  const m = await page.evaluate(() => {
    const r = (s) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const desk = document.getElementById("desk");
    const sheet = document.getElementById("fit").getBoundingClientRect();
    const overlaps = [...document.querySelectorAll("body *")].filter((el) => {
      const p = getComputedStyle(el).position;
      if (p !== "fixed" && p !== "absolute") return false;
      if (el.closest("#stack") || el.id === "stack" || el.id === "desk") return false;
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return false;
      return b.left < sheet.right && b.right > sheet.left && b.top < sheet.bottom && b.bottom > sheet.top;
    }).map((el) => el.className || el.tagName);
    return {
      titlebar: r(".titlebar"), toolbar: r(".toolbar"), railLeft: r(".rail-left"),
      railRight: r(".rail-right"), status: r(".status"), deskBox: r(".desk"),
      sheet: { w: Math.round(sheet.width), h: Math.round(sheet.height) },
      deskScroll: { cw: desk.clientWidth, ch: desk.clientHeight, sw: desk.scrollWidth, sh: desk.scrollHeight },
      pageScroll: { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth },
      filledAccent: [...document.querySelectorAll("body *")]
        .filter((el) => getComputedStyle(el).backgroundColor === "rgb(31, 108, 168)").length,
      thumbV: r("#thumbV"), thumbH: r("#thumbH"),
      handles: document.querySelectorAll(".h").length,
      paperOverlaps: overlaps,
    };
  });
  console.log(name, JSON.stringify({ ...m, errors }, null, 1));
  await page.close();
}

await browser.close();
