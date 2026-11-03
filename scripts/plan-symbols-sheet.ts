// Every plan symbol in both sets, inside and out, on one page, for eyes and
// screenshots (docs/ui/build-v4/PLAN-SYMBOLS.md).
//   node scripts/plan-symbols-sheet.ts <out.html>
import { writeFileSync } from "node:fs";
import { hasExterior, PLAN_SYMBOL_IDS, symbolKey, symbolWords, type SymbolKey } from "../src/document/plan-symbols.ts";
import { figureSvg } from "../src/sheet/figures.ts";

const MODELS: SymbolKey[] = ["camera@CD53", "camera@CM42", "camera-ext@CD63-E", "camera@CD43", "camera-ext", "camera@varifocal", "cameraBullet-ext@CB53-E", "cameraDual-ext@CY53-E", "camera360@CH53-E", "camera360@CF83-E", "cameraPtz-ext@CP63-E", "cardReader@AD34", "airSensor@SV23", "speaker-ext"];

// Schneider's corner letters (SE-011 SEC-A02): T1 top right, T2 bottom right.
const MARKED: SymbolKey[] = ["cardReader~N/W", "cardReader~/M", "keypad~/K", "rex~/X", "lockdown~/P", "button~/R", "intercom~V/M", "motion~/LR", "lock~/S", "lock~/EM"];

const cell = (key: SymbolKey, style: "edc" | "line"): string =>
  `<figure><div class="art">${figureSvg(key, 'width="72" height="72"', style)}</div><figcaption>${symbolWords(key)}</figcaption></figure>`;

const ids = PLAN_SYMBOL_IDS.filter((id) => !["chair", "table", "sofa"].includes(id));
const lineCells = ids.flatMap((id) => (hasExterior(id) ? [symbolKey(id, false), symbolKey(id, true)] : [symbolKey(id, false)])).map((key) => cell(key, "line"));
const edcCells = [...MODELS, ...ids.filter((id) => !id.startsWith("camera")).map((id) => symbolKey(id, false))].map((key) => cell(key, "edc"));

writeFileSync(
  process.argv[2] ?? "plan-symbols.html",
  `<!doctype html><meta charset="utf-8"><title>Plan symbols</title>
<style>body{font:12px system-ui;margin:16px;background:#fff}h2{font-size:15px;margin:18px 0 8px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px}
figure{margin:0;border:1px solid #ddd;border-radius:6px;padding:8px;text-align:center}.art{height:76px;display:flex;align-items:center;justify-content:center}figcaption{color:#333;line-height:1.3}</style>
<h2>EDC color (default, for aerials)</h2><div class="grid">${edcCells.join("")}</div>
<h2>Line (black-and-white plans): filled is interior, outlined is exterior</h2><div class="grid">${lineCells.join("")}</div>
<h2>Corner letters, as Schneider marks them</h2><div class="grid">${MARKED.flatMap((key) => [cell(key, "line"), cell(key, "edc")]).join("")}</div>
<h2>Turned 90° and 225°: the symbol turns, its letters stay upright</h2><div class="grid">${(["cardReader~N/W", "intercom~V/M", "lock~/S"] as const).flatMap((key) => [90, 225].map((deg) => `<figure><div class="art">${figureSvg(key, `width="72" height="72" style="transform:rotate(${deg}deg)"`, "line", deg)}</div><figcaption>${symbolWords(key)}, ${deg}°</figcaption></figure>`)).join("")}</div>`,
);
