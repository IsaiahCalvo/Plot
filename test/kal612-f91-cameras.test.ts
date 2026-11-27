import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/** KAL-612 blind test set 6, fixes 91: camera models, mounts and head-end parts. */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f91-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const run = async (...argv: string[]): Promise<Record<string, unknown>> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return (reply as unknown as { result: Record<string, unknown> }).result;
};

type Row = Record<string, string>;
const rowsOf = (value: unknown): Row[] => {
  const out: Row[] = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === "object") {
      const record = node as Record<string, unknown>;
      if (typeof record["Part Number"] === "string") out.push(record as Row);
      Object.values(record).forEach(walk);
    }
  };
  walk(value);
  return out;
};

describe("the BOM buys the Block's camera", () => {
  it("buys a WV-S8544L Block's camera on R10, the WV-S8543's wall bracket (Battery Garage bug 3)", async () => {
    await run("job", "new", "Bom", "--name", "Bom");
    await run("device", "add", "Bom", "--block", "i-PRO WV-S8544L", "--typical", "R10");
    await run("device", "add", "Bom", "--block", "i-PRO WV-S8543");
    const rows = rowsOf(await run("schedule", "show", "Bom", "bom")).filter((row) => /^WV-S854/.test(row["Part Number"]!));
    expect(rows.map((row) => row["Part Number"]).sort()).toEqual(["WV-S8543", "WV-S8544L"]);
    // A typed Model still wins over the Block's.
    await run("device", "set", "Bom", "C-1-01", "--model", "WV-S8574L");
    const typed = rowsOf(await run("schedule", "show", "Bom", "bom")).filter((row) => /^WV-S85/.test(row["Part Number"]!));
    expect(typed.map((row) => row["Part Number"]).sort()).toEqual(["WV-S8543", "WV-S8574L"]);
  }, 60_000);

  it("keeps the new model when an end-of-sale Block takes the Typical of the model its maker names instead", async () => {
    await run("job", "new", "Eos", "--name", "Eos");
    await run("device", "add", "Eos", "--block", "Verkada CB62-TE", "--typical", "Q18");
    const rows = rowsOf(await run("schedule", "show", "Eos", "bom")).filter((row) => /^CB6/.test(row["Part Number"]!));
    expect(rows.map((row) => row["Part Number"])).toEqual(["CB63-TE"]);
  }, 60_000);
});

/** An Axis camera's Block, made as `block find` says: a new job ships none (the library holds the Typicals). */
const axisBlock = (job: string, model: string, code: string) => run("block", "add", job, "--name", `Axis ${model}`, "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", code);

