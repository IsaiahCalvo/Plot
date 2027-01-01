import { describe, expect, it } from "vitest";
import { squaredRoute } from "../src/document/pathway-square.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** Home runs squared up, so no run cuts a room corner to corner (Nov 9 look pass, gap 12: Fort Lee, CPC Annex). */

describe("squaredRoute", () => {
  it("puts an elbow in a slanted leg, the long way first, and keeps both ends", () => {
    expect(squaredRoute([{ xIn: 1, yIn: 1 }, { xIn: 6, yIn: 3 }])).toEqual([{ xIn: 1, yIn: 1 }, { xIn: 6, yIn: 1 }, { xIn: 6, yIn: 3 }]);
    expect(squaredRoute([{ xIn: 1, yIn: 1 }, { xIn: 2, yIn: 5 }])).toEqual([{ xIn: 1, yIn: 1 }, { xIn: 1, yIn: 5 }, { xIn: 2, yIn: 5 }]);
  });

  it("leaves a square route alone and drops a point in the middle of a straight run", () => {
    const square = [{ xIn: 1, yIn: 1 }, { xIn: 5, yIn: 1 }, { xIn: 5, yIn: 4 }];
    expect(squaredRoute(square)).toEqual(square);
    expect(squaredRoute([{ xIn: 1, yIn: 1 }, { xIn: 3, yIn: 1 }, { xIn: 5, yIn: 1 }])).toEqual([{ xIn: 1, yIn: 1 }, { xIn: 5, yIn: 1 }]);
  });

  it("squares to a building turned on its plan: every leg runs along or across it", () => {
    const deg = 35;
    const out = squaredRoute([{ xIn: 7.7, yIn: 9.5 }, { xIn: 10.8, yIn: 11.1 }, { xIn: 13.8, yIn: 8.5 }], deg);
    expect(out[0]).toEqual({ xIn: 7.7, yIn: 9.5 });
    expect(out[out.length - 1]).toEqual({ xIn: 13.8, yIn: 8.5 });
    for (let i = 1; i < out.length; i += 1) {
      const angle = (Math.atan2(out[i]!.yIn - out[i - 1]!.yIn, out[i]!.xIn - out[i - 1]!.xIn) * 180) / Math.PI;
      const off = (((angle - deg) % 90) + 90) % 90;
      expect(Math.min(off, 90 - off)).toBeLessThan(0.5);
    }
  });
});

const { ok } = useJob(async (cli) => {
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5");
});

describe("plot pathway --square", () => {
  it("draws a home run square, and squares one already drawn", async () => {
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "5,5 9,7", "--square");
    expect((await ok("pathway", "list", JOB))[0].points).toEqual([[5, 5], [9, 5], [9, 7]]);
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "2,2 3,8");
    await ok("pathway", "edit", JOB, "B01/2", "--square");
    expect((await ok("pathway", "list", JOB))[1].points).toEqual([[2, 2], [2, 8], [3, 8]]);
  });
});
