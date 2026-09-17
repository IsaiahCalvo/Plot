import type { DeskTool } from "../sheet/draw-ui.ts";
import type { IconName } from "./icons.ts";

/**
 * §4.1 and §11 — every tool's word, its icon and its letter, in one table, so
 * the tool bar button, the flyout row, the status strip and the phone Tools
 * drawer cannot disagree about any of the three.
 */
export type ToolFacts = { label: string; icon: IconName; key: string | null };

export const TOOL_FACTS: Readonly<Record<DeskTool, ToolFacts>> = {
  select: { label: "Select", icon: "select", key: "V" },
  line: { label: "Line", icon: "line", key: "L" },
  arrow: { label: "Arrow", icon: "arrow", key: "A" },
  polyline: { label: "Polyline", icon: "polyline", key: null },
  arc: { label: "Arc", icon: "arc", key: null },
  rectangle: { label: "Rectangle", icon: "square", key: "R" },
  circle: { label: "Circle", icon: "circle", key: "C" },
  polygon: { label: "Polygon", icon: "polygon", key: null },
  cloud: { label: "Cloud", icon: "cloud", key: "Q" },
  pen: { label: "Pen", icon: "pen", key: "P" },
  freehand: { label: "Freehand", icon: "freehand", key: null },
  text: { label: "Text box", icon: "text", key: "T" },
  callout: { label: "Callout", icon: "callout", key: "K" },
  erase: { label: "Erase", icon: "eraser", key: "E" },
  trim: { label: "Trim", icon: "trim", key: "T" },
};

export const SPLIT_FAMILIES = {
  line: ["line", "arrow", "polyline", "arc"],
  shape: ["rectangle", "circle", "polygon", "cloud"],
  ink: ["pen", "freehand"],
  text: ["text", "callout"],
} as const satisfies Record<string, readonly DeskTool[]>;

export type SplitFamily = keyof typeof SPLIT_FAMILIES;

export const FAMILY_LABEL: Readonly<Record<SplitFamily, string>> = {
  line: "Line tools",
  shape: "Shape tools",
  ink: "Ink tools",
  text: "Text tools",
};

export function toolFacts(tool: DeskTool): ToolFacts {
  return TOOL_FACTS[tool];
}

/** The title a tool button carries: the word, then the letter. §2.3. */
export function toolTitle(tool: DeskTool): string {
  const facts = TOOL_FACTS[tool];
  return facts.key ? `${facts.label} — ${facts.key}` : facts.label;
}
