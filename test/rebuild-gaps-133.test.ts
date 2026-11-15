import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { lockWordsClashes } from "../src/document/lock-checks.ts";
import { lockFail } from "../src/document/typical-gen/lock-fail.ts";
import { partsWithRowWords } from "../src/document/typical-gen-input.ts";

/** ClickUp rebuild job 133 (OneKey Highland) gap 6, and job 128 (Bethlehem) gap 4. */

describe("rebuild gaps 133 / 128", () => {
  it("a fresh library A1 does not warn about its fail words; a lock row patched to a fail-secure EL panic reads Fail Secure", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "g133-"));
    const ok = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "H", "--name", "H");
    await ok("typical", "new", "H", "--from-library", "A1");
    await ok("device", "add", "H", "--block", "CR", "--typical", "A1");
    const fresh = openJob(root, "H").document;
    expect(lockWordsClashes(fresh as never)).toEqual([]);
    const patch = path.join(root, "p.json");
    writeFileSync(patch, JSON.stringify({ parts: [{ key: 3, description: "Electric Latch Retraction Panic, fail-secure", maker: "Von Duprin", partNumber: "EL99", byOthers: true }] }));
    await ok("typical", "edit", "H", "A1", "--patch", patch);
    const typical = openJob(root, "H").document.typicals.find((t) => t.family === "A" && t.number === 1)!;
    expect(lockFail(partsWithRowWords(typical), typical.wiring!.cables, typical.operation.fireAlarm)).toBe("Fail Secure");
  }, 60_000);
});

describe("rebuild gap 124-5", () => {
  it("an existing row typed with maker and part 'Existing' prints its words once, not 'Existing, ..., Existing'", async () => {
    const { keyWords } = await import("../src/document/typical-gen-input.ts");
    expect(keyWords({ key: 3, description: "Electric Strike, never electrified", maker: "Existing", partNumber: "Existing", byOthers: false, existing: true } as never)).toBe("Electric Strike, never electrified");
  });
});

describe("rebuild gap 133-5", () => {
  it("a door with its own closet moves to the closet of the subpanel it is assigned to", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "g133b-"));
    const ok = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "H", "--name", "H");
    await ok("closet", "add", "H", "--floor", "1", "--name", "MDF");
    await ok("closet", "add", "H", "--floor", "1", "--name", "IDF 1");
    await ok("device", "add", "H", "--block", "ACP", "--closet", "IDF 1");
    await ok("device", "add", "H", "--block", "CR", "--closet", "MDF");
    const list = (await ok("device", "list", "H")) as { device: string; closet: string }[];
    const acp = list.find((d) => d.device.startsWith("ACP"))!.device;
    const door = list.find((d) => d.device.startsWith("CR"))!.device;
    await ok("panel", "assign", "H", door, "--panel", acp);
    const after = (await ok("device", "list", "H")) as { device: string; closet: string }[];
    expect(after.find((d) => d.device === door)!.closet).toBe("IDF 1");
  }, 60_000);
});

describe("rebuild gap 133-3", () => {
  it("a library copy patched into another product and recoded no longer answers for its library code", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "g133c-"));
    const ok = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "H", "--name", "H");
    await ok("typical", "new", "H", "--from-library", "J4");
    const shown = await ok("typical", "show", "H", "J4");
    const patch = path.join(root, "p.json");
    const rows = (shown.parts as string[]).map((_row, i) => ({ key: i + 1, description: "Tenant Station", maker: "Aiphone", partNumber: i === 0 ? "IXG-2C7" : `IXG-X${i}`, byOthers: false }));
    writeFileSync(patch, JSON.stringify({ parts: rows }));
    await ok("typical", "edit", "H", "J4", "--patch", patch);
    await ok("typical", "code", "H", "J4", "--to", "J9");
    await ok("typical", "new", "H", "--from-library", "J4");
    const codes = ((await ok("typical", "list", "H")) as { typical: string }[]).map((t) => t.typical).sort();
    expect(codes).toEqual(["J4", "J9"]);
  }, 60_000);

  it("note 7: a library jack row says its count once, and the BOM's part number carries no '(Qty 2)'", async () => {
    const { keyWords } = await import("../src/document/typical-gen-input.ts");
    const { builtinTypicalsLibrary } = await import("../src/document/typicals-builtin.ts");
    const j1 = builtinTypicalsLibrary().typicals.find((t) => t.library?.id === "lib-net-j1" || (t.family === "J" && t.number === 1))!;
    const jack = j1.parts.find((row) => /61110/.test(row.partNumber))!;
    expect(jack.partNumber).toBe("61110-RW6");
    expect(jack.qty).toBe(2);
    expect(keyWords({ ...jack, partNumber: "61110-RW6 (Qty 2)" })).toBe("(2) Leviton, eXtreme CAT6 QuickPort Jack, 61110-RW6");
  });

  it("gaps 2 and 4: the IXG entrance station door A27 and tenant station K1 come from the library; an intercom Device takes K1 with no Wrong Typical", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "g133b-"));
    const ok = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "H", "--name", "H");
    await ok("sheet", "add", "H", "--section", "B");
    await ok("device", "add", "H", "--block", "IC", "--sheet", "B01", "--at", "5,5", "--typical", "K1");
    await ok("device", "add", "H", "--block", "CR", "--sheet", "B01", "--at", "8,5", "--typical", "A27");
    const doc = openJob(root, "H").document;
    const k1 = doc.typicals.find((t) => t.family === "K" && t.number === 1)!;
    expect(k1.kind).toBe("intercom");
    expect(k1.parts.map((p) => p.partNumber)).toEqual(expect.arrayContaining(["IXG-2C7", "IXG-FMK-2C7"]));
    const a27 = doc.typicals.find((t) => t.family === "A" && t.number === 27)!;
    expect(a27.parts.map((p) => p.partNumber)).toEqual(expect.arrayContaining(["IXG-DM7-HIDA", "SBX-IXGDM7"]));
    const check = JSON.stringify(await ok("check", "H"));
    expect(check).not.toMatch(/Wrong Typical/);
    const bom = await ok("schedule", "show", "H", "bom");
    const parts = bom.groups.flatMap((g: { rows: { cells: Record<string, string> }[] }) => g.rows).map((row: { cells: Record<string, string> }) => row.cells["Part Number"]);
    expect(parts).toEqual(expect.arrayContaining(["IXG-2C7", "IXG-FMK-2C7", "IXG-DM7-HIDA", "SBX-IXGDM7"]));
    // One mobile app gateway for the system, and the station leads K1's rows.
    expect(parts.filter((part: string) => part === "IXGW-TGW")).toHaveLength(1);
    expect(k1.parts[0]!.partNumber).toBe("IXG-2C7");
  }, 60_000);
});
