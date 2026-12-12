import { describe, expect, it } from "vitest";
import { builtinWirings } from "../../src/document/circuit/builtins.ts";
import { checkCircuit } from "../../src/document/circuit/check.ts";

/**
 * Every Typical Plot ships passes the circuit checker: no shorts, no
 * unpowered device, no floating conductor, no wrong polarity, in any state of
 * its switches. A finding a typical keeps on purpose must be listed in its
 * `circuitExceptions` with a reason, and a listed exception must still match.
 */

const wirings = builtinWirings();

describe("built-in typicals pass the circuit checker", () => {
  it("covers doors, cameras, AV and the library", () => {
    const groups = new Set(wirings.map((w) => w.name.split(" ")[0]));
    expect([...groups]).toEqual(["Door", "Camera", "AV", "Network", "Library"]);
    expect(wirings.length).toBeGreaterThan(100);
  });

  it.each(wirings.map((w) => [w.name, w.spec] as const))("%s", (_name, spec) => {
    const { problems } = checkCircuit(spec);
    expect(problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    for (const x of spec.circuitExceptions ?? []) {
      expect(x.why.trim().length, `exception ${x.key} needs a reason`).toBeGreaterThan(20);
      expect(problems.some((p) => p.key === x.key), `exception ${x.key} no longer matches a finding`).toBe(true);
    }
  });

  it("gives every device terminal a role from its part definition", () => {
    const missing = new Set<string>();
    for (const { name, spec } of wirings) {
      for (const p of spec.parts) {
        if (p.role === "passThrough") continue;
        for (const t of p.terminals) if (!t.role) missing.add(`${name}: ${p.label} ${t.name}`);
      }
    }
    expect([...missing]).toEqual([]);
  });
});
