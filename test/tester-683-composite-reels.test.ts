import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { boxesText } from "../src/document/set-schedules/bom.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";

/**
 * Cursor hunt (Dec 2), #683: a composite door cable was bought by the total feet. Seven 280 ft pulls (1,960 ft)
 * ordered 2 reels of 1000 ft, but a reel gives three 280 ft pulls and 160 ft left over, so the seventh door had
 * no whole pull. Composite reels now pack whole pulls, as #665 did for boxes and spools.
 */

const COMPOSITE = "Access Control Card Reader Door (OSDP) L1, L2, L3, L4";

describe("composite reels enough to pull every door whole (#683)", () => {
  it("adds a 500 ft reel for the seventh 280 ft pull", () => {
    expect(boxesText({ runs: 7, feet: 1960, measured: 7, pieces: Array(7).fill(280) }, COMPOSITE, true)).toBe("; order 2 reels of 1000 ft and 1 of 500 ft");
  });

  it("takes a 1000 ft reel when the last pulls don't fit on 500 ft", () => {
    // 400 ft pulls: two to a 1000 ft reel, so five take three reels and the fifth fits a 500 ft one;
    // 600 ft pulls: one to a reel, so three take three 1000 ft reels.
    expect(boxesText({ runs: 5, feet: 2000, measured: 5, pieces: Array(5).fill(400) }, COMPOSITE, true)).toBe("; order 2 reels of 1000 ft and 1 of 500 ft");
    expect(boxesText({ runs: 3, feet: 1800, measured: 3, pieces: Array(3).fill(600) }, COMPOSITE, true)).toBe("; order 3 reels of 1000 ft");
  });

  it("still orders by the total when the pulls pack tight", () => {
    expect(boxesText({ runs: 4, feet: 2000, measured: 4, pieces: [300, 700, 400, 600] }, COMPOSITE, true)).toBe("; order 2 reels of 1000 ft");
    expect(boxesText({ runs: 3, feet: 1450, measured: 3, pieces: [500, 450, 500] }, COMPOSITE, true)).toBe("; order 1 reel of 1000 ft and 1 of 500 ft");
    // 72.5 ft pulls: thirteen to a 1000 ft reel and six to a 500 ft one, so the twentieth takes a second 1000 ft reel.
    expect(boxesText({ runs: 20, feet: 1450, measured: 20, pieces: Array(20).fill(72.5) }, COMPOSITE, true)).toBe("; order 2 reels of 1000 ft");
    expect(boxesText({ runs: 6, feet: 310, measured: 6, pieces: Array(6).fill(310 / 6) }, COMPOSITE, true)).toBe("; order 1 reel of 500 ft");
    expect(boxesText({ runs: 1, feet: 75, measured: 1, pieces: [75] }, COMPOSITE, true)).toBe("; order 100 ft, cut length");
  });
});

describe("a job's seven 280 ft door pulls on the BOM (#683)", { timeout: 300_000 }, () => {
  const JOB = "Reels";
  let root = "";
  const ok = async (...argv: string[]): Promise<any> => {
    const reply = await runCommand(root, argv);
    if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
    return reply.result;
  };
  const doc = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));

  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-t683-"));
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "scale", JOB, "B01", "--scale", `1" = 20'-0"`);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--typical", "A1", ...[2, 3, 4, 5, 6, 7, 8].flatMap((x) => ["--at", `${x},2`]));
  }, 300_000);
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("orders whole pulls for the composite cable", async () => {
    for (let i = 1; i <= 7; i += 1) await ok("device", "set", JOB, `CR-1-0${i}`, "--cableLength", "280 ft");
    const rows = setScheduleOf(doc() as never, "bom").groups.flatMap((group) => group.rows);
    const reel = rows.find((one) => /reels? of 1000 ft/.test(String(one.cells.at(-1))));
    expect(reel?.cells.at(-1)).toMatch(/7 runs, 1,960 ft; order 2 reels of 1000 ft and 1 of 500 ft/);
  });
});
