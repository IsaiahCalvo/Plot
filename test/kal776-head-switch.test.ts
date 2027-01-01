import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { pagingRiser } from "../src/document/systems/paging-riser.ts";

/**
 * Amity (blind test 04 round 4 gap 2, KAL-776 item 5): the sale names its own head-end switch, a Bogen ADT1531
 * (PAGING Bethany p3). After the switch row is edited and swapped as plot-for-agents.md says, every word that names
 * the head end's switch says ADT1531: the drawing's name and cabinet board, the amplifier's note, the amplifier
 * cable's To cell and the riser. They all said TP-Link TL-SG1016PE.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-776-switch-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]) => {
  const reply = (await runCommand(root, argv)) as any;
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const doc = () => {
  const file = readdirSync(path.join(root, "S")).find((n) => n.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, "S", file), "utf8")) as any;
};
const ampTo = async () => {
  const table = await ok("schedule", "show", "S", "cable");
  return (table.groups as { rows: { cells: Record<string, string> }[] }[])
    .flatMap((group) => group.rows.map((row) => row.cells))
    .filter((cells) => cells["From"]!.startsWith("AMP") && cells["Cable"] === "A1")
    .map((cells) => cells["To"]);
};

describe("the head end's own switch (KAL-776 item 5)", () => {
  it("starts on the TL-SG1016PE", async () => {
    await ok("job", "new", "S", "--name", "S", "--systems", "Paging");
    await ok("closet", "add", "S", "--floor", "1", "--room", "403");
    await ok("device", "add", "S", "--block", "PA", "--sheet", "B01", "--at", "20,10");
    await ok("device", "add", "S", "--block", "AMP", "--sheet", "B01", "--at", "21,10", "--zone", "1 Hall, 2 Gym");
    await ok("device", "add", "S", "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--zone", "1 Hall");
    await ok("closet", "land-all", "S");
    expect(await ampTo()).toEqual(["PA-1-01 TL-SG1016PE port 7"]);
    expect(pagingRiser(doc()).boxes.find((box) => box.id === "switch")!.text).toBe("TL-SG1016PE switch, 8 PoE+ ports");
  }, 60_000);

  it("names the ADT1531 everywhere once its row is edited and swapped", async () => {
    await ok("typical", "edit", "S", "V17", "--patch", JSON.stringify({ parts: [{ key: 2, maker: "Bogen", partNumber: "ADT1531", description: "12-Port PoE Switch" }] }));
    await ok("typical", "swap-part", "S", "V17", "2", "--as", "Bogen ADT1531");
    expect(await ampTo()).toEqual(["PA-1-01 ADT1531 port 7"]);
    const amp = await ok("typical", "show", "S", "V18");
    expect(amp.notesAsPrinted[0]).toContain("one CAT6 (A1) to the ADT1531 switch in the head end cabinet");
    const head = doc().typicals.find((t: any) => t.family === "V" && t.number === 17);
    const sw = head.wiring.parts.find((p: any) => p.id === "SW");
    expect(sw.nameLines).toEqual(["12-Port PoE Switch", "(Bogen ADT1531)"]);
    const boards = head.wiring.context.views.flatMap((view: any) => view.layout ?? []).flat();
    expect(boards.find((board: any) => board.part === "SW").words).toBe("ADT1531");
    expect(JSON.stringify(head.wiring)).not.toContain("TL-SG1016PE");
    expect(pagingRiser(doc()).boxes.find((box) => box.id === "switch")!.text).toBe("Bogen ADT1531 switch, 12 PoE ports");
  }, 60_000);
});
