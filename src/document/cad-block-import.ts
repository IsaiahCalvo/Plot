import { fitSymbol, artFromSvg, type CustomArt, type SymbolPrimitive } from "./custom-symbol.ts";
import { dwgToDxf } from "./dwg-read.ts";
import { readDxfBlocks } from "./dxf-read.ts";
import type { Pt } from "./dxf-geom.ts";
import { parseXml, type XmlNode } from "./svg-xml.ts";

const internal = (name: string): boolean => name.startsWith("*");
const coord = (pt: Pt): string => `${pt.x} ${-pt.y}`;

export async function cadBlocks(file: string, bytes: Uint8Array): Promise<{
  names: readonly string[];
  art: (name: string) => CustomArt;
}> {
  if (/\.svg$/i.test(file)) {
    const source = new TextDecoder().decode(bytes);
    const root = parseXml(source);
    if (root.name !== "svg") throw new Error("Give an SVG drawing.");
    const names = new Set<string>();
    const visit = (node: XmlNode): void => {
      if ((node.name === "symbol" || node.name === "g") && node.attrs.id) names.add(node.attrs.id);
      node.children.forEach(visit);
    };
    visit(root);
    // One symbol saved as an SVG names nothing inside: the whole drawing is the Block, called by its file name.
    if (!names.size) {
      const whole = file.replace(/^.*[\\/]/, "").replace(/\.svg$/i, "").trim() || "Symbol";
      return { names: [whole], art: () => artFromSvg(source) };
    }
    return { names: [...names], art: (name) => artFromSvg(source, name) };
  }
  if (!/\.(dxf|dwg)$/i.test(file)) throw new Error("Give a DXF, DWG, or SVG file.");
  const dxf = readDxfBlocks(/\.dwg$/i.test(file) ? (await dwgToDxf(bytes)).dxf : bytes);
  return {
    names: dxf.names.filter((name) => !internal(name)),
    art: (name) => {
      const { paths, texts } = dxf.drawing(name);
      const parts: SymbolPrimitive[] = paths.map((p) => ({
        kind: "path",
        d: [`M ${coord(p.from)}`, ...p.segs.map((s) => s.c1 && s.c2 ? `C ${coord(s.c1)} ${coord(s.c2)} ${coord(s.to)}` : `L ${coord(s.to)}`), ...(p.closed ? ["Z"] : [])].join(" "),
        stroke: "#222222", fill: null, weight: 0,
      }));
      for (const t of texts) {
        const angle = -t.rotation * 180 / Math.PI;
        const size = t.height / 0.718;
        t.lines.forEach((line, i) => {
          if (!line) return;
          const across = t.h === "right" ? -line.length * size * 0.6 : t.h === "center" ? -line.length * size * 0.3 : 0;
          const down = i * t.spacing * t.height + (t.v === "top" ? t.height : t.v === "middle" ? t.height / 2 : 0);
          parts.push({ kind: "text", text: line, angle, size, x: t.at.x + across * Math.cos(t.rotation) + down * Math.sin(t.rotation), y: -t.at.y - across * Math.sin(t.rotation) + down * Math.cos(t.rotation), fill: "#222222" });
        });
      }
      return fitSymbol(parts);
    },
  };
}
