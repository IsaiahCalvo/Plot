import type { PanelBuild } from "./build.ts";
import { Ink, PT, W } from "./draw-kit.ts";
import type { Key } from "./draw-key.ts";
import { boardName, distributionName, verkadaBoxTag } from "./names.ts";

/**
 * A Verkada panel: each controller is a sealed box with its board, power
 * supply and battery inside (panel-layouts.md, question 1: draw the closed
 * box). Drawn as Verkada's outline with the battery in the bottom, the
 * position letter, and any outside lock power supply beside it.
 */

const GAP_IN = 4;

/** A supply in its own box: the board at the top, the battery space hatched below. Shared with the backplate panels. */
export function supplyBox(ink: Ink, key: Key, build: PanelBuild, supply: PanelBuild["supplies"][number], x: number, y: number, w: number, h: number): void {
  const sp = supply.product;
  ink.rect(x, y, w, h, W.frame);
  ink.rect(x + w * 0.15, y + h * 0.08, w * 0.7, h * 0.4, W.box);
  ink.text(x + 0.08, y - 0.06, supply.enclosureTag ?? supply.tag, PT.part, { bold: true });
  ink.boxWords(x + w * 0.15, y + h * 0.08, w * 0.7, h * 0.3, [supply.tag, sp.board ?? sp.model, ...(sp.distribution ? [`${distributionName(supply.tag)}: ${sp.distribution.model}`] : [])], PT.part);
  ink.balloon(x + w / 2, y + h * 0.4, key.of(sp));
  const bz = { x: x + w * 0.08, y: y + h * 0.62, w: w * 0.84, h: h * 0.3 };
  ink.hatch(bz.x, bz.y, bz.w, bz.h);
  ink.rect(bz.x, bz.y, bz.w, bz.h, W.thin);
  ink.balloon(bz.x + bz.w / 2, bz.y + bz.h / 2, key.of(build.batteries.find((b) => b.maker !== "Verkada") ?? { maker: "", description: "Battery", model: "" }, " (two)"));
}

export function drawVerkada(ink: Ink, build: PanelBuild, key: Key, zone: { x: number; y: number; w: number; h: number }): number {
  const boxes = [
    ...build.boards.map((b) => ({ w: b.product.w, h: b.product.h, kind: "board" as const, board: b })),
    ...build.supplies.map((s) => ({ w: s.product.w, h: s.product.h, kind: "lps" as const, supply: s })),
  ];
  // 2 in clear left of the first box (Verkada), plus room for its words.
  const realW = boxes.reduce((s, b) => s + b.w, 0) + GAP_IN * (boxes.length - 1) + 6;
  const realH = Math.max(...boxes.map((b) => b.h));
  const s = Math.min(zone.w / realW, (zone.h - 0.6) / realH, 0.55);
  let x = zone.x + (zone.w - realW * s) / 2 + 6 * s;
  const top = zone.y + 0.5;
  ink.text(zone.x + zone.w / 2, zone.y + 0.25, "Enclosure", PT.head, { anchor: "middle", italic: true });
  for (const box of boxes) {
    const w = box.w * s;
    const h = box.h * s;
    const y = top + (realH * s - h);
    if (box.kind === "board") {
      ink.rect(x, y, w, h, W.frame);
      const p = box.board.product;
      ink.text(x + 0.12, y + 0.3, box.board.position, 14);
      ink.boxWords(x, y + h * 0.15, w, h * 0.35, [verkadaBoxTag(build, box.board), `${boardName(build, box.board)}: ${p.model}`], PT.part);
      ink.balloon(x + w / 2, y + h * 0.58, key.of(p, " (board, power supply and battery inside)"));
      const battery = p.model === "AC12" ? undefined : build.batteries.find((b) => b.maker === "Verkada" && (p.model === "AC62" ? b.ah >= 10 : b.ah < 10));
      if (battery) {
        const bw = battery.w * s;
        const bh = battery.h * s;
        const bx = p.model === "AC62" ? x + w - bw - 0.15 : x + (w - bw) / 2;
        ink.rect(bx, y + h - bh - 0.12, bw, bh, W.thin, { dash: [3, 2] });
        ink.balloon(bx + bw / 2, y + h - bh / 2 - 0.12, key.of(battery));
      }
      // Verkada's guides: 2 in clear on the left for the box's door.
      if (p.model !== "AC12") {
        ink.line(x - 2 * s, y + h + 0.15, x, y + h + 0.15, W.thin);
        ink.text(x - s, y + h + 0.36, "2 in clear", PT.small, { anchor: "middle" });
      }
    } else {
      supplyBox(ink, key, build, box.supply, x, y, w, h);
    }
    x += w + GAP_IN * s;
  }
  return top + realH * s + 0.5;
}
