// ClickUp rebuild gaps, Nov 14: Midland Park alarm (hub job 110 gaps 1, 2) and Beaufort vape sensors (job 111 gaps 1, 3).
import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

async function inJob(run: (ok: (...argv: string[]) => Promise<any>) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-110-"));
  try {
    const ok = async (...argv: string[]): Promise<any> => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "N", "--name", "N");
    await ok("closet", "add", "N", "--floor", "1");
    await run(ok);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const bomText = async (ok: (...argv: string[]) => Promise<any>): Promise<string> => JSON.stringify(await ok("schedule", "show", "N", "bom"));

describe("hub jobs 110 and 111", () => {
  it("takes a part row off with qty 0 and gives a swapped license its own words", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "N", "--block", "BP");
      expect(await bomText(ok)).toContain("ACC-CEL-LTE-2");
      await ok("typical", "edit", "N", "I1", "--patch", JSON.stringify({ parts: [{ key: 3, qty: 0 }] }));
      const shown = JSON.stringify(await ok("typical", "show", "N", "I1"));
      expect(shown).toContain("(not used)");
      await ok("schedule", "licenses", "N", "--part", "LIC-BX-MA-3Y-CAP=LIC-BX-MB-3Y-CAP");
      const bom = await bomText(ok);
      expect(bom).not.toMatch(/"Part Number":"ACC-CEL-LTE-2"/);
      expect(bom).toContain("Verkada 3-Year Basic Video Alarms License");
      expect(bom).not.toContain("Advanced Video Alarms");
      expect(bom).not.toContain("LIC-BX-CEL");
    });
  });

  it("renames a heading that names the swapped panel without its order suffix, and offers the QM11-R", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "N", "--block", "BP");
      await ok("typical", "swap-part", "N", "I1", "1", "--part", "verkada-bp42");
      const shown = JSON.stringify(await ok("typical", "show", "N", "I1"));
      expect(shown).toContain("Verkada BP42");
      expect(shown).not.toContain("Verkada BP52");
      expect(JSON.stringify(await ok("library", "list"))).toContain("verkada-qm11-r");
    });
  });

  it("licenses each SV sensor and lists none of the owner's UPS or PDU", async () => {
    await inJob(async (ok) => {
      await ok("block", "add", "N", "--name", "ES", "--figure", "equipment", "--category", "Sensors", "--typical", "M5");
      await ok("device", "add", "N", "--block", "ES");
      await ok("device", "add", "N", "--block", "ES");
      const bom = await bomText(ok);
      expect(bom).toMatch(/LIC-SV-3Y-CAP","Qty":"2"/);
      expect(bom).not.toContain("Smart-UPS");
      expect(bom).not.toContain("Rack PDU");
    });
  });

  it("tags an ES sensor's cable ES, and a typed length answers a verify-in-field closet", async () => {
    await inJob(async (ok) => {
      await ok("block", "add", "N", "--name", "ES", "--figure", "equipment", "--category", "Sensors", "--typical", "M5");
      await ok("device", "add", "N", "--block", "ES");
      await ok("closet", "edit", "N", "MDF", "--verify", "yes");
      await ok("device", "set", "N", "ES-1-01", "--cableLength", "200");
      const cable = JSON.stringify(await ok("schedule", "show", "N", "cable"));
      expect(cable).toContain('"Cable Tag":"ES-01-01"');
      expect(cable).toContain("200 ft");
      expect(JSON.stringify(await ok("job", "check", "N"))).not.toMatch(/print TBD|prints TBD|to verify/i);
    });
  });
});

describe("a part count in a new wiring reaches a row typed over (hub job 113 gap 6)", () => {
  it("takes qty 2 from the file onto a retyped contact row", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "N", "--block", "CR", "--typical", "A5");
      await ok("typical", "edit", "N", "A5", "--patch", JSON.stringify({ parts: [{ key: 1, maker: "GRI", partNumber: "4460A", description: "Door Contact, Wide Gap" }] }));
      const file = path.join(tmpdir(), `a5-${process.pid}.json`);
      await ok("spec", "from", "N", "A5", "--out", file);
      const { readFileSync, writeFileSync } = await import("node:fs");
      const raw = JSON.parse(readFileSync(file, "utf8"));
      const wiring = raw.wiring ?? raw;
      for (const part of wiring.parts) if (part.kind === "doorContact") part.qty = 2;
      writeFileSync(file, JSON.stringify(wiring));
      await ok("typical", "wiring", "N", "A5", "--wiring", file, "--force");
      const shown = JSON.stringify(await ok("typical", "show", "N", "A5"));
      expect(shown).toContain("GRI, Door Contact, Wide Gap, 4460A (Qty 2)");
      rmSync(file, { force: true });
    });
  });

  it("has a library Typical for the wired QM11-R on the BSP run (job 110 re-check)", async () => {
    const reply = await runCommand(mkdtempSync(path.join(tmpdir(), "plot-110-")), ["spec", "preset", "Library lib-alarm-i17"]);
    expect(reply.ok).toBe(true);
    const spec = (reply as any).result;
    expect(spec.parts[0].keyText).toContain("QM11-R-HW");
    expect(JSON.stringify(spec)).not.toContain("BR11");
    expect(spec.cables[0].conductors.map((c: any) => c.to[0].terminal)).toEqual(["BSP IN+", "BSP IN-"]);
  });

  it("keeps a Device's existing cable when its Typical is swapped (job 110 re-check: I4 to I17 dropped existing D4)", async () => {
    await inJob(async (ok) => {
      const cables = async () => Object.fromEntries((await ok("device", "list", "N")).map((r: any) => [r.device, r.cable]));
      await ok("device", "add", "N", "--block", "MS", "--typical", "I4");
      await ok("device", "set", "N", "MS-1-01", "--typical", "I17");
      expect((await cables())["MS-1-01"]).toBe("E2");
      await ok("cable", "edit", "N", "D4", "--existing", "yes");
      await ok("device", "add", "N", "--block", "MS", "--typical", "I4");
      await ok("device", "set", "N", "MS-1-02", "--typical", "I17");
      expect((await cables())["MS-1-02"]).toBe("D4");
    });
  }, 60_000);
});
