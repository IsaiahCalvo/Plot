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
});
