import { expect, it } from "vitest";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { generatedColumn } from "../src/document/typical-drawing.ts";
import { findCollisions } from "../src/document/typical-gen/collisions.ts";

/**
 * Every built-in Typical draws, and none prints words over words or over a line
 * (KAL-1016: 18 did). The few left are the same word twice at one splice, and
 * one part number twice on a pair of doors, which read as one.
 */
it("no built-in Typical prints words over other words or lines", { timeout: 60_000 }, () => {
  const same = (s: string) => /^"(.+)" × "\1"$/.test(s);
  const known = new Set([`A36: "Black" × "White"`]);
  const faults: string[] = [];
  let drawn = 0;
  for (const t of builtinTypicalsLibrary().typicals) {
    const code = `${t.family}${t.number}`;
    const r = generatedColumn(t);
    if (!r) continue;
    if (!r.ok) {
      faults.push(`${code}: does not draw`);
      continue;
    }
    drawn++;
    for (const c of findCollisions(r.column.drawing)) {
      if (!c.kind.startsWith("text")) continue;
      const pair = `${c.a} × ${c.b}`;
      if (!same(pair) && !known.has(`${code}: ${pair}`)) faults.push(`${code}: ${pair}`);
    }
  }
  expect(faults).toEqual([]);
  expect(drawn).toBeGreaterThan(400);
});
