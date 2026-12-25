import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { hintTypical } from "../src/agent/commands-block.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { homeClosetOf } from "../src/document/links/closets.ts";
import { equipmentOf, runsOf } from "../src/document/links/types.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";

/**
 * Fixes 64 (KAL-612): blind test set 4, job 03 round 2 (Kuhl Corporation, Flemington: Verkada outdoor cameras over
 * four buildings on the owners' switches). EDC's Scope of Work 2.5: "Each camera is hardwired to a switch within the
 * same building".
 */

const JOB = "Campus";
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));

/** Where each camera's data cable lands: the switch's closet name and the port. */
function landings(doc: PlotDocument): Map<string, { closet: string; port: string }> {
  const closets = new Map((doc.closets ?? []).map((closet) => [closet.id, closet.name]));
  const equipment = new Map(equipmentOf(doc).map((item) => [item.id, item]));
  const out = new Map<string, { closet: string; port: string }>();
  for (const run of runsOf(doc)) {
    if (run.a.kind !== "device" || run.b.kind !== "port") continue;
    const on = equipment.get(run.b.equipmentId);
    out.set(run.a.deviceId, { closet: closets.get(on?.closetId ?? "") ?? "", port: run.b.port });
  }
  return out;
}

/** One site plan, two buildings side by side, West (x 2 to 12) and East (x 13 to 23), each with the owner's switch. */
beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-fixes64-"));
  await ok("job", "new", JOB, "--name", JOB, "--systems", "Video Surveillance");
  await ok("sheet", "plan", JOB, "B01", "--file", AERIAL);
  await ok("sheet", "title", JOB, "B01", "--field", "drawingTitle", "--value", "Overall Site Plan, Exterior Cameras");
  await ok("sheet", "scale", JOB, "B01", "--from", "2,10", "--to", "22,10", "--length", "500'");
  await ok("sheet", "area", "add", JOB, "B01", "--rect", "2,4,10,6", "--floor", "1", "--building", "West", "--name", "West");
  await ok("sheet", "area", "add", JOB, "B01", "--rect", "13,4,10,6", "--floor", "1", "--building", "East", "--name", "East");
  await ok("closet", "add", JOB, "--floor", "1", "--building", "West", "--name", "IDF 1", "--backbone", "none");
  await ok("closet", "add", JOB, "--floor", "1", "--building", "East", "--name", "IDF 2", "--backbone", "existing");
  await ok("closet", "spot", JOB, "IDF 1", "--sheet", "B01", "--at", "11,7");
  await ok("closet", "spot", JOB, "IDF 2", "--sheet", "B01", "--at", "22,7");
  // At x 13.5 the East camera is 2.5 in from IDF 1 (West) and 8.5 in from IDF 2 (East), its own.
  await ok("device", "add", JOB, "--block", "Verkada CD53-E", "--sheet", "B01", "--at", "13.5,7");
  await ok("device", "add", JOB, "--block", "Verkada CD53-E", "--sheet", "B01", "--at", "3,7");
  for (const closet of ["IDF 1", "IDF 2"]) await ok("closet", "wall", JOB, closet, "--wall", "existing", "--network", "others", "--rack", "existing");
}, 120_000);
afterEach(() => rmSync(root, { recursive: true, force: true }));

const east = (doc: PlotDocument) => doc.devices.find((device) => device.building === "East")!;
const west = (doc: PlotDocument) => doc.devices.find((device) => device.building === "West")!;

describe("item 1: closet land-all homes a camera as device list does (job 03 round 2 bug A)", () => {
  it("lands the East camera on East's owner switch, not over the backbone on West's", async () => {
    await ok("closet", "land-all", JOB);
    const doc = docOf();
    expect(homeClosetOf(doc, east(doc))?.closet.name).toBe("IDF 2");
    expect(landings(doc).get(east(doc).id)).toEqual({ closet: "IDF 2", port: "" });
    expect(landings(doc).get(west(doc).id)).toEqual({ closet: "IDF 1", port: "" });
    const rows = (await ok("schedule", "show", JOB, "cable")).groups.flatMap((group: { rows: unknown[] }) => group.rows) as { devices: string[]; cells: Record<string, string> }[];
    const row = rows.find((one) => one.cells.Building === "East" && one.cells.From === east(doc).name)!;
    expect(row.cells.To).toBe("SW-IDF 2, port by owner IT");
  }, 60_000);
});

