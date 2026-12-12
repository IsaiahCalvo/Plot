import type { XmlNode } from "./svg-xml.ts";

/**
 * Paint for SVG import: the presentation attributes, `style="…"` and simple
 * <style> rules (tag, .class, #id, as Illustrator and Inkscape write them),
 * with SVG's inheritance. Colors come out as #rrggbb, which the desk and the
 * PDF both draw.
 */

export type SvgStyle = Readonly<Record<string, string>>;

/** The properties import reads; inherited ones pass from a group to its children. */
const INHERITED = ["fill", "stroke", "stroke-width", "stroke-dasharray", "stroke-opacity", "fill-opacity", "fill-rule", "font-size", "font-weight", "font-family", "font-style", "text-anchor", "color", "visibility"];
const OWN = ["opacity", "display"];
const READ = new Set([...INHERITED, ...OWN]);

export type CssRule = { readonly selector: string; readonly style: SvgStyle; readonly order: number };

export function parseDeclarations(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of text.split(";")) {
    const colon = part.indexOf(":");
    if (colon < 0) continue;
    const key = part.slice(0, colon).trim().toLowerCase();
    const value = part.slice(colon + 1).replace(/!important/i, "").trim();
    if (key && value && READ.has(key)) out[key] = value;
  }
  return out;
}

