// KAL-612 fixes 178: blind test set 11 job 03 (Worcester South Division fire station, Purvis station alerting) and the
// duplicate cable tag check fix 173 added (Amity set 1 replay, step 38; job 02 gaps B3: tags restart per building).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { openJob } from "../src/agent/session.ts";
import { parseTypical } from "../src/document/typicals-parse.ts";
import { specGaps } from "../src/document/spec-facts.ts";
import { LABOR_RATES } from "../src/document/labor/rates.ts";
import { calculatorOfRate } from "../src/document/labor/calculators.ts";

type Ok = (...argv: string[]) => Promise<any>;

async function inJob(run: (ok: Ok, root: string) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-f178-"));
  try {
    const ok: Ok = async (...argv) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "N", "--name", "N");
    await run(ok, root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

type Row = Record<string, string>;
const rowsOf = (shown: { groups: { rows: { cells: Row }[] }[] }): Row[] => shown.groups.flatMap((group) => group.rows.map((row) => row.cells));

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

describe("item 1: the duplicate cable tag check", () => {
  it("passes a paging zone loop, whose legs share the zone's tag on purpose (Amity replay step 38)", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "N", "--block", "AMP", "--sheet", "B01", "--at", "18,7", "--zone", "First Floor");
      await ok("device", "add", "N", "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--at", "12,10", "--at", "14,10", "--zone", "First Floor");
      const rows = rowsOf(await ok("schedule", "show", "N", "cable")).filter((row) => row.Cable === "U1");
      expect(new Set(rows.map((row) => row["Cable Tag"]))).toEqual(new Set(["ZN-01-01"]));
      expect(rows.length).toBeGreaterThan(1);
      expect((await ok("job", "check", "N")).checks.cables.sameTag).toBeUndefined();
    });
  }, 120_000);

  it("passes one tag in two Buildings, since tags restart per building (job 02 gaps B3), and still fails it in one", async () => {
    await inJob(async (ok) => {
      await ok("sheet", "add", "N", "--section", "B", "--name", "South Floor Plan", "--floor", "1");
      await ok("sheet", "building", "N", "B01", "--building", "North School");
      await ok("sheet", "building", "N", "B02", "--building", "South School");
      await ok("device", "add", "N", "--block", "C", "--sheet", "B01", "--at", "5,5");
      await ok("device", "add", "N", "--block", "C", "--sheet", "B02", "--at", "5,5");
      const rows = rowsOf(await ok("schedule", "show", "N", "cable"));
      expect(rows.map((row) => row["Cable Tag"])).toEqual(["C-01-01", "C-01-01"]);
      expect((await ok("job", "check", "N")).checks.cables.sameTag).toBeUndefined();
      // A Q25 illuminator typed to the camera rule in the North School clashes with its camera there.
      await ok("block", "add", "N", "--name", "IR", "--figure", "illuminator", "--category", "IR Illuminators", "--prefix", "IR", "--typical", "Q25");
      await ok("device", "add", "N", "--block", "IR", "--sheet", "B01", "--at", "9,5");
      await ok("typical", "edit", "N", "Q25", "--cable-rule", "C-yy-zz");
      expect((await ok("job", "check", "N")).checks.cables.sameTag).toEqual(["C-01-01: C-1-01, IR-1-01 (North School)"]);
    });
  }, 120_000);
});

/** A fire station on Purvis: the V48 head end in the MDF, dorm remotes (V46), a noise sensor (V47), speakers in zones. */
async function station(ok: Ok, zones: number, remotes: number): Promise<void> {
  await ok("closet", "add", "N", "--floor", "1", "--name", "MDF", "--room", "105");
  await ok("closet", "spot", "N", "MDF", "--sheet", "B01", "--at", "17,7");
  await ok("device", "add", "N", "--block", "PA", "--typical", "V48", "--sheet", "B01", "--at", "18,7", "--location", "Server Room 105");
  await ok("block", "add", "N", "--name", "Dorm Remote", "--figure", "buttonBox", "--prefix", "DR", "--category", "Paging", "--typical", "V46");
  await ok("block", "add", "N", "--name", "Noise Sensor", "--figure", "airSensor", "--prefix", "ANS", "--category", "Paging", "--typical", "V47");
  await ok("device", "add", "N", "--block", "Dorm Remote", "--sheet", "B01", ...Array.from({ length: remotes }, (_, i) => ["--at", `${2 + i * 0.8},4`]).flat());
  await ok("device", "add", "N", "--block", "Noise Sensor", "--sheet", "B01", "--at", "8,5");
  for (let zone = 1; zone <= zones; zone += 1) await ok("device", "add", "N", "--block", "SPK", "--sheet", "B01", "--at", `${2 + zone},12`, "--zone", `Zone ${zone}`);
}

