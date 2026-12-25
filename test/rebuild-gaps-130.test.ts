import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-130-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]) => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r; };
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, readdirSync(path.join(root, job)).find((n) => n.endsWith(".plt"))!), "utf8"));

/** ClickUp rebuild job 130 (Hillside rec building) gap 4: swap-part doubled a telephoto suffix in the heading. */
describe("rebuild gap 130-4", () => {
  it("swaps CB53-TE in a heading for CB63-TE, not CB63-TE-TE", async () => {
    await ok("job", "new", "J", "--name", "J");
    await ok("device", "add", "J", "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "Q1");
    await ok("typical", "edit", "J", "Q1", "--subtitle", "Verkada CB53-TE Telephoto Bullet");
    await ok("typical", "swap-part", "J", "Q1", "1", "--part", "CB63-TE");
    const q1 = docOf("J").typicals.find((t) => t.family === "Q" && t.number === 1)!;
    expect(q1.subtitle).toBe("Verkada CB63-TE Telephoto Bullet");
  }, 60_000);
});

describe("rebuild gap 130-1: --edc-visio on Hillside's small symbols", () => {
  it("takes a 3 pt mark, keeps a dot on a bigger dot as one symbol, and names an intercom in a camera colour by its letters", async () => {
    const { edcVisioMarkersOf } = await import("../src/agent/edc-visio.ts");
    const fill = (x0: number, y0: number, w: number, h: number, color: string) => ({ x0, y0, x1: x0 + w, y1: y0 + h, color, alpha: 1 });
    const fills = [
      fill(375, 181, 3, 3, "#ea700d"), // C-1-10: a CH63-E's 3 pt mark
      fill(854, 237, 12, 12, "#ee0000"), fill(862, 246, 6, 6, "#ee0000"), // C-1-17: one CY63-E, two dots
      fill(400, 300, 6, 6, "#ffff00"), fill(500, 300, 6, 6, "#ffff00"), fill(600, 300, 6, 6, "#ffff00"), // two CD53, one intercom
    ];
    const words = [
      { text: "C-1-10", x: 376, y: 173 }, { text: "C-1-17", x: 857, y: 262 }, { text: "N-1-03", x: 872, y: 218 },
      { text: "C-1-07", x: 403, y: 315 }, { text: "C-1-08", x: 503, y: 315 }, { text: "IC-1-01", x: 603, y: 315 },
    ];
    const points = edcVisioMarkersOf(fills, words);
    // With no legend, one set of letters in three colors is three kinds, named by color (job 169 gap 13).
    expect(points.map((p) => [p.tag, Math.round(p.x), Math.round(p.y), p.category])).toEqual([
      ["C-1-07", 403, 303, "C-1 yellow"], ["C-1-08", 503, 303, "C-1 yellow"], ["C-1-10", 377, 183, "C-1 orange"], ["C-1-17", 860, 243, "C-1 red"], ["IC-1-01", 603, 303, "IC-1"],
    ]);
  });
});

describe("rebuild gap 130-3: a spec copy keeps its rows' part numbers", () => {
  it("typical new from spec from keeps a patched row; a part whose words changed takes its new words", async () => {
    await ok("job", "new", "K", "--name", "K");
    await ok("device", "add", "K", "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "N1");
    await ok("typical", "edit", "K", "N1", "--patch", JSON.stringify({ parts: [{ key: 1, maker: "Verkada", partNumber: "CH63-E", description: "Multisensor Camera" }] }));
    const spec = path.join(root, "n1.json");
    await ok("spec", "from", "K", "N1", "--out", spec);
    const file = JSON.parse(readFileSync(spec, "utf8"));
    expect(file.rows.find((r: { key: number }) => r.key === 1)).toMatchObject({ maker: "Verkada", partNumber: "CH63-E" });
    await ok("typical", "new", "K", "--kind", "camera", "--wiring", spec);
    const doc = docOf("K");
    const copy = doc.typicals.filter((t) => t.family === "N").at(-1)!;
    expect(copy.parts.find((p) => p.key === 1)).toMatchObject({ maker: "Verkada", partNumber: "CH63-E", description: "Multisensor Camera" });
    // The same file with key 1's words changed: that row follows the words.
    const keyed = file.parts.find((p: { keyText?: string; label: string }) => (p.keyText ?? p.label).trim() === file.rows.find((r: { key: number }) => r.key === 1).words);
    keyed.keyText = "Mount, Axis T91B47";
    writeFileSync(spec, JSON.stringify(file));
    await ok("typical", "new", "K", "--kind", "camera", "--wiring", spec);
    const third = docOf("K").typicals.filter((t) => t.family === "N").at(-1)!;
    expect(third.parts.find((p) => p.key === 1)?.partNumber).toBe("T91B47");
  }, 90_000);
});

describe("rebuild gap 122-4: the large arm on a wall buys Verkada's square box", () => {
  it("R9 keys ACC-MNT-SJBOX-1; the corner R14 keeps its unbought box", async () => {
    const { builtinTypicalsLibrary } = await import("../src/document/typicals-builtin.ts");
    const lib = builtinTypicalsLibrary().typicals;
    const box = (n: number) => lib.find((t) => t.family === "R" && t.number === n)!.parts.find((p) => /junction box|SJBOX/i.test(`${p.description} ${p.partNumber}`));
    expect(box(9)).toMatchObject({ maker: "Verkada", partNumber: "ACC-MNT-SJBOX-1", byOthers: false });
    expect(box(14)?.partNumber).toBe("");
  });
});

describe("rebuild gap 112-8: a renumber rewrites a range of codes in the words", () => {
  it("swaps 'Types V18 to V20', 'through' and a dash", async () => {
    const { swapCodeRefs } = await import("../src/document/typical-numbers.ts");
    const codes = new Map([["V18", "V1"], ["V19", "V2"], ["V20", "V3"]]);
    expect(swapCodeRefs("Types V18 to V20 share the amp.", codes)).toBe("Types V1 to V3 share the amp.");
    expect(swapCodeRefs("Type V18 through V20.", codes)).toBe("Type V1 through V3.");
    expect(swapCodeRefs("Types V18–V20", codes)).toBe("Types V1–V3");
    expect(swapCodeRefs("Type V18 to Zone 1", codes)).toBe("Type V1 to Zone 1");
  });
});

describe("rebuild gap 130-6: an existing switch that gives PoE++ needs no injectors", () => {
  it("names the fix on the injector, and a switch whose words say 802.3bt drops it from the wall and the BOM", async () => {
    await ok("job", "new", "P", "--name", "P");
    await ok("device", "add", "P", "--block", "C", "--sheet", "B01", "--at", "5,5", "--model", "CH63-E");
    await ok("closet", "add", "P", "--name", "MDF", "--floor", "1");
    const boxes = async () => ((await ok("gear", "list", "P")) as any).result.closets[0].boxes as any[];
    const injector = (await boxes()).find((box) => box.kind === "poeInjector");
    expect(injector.why).toContain("When the closet's switch already gives PoE++, say so with gear set on the switch");
    await ok("gear", "set", "P", "MDF", "SW-MDF", "--model", "Existing", "--description", "Owner's existing switch, 802.3bt (PoE++) ports", "--by", "others");
    expect((await boxes()).some((box) => box.kind === "poeInjector")).toBe(false);
    expect(JSON.stringify(((await ok("schedule", "show", "P", "bom")) as any).result)).not.toContain("ACC-POE-60WHS");
  }, 60_000);
});
