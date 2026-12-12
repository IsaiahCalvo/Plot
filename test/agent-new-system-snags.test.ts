import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { lintSpec, unknownJacks } from "../src/agent/lint.ts";
import { defaultStencil } from "../src/document/device.ts";
import { addBlockToStencil } from "../src/document/block-add.ts";
import { parseWiring } from "../src/document/typical-wiring-parse.ts";
import { cordPlug } from "../src/document/typical-gen/av-wiring-draw.ts";
import { wrap, pt, TEXT } from "../src/document/typical-gen/geometry.ts";
import { AMP } from "../src/document/typical-gen/presets/av-head-parts.ts";
import { HEAD_END_V10 } from "../src/document/typical-gen/presets/av-head.ts";
import { generateTypical } from "../src/document/typical-gen/index.ts";

/**
 * The snags a fresh agent hit bringing in the Algo 8301 paging adapter
 * (docs/ui/build-v4/agent-native/proof-algo-8301.md): jack values, blank
 * terminal labels, the subtitle on a render, the TPU60B's strips, a Block
 * for a new device kind, and cables with no code.
 */

let root = "";
const JOB = "Algo Test";

async function run(...argv: string[]) {
  return runCommand(root, argv);
}
async function ok(...argv: string[]): Promise<any> {
  const reply = await run(...argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-agent-snags-"));
  await ok("job", "new", JOB, "--name", "Algo Test");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

const part = (jack: string) => ({
  id: "PA", kind: "pagingInterface", label: "IP Paging Adapter", productId: "Algo 8301", size: { w: 7.1, h: 4.3, d: 1.3 },
  mount: { heightIn: 44, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [{ name: "ETHERNET", jack: "rj45", role: "data" }, { name: "LINE OUT XLR", text: "LINE OUT", jack, role: "signal" }],
});

describe("snag 7: jack values", () => {
  it("part check takes xlr and 3.5mm and stops an unknown jack, naming the ones Plot knows", async () => {
    const file = path.join(root, "p.json");
    for (const jack of ["xlr", "3.5mm"]) {
      writeFileSync(file, JSON.stringify(part(jack)));
      expect((await ok("part", "check", file)).pass).toBe(true);
    }
    writeFileSync(file, JSON.stringify(part("speakon")));
    const bad = await run("part", "check", file);
    expect(bad.ok).toBe(false);
    expect(!bad.ok && bad.error).toMatch(/LINE OUT XLR has jack "speakon".*rj45, rj11, barrel, xlr, 3\.5mm, n, bnc, lc, hdmi, cord/); // #705 added BNC and LC (#843)
    expect(unknownJacks([part("speakon")])).toHaveLength(1);
  });

  it("keeps an XLR jack through a file and draws its plug as a plain box", () => {
    const parsed = parseWiring({ context: { kind: "av" }, parts: [part("xlr")], cables: [] })!;
    expect(parsed.parts[0]!.terminals[1]!.jack).toBe("xlr");
    expect(cordPlug("xlr", 1, 1, true)[0]).toMatchObject({ t: "rect", tag: "plug:xlr" });
    expect(cordPlug("3.5mm", 1, 1, true)[0]).toMatchObject({ t: "rect", tag: "plug:3.5mm" });
  });
});

describe("snag 9: a blank terminal label", () => {
  it("keeps text \"\" (and \" \") as a blank, so the screw prints nothing", () => {
    const parsed = parseWiring({ context: { kind: "av" }, cables: [], parts: [{ ...AMP, terminals: [
      { name: "MUSIC MUTE 1", text: "", strip: "MUSIC MUTE", role: "signal" },
      { name: "MUSIC MUTE 2", text: " ", role: "signal" },
    ] }] })!;
    expect(parsed.parts[0]!.terminals.map((t) => t.text)).toEqual(["", ""]);
  });

  it("prints MUSIC MUTE once, over two unmarked screws", () => {
    const spec = { ...HEAD_END_V10, avLines: [...HEAD_END_V10.avLines!, { cable: "MM", from: { part: "UTI1", lands: ["NO", "AUXCOM"] }, drops: [{ part: "AMP", lands: ["MUSIC MUTE 1", "MUSIC MUTE 2"] }] }],
      cables: [...HEAD_END_V10.cables, { id: "MM", code: "", tickText: "Mute Pair", inRack: true, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] }] };
    const words = generateTypical(spec).drawing.prims.filter((p) => p.t === "text").map((p) => (p as { s: string }).s);
    expect(words.filter((s) => s === "MUSIC MUTE")).toHaveLength(1);
    expect(words.some((s) => /MUSIC MUTE \d/.test(s))).toBe(false);
  });
});

describe("snag 11: the render follows the Typical's heading", () => {
  it("prints --subtitle on the AV render's title", async () => {
    const spec = path.join(root, "v10.json");
    await ok("spec", "preset", "AV V10", "--out", spec);
    await ok("typical", "new", JOB, "--kind", "av", "--wiring", spec, "--subtitle", "IP Paging Adapter to Paging Amplifier");
    const out = await ok("typical", "render", JOB, "V10", "--out", path.join(root, "v1.svg"));
    expect(readFileSync(out.svg, "utf8")).toContain("Paging Type V10 Detail: IP Paging Adapter to Paging Amplifier");
  });

  it("numbers AV notes typed without numbers", async () => {
    const spec = path.join(root, "v10.json");
    await ok("spec", "preset", "AV V10", "--out", spec);
    await ok("typical", "new", JOB, "--kind", "av", "--wiring", spec);
    await ok("typical", "edit", JOB, "V10", "--note", "Plug the amplifier into the rack power strip.", "--note", "Keep the shorting clip in place.");
    const out = await ok("typical", "render", JOB, "V10", "--out", path.join(root, "v1.svg"));
    const svg = readFileSync(out.svg, "utf8");
    expect(svg).toContain("1. Plug the amplifier");
    expect(svg).toContain("2. Keep the shorting clip");
  });

  it("keeps a number and its unit on one line", () => {
    const lines = wrap("The relay is normally open, rated 30 V, 50 mA max, at 600 Ω.", TEXT.body, pt(80));
    expect(lines.every((s) => !/^(V|mA|Ω)\b/.test(s))).toBe(true);
  });
});

describe("snag 13: the TPU60B as Bogen prints it", () => {
  it("has MUSIC MUTE over two blank screws and a TEL BAL strip", () => {
    const t = AMP.terminals;
    expect(t.filter((x) => x.name.startsWith("MUSIC MUTE")).map((x) => [x.text, x.strip ?? null])).toEqual([["", "MUSIC MUTE"], ["", null]]);
    expect(t.find((x) => x.name === "TEL T")?.strip).toBe("TEL BAL");
  });
});

describe("snag 14: a Block for a new device kind", () => {
  it("ships paging Blocks every job has", async () => {
    expect(defaultStencil().blocks.map((b) => b.name)).toEqual(expect.arrayContaining(["SPK", "AMP", "PA"]));
    const found = await ok("block", "find", JOB, "paging adapter");
    expect(found.found.map((b: { block: string }) => b.block)).toContain("PA");
  });

  it("adds a Block with its own tag prefix and Category, then a Device of it", async () => {
    await ok("block", "add", JOB, "--name", "CLK", "--figure", "equipment", "--category", "Clocks");
    const blocks = await ok("block", "list", JOB);
    expect(blocks.find((b: { block: string }) => b.block === "CLK")).toMatchObject({ category: "Clocks" });
    await ok("device", "add", JOB, "--block", "CLK");
    expect((await ok("device", "list", JOB))[0].device).toMatch(/^CLK-1-01$/);
    const again = await run("block", "add", JOB, "--name", "clk", "--figure", "equipment");
    expect(!again.ok && again.error).toMatch(/already has a Block named CLK/);
    expect(() => addBlockToStencil(defaultStencil(), { name: "X", figure: "toaster" })).toThrow(/Pick a figure Plot draws/);
  });
});

describe("snag 15: cables with no code", () => {
  it("shows an empty code as no code, and stops a field cable without one", async () => {
    const file = path.join(root, "v10.json");
    await ok("spec", "preset", "AV V10", "--out", file);
    const checked = await ok("spec", "check", file);
    expect(checked.parts.cables.find((c: { id: string }) => c.id === "GND").code).toBe("no code");
    const spec = JSON.parse(readFileSync(file, "utf8"));
    spec.cables.find((c: { id: string }) => c.id === "U1").code = "";
    writeFileSync(file, JSON.stringify(spec));
    const bad = await ok("spec", "check", file);
    expect(bad.pass).toBe(false);
    expect(bad.lint.join(" ")).toMatch(/cable U1 runs in the field but has no code/);
    expect(lintSpec(parseWiring(spec)!).errors).toHaveLength(1);
  });
});
