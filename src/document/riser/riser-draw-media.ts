import type { CableType } from "../cable-types.ts";
import { cableWords } from "../cable-words.ts";
import { wrapRegularText } from "../print-text.ts";
import { line, text, textWidth, type RiserItem } from "./riser-items.ts";
import type { RiserModel } from "./riser-model.ts";
import type { RiserPage } from "./riser-pages.ts";

type MediaPage = Extract<RiserPage, { kind: "media" }>;

const MARGIN = 0.5;
const SIZE = 19;
const PITCH = 0.38;
const TITLE = "Media Converter Chain Riser";

/** Give converter legs their own riser pages so dense floor drawings keep their space. */
export function mediaChainPages(model: RiserModel, types: readonly CableType[], view: { w: number; h: number }): MediaPage[] {
  const width = view.w - 2 * MARGIN;
  const capacity = Math.max(1, Math.floor((view.h - 2 * MARGIN) / PITCH) - 1);
  const descriptions = new Map(types.map((type) => [type.code.toUpperCase(), cableWords(type)]));
  const lines = (model.mediaChains ?? []).flatMap(({ tag, legs }) => legs.flatMap((leg, index) => {
    const media = descriptions.get(leg.code.toUpperCase());
    const ends = [
      [leg.from, leg.startConnector?.toUpperCase()].filter(Boolean).join(" / "),
      [leg.to, leg.endConnector?.toUpperCase()].filter(Boolean).join(" / "),
    ];
    const cable = [leg.code, media].filter(Boolean).join(" — ");
    return wrapRegularText(`${tag} · Leg ${index + 1} · ${ends[0]} → ${ends[1]} · ${cable}`, width, SIZE);
  }));
  const pages: MediaPage[] = [];
  const count = Math.ceil(lines.length / capacity);
  for (let at = 0; at < lines.length; at += capacity) {
    pages.push({ kind: "media", title: count > 1 ? `${TITLE} ${pages.length + 1} of ${count}` : TITLE, lines: lines.slice(at, at + capacity) });
  }
  return pages;
}

export function drawMediaChainPage(page: MediaPage, width?: number): RiserItem[] {
  const left = MARGIN - 0.12;
  const contentWidth = Math.max(textWidth(page.title, SIZE, true), ...page.lines.map((value) => textWidth(value, SIZE)));
  const right = width === undefined ? MARGIN + contentWidth + 0.22 : width - MARGIN + 0.12;
  const top = MARGIN - 0.28;
  const bottom = top + (page.lines.length + 1) * PITCH;
  return [
    { kind: "box", x: left, y: top, w: right - left, h: bottom - top, widthPt: 0.72 },
    text(MARGIN, MARGIN - 0.03, page.title, { size: SIZE, bold: true }),
    ...page.lines.flatMap((value, index) => [
      line(left, top + (index + 1) * PITCH, right, top + (index + 1) * PITCH, index === 0 ? 0.72 : 0.25),
      text(MARGIN, MARGIN + (index + 1) * PITCH - 0.03, value, { size: SIZE }),
    ]),
  ];
}
