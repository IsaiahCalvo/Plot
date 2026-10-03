import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/**
 * CLI-E2E-2, the items it left (docs/ui/build-v4/CLI-E2E-2.md, "Left"): each test holds one,
 * built with `plot` alone the way that run built its jobs.
 */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});

const doc = () => readPlot(path.join(root(), FILE)).document;

describe("PIMs on a Verkada AC42", () => {
  const door = (room: string, typical: string) =>
    ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${4 + Number(room) % 20},5`, "--door", room, "--typical", typical);

  it("chains every PIM on Door 1 and lands the wired doors on Doors 2 to 4", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5", "--model", "AC42");
    await door("101", "A2");
    await door("102", "C2");
    await door("103", "C2");
    await door("104", "A2");
    await door("105", "C2");
    const build = panelJob(doc()).builds[0]!;
    const at = Object.fromEntries(build.landings.map((l) => [l.door.name, [l.port, l.pimBus ?? 0]]));
    expect(Object.values(at).filter(([port, bus]) => port === 1 && (bus ?? 0) > 0)).toHaveLength(3);
    expect(Object.values(at).filter(([, bus]) => bus === 0).map(([port]) => port)).toEqual([2, 3]);
    expect(checkPanel(build).map((f) => f.text)).toEqual([]);
  });

  it("warns on the fifth PIM", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5", "--model", "AC42");
    for (const room of ["101", "102", "103", "104", "105"]) await door(room, "C2");
    const build = panelJob(doc()).builds[0]!;
    const words = checkPanel(build).map((f) => f.text);
    expect(words.filter((text) => text.startsWith("Too many PIMs: 5 PIM400-485s share Door 1"))).toHaveLength(1);
    expect(words.filter((text) => text.startsWith("No port"))).toEqual([]);
  });
});

describe("the paging head end's switch", () => {
  it("lands the amplifier on the head end's TL-SG1016PE and only the head end's uplink on SW-MDF", async () => {
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "20,5");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,5", "--zone", "1, 2");
    await ok("closet", "land-all", JOB);
    const patch = (tag: string) => doc().devices.find((d) => d.name === tag)!.patch;
    expect(patch("PA-1-01")).toMatchObject({ switch: "SW-MDF" });
    expect(patch("AMP-1-01")).toMatchObject({ switch: "PA-1-01", switchPort: "7" });
    const cable = await ok("schedule", "show", JOB, "cable");
    const rows = cable.groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
    expect(rows.find((cells: Record<string, string>) => cells.From === "AMP-1-01" && cells.Cable === "A1")?.To).toBe("PA-1-01 TL-SG1016PE port 7");
  });
});

describe("the clock and paging risers name the closet switch", () => {
  it("says SW-MDF where the master clock and the paging head end land", async () => {
    await ok("device", "add", JOB, "--block", "MC", "--sheet", "B01", "--at", "19,5");
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "20,5");
    await ok("closet", "land-all", JOB);
    const texts = async (system: string) => {
      const made = await ok("sheet", "diagram", JOB, "--system", system);
      const id = (made.changes.added[0] as string).replace("Sheet ", "").replace(/^([A-Z])0*/, "$1");
      const sheet = doc().sections.flatMap((s) => s.sheets).find((s) => s.id === id)!;
      return sheet.shapes.flatMap((shape) => (shape.geom.kind === "text" ? [(shape.geom as unknown as { text: string }).text] : []));
    };
    const clock = await texts("clock");
    expect(clock).toContain("SW-MDF, network switch (by others)");
    expect(clock.filter((t) => /MDF network switch/.test(t))).toEqual([]);
    expect(await texts("paging")).toContain("School network: SW-MDF (by others)");
  });
});
