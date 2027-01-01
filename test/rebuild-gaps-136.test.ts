import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { homeRunsOf } from "../src/document/wall-fields/closets.ts";

/** ClickUp rebuild job 136 (Berje Carteret: Verkada AC12s at their doors). */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

describe("rebuild gaps 136", () => {
  it("gap 4: an AC12 placed at its door takes its own CAT6 home with no --cable", () => {
    let doc = newProjectDocument({ name: "Berje" });
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-acp", xIn: 6, yIn: 6 } as PlotAction);
    const panel = doc.devices[0]!;
    doc = act(doc, { type: "editScheduleField", deviceId: panel.id, field: "model", value: "AC12" } as PlotAction);
    doc = act(doc, { type: "editScheduleField", deviceId: panel.id, field: "location", value: "Break door" } as PlotAction);
    expect(homeRunsOf(doc as never, doc.devices[0]!)).toEqual([{ code: "A1", count: 1 }]);
  });
});

describe("rebuild gaps 136 (CLI)", () => {
  it("gap 6: a spec copy keeps its name, and a name typed as --title becomes the subtitle", async () => {
    const { mkdtempSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { runCommand } = await import("../src/agent/commands.ts");
    const root = mkdtempSync(path.join(tmpdir(), "g136-"));
    const run = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply;
    };
    await run("job", "new", "B", "--name", "B");
    await run("typical", "new", "B", "--from-library", "D2");
    await run("typical", "edit", "B", "D2", "--title", "Verkada Vehicle Gate, Video Intercom with Keypad, Slide Gate Operator");
    const spec = path.join(root, "d.json");
    await run("spec", "from", "B", "D2", "--out", spec);
    await run("typical", "new", "B", "--kind", "door", "--wiring", spec);
    const list = (await run("typical", "list", "B")).result as { typical: string; heading: string }[];
    expect(list.map((t) => t.heading)).toEqual([
      "Door Type D2 Layout and Wiring: Verkada Vehicle Gate, Video Intercom with Keypad, Slide Gate Operator",
      "Door Type D3 Layout and Wiring: Verkada Vehicle Gate, Video Intercom with Keypad, Slide Gate Operator",
    ]);
  }, 60_000);

  const cli = async (prefix: string) => {
    const { mkdtempSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { runCommand } = await import("../src/agent/commands.ts");
    const root = mkdtempSync(path.join(tmpdir(), prefix));
    return async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply.result;
    };
  };

  it("gap 3 re-check: an intercom door whose strike row is existing keeps its own power and takes no lock supply", async () => {
    const run = await cli("g136l-");
    await run("job", "new", "B", "--name", "B");
    await run("typical", "new", "B", "--from-library", "A9");
    await run("closet", "add", "B", "--floor", "1", "--name", "MDF");
    await run("device", "add", "B", "--block", "ACP", "--model", "AC42");
    await run("device", "add", "B", "--block", "IC", "--typical", "A9", "--panel", "ACP-1-01");
    expect((await run("panel", "show", "B", "ACP-1-01")).supplies.map((s: { model: string }) => s.model)).toEqual(["AL600ULACM"]);
    await run("typical", "edit", "B", "A9", "--patch", JSON.stringify({ parts: [{ key: 4, existing: true }] }));
    const after = await run("panel", "show", "B", "ACP-1-01");
    expect(after.supplies).toEqual([]);
    // The AC42 now carries nothing: the intercom is its door's controller and powers its own strike (hub job 143 gap 2).
    expect(after.findings).toHaveLength(1);
    expect(JSON.stringify(after.findings)).toMatch(/Nothing lands on this AC42/);
  }, 60_000);

  it("gap 1 re-check: a WH32 hub landed on an AC12 placed beside it runs to the AC12, though its Location names a room", async () => {
    const run = await cli("g136g-");
    await run("job", "new", "B", "--name", "B");
    await run("typical", "new", "B", "--from-library", "M16");
    await run("closet", "add", "B", "--floor", "1", "--name", "MDF");
    await run("closet", "spot", "B", "MDF", "--sheet", "B01", "--at", "30,20");
    await run("sheet", "scale", "B", "B01", "--scale", "1/8\" = 1'-0\"");
    await run("device", "add", "B", "--block", "ACP", "--sheet", "B01", "--at", "10,11", "--model", "AC12", "--location", "IDF Room, AC12 for the hub");
    await run("device", "add", "B", "--block", "GW", "--sheet", "B01", "--at", "10,10.5", "--typical", "M16", "--panel", "ACP-1-01", "--location", "Above IDF Room door");
    const rows = JSON.stringify(await run("schedule", "show", "B", "cable"));
    const row = /"From": ?"GW-1-01"[^}]*/.exec(rows)?.[0] ?? "";
    expect(row).toContain("to the controller at the door");
    expect(row).toMatch(/"Length": ?"15 ft"/);
  }, 60_000);

  it("gap 5: each Verkada intercom that releases a door or gate buys an IOX relay, and one out in the weather a rain hood", async () => {
    const run = await cli("g136a-");
    await run("job", "new", "B", "--name", "B");
    await run("closet", "add", "B", "--floor", "1", "--name", "MDF");
    for (const code of ["A9", "D2", "A17"]) await run("typical", "new", "B", "--from-library", code);
    await run("device", "add", "B", "--block", "IC", "--typical", "A9");
    await run("device", "add", "B", "--block", "IC", "--typical", "D2");
    await run("device", "add", "B", "--block", "IC", "--typical", "A17", "--location", "Nurse office");
    const qty = async (part: string) => {
      const table = await run("schedule", "show", "B", "bom");
      return (table.groups as { rows: { cells: Record<string, string> }[] }[]).flatMap((g) => g.rows).filter((row) => row.cells["Part Number"] === part).reduce((sum, row) => sum + Number(row.cells.Qty), 0);
    };
    expect(await qty("ACC-IOX-RELAY")).toBe(3);
    expect(await qty("ACC-INT-HOOD-1")).toBe(2);
    // A line already typed under Other Items stands: no second count.
    await run("bom", "add", "B", "--item", "Hood", "--part", "ACC-INT-HOOD-1", "--maker", "Verkada", "--description", "Rain Hood", "--qty", "1");
    expect(await qty("ACC-INT-HOOD-1")).toBe(1);
  }, 90_000);
});
