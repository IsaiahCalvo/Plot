import { expect, it } from "vitest";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { checkTypicalSpec } from "../src/agent/check.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { cableTypeIdFor } from "../src/document/cable-types.ts";

it.each([
  ["Q19", ["A13", "E2"]],
  ["V93", ["A13"]],
  ["V94", ["E2", "U1H"]],
  ["V95", ["A13"]],
] as const)("%s draws its wiring and counts field runs once", (code, cables) => {
  const typicals = builtinTypicalsLibrary().typicals.filter((typical) => typical.wiring?.code === code);
  expect(typicals).toHaveLength(1);
  const typical = typicals[0]!;
  const check = checkTypicalSpec(typical.wiring!);
  expect(check.pass, JSON.stringify(check)).toBe(true);
  expect(check.drawing.undrawn).toEqual([]);
  expect(typical.defaultCable).toEqual({
    kind: "list", items: cables.map((cable) => ({ cableTypeId: cableTypeIdFor(cable), count: 1 })),
  });
  const numbers = generateTypical(typical.wiring!).drawing.prims.flatMap((primitive) =>
    primitive.t === "text" ? primitive.s.match(/^\d+\.\s/) ?? [] : [],
  );
  expect(numbers).toEqual(["1. ", "2. ", "3. "]);
});
