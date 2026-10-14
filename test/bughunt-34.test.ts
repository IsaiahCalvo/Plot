// Bughunt 34: bughunt 33's left items 1 and 2 (the Legend's floor), then a fresh workflow (docs/ui/build-v4/BUGHUNT-34.md).
import { describe, expect, it } from "vitest";
import { legendItems, type LegendInput } from "../src/document/front-layout-legend.ts";
import type { FrontItem } from "../src/document/front-layout-kit.ts";
import type { LegendSymbol } from "../src/document/front-data.ts";
import { parseWorldInches } from "../src/document/scale.ts";
import { parseTypedLength } from "../src/sheet/canvas-feedback.ts";

/** The Sample School's Legend box on 11 x 17, in Viewport inches. */
const W = 31.47;
const H = 22.11;

type Text = Extract<FrontItem, { kind: "text" }>;
const texts = (items: FrontItem[]): Text[] => items.filter((item): item is Text => item.kind === "text");

/** The lowest ink of a Legend. */
function bottom(items: FrontItem[]): number {
  return Math.max(...items.map((item) => {
    if (item.kind === "text" || item.kind === "hint") return item.y;
    if (item.kind === "rule") return Math.max(item.y1, item.y2);
    if (item.kind === "circle") return item.cy + item.r;
    if (item.kind === "figure") return item.cy + item.size / 2;
    return 0;
  }));
}

const MEANINGS = ["Intermediate Distribution Frame", "Fire Alarm Control Panel", "Uninterruptible Power Supply", "Patch Panel", "Request to Exit", "Card Reader"];
const abbreviations = (count: number) => Array.from({ length: count }, (_, index) => ({ code: `A${String(index).padStart(2, "0")}`, meaning: MEANINGS[index % MEANINGS.length]! }));
const labeling = (count: number) => ({ pattern: "XX-YY-ZZ", types: Array.from({ length: count }, (_, index) => ({ code: `T${index}`, meaning: MEANINGS[index % MEANINGS.length]! })), floor: true, bubble: true });
const symbols = (count: number): LegendSymbol[] => Array.from({ length: count }, (_, index) => ({ blockId: `b${index}`, figure: "camera" as LegendSymbol["figure"], code: "", name: `Bullet camera ${index + 1}, exterior (CB63-E)`, plotName: "", reworded: false, hidden: false, placed: 1 }));

describe("the Legend keeps inside its frame (bughunt 33 left 1 and 2)", () => {
  it("moves Device Labeling to the foot of the Cable Types column when the abbreviations leave no room", () => {
    const input: LegendInput = { symbols: symbols(12), abbreviations: abbreviations(66), labeling: labeling(34), cables: [], typicals: [] };
    const items = legendItems(input, 0, W, H);
    expect(bottom(items)).toBeLessThanOrEqual(H);
    const all = texts(items);
    const head = all.find((item) => item.text === "Device Labeling")!;
    const cable = all.find((item) => item.text === "Cable Type Reference")!;
    expect(cable).toBeDefined();
    // In the third column, right of the abbreviations.
    expect(head.x).toBeGreaterThan(W * 0.56);
  });

  it("still says where the Typicals are when Device Labeling takes their room", () => {
    const cables = Array.from({ length: 24 }, (_, index) => ({ code: `A${index + 1}`, description: "23AWG – 4P", application: "Ethernet, Data (CAT 6)", installation: "Plenum, Indoor", maker: "Belden", partNumber: "24130091000" }));
    const typicals = Array.from({ length: 9 }, (_, index) => ({ code: `N${index + 1}`, title: "Fixed Dome", sheet: "O01" }));
    const input = { symbols: symbols(12), abbreviations: abbreviations(66), labeling: labeling(34), cables, typicals } as unknown as LegendInput;
    const items = legendItems(input, 0, W, H);
    expect(bottom(items)).toBeLessThanOrEqual(H);
    const all = texts(items);
    const table = all.some((item) => item.text === "Typicals");
    expect(table || all.some((item) => /^9 Typicals on the detail Sheets\.$/.test(item.text))).toBe(true);
  });

  it("keeps Device Labeling under the abbreviations when it fits", () => {
    const input: LegendInput = { symbols: symbols(12), abbreviations: abbreviations(29), labeling: labeling(8), cables: [], typicals: [] };
    const head = texts(legendItems(input, 0, W, H)).find((item) => item.text === "Device Labeling")!;
    expect(head.x).toBeLessThan(W * 0.56);
  });

  it("runs a long Symbols list in two columns so Device Status stays on the page", () => {
    const input: LegendInput = { symbols: symbols(70), abbreviations: [], labeling: null, cables: [], typicals: [], statuses: ["existing", "remove"] };
    const items = legendItems(input, 0, W, H);
    expect(bottom(items)).toBeLessThanOrEqual(H);
    const all = texts(items);
    expect(all.some((item) => item.text === "Device Status")).toBe(true);
    const names = all.filter((item) => item.text.startsWith("Bullet camera "));
    expect(names).toHaveLength(70);
    // Each keeps its model: the type stays at the tightest one-list size.
    expect(names.every((item) => item.text.endsWith("(CB63-E)"))).toBe(true);
    // Never past the Symbols column into the abbreviations.
    expect(Math.max(...names.map((item) => item.x))).toBeLessThan(W * 0.28);
  });
});

describe("a length typed with curly feet and inch marks", () => {
  it("sets the Drawing Scale from the plan's own 120’-0\"", () => {
    // The demo plan prints its dimension as 120’-0"; a Mac or a copy from the PDF types ’ and ”.
    expect(parseWorldInches("120’-0\"")).toBe(1440);
    expect(parseWorldInches("10’-6”")).toBe(126);
    expect(parseWorldInches("10′ 6″")).toBe(126);
  });

  it("reads them in the Distance pill and the wall fields too", () => {
    expect(parseTypedLength("12’6”", 1 / 96)).toBeCloseTo(150 / 96);
  });
});
