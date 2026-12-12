// KAL-698 (Black Horse Pike, hub job 169 gap 8): a booster head end's donor antennas are parts of its Typical, so they
// had no spot on a plan; the rebuild typed EXT-1..8 as Text and the donor runs printed 40-70 ft guesses. A part of a
// Device's Typical now takes a spot on a plan (`plot device part`), tied to that head end and that part, with its tag
// and aim, and the donor run is measured from it to the head end's closet plus the drop down the riser.
import { describe, expect, it } from "vitest";
import { openJob } from "../src/agent/session.ts";
import { aimBearingDeg, normalAim, nextPartTag, parsePartSpots } from "../src/document/part-spots.ts";
import { beamDirection } from "../src/document/print-part-spots.ts";
import { estimateFeet } from "../src/document/set-schedules/route-estimate.ts";
import { boosterJob, cellsOf, type Ok } from "./rebuild-gaps-169-job.ts";

/** Head end WP-1-01 and one antenna on B01, homed to the MDF, a scaled roof plan B04 with the MDF's riser spot at 10,10. */
async function roofJob(ok: Ok): Promise<number> {
  await ok("device", "add", "B", "--block", "BDA", "--sheet", "B01", "--at", "4,4");
  await ok("device", "add", "B", "--block", "END", "--sheet", "B01", "--at", "9,4");
  await ok("sheet", "add", "B", "--section", "B", "--name", "Roof Plan", "--floor", "R");
  await ok("sheet", "scale", "B", "B02", "--scale", '1" = 20\'-0"');
  await ok("closet", "spot", "B", "MDF", "--sheet", "B02", "--at", "10,10", "--riser");
  // 1" = 20'-0" printed on 11x17 is 9.17 ft per Viewport inch (sheet scale's help: 1" = 40'-0" is 18.33).
  return 18.333 / 2;
}

const donorRows = async (ok: Ok) => cellsOf(await ok("schedule", "show", "B", "cable")).filter((row) => /^WP-/.test(row.From ?? ""));