describe("Axis cameras, head-end parts and indoor spots", () => {
  it("gives each Axis Block its Typical, hangs the P3245-LV on a pendant with N51 and buys the coax kit on O5", async () => {
    await run("job", "new", "Ax", "--name", "Ax");
    expect((await run("block", "find", "Ax", "P3245-LV"))["hint"]).toContain('--name "Axis P3245-LV" --figure camera --category Cameras --prefix C --typical N50');
    await axisBlock("Ax", "P3245-LV", "N50");
    await axisBlock("Ax", "P9106-V", "O5");
    await run("device", "add", "Ax", "--block", "Axis P3245-LV");
    await run("device", "add", "Ax", "--block", "Axis P3245-LV", "--typical", "N51");
    await run("device", "add", "Ax", "--block", "Axis P9106-V");
    const list = JSON.stringify(await run("device", "list", "Ax"));
    for (const code of ["N50", "N51", "O5"]) expect(list).toContain(`"typical":"${code}"`);
    const parts = rowsOf(await run("schedule", "show", "Ax", "bom")).map((row) => row["Part Number"]);
    expect(parts).toEqual(expect.arrayContaining(["P3245-LV", "TP3201", "T91B50", "T94K01D", "P9106-V", "NV-ECLK-PLS-XKIT"]));
    // The extension pipe is only for a drop past 2 m: N51 buys none.
    expect(rowsOf(await run("schedule", "show", "Ax", "bom")).some((row) => /^Extension Pipe/.test(row["Description"] ?? ""))).toBe(false);
  }, 60_000);

  it("splits 16 cameras in an outdoor closet over two IE-4000 switches of 8 PoE ports", async () => {
    await run("job", "new", "Sw", "--name", "Sw");
    await run("closet", "add", "Sw", "--floor", "1", "--name", "IDF 2", "--kind", "outdoor");
    const file = path.join(root, "d16.json");
    const { writeFileSync } = await import("node:fs");
    writeFileSync(file, JSON.stringify(Array.from({ length: 16 }, () => ({ block: "i-PRO WV-S25500-V3LN", floor: 1 }))));
    await run("device", "add", "Sw", "--from", file);
    await run("gear", "set", "Sw", "IDF 2", "SW-IDF 2", "--model", "IE-4000-8GT8GP4G-E");
    const ie = rowsOf(await run("schedule", "show", "Sw", "bom")).find((row) => row["Part Number"] === "IE-4000-8GT8GP4G-E");
    expect(ie?.["Qty"]).toBe("2");
  }, 60_000);

  it("buys a Genetec base package and one camera license a camera when the closet holds a Streamvault", async () => {
    await run("job", "new", "Gn", "--name", "Gn");
    await run("closet", "add", "Gn", "--floor", "1", "--name", "MDF");
    await axisBlock("Gn", "P3245-LV", "N50");
    await axisBlock("Gn", "M3057-PLVE", "P20");
    await run("device", "add", "Gn", "--block", "Axis P3245-LV");
    await run("device", "add", "Gn", "--block", "Axis M3057-PLVE");
    await run("gear", "add", "Gn", "MDF", "NVRSV");
    const rows = rowsOf(await run("schedule", "show", "Gn", "bom"));
    expect(rows.find((row) => row["Part Number"] === "SV-4020EX-R4")?.["Qty"]).toBe("1");
    expect(rows.find((row) => row["Part Number"] === "GSC-Om-E")?.["Qty"]).toBe("1");
    expect(rows.find((row) => row["Part Number"] === "GSC-Om-E-1C")?.["Qty"]).toBe("2");
  }, 60_000);

  it("lists the stairs and elevator lobbies with no camera, and drops one a camera stands in or names", async () => {
    await run("job", "new", "Ms", "--name", "Ms");
    await axisBlock("Ms", "P3245-LV", "N50");
    await run("sheet", "scale", "Ms", "B01", "--scale", "1\" = 20'-0\"");
    await run("paging", "room", "Ms", "B01", "--name", "Stair A", "--area", "2,2 4,4");
    await run("paging", "room", "Ms", "B01", "--name", "Elevator Lobby 2", "--area", "6,2 9,4");
    await run("paging", "room", "Ms", "B01", "--name", "Office 201", "--area", "10,2 14,6");
    const before = (await run("camera", "coverage", "Ms", "B01"))["mustSee"] as { places: { place: string; kind: string }[]; hint: string };
    expect(before.places.map((one) => [one.place, one.kind])).toEqual([["Stair A", "stair"], ["Elevator Lobby 2", "elevator lobby"]]);
    expect(before.hint).toContain("plot device add --at");
    await run("device", "add", "Ms", "--block", "Axis P3245-LV", "--sheet", "B01", "--at", "3,3");
    const after = (await run("camera", "coverage", "Ms", "B01"))["mustSee"] as { places: { place: string }[] };
    expect(after.places.map((one) => one.place)).toEqual(["Elevator Lobby 2"]);
    await run("device", "add", "Ms", "--block", "Axis P3245-LV", "--sheet", "B01", "--at", "20,12", "--location", "Elevator Lobby 2");
    expect((await run("camera", "coverage", "Ms", "B01"))["mustSee"]).toBeUndefined();
  }, 60_000);

  it("tells block find that the job's own Axis Block takes the library Typical", async () => {
    await run("job", "new", "Bf", "--name", "Bf");
    await axisBlock("Bf", "P3245-LV", "N50");
    const reply = (await run("block", "find", "Bf", "open ceiling")) as { hint?: string };
    expect(reply.hint).toBe('The Axis P3245-LV Block takes N51 too. Place it with device add --block "Axis P3245-LV" --typical N51.');
  }, 60_000);
});
