import { describe, expect, it } from "vitest";
import { lintSpec } from "../src/agent/lint.ts";
import { typicalWiring } from "../src/document/typical-gen-input.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";

/** Hub, Clifton Q5 (2026-11-12): `"keyed": false` on a part a fixed scene keys left the page and the parts list at odds. */
describe("a fixed scene's key list", () => {
  const scenes = builtinTypicalsLibrary().typicals.flatMap((t) => {
    const wiring = typicalWiring(t as never);
    return wiring?.scene ? [{ code: typicalCode(t as never), wiring }] : [];
  });
  const said = (spec: Parameters<typeof lintSpec>[0]) => JSON.stringify(lintSpec(spec)).includes("fixed one");

  it("passes every library scene as it ships", () => {
    expect(scenes.length).toBeGreaterThan(5);
    expect(scenes.filter((one) => said(one.wiring)).map((one) => one.code)).toEqual([]);
  });

  it("refuses keyed false on a part the scene keys", () => {
    const q5 = scenes.find((one) => one.code === "Q5")!.wiring;
    const off = { ...q5, parts: q5.parts.map((part) => (part.kind === "surgeProtector" ? { ...part, keyed: false } : part)) };
    expect(said(off)).toBe(true);
  });
});