describe("a head end's donor antennas placed on the roof plan (KAL-698)", () => {
  it("places each donor with its tag and aim, numbers EXT-n by itself, and keeps them through a reopen", async () => {
    await boosterJob(async (ok, root) => {
      await roofJob(ok);
      const placed = await ok("device", "part", "B", "WP-1-01", "DON", "--sheet", "B02", "--at", "13,10", "--aim", "east");
      expect(placed.devices[0].parts[0].spot).toEqual({ sheet: "B02", at: [13, 10], tag: "EXT-1", aim: "E" });
      await ok("device", "part", "B", "WP-1-01", "DON2", "--sheet", "B02", "--at", "7,10", "--aim", "W");
      const view = await ok("device", "part", "B", "WP-1-01");
      expect(view.parts.map((part: { part: string; spot: { tag: string } | null }) => [part.part, part.spot?.tag])).toEqual([["DON", "EXT-1"], ["DON2", "EXT-2"]]);
      expect(view.otherParts).toContain("AMP");
      const device = openJob(root, "B").document.devices.find((item) => item.name === "WP-1-01")!;
      expect(device.partSpots?.map((spot) => [spot.partId, spot.tag, spot.aim])).toEqual([["DON", "EXT-1", "E"], ["DON2", "EXT-2", "W"]]);
      // --aim alone changes a placed part; --clear takes it off the plan.
      await ok("device", "part", "B", "WP-1-01", "DON2", "--aim", "250");
      expect((await ok("device", "part", "B", "WP-1-01")).parts[1].spot.aim).toBe("250°");
      await ok("device", "part", "B", "WP-1-01", "DON2", "--clear");
      expect((await ok("device", "part", "B", "WP-1-01")).parts[1].spot).toBeNull();
    });
  });

  it("refuses a part the Typical lacks, a first spot with no plan, and an aim that is no direction", async () => {
    await boosterJob(async (ok) => {
      await roofJob(ok);
      await expect(ok("device", "part", "B", "WP-1-01", "DON9", "--sheet", "B02", "--at", "5,5")).rejects.toThrow(/no part DON9. Its parts: DON, .*DON2/);
      await expect(ok("device", "part", "B", "WP-1-01", "DON", "--tag", "EXT-9")).rejects.toThrow(/no spot yet: give --sheet and --at/);
      await expect(ok("device", "part", "B", "WP-1-01", "DON", "--sheet", "B02", "--at", "5,5", "--aim", "sideways")).rejects.toThrow(/no direction/);
    });
  });

  it("measures the donor run from its spot to the closet's riser on that plan, plus the drop to the closet's floor", async () => {
    await boosterJob(async (ok) => {
      const fpi = await roofJob(ok);
      expect((await donorRows(ok))[0]!.To).toBe("Donor Antenna 1");
      await ok("device", "part", "B", "--from", JSON.stringify([
        { device: "WP-1-01", part: "DON", sheet: "B02", at: "16,10", tag: "EXT-1", aim: "E" },
        { device: "WP-1-01", part: "DON2", sheet: "B02", at: [10, 13], aim: "W" },
      ]));
      const rows = await donorRows(ok);
      // The roof is one floor over the top floor (14 ft); square across, slack, up to the next 5 ft.
      expect(rows.map((row) => row.Length)).toEqual([`${estimateFeet(6 * fpi + 14)} ft`, `${estimateFeet(3 * fpi + 14)} ft`]);
      expect(rows[0]!.Pathway).toBe("Estimate: EXT-1 on B02 to MDF, down 1 floor");
      expect(rows.map((row) => row.To)).toEqual(["Donor Antenna 1 (EXT-1)", "Donor Antenna 2 (EXT-2)"]);
    });
  });

  it("keeps the old estimate for a donor with no spot, and for a spot on a plan that shows no closet", async () => {
    await boosterJob(async (ok) => {
      await roofJob(ok);
      await ok("sheet", "add", "B", "--section", "B", "--name", "Penthouse", "--floor", "R");
      await ok("sheet", "scale", "B", "B03", "--scale", '1" = 20\'-0"');
      const before = await donorRows(ok);
      await ok("device", "part", "B", "WP-1-01", "DON", "--sheet", "B03", "--at", "6,6");
      const rows = await donorRows(ok);
      expect(rows.map((row) => [row.Length, row.Pathway])).toEqual(before.map((row) => [row.Length, row.Pathway]));
      expect(rows[0]!.To).toBe("Donor Antenna 1 (EXT-1)");
    });
  });
});

describe("part spot words (KAL-698)", () => {
  it("reads compass words and degrees, and points the beam with the plan's north", () => {
    expect([normalAim("west"), normalAim("nw"), normalAim("95"), normalAim("-90°"), normalAim("up"), normalAim("")]).toEqual(["W", "NW", "95°", "270°", null, null]);
    expect([aimBearingDeg("E"), aimBearingDeg("250°"), aimBearingDeg(undefined)]).toEqual([90, 250, null]);
    const east = beamDirection({}, 90);
    expect([Math.round(east.dx), Math.abs(Math.round(east.dy))]).toEqual([1, 0]);
    const turned = beamDirection({ north: { deg: 90 } }, 0);
    expect([Math.round(turned.dx), Math.abs(Math.round(turned.dy))]).toEqual([1, 0]);
  });

  it("drops a damaged spot and a second spot for one part as it reads a file", () => {
    const read = parsePartSpots([{ partId: "DON", sheetId: "s", xIn: 1, yIn: 2, tag: "EXT-1", aim: "east" }, { partId: "DON", sheetId: "s", xIn: 3, yIn: 4, tag: "x" }, { partId: "SP", xIn: 1 }]);
    expect(read.partSpots).toEqual([{ partId: "DON", sheetId: "s", xIn: 1, yIn: 2, tag: "EXT-1", aim: "E" }]);
    expect(parsePartSpots("junk")).toEqual({});
    expect(nextPartTag([{ partSpots: read.partSpots }, {}])).toBe("EXT-2");
  });
});
