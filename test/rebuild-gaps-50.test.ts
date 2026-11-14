// ClickUp rebuild gaps, Nov 14: Daybright Financial (50) and Washington Twp Library (46, gap 5).
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { accessSchedule } from "../src/document/set-schedules/access.ts";
import { alarmChecks, intrusionPoints } from "../src/document/systems/intrusion-points.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

async function withJob(run: (ok: (...argv: string[]) => Promise<void>, read: () => ReturnType<typeof parsePlot>) => Promise<void>): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "plot-g50-"));
  try {
    const ok = async (...argv: string[]) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
    };
    await ok("job", "new", "J", "--name", "J");
    await run(ok, () => parsePlot(readFileSync(path.join(root, "J", "J.plt"), "utf8")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe("rebuild gaps 50", () => {
  it("ships the TK74 door (A19), the SV21 sensor (M14) and TK74, SV21, BP42 library parts (gap 3)", () => {
    const lib = builtinTypicalsLibrary();
    const codes = lib.typicals.map((t) => `${t.family}${t.number}`);
    expect(codes).toEqual(expect.arrayContaining(["A19", "M14"]));
    const a19 = lib.typicals.find((t) => t.id === "lib-door-a19")!;
    expect(a19.wiring?.parts.find((p) => p.kind === "intercom")?.productId).toBe("Verkada TK74");
    expect((lib.parts ?? []).map((p) => p.id)).toEqual(expect.arrayContaining(["verkada-tk74", "verkada-sv21", "verkada-bp42"]));
  });

  it("names an intercom door's lock supply output on the Door Schedule (gap 1)", async () => {
    await withJob(async (ok, read) => {
      await ok("device", "add", "J", "--block", "ACP", "--sheet", "B01", "--at", "5,5", "--model", "AC12");
      await ok("device", "add", "J", "--block", "IC", "--sheet", "B01", "--at", "9,5", "--typical", "A19");
      const table = accessSchedule(read() as never);
      const text = table.groups.flatMap((group) => group.rows).map((row) => row.cells.join(" | ")).join("\n");
      expect(text).toMatch(/LPS1-1-01 \/ LU\(L4\)-Output 1/);
    });
  });

  it("pairs a wireless sensor with a BP42, which has VLink of its own: no WH52 wanted (job 46 gap 5)", async () => {
    await withJob(async (ok, read) => {
      await ok("device", "add", "J", "--block", "BP", "--sheet", "B01", "--at", "5,5", "--typical", "I1", "--model", "BP42");
      await ok("device", "add", "J", "--block", "MS", "--sheet", "B01", "--at", "9,5", "--typical", "I15");
      const doc = read();
      const ms = intrusionPoints(doc as never).find((p) => p.device.name.startsWith("MS"))!;
      expect([ms.input, ms.board]).toEqual(["Wireless", "BP-1-01"]);
      expect(alarmChecks(doc as never).filter((f) => /No wireless hub/.test(f.text))).toEqual([]);
    });
  });
});
