import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { jobTypicalCode } from "../src/agent/commands-device.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { renderStencilHtml } from "../src/sheet/stencil.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { MAP_SOURCES, mapFileName } from "../src/document/map-sources.ts";
import { editScheduleFieldOn } from "../src/document/schedule.ts";
import { typicalDeletedWords } from "../src/document/typical-numbers.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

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
    // No third copy of N14 comes in. N1, the untouched library copy no Device or Block takes now, goes with the swap
    // (Trenton McKnight, job 172 gap 7).
    expect(after).toEqual(["N2"]);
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
    // 53 plus the Existing camera (by others) Block (job 151 gap 3), and the generic
    // Fisheye and Bullet camera Blocks (jobs 165 and 166), and the i-PRO
    // WV-S4576LA and WV-S32402-F2L Blocks (blind test 03).
    expect(cameras.length).toBe(58);
    const last = cameras.at(-1)!.id;
    expect(renderStencilHtml({ document, pendingBlockId: null, selectedDeviceId: null })).toContain("More cameras (52)");
    expect(renderStencilHtml({ document, pendingBlockId: last, selectedDeviceId: null })).toContain("More cameras (51)");
  });
});

describe("bughunt 5: small fixes", () => {
  // Building the whole Sample School takes about 4.5 s on its own here, so it gets
  // the sample-build budget bughunt-11 uses, and the import sits at the top where
  // its transform time is not charged to the test.
  it("a Verkada camera dropped on a sample job gets its Typical", () => {
    const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    const byId = new Map(doc.stencil.blocks.map((block) => [block.id, block.defaultTypicalId]));
    // The sample places CD53s now (bughunt 11), so the Block points at the job's copy of N14, which keeps its library link.
    const cd53 = byId.get("block-vk-cd53");
    const copy = doc.typicals.find((typical) => typical.id === cd53);
    expect(copy ? copy.library?.id : cd53).toBe("lib-camera-vk-n14");
    expect(byId.get("block-spk")).toBe("lib-av-v11");
    expect(byId.get("block-c")).toBe("sample-camera-n1");
  }, 60_000);

  it("no Esri credit in a map picture's file name", () => {
    for (const source of MAP_SOURCES) expect(mapFileName(source)).not.toMatch(/esri|usgs|\(/i);
    expect(mapFileName({ label: "Aerial photo (Esri)" })).toBe("Map, Aerial photo.jpg");
  });

  it("refuses a tag that differs from another only by capitals", () => {
    const doc = newProjectDocument({ name: "Tags" });
    const host = { ...doc, devices: [{ id: "a", name: "C-1-01" }, { id: "b", name: "CR-1-01" }] } as never;
    expect(() => editScheduleFieldOn({ document: host, deviceId: "b", field: "tag", value: "c-1-01" })).toThrow("C-1-01 is already a Block in this Project");
    expect(editScheduleFieldOn({ document: host, deviceId: "a", field: "tag", value: "c-1-01" })[0]!.name).toBe("c-1-01");
  });

  it("says how many Devices lose a deleted Typical", () => {
    const document = { stencil: { blocks: [{ id: "block-cr", defaultTypicalId: "t1" }] }, devices: [{ blockId: "block-cr" }, { blockId: "block-cr", typical: { override: true } }, { blockId: "block-c" }] };
    expect(typicalDeletedWords(document, { id: "t1", family: "A", number: 1 })).toBe("A1 deleted. 1 Block that took it from its library symbol has no Typical now. Ctrl Z brings it back.");
    expect(typicalDeletedWords(document, { id: "t2", family: "N", number: 1 })).toBe("N1 deleted");
  });
});
