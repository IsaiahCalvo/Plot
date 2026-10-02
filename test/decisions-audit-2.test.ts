import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { applyAction } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { blockList } from "../src/agent/describe.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalHasForm } from "../src/document/typical-drawing.ts";
import { detailItems } from "../src/document/detail-layout.ts";
import { clockChecks } from "../src/document/systems/clock-check.ts";
import { typicalCode, type Typical } from "../src/document/typicals.ts";

/**
 * Fixes from the second decisions audit (docs/ui/build-v4/DECISIONS-AUDIT-2.md),
 * each against the ruling it broke.
 */

const { ok } = useJob();

describe("decisions audit 2", () => {
  it("prints every library Typical that carries its wiring, not 'Typical to be issued' (scope round, 2026-10-01)", () => {
    const wired = builtinTypicalsLibrary().typicals.filter((t) => t.wiring);
    const codes = wired.map(typicalCode);
    // The paging, LENS and clock families, and the door starting points A2, A3 and A5.
    for (const code of ["A2", "A3", "A5", "V1", "V11", "V17", "X1", "X6", "X12", "Z1", "Z8"]) expect(codes).toContain(code);
    const placeholders = wired.filter((t) => t.drawing.kind !== "image" && !typicalHasForm(t)).map(typicalCode);
    expect(placeholders).toEqual([]);
  });

  it("keeps a note's own number: '1. One clock', never '1. 1. One clock'", () => {
    const z2 = builtinTypicalsLibrary().typicals.find((t) => typicalCode(t) === "Z2")!;
    const words: Typical = { ...z2, drawing: { kind: "none" }, notes: ["1. One clock per classroom.", "2. Two D cells."] };
    const texts = detailItems({ typicals: [words], cableTypes: [], columns: 1, w: 20, h: 20 })
      .flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(texts).toContain("1. One clock per classroom.");
    expect(texts.some((text) => /^\d+\. \d+\. /.test(text))).toBe(false);
  });

  it("lists the default Typical a Block's next Device takes, before the first one copies it in", () => {
    const doc = newProjectDocument({ name: "School" });
    const blocks = new Map(blockList(doc).map((b) => [b.block, b.defaultTypical]));
    expect(blocks.get("LDB")).toBe("X1");
    expect(blocks.get("ST-E")).toBe("X6");
    expect(blocks.get("SPK")).toBe("V11");
    expect(blocks.get("C")).toBe("N1");
  });

  it("gives a backbone added with no cables the uplink rule: CAT6 in a building, OM3 fiber between buildings", async () => {
    await ok("closet", "add", JOB, "--floor", "1");
    await ok("closet", "add", JOB, "--floor", "2");
    await ok("closet", "add", JOB, "--floor", "3");
    await ok("closet", "add", JOB, "--floor", "1", "--building", "Gym", "--name", "IDF G");
    await ok("riser", "backbone", "add", JOB, "--from", "IDF 1", "--to", "IDF 2");
    await ok("riser", "backbone", "add", JOB, "--from", "IDF 2", "--to", "IDF G");
    const riser = await ok("riser", "show", JOB);
    const cables = (from: string, to: string) => riser.backbones.find((b: any) => b.from === from && b.to.startsWith(to))?.cables;
    expect(cables("IDF 1", "IDF 2")).toBe("A1");
    expect(cables("IDF 2", "IDF G")).toBe("N1");
  });

  it("says 'takes its time' for one wireless clock with no master", () => {
    let doc = newProjectDocument({ name: "School" });
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId: "block-cw", xIn: 3, yIn: 5 } });
    const text = clockChecks(doc).map((f) => f.text).join("\n");
    expect(text).toMatch(/CW-1-01 takes its time from one\./);
  });
});
