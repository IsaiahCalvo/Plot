import { afterEach, describe, expect, it } from "vitest";

import { editArgsCardHtml } from "../src/sheet/edit-bar.ts";
import { ARGS } from "../src/sheet/edit-spec.ts";
import { endEdit, modeOf, setMode, startEdit } from "../src/sheet/edit-state.ts";
import { parseTypedLength } from "../src/sheet/canvas-feedback.ts";

const SCALE = 3 / 64 / 12;

function shown(scale: number | null): string {
  const text = /data-kind="(?:length|point)"[^>]*placeholder="([^"]*)"/.exec(editArgsCardHtml(scale !== null, scale))?.[1] ?? "";
  return text.replaceAll("&quot;", '"');
}

afterEach(() => endEdit());

describe("An empty length field shows the size the command uses", () => {
  for (const tool of ["fillet", "chamfer", "ttr"] as const) {
    it(`${tool}: typing the shown words gives the same size as typing nothing`, () => {
      startEdit(tool, "B1", false);
      expect(parseTypedLength(shown(SCALE), SCALE)).toBeCloseTo(Number(ARGS.radius.fallback), 3);
      // 2'-5 3/8" is longer than a number, so its pill is the wide one.
      expect(editArgsCardHtml(true, 0.0085)).toContain("has-hint");
      expect(shown(null)).toBe(ARGS.radius.fallback);
    });
  }

  it("divide by length does too", () => {
    startEdit("divide", "B1", false);
    const was = modeOf("divide");
    setMode("divide", "length");
    expect(parseTypedLength(shown(SCALE), SCALE)).toBeCloseTo(Number(ARGS.length.fallback), 3);
    setMode("divide", was);
  });
});
