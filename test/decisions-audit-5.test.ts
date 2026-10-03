import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/** Decisions audit 5 (docs/ui/build-v4/DECISIONS-AUDIT-5.md): the 2026-10-03 rulings, built with `plot` alone. */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});

const doc = () => readPlot(path.join(root(), FILE)).document;
const cableRows = async (): Promise<Record<string, string>[]> => {
  const cable = await ok("schedule", "show", JOB, "cable");
  return cable.groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
};
const door = (room: number, typical?: string) =>
  ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${4 + (room % 20)},5`, "--door", String(room), ...(typical ? ["--typical", typical] : []));

describe("PIMs on Plot's own pick of two AC42s", () => {
  it("puts the fifth PIM on the second AC42's Door 1, with no warning", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5");
    await door(101);
    await door(102);
    for (const room of [103, 104, 105, 106, 107]) await door(room, "C2");
    const build = panelJob(doc()).builds[0]!;
    expect(build.boards.map((b) => b.product.model)).toEqual(["AC42", "AC42"]);
    const at = (name: string) => build.landings.find((l) => l.door.name === name)!;
    expect([at("103"), at("106")].map((l) => [l.board!.position, l.port, l.pimBus])).toEqual([["A", 1, 1], ["A", 1, 4]]);
    expect([at("107").board!.position, at("107").port, at("107").pimBus]).toEqual(["B", 1, 1]);
    expect([at("101").port, at("102").port]).toEqual([2, 3]);
    expect(checkPanel(build).map((f) => f.text).join("\n")).not.toContain("Too many PIMs");
    const pim7 = (await cableRows()).find((cells) => cells.From === "CR-1-07")!;
    expect(pim7.Terminations).toContain("Door 1 A,");
    expect(pim7.Terminations).not.toContain("chained");
  });

  it("still warns on a typed AC42 with five PIMs", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5", "--model", "AC42");
    for (const room of [103, 104, 105, 106, 107]) await door(room, "C2");
    const texts = checkPanel(panelJob(doc()).builds[0]!).map((f) => f.text);
    expect(texts).toContain("Too many PIMs: 5 PIM400-485s share Door 1 on ACP-1-01's AC42, and Verkada allows 4. Move 107 to another controller.");
  });
});

describe("an amplifier's 70 V lines are tagged for their zones", () => {
  it("tags zones 3 and 4 ZN-01-03 and ZN-01-04, as the zones' speakers are", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,5", "--zone", "3, 4");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,9", "--zone", "3");
    const rows = await cableRows();
    const lines = rows.filter((cells) => cells.From === "AMP-1-01" && cells.Cable === "U1").map((cells) => `${cells["Cable Tag"]} ${cells.To}`);
    expect(lines).toEqual(["ZN-01-03 Zone 3 Speakers (Type V11)", "ZN-01-04 Zone 4 Speakers (Type V11)"]);
    expect(rows.find((cells) => cells.From === "SPK-1-01")!["Cable Tag"]).toBe("ZN-01-03");
  });
});

describe("a riser Plot makes sits in number order", () => {
  it("puts a re-added C02 after the riser C01, and his own Sheet after it", async () => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--room", "140");
    await ok("sheet", "diagram", JOB, "--system", "paging");
    await ok("sheet", "diagram", JOB, "--system", "clock");
    await ok("sheet", "delete", JOB, "C02");
    await ok("sheet", "diagram", JOB, "--system", "paging");
    await ok("sheet", "add", JOB, "--section", "C", "--name", "Mine");
    const ids = doc().sections.find((s) => s.letter === "C")!.sheets.map((s) => s.id);
    expect(ids).toEqual(["C1", "C2", "C3", "C4"]);
  });
});
