// KAL-612 fixes 181: blind test set 11 job 03, round 3 (Worcester South Division fire station, Purvis station alerting).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { PURVIS_MIC_V50 } from "../src/document/typical-gen/presets/av-purvis.ts";
import { purvisVoltageWarning } from "../src/document/systems/paging-purvis.ts";
import { buildDiagramModel } from "../src/document/system-page/diagram-model.ts";
import { openJob } from "../src/agent/session.ts";

let current = "";
const rootOf = () => current;

type Ok = (...argv: string[]) => Promise<any>;
type Row = Record<string, string>;
const rowsOf = (shown: { groups: { rows: { cells: Row }[] }[] }): Row[] => shown.groups.flatMap((group) => group.rows.map((row) => row.cells));

async function inJob(run: (ok: Ok) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-f181-"));
  current = root;
  try {
    const ok: Ok = async (...argv) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "N", "--name", "N", "--systems", "Paging and Clocks");
    await run(ok);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

/** A Purvis head end in the MDF feeding `zones` zones of one speaker each; the first `low` zones at 25 V. */
async function station(ok: Ok, zones: number, low = 0): Promise<void> {
  await ok("closet", "add", "N", "--floor", "1", "--name", "MDF", "--room", "105");
  await ok("closet", "spot", "N", "MDF", "--sheet", "B01", "--at", "17,7");
  await ok("device", "add", "N", "--block", "PA", "--typical", "V48", "--sheet", "B01", "--at", "18,7", "--location", "Server Room 105");
  for (let zone = 1; zone <= zones; zone += 1) {
    await ok("device", "add", "N", "--block", "SPK", "--sheet", "B01", "--at", `${2 + zone},12`, "--zone", `${zone}`, "--tap", zone <= low ? "2 W @ 25 V" : "2 W @ 70 V");
  }
  await ok("device", "set", "N", "PA-1-01", "--zone", Array.from({ length: zones }, (_, i) => `${i + 1}`).join(", "));
}

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

describe("item 1: no Bogen telephone interface or Nyquist controller on a Purvis job", () => {
  it("hangs no UTI1 on the wall and prices the head end under its own name, once", async () => {
    await inJob(async (ok) => {
      await station(ok, 3);
      expect(JSON.stringify(await ok("gear", "list", "N", "MDF"))).not.toMatch(/UTI1|UTI-/);
      const lines: { task: string; qty: number; hours: number; devices?: string[] }[] = (await ok("labor", "show", "N")).lines;
      expect(lines.filter((one) => /Nyquist system controller/.test(one.task))).toEqual([]);
      expect(lines.find((one) => /^Purvis station alerting head end/.test(one.task))).toMatchObject({ qty: 1, hours: 12, devices: ["PA-1-01"] });
      expect(lines.find((one) => /^Training, half day/.test(one.task))).toMatchObject({ qty: 1, devices: ["PA-1-01"] });
    });
  }, 120_000);
});

describe("item 2: one cable run a zone", () => {
  it("prints no head end copy of a zone line its speaker already runs home", async () => {
    await inJob(async (ok) => {
      await station(ok, 2);
      const u1 = rowsOf(await ok("schedule", "show", "N", "cable")).filter((row) => row.Cable === "U1");
      expect(u1.map((row) => row.From)).toEqual(["SPK-1-01", "SPK-1-02"]);
      expect(u1.map((row) => row.To)).toEqual(["PA-1-01, Ch 1", "PA-1-01, Ch 2"]);
    });
  }, 120_000);
});

describe("item 3: the Amplifier Schedule shows Purvis's amplifier as it is", () => {
  it("lists one 250 W amplifier with the load of every zone, and warns when 25 V and 70 V share its output", async () => {
    await inJob(async (ok) => {
      await station(ok, 3, 2);
      const page = (await ok("schedule", "show", "N", "amps")) as { groups: { rows: { cells: Row }[] }[] };
      const rows = rowsOf(page);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ "Amp Tag": "PA-1-01", Model: "Purvis 315-070304-131", Channel: "1", "W per Channel": "250", Zone: "3 zones through the ARXM", "Tap W Total": "6", "Load %": "2%", Input: "Purvis SCU" });
      expect(rows[0]!.Mode).toMatch(/^25 V and 70 V; one output runs one voltage/);
      const checks = JSON.stringify((await ok("job", "check", "N")).checks);
      expect(checks).toContain("PA-1-01's Purvis amplifier feeds 2 zones at 25 V and 1 zone at 70 V, but one amplifier output runs one line voltage.");
      expect(JSON.stringify(await ok("closet", "amps", "N"))).toContain("one amplifier output runs one line voltage");
    });
  }, 120_000);

  it("stays quiet when every zone runs one voltage", async () => {
    await inJob(async (ok) => {
      await station(ok, 2);
      expect(rowsOf(await ok("schedule", "show", "N", "amps"))[0]!.Mode).toBe("70 V");
      expect(JSON.stringify((await ok("job", "check", "N")).checks)).not.toContain("line voltage");
    });
  }, 120_000);

  it("names each amplifier in its words when the head end has two", () => {
    const zone = (lineVs: (25 | 70)[]) => ({ lineVs }) as never;
    expect(purvisVoltageWarning({ name: "PA-1-01" } as never, { zones: [zone([25]), zone([70])], watts: 4, volts: [25, 70] }, " 2")).toContain("PA-1-01's Purvis amplifier 2 feeds 1 zone at 25 V and 1 zone at 70 V");
  });
});

