// ClickUp rebuild gaps, Nov 14: Crosby HS field sound (hub job 104 gaps 2, 3) and Northern Valley (job 106 gap 6):
// a new wiring takes the Typical's default cable and heading with it, and placed Devices follow.
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

async function inJob(run: (ok: (...argv: string[]) => Promise<any>, root: string) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-104-"));
  try {
    const ok = async (...argv: string[]) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "N", "--name", "N");
    await ok("closet", "add", "N", "--floor", "1");
    await run(ok, root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const cableOf = async (ok: (...argv: string[]) => Promise<any>): Promise<string> => (await ok("device", "list", "N"))[0].cable;

describe("a new wiring carries the default cable and heading (hub jobs 104, 106)", () => {
  it("drops the old speaker run, adds the new one, keeps the network drop and follows on the placed rack", async () => {
    await inJob(async (ok, root) => {
      await ok("device", "add", "N", "--block", "PA", "--typical", "V30");
      expect(await cableOf(ok)).toBe("U6,U7,A1");
      const file = path.join(root, "v30.json");
      await ok("spec", "from", "N", "V30", "--out", file);
      const raw = JSON.parse(readFileSync(file, "utf8"));
      const wiring = raw.wiring ?? raw;
      for (const cable of wiring.cables) if (cable.code === "U6") cable.code = "U5";
      wiring.subtitle = "Field Rack";
      writeFileSync(file, JSON.stringify(wiring));
      await ok("typical", "wiring", "N", "V30", "--wiring", file, "--force");
      const shown = await ok("typical", "show", "N", "V30");
      expect(JSON.stringify(shown)).toContain("Field Rack");
      expect(await cableOf(ok)).toBe("U7,A1,(4)U5");
    });
  });

  it("keeps a default cable typed by hand when the wiring still draws it", async () => {
    await inJob(async (ok, root) => {
      await ok("device", "add", "N", "--block", "PA", "--typical", "V30");
      await ok("typical", "edit", "N", "V30", "--default-cable", "2xU7, A1");
      const file = path.join(root, "v30.json");
      await ok("spec", "from", "N", "V30", "--out", file);
      const raw = JSON.parse(readFileSync(file, "utf8"));
      writeFileSync(file, JSON.stringify(raw.wiring ?? raw));
      await ok("typical", "wiring", "N", "V30", "--wiring", file, "--force");
      expect(await cableOf(ok)).toBe("(2)U7,A1");
    });
  });
});

describe("rows added past the drawn parts stay through a rewire (hub job 108 gap 6)", () => {
  it("keeps a patched tablet row after typical wiring", async () => {
    await inJob(async (ok, root) => {
      await ok("device", "add", "N", "--block", "PA", "--typical", "V30");
      await ok("typical", "edit", "N", "V30", "--patch", JSON.stringify({ parts: [{ key: 40, maker: "Apple", description: "Tablet", partNumber: "iPad A16" }] }));
      const file = path.join(root, "v30.json");
      await ok("spec", "from", "N", "V30", "--out", file);
      const raw = JSON.parse(readFileSync(file, "utf8"));
      writeFileSync(file, JSON.stringify(raw.wiring ?? raw));
      await ok("typical", "wiring", "N", "V30", "--wiring", file, "--force");
      expect(JSON.stringify(await ok("typical", "show", "N", "V30"))).toContain("Apple, Tablet, iPad A16");
    });
  });
});