const zoneList = (zones: number): string => Array.from({ length: zones }, (_, i) => `Zone ${i + 1}`).join(", ");

describe("item 2: Purvis is its own paging system (purvis.com FSAS: ARXM 8 zones and 8 relays, DRG for dorm remotes)", () => {
  it("closet amps picks no Bogen amplifier for a Purvis head end, and counts its ARXM, DRG and amplifier", async () => {
    await inJob(async (ok) => {
      await station(ok, 9, 9);
      const [mdf] = (await ok("closet", "amps", "N")).closets;
      expect(mdf.suggested).toEqual([expect.objectContaining({ model: "Purvis head end PA-1-01" })]);
      expect(JSON.stringify(mdf)).not.toMatch(/NQ-A/);
      // Plot reads "Zone 3" as zone 3, so the line types the numbers.
      expect(mdf.commands).toEqual([`plot device set N PA-1-01 --zone "1, 2, 3, 4, 5, 6, 7, 8, 9"`]);
      expect(mdf.notes[0]).toContain("it takes 2 ARXM modules (8 zones and 8 relays each), 2 DRGs (8 ports each) and 1 250 W amplifier");
    });
  }, 120_000);

  it("gives the V48 head end a channel for each zone, asks for no Nyquist controller, and buys by what lands on it", async () => {
    await inJob(async (ok) => {
      await station(ok, 9, 9);
      await ok("device", "set", "N", "PA-1-01", "--zone", zoneList(9));
      const words = JSON.stringify((await ok("job", "check", "N")).checks);
      expect(words).not.toMatch(/Nyquist|no 70 V line/);
      const bom = rowsOf(await ok("schedule", "show", "N", "bom"));
      const qty = (part: string) => bom.find((row) => row["Part Number"] === part)?.Qty;
      expect(qty("315-442000-131-8/8")).toBe("2");
      expect(qty("315-400001-131-8")).toBe("2");
      expect(qty("315-070304-131")).toBe("1");
    });
  }, 120_000);
});

describe("item 3: Purvis bugs from job 03", () => {
  it("lands dorm remotes on the head end's DRG ports, not on a switch (bug 3)", async () => {
    await inJob(async (ok) => {
      await station(ok, 2, 9);
      await ok("closet", "land-all", "N");
      const rows = rowsOf(await ok("schedule", "show", "N", "cable"));
      const to = (from: string) => rows.find((row) => row.From === from)?.To;
      expect(to("DR-1-01")).toBe("PA-1-01 DRG port 1");
      expect(to("DR-1-09")).toBe("PA-1-01 DRG port 9");
      expect(rows.filter((row) => (row.To ?? "").startsWith("SW-")).map((row) => row.From)).toEqual(["PA-1-01"]);
    });
  }, 120_000);

  it("prints the sensor, beacon and dorm remote runs once, from their own Devices (bug 4)", async () => {
    await inJob(async (ok) => {
      await station(ok, 2, 2);
      const rows = rowsOf(await ok("schedule", "show", "N", "cable"));
      // One run a zone: the zone's own home run from its first speaker carries it (job 03 T-020, zone lines routed speaker to speaker; job 03 round 3 bug 2), so the head end prints no U1 copy (fixes 181, owner OK 2026-12-02).
      expect(rows.filter((row) => row.From === "PA-1-01").map((row) => row.Cable).sort()).toEqual(["A1"]);
      expect(rows.filter((row) => /^(NS|DR)-/.test(row["Cable Tag"] ?? "")).map((row) => row.From)).toEqual(["ANS-1-01", "DR-1-01", "DR-1-02"]);
    });
  }, 120_000);

  it("prints Purvis as the maker with its part numbers, and TBD only for the noise sensor's unknown part (bug 7)", async () => {
    await inJob(async (ok) => {
      await station(ok, 2, 2);
      const bom = rowsOf(await ok("schedule", "show", "N", "bom")).filter((row) => /^V4[678]$/.test(row.Item ?? ""));
      expect(bom.length).toBeGreaterThan(4);
      expect(bom.every((row) => row.Manufacturer === "Purvis")).toBe(true);
      expect(bom.filter((row) => row["Part Number"] === "TBD").map((row) => row.Item)).toEqual(["V47"]);
    });
  }, 120_000);

  it("does not fail Issue for the dorm remote's power, which V46 marks TBD by design (bug 6)", async () => {
    await inJob(async (ok, root) => {
      await station(ok, 1, 1);
      const voltage = specGaps(openJob(root, "N").document as never).find((gap) => gap.fact === "voltage");
      expect(voltage?.tags ?? []).not.toContain("DR-1-01");
    });
  }, 120_000);
});

