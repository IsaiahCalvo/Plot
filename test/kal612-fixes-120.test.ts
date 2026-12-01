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
