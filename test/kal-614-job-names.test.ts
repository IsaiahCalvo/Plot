import { describe, expect, it } from "vitest";
import { withoutPltExtension } from "../src/document/names.ts";

/** KAL-614: a job named "Job.plt" made Job.plt/Job.plt.plt. */
describe("a typed job name", () => {
  it("drops a .plt the user typed, since Plot adds it", () => {
    expect(withoutPltExtension("Job.plt")).toBe("Job");
    expect(withoutPltExtension("Smith Co .PLT ")).toBe("Smith Co");
  });

  it("keeps every other name as typed", () => {
    expect(withoutPltExtension("Woodland Park Library")).toBe("Woodland Park Library");
    expect(withoutPltExtension("plt yard")).toBe("plt yard");
    expect(withoutPltExtension("Job.pltx")).toBe("Job.pltx");
  });
});
