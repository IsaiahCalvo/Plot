import "../styles/pen-type-card.css";
import { inkOutline } from "../document/ink-outline.ts";
import { PEN_TYPES, penWidths, type InkSample, type PenType } from "../document/pen-type.ts";

/**
 * Survey's pen picker (PenTypePicker.jsx): three round tiles, each with its name and what it does. The
 * disc draws a wave with that pen's own width rule, so the tile shows what you will draw.
 */

/** A wave with a dip: slow at the ends and quick in the middle, so Pro shows how speed thins it. */
const WAVE: readonly InkSample[] = (() => {
  const points: InkSample[] = [];
  let t = 0;
  for (let i = 0; i <= 40; i += 1) {
    const u = i / 40;
    const x = 6 + u * 36;
    const y = 18 + Math.sin(u * Math.PI * 2) * 7;
    const was = points.at(-1);
    if (was) t += Math.hypot(x - was.xIn * 72, y - was.yIn * 72) / (0.2 + 1.4 * Math.sin(u * Math.PI));
    points.push({ xIn: x / 72, yIn: y / 72, t });
  }
  return points;
})();

const samples = new Map<PenType, string>();

export function penSampleSvg(type: PenType, width = 48, height = 36): string {
  let d = samples.get(type);
  if (d === undefined) {
    const weightIn = 3 / 72;
    const at = (n: number): string => (n * 72).toFixed(2);
    d = inkOutline(WAVE, penWidths(WAVE, type, weightIn) ?? WAVE.map(() => 1), weightIn)
      .map((ring) => `M${ring.map((p) => `${at(p.xIn)} ${at(p.yIn)}`).join("L")}Z`)
      .join("");
    samples.set(type, d);
  }
  return `<svg class="pen-sample" width="${width}" height="${height}" viewBox="0 0 48 36" aria-hidden="true"><path d="${d}"/></svg>`;
}

/** `null`: the picked strokes differ. */
export function penBodyHtml(now: PenType | null): string {
  const tile = ({ value, label, sub }: (typeof PEN_TYPES)[number]): string =>
    `<button type="button" class="pen-tile${value === now ? " is-on" : ""}" data-line-pen="${value}" aria-pressed="${value === now}" aria-label="${label}: ${sub}"><span class="pen-disc">${penSampleSvg(value)}</span><span class="pen-name">${label}</span><span class="pen-sub">${sub}</span></button>`;
  return `<div class="pen-types" data-line-part="pen" role="group" aria-label="Pen type">${PEN_TYPES.map(tile).join("")}</div>`;
}