/** The rules of every <style> block, one entry per simple selector. */
export function cssRules(root: XmlNode): CssRule[] {
  const rules: CssRule[] = [];
  const walk = (node: XmlNode): void => {
    if (node.name === "style") {
      const css = node.text.replace(/\/\*[\s\S]*?\*\//g, "");
      for (const m of css.matchAll(/([^{}@]+)\{([^}]*)\}/g)) {
        const style = parseDeclarations(m[2]!);
        for (const selector of m[1]!.split(",")) {
          const s = selector.trim();
          if (/^(?:[a-zA-Z]+|\.[\w-]+|#[\w-]+|[a-zA-Z]+\.[\w-]+)$/.test(s)) rules.push({ selector: s, style, order: rules.length });
        }
      }
    }
    node.children.forEach(walk);
  };
  walk(root);
  return rules;
}

function matches(selector: string, node: XmlNode): boolean {
  const classes = (node.attrs.class ?? "").split(/\s+/).filter(Boolean);
  if (selector.startsWith(".")) return classes.includes(selector.slice(1));
  if (selector.startsWith("#")) return node.attrs.id === selector.slice(1);
  const dot = selector.indexOf(".");
  if (dot > 0) return node.name === selector.slice(0, dot) && classes.includes(selector.slice(dot + 1));
  return node.name === selector;
}

function specificity(selector: string): number {
  return selector.startsWith("#") ? 100 : selector.includes(".") ? (selector.startsWith(".") ? 10 : 11) : 1;
}

/** This element's style: inherited from `parent`, then attributes, then <style> rules, then `style="…"`. */
export function styleOf(node: XmlNode, parent: SvgStyle, rules: readonly CssRule[]): SvgStyle {
  const out: Record<string, string> = {};
  for (const key of INHERITED) if (parent[key] !== undefined) out[key] = parent[key]!;
  for (const key of READ) if (node.attrs[key] !== undefined) out[key] = node.attrs[key]!.trim();
  const hits = rules.filter((rule) => matches(rule.selector, node)).sort((a, b) => specificity(a.selector) - specificity(b.selector) || a.order - b.order);
  for (const rule of hits) Object.assign(out, rule.style);
  if (node.attrs.style) Object.assign(out, parseDeclarations(node.attrs.style));
  for (const key of INHERITED) if (out[key] === "inherit") out[key] = parent[key] ?? "";
  return out;
}

const NAMED: Readonly<Record<string, string>> = {
  black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00",
  cyan: "#00ffff", aqua: "#00ffff", magenta: "#ff00ff", fuchsia: "#ff00ff", gray: "#808080", grey: "#808080",
  silver: "#c0c0c0", maroon: "#800000", olive: "#808000", lime: "#00ff00", teal: "#008080", navy: "#000080",
  purple: "#800080", orange: "#ffa500", brown: "#a52a2a", pink: "#ffc0cb", gold: "#ffd700", darkgray: "#a9a9a9",
  darkgrey: "#a9a9a9", lightgray: "#d3d3d3", lightgrey: "#d3d3d3", dimgray: "#696969", darkred: "#8b0000",
  darkblue: "#00008b", darkgreen: "#006400", steelblue: "#4682b4", tomato: "#ff6347", coral: "#ff7f50",
  crimson: "#dc143c", indigo: "#4b0082", violet: "#ee82ee", tan: "#d2b48c", beige: "#f5f5dc", khaki: "#f0e68c",
  salmon: "#fa8072", skyblue: "#87ceeb", royalblue: "#4169e1", forestgreen: "#228b22", slategray: "#708090",
  whitesmoke: "#f5f5f5", gainsboro: "#dcdcdc", firebrick: "#b22222", chocolate: "#d2691e", darkorange: "#ff8c00",
};

const hex2 = (n: number): string => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");

export type Paint = { readonly color: string; readonly alpha: number };

/**
 * A paint value as a color and its own alpha, or null for none. `url(#id)`
 * reads a gradient's first stop, the nearest flat color to it.
 */
export function parsePaint(value: string | undefined, current: string | undefined, byId: ReadonlyMap<string, XmlNode>): Paint | null {
  const v = (value ?? "").trim();
  if (!v || v === "none" || v === "transparent") return null;
  const url = /^url\(\s*['"]?#([^)'"]+)['"]?\s*\)\s*(.*)$/.exec(v);
  if (url) {
    const target = byId.get(url[1]!);
    const stop = target ? firstStop(target, byId) : null;
    return stop ?? (url[2] ? parsePaint(url[2], current, byId) : null);
  }
  if (v === "currentColor" || v === "currentcolor") return parsePaint(current ?? "#000000", "#000000", byId);
  const lower = v.toLowerCase();
  if (NAMED[lower]) return { color: NAMED[lower]!, alpha: 1 };
  const hex = /^#([0-9a-f]{3,8})$/i.exec(v);
  if (hex) {
    const h = hex[1]!.toLowerCase();
    if (h.length === 3 || h.length === 4) return { color: `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`, alpha: h.length === 4 ? parseInt(h[3]! + h[3]!, 16) / 255 : 1 };
    if (h.length === 6 || h.length === 8) return { color: `#${h.slice(0, 6)}`, alpha: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
    return null;
  }
  const rgb = /^rgba?\(([^)]*)\)$/i.exec(v);
  if (rgb) {
    const parts = rgb[1]!.split(/[\s,/]+/).filter(Boolean);
    const channel = (s: string | undefined): number => (s?.endsWith("%") ? (parseFloat(s) * 255) / 100 : Number(s));
    const [r, g, b] = [channel(parts[0]), channel(parts[1]), channel(parts[2])];
    if (![r, g, b].every(Number.isFinite)) return null;
    const a = parts[3] === undefined ? 1 : parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : Number(parts[3]);
    return { color: `#${hex2(r)}${hex2(g)}${hex2(b)}`, alpha: Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1 };
  }
  return { color: "#000000", alpha: 1 };
}

function firstStop(node: XmlNode, byId: ReadonlyMap<string, XmlNode>, depth = 0): Paint | null {
  const stop = node.children.find((child) => child.name === "stop");
  if (stop) {
    const color = /stop-color\s*:\s*([^;]+)/.exec(stop.attrs.style ?? "")?.[1] ?? stop.attrs["stop-color"] ?? "#000000";
    return parsePaint(color.trim(), "#000000", byId);
  }
  const href = node.attrs.href ?? node.attrs["xlink:href"];
  const next = href?.startsWith("#") ? byId.get(href.slice(1)) : undefined;
  return next && depth < 8 ? firstStop(next, byId, depth + 1) : null;
}

/** A 0 to 1 number from an opacity value ("0.5" or "50%"); missing is 1. */
export function opacityOf(value: string | undefined): number {
  if (value === undefined || value.trim() === "") return 1;
  const n = value.trim().endsWith("%") ? parseFloat(value) / 100 : Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
}
