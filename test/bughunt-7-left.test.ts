import path from "node:path";
import { describe, expect, it } from "vitest";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { devicePortView } from "../src/document/links/index.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/** The five items BUGHUNT-7.md left (docs/ui/build-v4/BUGHUNT-7.md), built with `plot` alone. */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});

const doc = () => readPlot(path.join(root(), FILE)).document;
const idOf = (name: string) => doc().devices.find((d) => d.name === name)!.id;
const cableRows = async (): Promise<Record<string, string>[]> => {
  const cable = await ok("schedule", "show", JOB, "cable");
  return cable.groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
};
const door = (room: string, typical: string) =>
  ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${4 + (Number(room) % 20)},5`, "--door", room, "--typical", typical);
const runIds = () => doc().cableRuns!.filter((r) => r.a.kind === "device" && r.a.deviceId === idOf("AMP-1-01")).map((r) => r.slot);

describe("a two-zone amplifier", () => {
  it("runs one 70 V line per zone it lists, each to its zone", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,5", "--zone", "1, 2");
    expect(runIds()).toEqual(["cable-a1#1", "cable-u1#1", "cable-u1#2"]);
    const lines = (await cableRows()).filter((cells) => cells.From === "AMP-1-01" && cells.Cable === "U1").map((cells) => cells.To);
    expect(lines).toEqual(["Zone 1 Speakers (Type V11)", "Zone 2 Speakers (Type V11)"]);
  });

  it("follows the Zone field, and undo takes the second line back", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,5", "--zone", "3");
    expect(runIds()).toEqual(["cable-a1#1", "cable-u1#1"]);
    await ok("device", "set", JOB, "AMP-1-01", "--zone", "3, 4");
    expect(runIds()).toEqual(["cable-a1#1", "cable-u1#1", "cable-u1#2"]);
    await ok("undo", JOB);
    expect(runIds()).toEqual(["cable-a1#1", "cable-u1#1"]);
    await ok("device", "set", JOB, "AMP-1-01", "--zone", "1, 2, 3");
    expect(runIds()).toEqual(["cable-a1#1", "cable-u1#1", "cable-u1#2"]);
  });

  it("gives a job saved with one line its second line when it opens", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,5", "--zone", "1, 2");
    const raw = JSON.parse(serializePlot(doc()));
    const amp = raw.devices.find((d: { name: string }) => d.name === "AMP-1-01");
    amp.cable.items = amp.cable.items.map((item: { cableTypeId: string; count: number }) => (item.cableTypeId === "cable-u1" ? { ...item, count: 1 } : item));
    raw.cableRuns = raw.cableRuns.filter((run: { slot?: string }) => run.slot !== "cable-u1#2");
    const opened = parsePlot(JSON.stringify(raw));
    const own = opened.cableRuns!.filter((r) => r.a.kind === "device" && r.a.deviceId === amp.id).map((r) => r.slot);
    expect(own).toEqual(["cable-a1#1", "cable-u1#1", "cable-u1#2"]);
    expect(serializePlot(parsePlot(serializePlot(opened)))).toBe(serializePlot(opened));
  });

  it("keeps a cable typed by hand", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,5", "--zone", "1, 2", "--cable", "A1,U1");
    expect(runIds()).toEqual(["cable-a1#1", "cable-u1#1"]);
  });
});

describe("a Device sent to another closet", () => {
  it("moves its cable to the new closet's switch in one undo step", async () => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--room", "210");
    await ok("device", "add", JOB, "--block", "SW", "--sheet", "B01", "--at", "20,5");
    await ok("device", "add", JOB, "--block", "SW", "--sheet", "B01", "--at", "22,5", "--closet", "IDF 1");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,5");
    const before = devicePortView(doc(), idOf("C-1-01"));
    expect(before.switch).toBe("SW-1-01");
    await ok("device", "set", JOB, "C-1-01", "--closet", "IDF 1");
    expect(devicePortView(doc(), idOf("C-1-01"))).toMatchObject({ switch: "SW-1-02", switchPort: "1" });
    expect((await ok("undo", JOB, "--dry-run")).label).toBe("Undo Send C-1-01 to IDF 1");
    const issue = await ok("check", JOB);
    expect(JSON.stringify(issue)).not.toContain("Wrong closet");
    await ok("undo", JOB);
    expect(devicePortView(doc(), idOf("C-1-01"))).toMatchObject({ switch: "SW-1-01", switchPort: before.switchPort });
  });

  it("takes the cable off the old switch to wait for Land all when the new closet has no switch", async () => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--room", "210");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,5");
    await ok("closet", "land-all", JOB);
    expect(devicePortView(doc(), idOf("C-1-01")).switch).toBe("SW-MDF");
    await ok("device", "set", JOB, "C-1-01", "--closet", "IDF 1");
    expect(devicePortView(doc(), idOf("C-1-01")).switch).toBe("");
    await ok("closet", "land-all", JOB);
    expect(devicePortView(doc(), idOf("C-1-01")).switch).toBe("SW-IDF 1");
  });
});

describe("Plot's Verkada pick with a PIM door", () => {
  const pick = () => panelJob(doc()).builds[0]!;
  it("picks the AC42, not the AC43, and says nothing about wireless locks", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5");
    await door("101", "C2");
    await door("102", "A6");
    expect(pick().boards.map((b) => b.product.model)).toEqual(["AC42"]);
    expect(checkPanel(pick()).map((f) => f.text).join(" ")).not.toContain("No wireless locks");
  });

  it("keeps the AC43 with no PIM door, and keeps a typed AC43", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5");
    await door("101", "A6");
    await door("102", "A6");
    expect(pick().boards.map((b) => b.product.model)).toEqual(["AC43"]);
    await ok("device", "set", JOB, "ACP-1-01", "--model", "AC43");
    await door("103", "C2");
    expect(pick().boards.map((b) => b.product.model)).toEqual(["AC43"]);
  });
});

describe("words", () => {
  it("prints a chained PIM's data pair as 'Door 1 A (chained)'", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5", "--model", "AC42");
    await door("101", "C2");
    await door("102", "C2");
    const words = (await cableRows()).map((cells) => cells.Terminations ?? "").join(" | ");
    expect(words).toContain("Door 1 A (chained)");
    expect(words).toContain("Door 1 B (chained)");
    expect(words).not.toContain(", chained");
  });

  it("names the Device and the Sheet in History", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,5");
    await ok("device", "delete", JOB, "C-1-01");
    expect((await ok("undo", JOB, "--dry-run")).label).toBe("Undo Delete C-1-01");
    await ok("sheet", "delete", JOB, "B02");
    expect((await ok("undo", JOB, "--dry-run")).label).toBe("Undo Delete Sheet B02");
  });
});
