import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { closetContentsOf, switchByOfContents } from "../src/document/closet-network.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { panelPageDrawing, panelPages } from "../src/document/panel-layout/pages.ts";
import { widthOf } from "../src/document/panel-layout/draw-kit.ts";
import { stackItem } from "../src/document/riser/riser-bands.ts";
import { CHOICE_WORDS } from "../src/document/wall-fields/gear-words.ts";
import { BUILTIN_A1 } from "../src/document/typicals-builtin.ts";
import { panelJobDoc } from "./panel-job.ts";

/**
 * KAL-612 fix 168 (blind test set 10 round 2: cameras, closets, words). Job 01 (Worcester South Division fire station):
 * N62 bought no surge protector and two corner brackets a camera, `block find corner` hid N62 on a new job, H01's board
 * supply words spilled out of their box and its Components said "(two)" batteries of six. Job 03 (Ravenwood ES): C01
 * drew "SW (by others)" after `gear set --by owner`. Set 1 job 04's replay: `gear set` offered `--by edc`.
 */

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function refused(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} was taken`);
  return reply.error;
}
const bomRows = (bom: any): Record<string, string>[] => bom.groups.flatMap((g: any) => g.rows.map((row: any) => row.cells));

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f168-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("N62, the i-PRO outdoor dome on a corner", () => {
  it("buys one surge protector and one corner bracket a camera, and draws the protector in its junction box", async () => {
    await ok("job", "new", "Corner", "--name", "Corner");
    for (const x of [4, 8, 12, 16]) await ok("device", "add", "Corner", "--block", "i-PRO WV-S25500-V3LN", "--typical", "N62", "--sheet", "B01", "--at", `${x},5`, "--location", "Building corner, NE");
    const rows = bomRows(await ok("schedule", "show", "Corner", "bom"));
    expect(rows.filter((row) => row["Part Number"] === "WV-QCN500-W").map((row) => row.Qty)).toEqual(["4"]);
    expect(rows.find((row) => row["Part Number"] === "DTK-MRJPOES")?.Qty).toBe("4");
    const shown = await ok("typical", "show", "Corner", "N62");
    expect(shown.parts).toContain("6. Ditek, Surge Protector, DTK-MRJPOES");
    expect(shown.notes.join(" ")).toMatch(/3\. Install the surge protector in the junction box, as close to the camera as you can, and ground it\./);
    const json = JSON.stringify(shown.wiring);
    expect(json).toMatch(/"home":"To PoE Network Switch"/);
    expect(json).not.toMatch(/Ditek Surge Protector in IT Room/);
    expect(json).toMatch(/"label":"Attachment Plate"/);
  }, 120_000);

  it("lists N62 for `block find corner` on a job with no camera yet", async () => {
    await ok("job", "new", "Empty", "--name", "Empty");
    const codes = (await ok("block", "find", "Empty", "corner")).library.map((one: any) => one.code);
    expect(codes).toEqual(expect.arrayContaining(["N62", "R8", "N5"]));
  }, 60_000);
});

describe("H01's board supply box and battery count", () => {
  const job = () => panelJob(panelJobDoc(16, BUILTIN_A1));
  const words = () => {
    const page = panelPages(job(), () => null, 11).find((p) => p.kind === "type")!;
    return panelPageDrawing(job(), page, 17, 11, () => null).prims;
  };

  it("keeps AL1012ULXB inside the board's box", () => {
    const prims = words();
    const model = prims.find((p) => p.t === "text" && p.s === "AL1012ULXB") as any;
    expect(model).toBeDefined();
    expect(model.size).toBeGreaterThanOrEqual(5);
    const half = widthOf(model.s, model.size) / 2;
    const boxes = prims.flatMap((p: any) => (p.t === "rect" && p.x < model.x && p.x + p.w > model.x && p.y < model.y && p.y + p.h > model.y ? [p] : []));
    const board = boxes.sort((a: any, b: any) => a.w * a.h - b.w * b.h)[0];
    expect(model.x - half).toBeGreaterThanOrEqual(board.x);
    expect(model.x + half).toBeLessThanOrEqual(board.x + board.w);
  });

  it("counts every battery the supplies hold in the Components key", () => {
    const text = words().flatMap((p: any) => (p.t === "text" ? [p.s] : [])).join(" ");
    expect(text).toMatch(/BT126 \(six\)/);
    expect(text).not.toMatch(/BT126 \(two\)/);
  });
});

describe("who furnishes a closet's switch, in words that name no company", () => {
  it("prints the owner's switch on the riser after gear set --by owner", async () => {
    await ok("job", "new", "Own", "--name", "Own");
    for (const x of [4, 8]) await ok("device", "add", "Own", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", `${x},5`);
    await ok("closet", "add", "Own", "--floor", "1", "--room", "101");
    await ok("closet", "spot", "Own", "MDF", "--sheet", "B01", "--at", "20,8");
    const sw = (await ok("gear", "list", "Own", "MDF")).closets[0].boxes.find((box: any) => box.kind === "networkSwitch");
    await ok("gear", "set", "Own", "MDF", sw.tag, "--by", "owner");
    const contents = (await ok("closet", "list", "Own")).closets[0].contents;
    expect(contents).toContain("SW (Owner furnished, contractor installs)");
    expect(contents.join(" ")).not.toMatch(/by others/i);
    expect(stackItem("SW (Owner furnished, contractor installs)").lines).toEqual(["SW", "(owner furnished,", "contractor installs)"]);
    // Put back as yours, the riser says so and the owner's words go.
    await ok("gear", "set", "Own", "MDF", sw.tag, "--by", "contractor");
    expect((await ok("closet", "list", "Own")).closets[0].contents).toEqual(["PP (C6)", "SW (By Contractor)"]);
    expect(stackItem("SW (By Contractor)").lines).toEqual(["SW", "(by contractor)"]);
  }, 120_000);

  it("offers contractor in gear set, closet wall and pathway words, and still takes edc", async () => {
    const usage = (await runCommand(root, ["gear", "set"])) as any;
    expect(usage.usage).toMatch(/--by others\|owner\|contractor\|plot/);
    expect(usage.usage).not.toMatch(/edc/);
    expect(await refused("closet", "wall", "Own", "MDF", "--network", "bogus")).toBe('--network is contractor or others, not "bogus"');
    const sw = (await ok("gear", "list", "Own", "MDF")).closets[0].boxes.find((box: any) => box.kind === "networkSwitch");
    await ok("gear", "set", "Own", "MDF", sw.tag, "--by", "others");
    await ok("gear", "set", "Own", "MDF", sw.tag, "--by", "edc");
    expect((await ok("closet", "list", "Own")).closets[0].contents).toContain("SW (By Contractor)");
    await ok("closet", "wall", "Own", "MDF", "--network", "others");
    await ok("closet", "wall", "Own", "MDF", "--network", "contractor");
    expect((await ok("closet", "list", "Own")).closets[0].contents).toContain("SW (By Contractor)");
  }, 120_000);

  it("reads an old job's SW (By EDC) as the contractor's and prints it without the company's name", () => {
    expect(switchByOfContents(["PP (C6)", "SW (By EDC)"])).toBe("edc");
    expect(switchByOfContents(["SW (Owner furnished, contractor installs)"])).toBe("others");
    expect(closetContentsOf({}, { id: "mdf", contents: ["PP (C6)", "SW (By EDC)"] }, [])).toEqual(["PP (C6)", "SW (By Contractor)"]);
    expect(CHOICE_WORDS.network.values).toEqual({ edc: "by you", others: "by others" });
  });
});
