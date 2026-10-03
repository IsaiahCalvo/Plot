import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { jobTypicalCode } from "../src/agent/commands-device.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { renderStencilHtml } from "../src/sheet/stencil.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * Bughunt 5 (docs/ui/build-v4/BUGHUNT-5.md): one test per fix.
 */

let root = "";
const JOB = "Hunt Five";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

describe("bughunt 5: the command line after Renumber Typicals", () => {
  beforeEach(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-bughunt-5-"));
    await ok("job", "new", JOB, "--name", JOB);
    await ok("device", "add", JOB, "--block", "block-vk-cd53", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", JOB, "--block", "block-c", "--sheet", "B01", "--at", "6,5");
    await ok("act", JOB, "--action", JSON.stringify({ type: "renumberTypicals", family: "N" }));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("finds the job's N2 by its library code, N14, in device add and block typical", async () => {
    const codes = (await ok("typical", "list", JOB)).map((t: { typical: string }) => t.typical).sort();
    expect(codes).toEqual(["N1", "N2"]);
    await ok("device", "add", JOB, "--block", "block-c", "--sheet", "B01", "--at", "7,5", "--typical", "N14");
    const devices = await ok("device", "list", JOB);
    const made = devices.find((d: { device: string }) => d.device === "C-1-03");
    expect(made.typical).toBe("N2");
    await ok("block", "typical", JOB, "block-c", "--typical", "N14");
    const after = (await ok("typical", "list", JOB)).map((t: { typical: string }) => t.typical).sort();
    expect(after).toEqual(["N1", "N2"]);
  });

  it("jobTypicalCode keeps the job's own code first", () => {
    const typicals = [
      { family: "N", number: 1, library: { id: "lib-camera-n1", version: 1 } },
      { family: "N", number: 2, library: { id: "lib-camera-vk-n14", version: 1 } },
    ] as never;
    expect(jobTypicalCode({ typicals }, "N14")).toBe("N2");
    expect(jobTypicalCode({ typicals }, "n2")).toBe("n2");
    expect(jobTypicalCode({ typicals }, "A7")).toBe("A7");
  });

  it("undoes every command-line step, not only the last two", async () => {
    await ok("device", "add", JOB, "--block", "block-c", "--sheet", "B01", "--at", "8,5");
    for (let i = 0; i < 4; i += 1) await ok("undo", JOB);
    const doc = JSON.parse(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
    expect(doc.devices).toHaveLength(0);
    for (let i = 0; i < 4; i += 1) await ok("redo", JOB);
    const back = JSON.parse(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
    expect(back.devices).toHaveLength(3);
    expect(back.typicals.map(typicalCode).sort()).toEqual(["N1", "N2"]);
  });
});

describe("bughunt 5: More cameras counts what it hides", () => {
  it("says (6) when the armed Block is one of the extra seven", () => {
    const document = newProjectDocument({ name: "Fold" } as never);
    const cameras = document.stencil.blocks.filter((block) => block.categoryId === "cameras");
    expect(cameras.length).toBe(13);
    const last = cameras.at(-1)!.id;
    expect(renderStencilHtml({ document, pendingBlockId: null, selectedDeviceId: null })).toContain("More cameras (7)");
    expect(renderStencilHtml({ document, pendingBlockId: last, selectedDeviceId: null })).toContain("More cameras (6)");
  });
});
