import { describe, expect, it } from "vitest";
import { patchRuns } from "../src/document/links/patch.ts";
import { SYSTEM_PRODUCTS, productNamedIn } from "../src/document/systems/products.ts";

/** The lists big jobs keep between reads (KAL-973): a kept answer must never outlive the list it came from. */
describe("KAL-973 kept answers on big jobs", () => {
  const run = (id: string, deviceId: string) => ({ id, slot: "patch", cableTypeId: null, a: { kind: "device", deviceId }, b: { kind: "open" } });

  it("reads a new run list afresh", () => {
    const first = { cableTypes: [], cableRuns: [run("r1", "d1")] } as never;
    const second = { cableTypes: [], cableRuns: [run("r2", "d1"), run("r3", "d2")] } as never;
    expect([...patchRuns(first).keys()]).toEqual(["d1"]);
    expect(patchRuns(second).get("d1")?.id).toBe("r2");
    expect(patchRuns(second).get("d2")?.id).toBe("r3");
    expect(patchRuns(first).get("d1")?.id).toBe("r1");
    expect(patchRuns(first)).toBe(patchRuns(first));
  });

  it("works the runs out again when the job's cable types change", () => {
    const cableRuns = [run("r1", "d1")];
    const before = patchRuns({ cableTypes: [], cableRuns } as never);
    expect(patchRuns({ cableTypes: [{ id: "x", code: "", name: "" }], cableRuns } as never)).not.toBe(before);
  });

  it("names a part by its model, and passes over one the caller rules out", () => {
    const part = [...SYSTEM_PRODUCTS.values()][0]!;
    expect(productNamedIn(part.model)).toBe(part);
    expect(productNamedIn(part.model, (product) => product !== part)).not.toBe(part);
    expect(productNamedIn("second floor hallway")).toBeNull();
  });
});
