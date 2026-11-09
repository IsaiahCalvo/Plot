import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * The Board Schedule sits under the Enclosure Schedule on G's first Sheet when both fit (2026-11-09,
 * Oak Ridge walk W4), as Columbia SEC-I02 sets Enclosure, ACS Board, Power Supply and Power
 * Distribution down one sheet. `plot schedule sheets <job> board --own-sheet` puts it back on H01.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "4,14", "--closet", "MDF", "--model", "AC42");
});

const pagesIn = async (letter: string): Promise<string[]> => {
  const { pages } = await ok("page", "list", JOB);
  return pages.filter((page: { sheet: string }) => page.sheet.startsWith(letter)).map((page: { sheet: string; kind: string }) => `${page.sheet} ${page.kind}`);
};

describe("the Board Schedule shares the Enclosure Schedule's Sheet", () => {
  it("prints on G01 under the Enclosure Schedule, and Section H opens with the Panel Type page", async () => {
    expect((await pagesIn("G"))[0]).toBe("G01 enclosureSchedule");
    expect(await pagesIn("H")).toEqual(["H01 panelType"]);
    const sheets = await ok("sheet", "list", JOB);
    expect((sheets.sheets ?? sheets).find((one: { sheet: string }) => one.sheet === "G01").title).toBe("Schedules");
  });

  it("goes back to H01 with --own-sheet, the Panel Type page to H02, and shares again with --share, each as one step", async () => {
    const own = await ok("schedule", "sheets", JOB, "board", "--own-sheet");
    expect(own.label).toBe("Give the Board Schedule its own Sheet");
    expect(await pagesIn("H")).toEqual(["H01 boardSchedule", "H02 panelType"]);
    await ok("undo", JOB);
    expect(await pagesIn("H")).toEqual(["H01 panelType"]);
    await ok("redo", JOB);
    const share = await ok("schedule", "sheets", JOB, "board", "--share");
    expect(share.label).toBe("Let the Board Schedule share a Sheet");
    expect(await pagesIn("H")).toEqual(["H01 panelType"]);
  });

  it("takes its revisions along: a set issued with the Board Schedule on H01 shows them on G01", async () => {
    await ok("schedule", "sheets", JOB, "board", "--own-sheet");
    await ok("front", "add", JOB);
    await ok("front", "revision", JOB, "--description", "Issued for Submittal", "--by", "IC", "--date", "11/09/26", "--sheets", "H01");
    await ok("schedule", "sheets", JOB, "board", "--share");
    const front = await ok("front", "show", JOB);
    expect(front.issues[0].sheets).toEqual(["G01"]);
  });
});
