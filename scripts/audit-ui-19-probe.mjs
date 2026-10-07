// UI audit 19: measures the desk chrome against Rayon's density (docs/ui/rayon-parity-audit.md):
// 12 px UI type, 14 px titles, 28 px controls. Lists every visible chrome text size and
// every button that is not 28 px tall, outside the paper.
//   node scripts/audit-ui-19-probe.mjs <base url> [width height] [sheet tab id]
import { chromium } from "playwright";

const [base, w = "1440", h = "900", sheet] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
await page.goto(`${base}/?plot=School/School.plt`, { timeout: 180000 });
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await page.waitForTimeout(2500);
if (sheet) {
  await page.click(`[data-sheet-tab="${sheet}"]`);
  await page.waitForTimeout(900);
}
const found = await page.evaluate(() => {
  const paper = (el) => el.closest(".paper-slot, .paper-svg, .desk-frame svg, .title-block, [data-paper]");
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && r.bottom > 0 && r.top < innerHeight;
  };
  const path = (el) => {
    const bits = [];
    for (let n = el; n && bits.length < 3 && n !== document.body; n = n.parentElement) {
      bits.unshift(n.tagName.toLowerCase() + (n.classList[0] ? `.${n.classList[0]}` : ""));
    }
    return bits.join(" > ");
  };
  const sizes = {};
  for (const el of document.querySelectorAll("body *")) {
    if (paper(el) || !visible(el)) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const size = getComputedStyle(el).fontSize;
    (sizes[size] ??= []).push(`${path(el)} "${el.textContent.trim().slice(0, 24)}"`);
  }
  const buttons = [];
  for (const el of document.querySelectorAll("button, [role=tab], select, input")) {
    if (paper(el) || !visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (Math.round(r.height) !== 28) buttons.push(`${Math.round(r.height)}px ${path(el)} "${(el.getAttribute("aria-label") ?? el.textContent).trim().slice(0, 24)}"`);
  }
  return { sizes: Object.fromEntries(Object.entries(sizes).map(([k, v]) => [k, { count: v.length, some: [...new Set(v)].slice(0, 8) }])), buttons };
});
console.log(JSON.stringify(found, null, 1));
await browser.close();
