// Contact sheet of every product stencil, for review.
//
//   node --experimental-strip-types scripts/typical-gen/stencil-sheet.mjs
//
// Writes docs/ui/build-v3/stencils/<maker>.svg + .png (one sheet per maker)
// and all.png. Each card shows the product's views at one shared scale, with
// its size in inches and whether it is lifted vector art or drawn from
// dimensions (orange label).
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(root, "docs/ui/build-v3/stencils");
mkdirSync(out, { recursive: true });
const { PRODUCT_STENCILS } = await import(pathToFileURL(join(root, "src/document/typical-gen/symbols/products/index.ts")).href);

const CARD_W = 300, CARD_H = 230, COLS = 5, PAD = 14, LABEL = 46;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const f = (n) => Math.round(n * 100) / 100;

function pathD(segs, s, ox, oy) {
  return segs.map((g) => (g[0] === "Z" ? "Z" : g[0] + g.slice(1).map((v, i) => f((i % 2 ? oy : ox) + v * s)).join(" "))).join("");
}

function card(st, cx, cy) {
  const views = Object.entries(st.views);
  const gap = 0.6;
  const totalW = views.reduce((a, [, v]) => a + v.size[0], 0) + gap * (views.length - 1);
  const maxH = Math.max(...views.map(([, v]) => v.size[1]));
  const s = Math.min((CARD_W - 2 * PAD) / totalW, (CARD_H - LABEL - 2 * PAD - 12) / maxH);
  let x = cx + (CARD_W - totalW * s) / 2;
  const top = cy + PAD;
  let g = `<rect x="${cx}" y="${cy}" width="${CARD_W}" height="${CARD_H}" fill="#fff" stroke="#ccc"/>`;
  for (const [name, v] of views) {
    const oy = top + (maxH - v.size[1]) * s;
    for (const p of v.prims) {
      g += `<path d="${pathD(p.segs, s, x, oy)}" fill="none" stroke="#111" stroke-width="${p.w >= 0.3 ? 0.9 : 0.5}"${p.dash ? ` stroke-dasharray="3 2"` : ""}/>`;
    }
    g += `<text x="${f(x + (v.size[0] * s) / 2)}" y="${f(top + maxH * s + 11)}" font-size="9" text-anchor="middle" fill="#777">${esc(name)} ${f(v.size[0])}×${f(v.size[1])}</text>`;
    x += (v.size[0] + gap) * s;
  }
  const color = { vector: "#1a56c4", traced: "#1a8a4a", fitted: "#6a3ab0", drawn: "#c46a1a" }[st.method];
  const how = { vector: "vector, lifted", traced: "traced from maker art", fitted: "fitted to maker art", drawn: "drawn from dimensions" }[st.method];
  const models = st.models.map((m) => m.model).join(" / ");
  g += `<text x="${cx + 6}" y="${cy + CARD_H - 30}" font-size="11" font-weight="600">${esc(st.maker)} · ${esc(st.id.split("/")[1])}</text>`;
  g += `<text x="${cx + 6}" y="${cy + CARD_H - 18}" font-size="9" fill="#333">${esc(models.slice(0, 62))}</text>`;
  g += `<text x="${cx + 6}" y="${cy + CARD_H - 6}" font-size="9" fill="${color}">${esc(how)} · ${esc(st.name.slice(0, 40))}</text>`;
  return g;
}

function sheet(list, title) {
  const rows = Math.ceil(list.length / COLS);
  const W = COLS * CARD_W + (COLS + 1) * 10, H = rows * CARD_H + (rows + 1) * 10 + 30;
  let body = `<rect width="${W}" height="${H}" fill="#f4f4f4"/><text x="10" y="22" font-size="16" font-weight="700">${esc(title)}</text>`;
  list.forEach((st, i) => {
    body += card(st, 10 + (i % COLS) * (CARD_W + 10), 40 + Math.floor(i / COLS) * (CARD_H + 10));
  });
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Arial, sans-serif">${body}</svg>`, W, H };
}

const makers = [...new Set(PRODUCT_STENCILS.map((s) => s.id.split("/")[0]))];
const jobs = makers.map((m) => {
  const list = PRODUCT_STENCILS.filter((s) => s.id.startsWith(`${m}/`));
  return { name: m, ...sheet(list, `${m}: ${list.length} stencils`) };
});
const all = sheet(PRODUCT_STENCILS, `All product stencils (${PRODUCT_STENCILS.length})`);
jobs.push({ name: "all", ...all });

const { chromium } = await import("playwright");
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
const page = await browser.newPage();
for (const j of jobs) {
  if (j.name !== "all") writeFileSync(join(out, `${j.name}.svg`), j.svg);
  await page.setViewportSize({ width: j.W, height: j.H });
  await page.setContent(`<html><body style="margin:0">${j.svg}</body></html>`);
  await page.screenshot({ path: join(out, `${j.name}.png`), clip: { x: 0, y: 0, width: j.W, height: j.H } });
  console.log(`wrote ${j.name}.png (${j.W}x${j.H})`);
}
await browser.close();