describe("item 2: a cable sent to an owner's closet takes no port number (job 03 round 2 bug D)", () => {
  it("reads port by owner IT after device set --closet, as Land all's own cables do", async () => {
    await ok("closet", "land-all", JOB);
    const before = docOf();
    await ok("device", "set", JOB, `West/${west(before).name}`, "--closet", "IDF 2");
    const doc = docOf();
    expect(landings(doc).get(west(doc).id)).toEqual({ closet: "IDF 2", port: "" });
    const rows = (await ok("schedule", "show", JOB, "cable")).groups.flatMap((group: { rows: unknown[] }) => group.rows) as { cells: Record<string, string> }[];
    expect(rows.filter((one) => one.cells.To?.startsWith("SW-")).map((one) => one.cells.To)).toEqual(["SW-IDF 2, port by owner IT", "SW-IDF 2, port by owner IT"]);
  }, 60_000);
});

describe("item 3: block find's hint makes a camera Block on its wall detail (job 03 round 2 bug E)", () => {
  it("names Q18, the CB63-TE's wall detail, not the pole detail Q3 listed first", async () => {
    const found = await ok("block", "find", JOB, "CB63-TE");
    expect(found.library.map((one: { code: string }) => one.code)).toEqual(["Q3", "Q10", "Q18"]);
    // fix 160 item 1: app words name no contractor (blind test 9 job 03 gaps.md item 4; rules: Plot is sold to any contractor), owner OK 2026-12-02
    expect(found.hint).toBe('No Block matches, but the library has Q3, Q10, Q18. Make its Block with plot block add <job> --name "Verkada CB63-TE" --figure camera --category Cameras --prefix C --typical Q18, then place it with device add --block "Verkada CB63-TE".');
  }, 60_000);

  it("falls back past pole and cellular details, then to the first", () => {
    expect(hintTypical([{ title: "Bullet – Pole" }, { title: "Bullet – Pole, Cellular Gateway" }, { title: "Bullet – Ceiling" }]).title).toBe("Bullet – Ceiling");
    expect(hintTypical([{ title: "Bullet – Pole" }, { title: "Bullet – Pole, Cellular Gateway" }]).title).toBe("Bullet – Pole");
  });
});

describe("item 4: an owner's switch out of open ports (job 03 round 2 gap 1)", () => {
  it("warns past the open ports the walk found, notes when they are all taken, and says nothing unset", async () => {
    await ok("closet", "land-all", JOB);
    const full = () => setWarnings(docOf() as never).filter((one) => one.kind === "switchFull").map(setWarningText);
    expect(full()).toEqual([]);
    await ok("gear", "set", JOB, "IDF 2", "SW-IDF 2", "--open-ports", "0");
    expect(full()).toEqual(['1 cable lands on SW-IDF 2 in IDF 2, but it has only 0 open ports. Ask the owner\'s IT for 1 more port, send a cable to another closet, or add a PoE switch there: plot gear add <job> "IDF 2" SW8.']);
    await ok("gear", "set", JOB, "IDF 2", "SW-IDF 2", "--open-ports", "1");
    expect(full()).toEqual(["1 cable lands on SW-IDF 2 in IDF 2 and fills its 1 open port, so none is left spare. Ask the owner's IT to confirm the ports, or plan for another switch."]);
    await ok("gear", "set", JOB, "IDF 2", "SW-IDF 2", "--open-ports", "2");
    expect(full()).toEqual([]);
    const list = await ok("gear", "list", JOB, "IDF 2");
    expect(list.closets[0].boxes.find((box: { slot: string }) => box.slot === "sw1")).toMatchObject({ openPorts: 2, yourChanges: ["openPorts"] });
    await ok("gear", "set", JOB, "IDF 2", "SW-IDF 2", "--open-ports", "plot");
    expect(docOf().overrides ?? {}).not.toHaveProperty(`wall/${docOf().closets!.find((one) => one.name === "IDF 2")!.id}/sw1/openPorts`);
  }, 60_000);
});
