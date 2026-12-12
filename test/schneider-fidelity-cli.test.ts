import path from "node:path";
import { describe, expect, it } from "vitest";
import { legendSymbolRows } from "../src/document/front-data.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Schneider fidelity audit (docs/ui/build-v4/SCHNEIDER-FIDELITY.md): the job a
 * school estimator builds with `plot`, read back the way the issued set prints it.
 */

type Row = { cells: Record<string, string> };
const cableRows = (shown: { groups: { rows: Row[] }[] }): Record<string, string>[] => shown.groups.flatMap((group) => group.rows.map((row) => row.cells));

const { ok, root } = useJob(async (cli) => {
  await cli.ok("front", "add", JOB);
  for (const code of ["A1", "A5"]) await cli.ok("typical", "new", JOB, "--from-library", code);
});

describe("the front of the set", () => {
  it("keeps the cover's basis line when a revision is recorded without --basis, as the Issue dialog does", async () => {
    await ok("front", "set", JOB, "--basisLine", "Up to Addendum 2");
    await ok("front", "revision", JOB, "--description", "Issued for Submittal", "--date", "10/02/26");
    const front = await ok("front", "show", JOB);
    expect(front.cover.basis).toBe("Up to Addendum 2");
    expect(front.issues[0].basis).toBe("Up to Addendum 2");
    // A basis typed on the revision still wins.
    await ok("front", "revision", JOB, "--description", "Revised", "--basis", "Up to Bulletin 3");
    expect((await ok("front", "show", JOB)).cover.basis).toBe("Up to Bulletin 3");
  });

  it("lists one Card Reader row, never a product description squeezed into a model", async () => {
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "A1");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "9,5", "--typical", "A5");
    const { document } = readPlot(path.join(root(), FILE));
    const names = legendSymbolRows(document).rows.map((row) => row.name);
    expect(names.filter((name) => /card reader/i.test(name))).toEqual(["Card Reader"]);
    expect(names.join(" ")).not.toMatch(/e\.g\.|terminalstrip/);
  });

  it("names a Typical made from a wiring file after its title, not a bare Detail", async () => {
    const spec = path.join(root(), "n4.json");
    await ok("spec", "preset", "Camera EDC library N4", "--out", spec);
    await ok("typical", "new", JOB, "--kind", "camera", "--wiring", spec);
    expect((await ok("typical", "show", JOB, "N4")).heading).toBe("Camera Type N4 Detail: Verkada Outdoor Dome – Wall Arm");
  });
});

describe("cable tags in the schedules", () => {
  it("fills a label rule with no legend by place: the floor, then the Device number", async () => {
    const spec = path.join(root(), "n6.json");
    await ok("spec", "preset", "Camera EDC library N6", "--out", spec);
    await ok("typical", "new", JOB, "--kind", "camera", "--wiring", spec);
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "5,5", "--typical", "N6");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "9,5", "--typical", "N6");
    const rows = cableRows(await ok("schedule", "show", JOB, "cable"));
    const tags = rows.filter((row) => row.From === "C-2-02").map((row) => row["Cable Tag"]);
    expect(tags).toContain("C-02-02");
    expect(rows.map((row) => row["Cable Tag"]).join(" ")).not.toMatch(/ZZ|YY/);
  });

  it("fills a speaker's zone and its amplifier from the Zone fields", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "2,2", "--zone", "1, 2");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "6,6", "--zone", "2 Halls");
    const rows = cableRows(await ok("schedule", "show", JOB, "cable"));
    const speaker = rows.find((row) => row.From === "SPK-1-01")!;
    expect(speaker["Cable Tag"]).toBe("ZN-01-02");
  });
});

describe("the cable schedule, round 2", () => {
  it("fills the paging head end's tags by place, names its closet one way, and drops empty Pathway and Length", async () => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("typical", "new", JOB, "--from-library", "V17");
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "4,4", "--typical", "V17", "--location", "MDF 120");
    const shown = await ok("schedule", "show", JOB, "cable");
    const rows = cableRows(shown).filter((row) => row.From === "PA-1-01");
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.map((row) => row["Cable Tag"]).join(" ")).not.toMatch(/yy|zz/i);
    for (const row of rows) expect(row.Location).toBe(row["Termination Location"]);
    expect(Object.keys(rows[0]!)).not.toContain("Pathway");
    expect(Object.keys(rows[0]!)).not.toContain("Length");
  });
});
