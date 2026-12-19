import type { PanelBuild } from "./build.ts";
import { boardShows, FACE, Ink, PT, W, widthOf } from "./draw-kit.ts";
import { wrap } from "../typical-gen/geometry.ts";
import type { Key } from "./draw-key.ts";
import { boardName, distributionName, verkadaBoxTag } from "./names.ts";
import { boardPrims, boardTerminal } from "./board-art.ts";
import { terminationRows } from "./terminals.ts";
import type { VERKADA_BOARD_ART as Boards } from "./verkada-board-art.ts";
import { onArt } from "../typical-gen/art.ts";

/** Verkada's board fronts, part of the drawing art (typical-gen/art.ts): here once the art is. */
let VERKADA_BOARD_ART: Partial<typeof Boards> = {};
onArt((art) => (VERKADA_BOARD_ART = art.boards));

/**
 * A Verkada panel: each controller is a sealed box with its board, power
 * supply and battery inside (panel-layouts.md, question 1: draw the closed
 * box). Drawn as the open box with Verkada's own board front inside at real
 * size (verkada-board-art.ts, from Verkada's A&E "Access Control Panel"
 * drawings), a dot on every screw a door lands on, the battery in the
 * bottom, the position letter, and any outside lock power supply beside it.
 */

const GAP_IN = 4;

/** A supply in its own box: the board at the top, the battery space hatched below. Shared with the backplate panels. */
export function supplyBox(ink: Ink, key: Key, build: PanelBuild, supply: PanelBuild["supplies"][number], x: number, y: number, w: number, h: number): void {
  const sp = supply.product;
  ink.rect(x, y, w, h, W.frame);
  ink.text(x + 0.08, y - 0.06, supply.enclosureTag ?? supply.tag, PT.part, { bold: true });
  // The supply's tag heads the box, so its distribution board reads "PDB1: ACM8" under it: the whole
  // "LPS1-1-01-PDB1:" ran past both sides of the box, and balloon 8 sat on "PD8UL" (bughunt 15).
  const pdb = sp.distribution ? distributionName(supply.tag).slice(supply.tag.length + 1) : "";
  // A unit with two supply boards and two distribution boards inside (a Maximal33D: two AL600ULXB, two ACM8CB) reads as
  // the unit the Components list and the BOM buy, with both boards' names: "AL600ULXB, PDB1: ACM8CB" named only its
  // parts (blind test set 10, job 01 bug 2). A kit whose board is in its own name (FPO250-M8) keeps its board's.
  const dual = sp.distribution && (sp.distribution.boards ?? 1) > 1 && !!sp.board && !sp.model.includes(sp.board);
  const pdbs = dual ? Array.from({ length: sp.distribution!.boards! }, (_, at) => distributionName(supply.tag, at + 1).slice(supply.tag.length + 1)).join(", ") : pdb;
  const words = [supply.tag, dual ? sp.model : sp.board ?? sp.model, ...(sp.distribution ? [`${pdbs}: ${sp.distribution.model}`] : [])];
  // A word wider than the board's box (a model number does not wrap) sets the words smaller, down to 5 pt, so it stays
  // inside: on a narrow AL1012ULXPD8 box "AL1012ULXB" ran past both sides (blind test set 10 job 01, round 2 bug 1).
  const inside = Math.max(0.3, w * 0.7 - 0.1);
  const widest = Math.max(...words.flatMap((s) => s.split(/\s+/)).map((one) => widthOf(one, PT.part)));
  const size = widest > inside ? Math.max(5, (PT.part * inside) / widest) : PT.part;
  // Four lines on a short supply ran up over the board's top edge: they start inside it then.
  const lines = words.flatMap((s) => wrap(s, size, inside, { font: FACE })).length;
  const fits = (size / 72) * 1.2 * lines + 0.08 <= h * 0.3;
  const under = fits ? ink.boxWords(x + w * 0.15, y + h * 0.08, w * 0.7, h * 0.3, words, size) : ink.wordsUnder(x + w * 0.15, y + h * 0.08 + 0.05, w * 0.7, words, size);
  // The balloon goes under the words, never on them (UI audit 6: on a short
  // supply four lines ran into it, "PD8UL" under balloon 8), and the board's
  // box grows to hold it, short of the battery space.
  // Words that run past the board's usual 60 % take room from the battery space, so the balloon still sits under them:
  // a short AL1012ULXPD8 box wrapped "PD8UL" under balloon 8 (blind test set 10, job 01 bug 3).
  const r = (PT.body / 72) * 0.85;
  const room = Math.max(y + h * 0.6, Math.min(under + 2 * r + 0.07, y + h * 0.75));
  const by = Math.min(Math.max(y + h * 0.4, under + r + 0.03), room - r - 0.02);
  const boardBottom = Math.max(y + h * 0.48, Math.min(by + r + 0.04, room));
  ink.rect(x + w * 0.15, y + h * 0.08, w * 0.7, boardBottom - (y + h * 0.08), W.box);
  ink.balloon(x + w / 2, by, key.of(sp));
  const bzTop = Math.max(y + h * 0.62, boardBottom + 0.02);
  const bz = { x: x + w * 0.08, y: bzTop, w: w * 0.84, h: Math.min(h * 0.3, y + h * 0.95 - bzTop) };
  ink.hatch(bz.x, bz.y, bz.w, bz.h);
  ink.rect(bz.x, bz.y, bz.w, bz.h, W.thin);
  ink.balloon(bz.x + bz.w / 2, bz.y + bz.h / 2, supplyBatteryKey(key, build));
}