describe("item 3: a job saved before this fix opens healed", () => {
  it("marks V48's beacon, sensor and dorm remote runs as the far Device's, cuts its bubble to A1 and U1, and splits Purvis rows", async () => {
    await inJob(async (ok, root) => {
      await station(ok, 1, 1);
      const dir = path.join(root, "N");
      const saved = JSON.parse(readFileSync(path.join(dir, readdirSync(dir).find((name) => name.endsWith(".plt"))!), "utf8"));
      const v48 = saved.typicals.find((one: { library?: { id: string } }) => one.library?.id === "lib-av-v48");
      // As job 03 saved it: no field runs, the four-cable bubble, and a row with its maker and part in the words.
      const old = {
        ...v48,
        defaultCable: { kind: "list", items: ["a1", "u1", "u3", "u4"].map((code) => ({ cableTypeId: `cable-${code}`, count: 1 })) },
        parts: [{ ...v48.parts[0], description: "Purvis, Rack 18U, Wall Mount, 315-380001-100", maker: "", partNumber: "" }, ...v48.parts.slice(1)],
        wiring: { ...v48.wiring, cables: v48.wiring.cables.map(({ fieldRun: _, ...cable }: { fieldRun?: boolean }) => cable) },
      };
      const healed = parseTypical(old);
      expect(healed.wiring!.cables.filter((cable) => cable.fieldRun).map((cable) => cable.id)).toEqual(["LT", "NS", "DR"]);
      expect(healed.defaultCable).toEqual(v48.defaultCable);
      expect(healed.parts[0]).toMatchObject({ maker: "Purvis", description: "Rack 18U, Wall Mount", partNumber: "315-380001-100" });
    });
  }, 120_000);
});

describe("item 4: Purvis labor (Nightly)", () => {
  it("prices a dorm remote as a wall hang and one data drop, and a noise sensor as one device, not as Nyquist devices", async () => {
    await inJob(async (ok) => {
      await station(ok, 1, 2);
      const lines: { task: string; qty: number; hours: number; devices?: string[] }[] = (await ok("labor", "show", "N")).lines;
      const line = (task: RegExp) => lines.find((one) => task.test(one.task));
      expect(line(/^Purvis dorm remote/)).toMatchObject({ qty: 2, devices: ["DR-1-01", "DR-1-02"] });
      expect(line(/^Purvis dorm remote/)!.hours).toBeCloseTo(5 / 3);
      expect(line(/^Dorm remote CAT 6 run/)).toMatchObject({ qty: 2 });
      expect(line(/^Dorm remote CAT 6 run/)!.hours).toBeCloseTo(32 / 15);
      expect(line(/^Purvis noise sensor/)).toMatchObject({ qty: 1, hours: 1, devices: ["ANS-1-01"] });
      const nyquist = lines.filter((one) => /^Nyquist device|^CAT 6 cable run/.test(one.task)).flatMap((one) => one.devices ?? []);
      expect(nyquist.filter((tag) => /^(DR|ANS)-/.test(tag))).toEqual([]);
    });
  }, 120_000);

  it("files the new rates under the paging calculator, from EDC's own rows", () => {
    for (const id of ["lens.dormRemote", "lens.dormRemote.run", "lens.noiseSensor"]) {
      const rate = LABOR_RATES.find((one) => one.id === id)!;
      expect(calculatorOfRate(id)).toBe("lens");
      expect(rate.source).toMatch(/LENSINSTALL1|C158|P92/);
    }
  });
});
