import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { withPowerVolts } from "../src/agent/commands-typical.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { wiringStepName } from "../src/document/typical-wiring.ts";
import { CARD_READER_SE011 } from "../src/document/typical-gen/presets/door-a1.ts";
import type { PartSpec, TypicalSpec } from "../src/document/typical-gen/types.ts";

/**
 * KAL-612 fix 172 (blind test set 10 round 5, three small bugs). Job 01 (Worcester fire station): A1's drawn reader
 * still read "Power In +24DV" over a Signo its row buys at 12 VDC. Job 03 (Ravenwood ES): the swap reply read "Use
 * Card Reader for Card Reader", and `panel supply --plot --dry-run` named no model.
 */

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const powerText = async (job: string, code: string): Promise<string | undefined> => {
  const spec = await ok("spec", "from", job, code);
  const reader = spec.parts.find((part: PartSpec) => part.id === "CR") as PartSpec;
  const power = reader.terminals.find((terminal) => terminal.role === "power+")!;
  expect(power.name).toBe("Power +");
  return power.text ?? power.name;
};

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f172-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

describe("item 1: the drawn reader's power terminal follows the swapped reader's volts", { timeout: 240_000 }, () => {
  it("rewrites only a power-in terminal's printed volts, never its name", () => {
    const after = withPowerVolts(CARD_READER_SE011.terminals, "12 VDC");
    expect(after.find((terminal) => terminal.name === "Power +")!.text).toBe("Power In +12 VDC");
    expect(after.find((terminal) => terminal.name === "Power -")!.text).toBe("Power In -");
    expect(after.filter((terminal) => terminal.role !== "power+")).toEqual(CARD_READER_SE011.terminals.filter((terminal) => terminal.role !== "power+"));
    expect(withPowerVolts([{ name: "Power +", text: "+12 VDC", role: "power+" }], "12 VDC")[0]!.text).toBe("+12 VDC");
    expect(withPowerVolts([{ name: "+VDC", role: "power+" }], "12 VDC")[0]!.text).toBeUndefined();
  });

  it("A1 prints the Signo's 12 VDC as A3 does; a reader with no known volts keeps the drawn words", async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("device", "add", "R", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "A1");
    await ok("device", "add", "R", "--block", "CR", "--sheet", "B01", "--at", "9,5", "--typical", "A3");
    expect(await powerText("R", "A1")).toBe("Power In +24DV");
    await ok("typical", "swap-part", "R", "A1", "CR", "--as", "HID 20NKS-00-000000");
    await ok("typical", "swap-part", "R", "A3", "CR", "--as", "HID 20NKS-00-000000");
    expect(await powerText("R", "A1")).toBe("Power In +12 VDC");
    expect(await powerText("R", "A3")).toBe("+12 VDC");
    // The wires stay on the terminal they land on, so the checker still passes.
    expect(((await ok("job", "check", "R")).checks.issue.failing ?? []).join(" ")).not.toMatch(/No terminal|No voltage|Power In/);
    await ok("job", "new", "K", "--name", "K");
    await ok("device", "add", "K", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "A1");
    await ok("typical", "swap-part", "K", "A1", "CR", "--as", "HID RPK40");
    expect(await powerText("K", "A1")).toBe("Power In +24DV");
  });
});

describe("item 2: a swap of one kind of part names the products", { timeout: 240_000 }, () => {
  it("reads \"Use Schlage MT11 for Card Reader\", then names the old model on the next swap", async () => {
    await ok("job", "new", "S", "--name", "S");
    await ok("device", "add", "S", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "A1");
    expect((await ok("typical", "swap-part", "S", "A1", "CR", "--as", "Schlage MT11")).label).toBe("Use Schlage MT11 for Card Reader");
    expect((await ok("typical", "swap-part", "S", "A1", "CR", "--as", "HID 20NKS-00-000000")).label).toBe("Use HID 20NKS-00-000000 for Schlage MT11");
  });

  it("keeps the kind words when the kind changes, or when no product reads as a model", () => {
    const spec = { parts: [{ id: "JB", kind: "junctionBox", label: "Junction Box", productId: "4 in. square box", terminals: [] }] } as unknown as TypicalSpec;
    const swap = (with_: Partial<PartSpec>) => wiringStepName(spec, { op: "replacePart", part: "JB", with: { ...spec.parts[0]!, ...with_ } as PartSpec });
    expect(swap({ productId: "Carlon E987NJ" })).toBe("Use Carlon E987NJ for Junction Box");
    expect(swap({ productId: "Deep box (placeholder)" })).toBe("Use Junction Box for Junction Box");
    expect(swap({ label: "Back Box", productId: "Carlon E987NJ" })).toBe("Use Back Box for Junction Box");
  });
});

describe("item 3: panel supply --dry-run names the model and load the real run picks", { timeout: 240_000 }, () => {
  it("says the same supply in the dry run and the real run, and the dry run changes nothing", async () => {
    await ok("job", "new", "P", "--name", "P");
    await ok("device", "add", "P", "--block", "ACP", "--sheet", "B01", "--at", "1,1");
    for (const x of ["3", "6", "9"]) await ok("device", "add", "P", "--block", "CR", "--sheet", "B01", "--at", `${x},5`, "--typical", "A1");
    const hand = await ok("panel", "supply", "P", "ACP-1-01", "LPS1", "--model", "AL1012ULXPD8");
    expect(hand.supply).toMatch(/^LPS1-1-01 is an Altronix AL1012ULXPD8\. It carries [\d,]+ mA of the 10,000 mA it gives \(\d+ percent\)\.$/);
    const dry = await ok("panel", "supply", "P", "ACP-1-01", "LPS1", "--plot", "--dry-run");
    expect(dry.dryRun).toBe(true);
    expect(dry.supply).toMatch(/^LPS1-1-01 is an Altronix AL600ULACM\. It carries [\d,]+ mA of the 6,000 mA it gives \(\d+ percent\)\.$/);
    expect((await ok("panel", "show", "P", "ACP-1-01")).supplies.find((one: { tag: string }) => one.tag === "LPS1-1-01").model).toBe("AL1012ULXPD8");
    const real = await ok("panel", "supply", "P", "ACP-1-01", "LPS1", "--plot");
    expect(real.supply).toBe(dry.supply);
    expect((await ok("panel", "supply", "P", "ACP-1-01", "LPS1", "--model", "none", "--dry-run")).supply).toBe("ACP-1-01 has no LPS1.");
  });
});