describe("item 4: Purvis's own paging mic", () => {
  it("keys Purvis's handheld mic from its bills, and leaves the cable it takes to Purvis", () => {
    expect(PURVIS_MIC_V50.parts[0]).toMatchObject({ productId: "Purvis 315-032003-131-E" });
    expect(PURVIS_MIC_V50.notes!.paragraphs[0]).toMatch(/TBD/);
  });

  it("gives a new paging mic V50 on a Purvis job, and warns about a Nyquist mic placed there", async () => {
    await inJob(async (ok) => {
      await station(ok, 1);
      await ok("device", "add", "N", "--block", "PH", "--sheet", "B01", "--at", "4,4", "--location", "Watch Room");
      await ok("device", "add", "N", "--block", "PH", "--typical", "V41", "--sheet", "B01", "--at", "5,4", "--location", "Watch Room");
      const bom = rowsOf(await ok("schedule", "show", "N", "bom"));
      expect(bom.find((row) => row["Part Number"] === "315-032003-131-E")).toMatchObject({ Manufacturer: "Purvis", Qty: "1" });
      const checks = JSON.stringify((await ok("job", "check", "N")).checks);
      expect(checks).toContain("PH-1-02 is a Bogen Nyquist paging mic, and it does not work with the Purvis head end PA-1-01");
      expect(checks).not.toContain("PH-1-01 is");
    });
  }, 120_000);

  it("keeps the Nyquist mic on a job with no Purvis head end", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "N", "--block", "PH", "--sheet", "B01", "--at", "4,4");
      const bom = rowsOf(await ok("schedule", "show", "N", "bom"));
      expect(bom.some((row) => row["Part Number"] === "NQ-ZPMS-G2")).toBe(true);
    });
  }, 120_000);
});

describe("item 5: block find names the library's beacon speaker", () => {
  it("lists V45 beside the job's LENS strobes for beacon", async () => {
    await inJob(async (ok) => {
      const found = await ok("block", "find", "N", "beacon");
      expect(found.found.map((one: { block: string }) => one.block)).toEqual(["ST-E", "ST-I"]);
      expect(found.library.map((one: { code: string }) => one.code)).toContain("V45");
    });
  }, 120_000);
});

describe("item 6: the System Diagram takes its systems' names", () => {
  it("titles a paging and clocks page by those systems, not Security", async () => {
    await inJob(async (ok) => {
      await station(ok, 1);
      await ok("device", "add", "N", "--block", "MC", "--sheet", "B01", "--at", "16,7");
      expect(buildDiagramModel(openJob(rootOf(), "N").document as never).title).toBe("Paging and Clock Systems Diagram");
      await ok("device", "add", "N", "--block", "C", "--sheet", "B01", "--at", "6,6");
      expect(buildDiagramModel(openJob(rootOf(), "N").document as never).title).toBe("Security Systems Diagram");
    });
  }, 120_000);
});
