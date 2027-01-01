import { describe, expect, it, vi } from "vitest";
import { importManyFiles } from "../src/shell/home-import-many.ts";

vi.mock("../src/sheet/dxf-plan.ts", () => ({}));
vi.mock("../src/sheet/underlay-source.ts", () => ({}));
vi.mock("../src/shell/home-toast.ts", () => ({ hideHomeToast: vi.fn(), showHomeToast: vi.fn() }));

describe("several files brought into Home at once (KAL-1016)", () => {
  it("brings in each backup as its own job, and names the one it can't read", async () => {
    const kept: string[] = [];
    const make = vi.fn();
    const files = ["North.plt", "South.PLT", "bad.plt", "walk.kvjob"].map((name) => new File(["x"], name));
    const result = await importManyFiles(files, make, async (file) => {
      if (file.name === "bad.plt") throw new Error("This is not a Plot job file.");
      kept.push(file.name);
    });
    expect(kept).toEqual(["North.plt", "South.PLT"]);
    expect(make).not.toHaveBeenCalled();
    expect(result.made).toBe(2);
    expect(result.left.map((each) => each.name)).toEqual(["bad.plt", "walk.kvjob"]);
    expect(result.left[0]!.why).toBe("This is not a Plot job file.");
  });
});
