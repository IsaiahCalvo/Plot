// KAL-612 fixes 120: blind test set 7, job 02 (Community School 35) and job 04 (St. Joseph HS) round 2 Typical gaps.
import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

type Ok = (...argv: string[]) => Promise<any>;

async function inJob(run: (ok: Ok, root: string) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-f120-"));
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

describe("typical new --from-library keeps the words typed beside it (job 04 bug 2)", () => {
  it("puts --subtitle on an --again copy in the same step", async () => {
    await inJob(async (ok) => {
      await ok("typical", "new", "N", "--from-library", "R42");
      await ok("typical", "new", "N", "--from-library", "R42", "--again", "--subtitle", "Interior Multisensor, Ceiling");
      const list = JSON.stringify(await ok("typical", "list", "N"));
      expect(list.match(/Interior Multisensor, Ceiling/g)?.length).toBe(1);
    });
  });

  it("puts --subtitle on a first copy too", async () => {
    await inJob(async (ok) => {
      await ok("typical", "new", "N", "--from-library", "A51", "--subtitle", "Locked Stair Door");
      expect(JSON.stringify(await ok("typical", "show", "N", "A51"))).toContain("Locked Stair Door");
    });
  });
});

describe("typical wiring says notes were edited only when they were (job 04 bug 3)", () => {
  for (const code of ["A51", "E1"]) {
    it(`takes the file's notes on a fresh ${code} with no word`, async () => {
      await inJob(async (ok, root) => {
        await ok("typical", "new", "N", "--from-library", code);
        const file = path.join(root, `${code}.json`);
        await ok("spec", "from", "N", code, "--out", file);
        const reply = await ok("typical", "wiring", "N", code, "--wiring", file);
        expect(reply.note ?? "").not.toContain("edited");
        // The library's cable label line stays.
        expect(JSON.stringify(await ok("typical", "show", "N", code))).toContain("Cable Label: xx-Floor Number");
      });
    });
  }

  it("still keeps notes typed on the Typical", async () => {
    await inJob(async (ok, root) => {
      await ok("typical", "new", "N", "--from-library", "E1");
      await ok("typical", "edit", "N", "E1", "--note", "My own note.");
      const file = path.join(root, "e1.json");
      await ok("spec", "from", "N", "E1", "--out", file);
      const reply = await ok("typical", "wiring", "N", "E1", "--wiring", file);
      expect(reply.note).toContain("keeps its own notes");
      expect(JSON.stringify(await ok("typical", "show", "N", "E1"))).toContain("My own note.");
    });
  });
});

describe("Avigilon 15 MP and 20 MP multisensors on a ceiling (job 04 gap)", () => {
  it("has R46 and R47, and each draws a cone per head", async () => {
    await inJob(async (ok) => {
      const found = await ok("block", "find", "N", "15.0C-H5A-3MH");
      expect(found.library.map((one: { code: string }) => one.code)).toContain("R46");
      await ok("block", "add", "N", "--name", "Avigilon 20C-H5A-4MH", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "R47");
      await ok("device", "add", "N", "--block", "Avigilon 20C-H5A-4MH");
      const view = await ok("device", "view", "N", "C-1-01");
      expect(view.headsDeg).toHaveLength(4);
      const shown = JSON.stringify(await ok("typical", "show", "N", "R47"));
      expect(shown).toContain("20C-H5A-4MH");
      expect(shown).toContain("Ceiling");
      expect(shown).not.toContain("WLMT-1001");
    });
  }, 60_000);
});

describe("A52: Aiphone IX-DA door with an electrified mortise lock and an operator (job 02 gap 7)", () => {
  it("draws the mortise lock, the operator and the station, passes its check, and lands on iSTAR with no finding", async () => {
    await inJob(async (ok) => {
      await ok("closet", "add", "N", "--floor", "1", "--name", "MDF");
      await ok("device", "add", "N", "--block", "ACP", "--sheet", "B01", "--at", "5,5");
      await ok("device", "add", "N", "--block", "CR", "--sheet", "B01", "--at", "8,5", "--typical", "A52");
      await ok("panel", "set", "N", "ACP-1-01", "--model", "iSTAR Ultra SE");
      expect((await ok("panel", "list", "N")).findings).toEqual([]);
      expect((await ok("check", "N", "A52")).pass).toBe(true);
      const shown = JSON.stringify(await ok("typical", "show", "N", "A52"));
      expect(shown).toContain("Electrified Mortise Lock with REX Switch");
      expect(shown).toContain("Automatic Door Operator");
      expect(shown).toContain("IX-DA");
      expect(shown).not.toMatch(/Magnetic Lock|Electric Strike/);
      expect(JSON.stringify(await ok("schedule", "show", "N", "bom"))).toContain("IX-DA");
    });
  }, 60_000);
});

type Cells = Record<string, string>;
async function cableRows(ok: Ok, job: string): Promise<Cells[]> {
  const shown = (await ok("schedule", "show", job, "cable")) as { groups?: { rows: { cells: Cells }[] }[]; rows?: { cells: Cells }[] };
  return (shown.groups ?? [{ rows: shown.rows ?? [] }]).flatMap((group) => group.rows.map((row) => row.cells));
}

describe("DSC PowerSeries Neo wired alarm, I18 to I23 (job 02 gap)", () => {
  it("passes each Typical's check", async () => {
    await inJob(async (ok) => {
      for (const code of ["I18", "I19", "I20", "I21", "I22", "I23"]) {
        await ok("typical", "new", "N", "--from-library", code);
        expect((await ok("check", "N", code)).pass, code).toBe(true);
      }
    });
  }, 120_000);

  it("job alarm dsc moves the Devices and Blocks, and DSC zones and Corbus land", async () => {
    await inJob(async (ok) => {
      await ok("closet", "add", "N", "--floor", "1", "--name", "MDF");
      await ok("closet", "spot", "N", "MDF", "--sheet", "B01", "--at", "8,8");
      await ok("device", "add", "N", "--block", "BP", "--sheet", "B01", "--at", "8.5,8");
      await ok("device", "add", "N", "--block", "BE", "--sheet", "B01", "--at", "9,8");
      expect((await ok("job", "alarm", "N")).alarm).toBe("verkada");
      const moved = await ok("job", "alarm", "N", "dsc");
      expect(moved.devices).toEqual(["BP-1-01", "BE-1-01"]);
      expect((await ok("job", "alarm", "N")).alarm).toBe("dsc");
      // Blocks with no Device yet take DSC too: a new keypad, motion, siren and contacts are DSC.
      await ok("device", "add", "N", "--block", "KP", "--sheet", "B01", "--at", "10,8");
      await ok("device", "add", "N", "--block", "MS", "--sheet", "B01", "--at", "12,8");
      await ok("device", "add", "N", "--block", "SS", "--sheet", "B01", "--at", "13,8", "--at", "14,8");
      await ok("device", "add", "N", "--block", "DPC", "--sheet", "B01", "--at", "15,8");
      const list = JSON.stringify(await ok("typical", "list", "N"));
      for (const code of ["I18", "I19", "I20", "I21", "I22", "I23"]) expect(list).toContain(`"${code}"`);
      expect(list).not.toMatch(/"I[1-6]"/);
      const rows = await cableRows(ok, "N");
      const to = (from: string) => rows.find((row) => row.From?.startsWith(from))?.To;
      expect(to("BE-1-01")).toBe("BP-1-01 Corbus");
      expect(to("KP-1-01")).toBe("BP-1-01 Corbus");
      // The contact and the motion each take a zone of the nearest board, the HSM2108 beside them.
      expect([to("DPC-1-01"), to("MS-1-01")].sort()).toEqual(["BE-1-01 Z1", "BE-1-01 Z2"]);
      expect(to("SS-1-01")).toBe("BP-1-01 BELL");
      const bom = JSON.stringify(await ok("schedule", "show", "N", "bom"));
      for (const part of ["HS2128", "HSM2108", "HS2LCD", "ISC-PDL1-W18G", "SD-15W"]) expect(bom).toContain(part);
      expect(bom).not.toMatch(/BP52|BE32|BK22|BR11/);
      // Two SD-15W sirens draw 808 mA on a 700 mA Bell output: a note, since the siren is Plot's pick.
      const findings = JSON.stringify(await ok("check", "N"));
      expect(findings).toContain("Bell output gives 700 mA");
      const issue = (await ok("job", "check", "N")).checks.issue;
      expect(JSON.stringify(issue.failing ?? [])).not.toContain("Bell output");
      expect(JSON.stringify(issue.noted ?? [])).toContain("Bell output gives 700 mA");
      // And back: one undo step each way.
      await ok("job", "alarm", "N", "verkada");
      expect((await ok("job", "alarm", "N")).alarm).toBe("verkada");
      await ok("undo", "N");
      expect((await ok("job", "alarm", "N")).alarm).toBe("dsc");
    });
  }, 120_000);
});