const COUNT_WORDS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/**
 * The supplies' battery in the Components key, with how many the panel's supplies hold in all: H01 said "(two)" while
 * its own Battery Standby table listed four on the Maximal33D and two on the AL1012ULXPD8 (blind test set 10 job 01,
 * round 2 bug 4). The count is the build's own batteries of that model (build.ts), as the table and the BOM read them.
 */
function supplyBatteryKey(key: Key, build: PanelBuild): number {
  const loose = build.batteries.slice(build.batteryHand?.own ?? 0);
  const battery = loose.find((b) => b.model === "BT126") ?? loose.find((b) => b.maker !== "Verkada");
  if (!battery) return key.of({ maker: "", description: "Battery", model: "" }, " (two)");
  const n = loose.filter((b) => b.model === battery.model && b.maker === battery.maker).length;
  return key.of(battery, ` (${COUNT_WORDS[n] ?? String(n)})`);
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
      drawBoard(ink, build, key, box.board, x, y, w, h, s);
    } else {
      supplyBox(ink, key, build, box.supply, x, y, w, h);
    }
    x += w + GAP_IN * s;
  }
  return top + realH * s + 0.5;
}

/** Board front inside the box: centered across, this far down from the top, inches (the AC12 is the whole unit). */
const TOP_IN: Record<string, number> = { AC12: 0, AC42: 1.0, AC43: 1.0, AC62: 1.6 };

function drawBoard(ink: Ink, build: PanelBuild, key: Key, board: PanelBuild["boards"][number], x: number, y: number, w: number, h: number, s: number): void {
  const p = board.product;
  // Verkada's AC43 A&E download holds the AC42's chassis and door drawings and no board front of its own:
  // the AC43 draws the AC42's front, its four-door successor with the same ports (to be confirmed).
  const art = VERKADA_BOARD_ART[(p.model === "AC43" ? "AC42" : p.model) as keyof typeof VERKADA_BOARD_ART];
  ink.rect(x, y, w, h, W.frame);
  ink.hit(x, y, w, h, `device:${build.panel.device.id}`, `Board ${board.position} on ${build.panel.tag}`, boardShows(build, board));
  const words = [verkadaBoxTag(build, board), `${boardName(build, board)}: ${p.model}`];
  if (art) {
    const ax = x + (w - art.size[0] * s) / 2;
    const ay = y + (TOP_IN[p.model] ?? 1) * s;
    ink.prims.push(...boardPrims(art, ax, ay, s));
    // A dot on every screw a door's home run lands on (the Termination Schedule's Panel column).
    for (const landing of build.landings.filter((l) => l.board === board)) {
      for (const row of terminationRows(landing)) {
        const at = boardTerminal(art, row.panel, ax, ay, s);
        if (at) ink.prims.push({ t: "circle", cx: at[0], cy: at[1], r: Math.max(0.025, 0.05 * s), sw: 0, fill: "#000000" });
      }
    }
    // Words and key number in the box's open side beside the board, or under a box the board fills.
    const side = (w - art.size[0] * s) / 2;
    if (side > 0.9) {
      ink.text(x + 0.12, y + 0.3, board.position, 14);
      ink.boxWords(x + w - side, y + h * 0.1, side, h * 0.3, words, PT.part);
      ink.balloon(x + w - side / 2, y + h * 0.45, key.of(p, " (board, power supply and battery inside)"));
    } else {
      ink.text(x - 0.25, y + 0.2, board.position, 14);
      ink.boxWords(x, y + h + 0.05, w, 0.45, words, PT.part);
      ink.balloon(x + w + 0.2, y + h * 0.5, key.of(p, " (board and power supply inside)"));
    }
  } else {
    ink.text(x + 0.12, y + 0.3, board.position, 14);
    ink.boxWords(x, y + h * 0.15, w, h * 0.35, words, PT.part);
    // An AXIS A1210 runs on PoE+ from its switch, with no supply or battery of its own (datasheet 459934).
    ink.balloon(x + w / 2, y + h * 0.58, key.of(p, p.maker === "Axis" || p.maker === "Genetec" ? ` (powered on ${p.inputWords ?? "PoE+"}, no battery)` : " (board, power supply and battery inside)"));
  }
  const battery = p.model === "AC12" ? undefined : build.batteryHand ? (build.batteryHand.own > 0 ? build.batteries[0] : undefined) : build.batteries.find((b) => b.maker === "Verkada" && (p.model === "AC62" ? b.ah >= 10 : b.ah < 10));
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
}
