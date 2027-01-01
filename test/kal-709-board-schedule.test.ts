import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { h01Tables, SUPPLY_HEAD } from "../src/document/panel-layout/schedules.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Mt Holly (KAL-709, from the app walk): the Power Supply Board Schedule said "Fire Alarm Tie-In: Yes" on every board,
 * with "wire the fire alarm relay ... to each board marked Yes", on a job whose panel notes say it adds no fire alarm
 * tie-in; and "Door voltage switches: 12VDC" on a board whose Doors 4 and 6 only trigger an exit device supply.
 */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});

const doc = () => readPlot(path.join(root(), FILE)).document;
const acp = () => ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,9", "--model", "AC62");
const door = (room: string, typical: string, ...more: string[]) =>
  ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${4 + (Number(room) % 20)},5`, "--door", room, "--typical", typical, ...more);
const supplyTable = () => h01Tables(panelJob(doc()).builds, () => "A1 (L01)").find((t) => t.title === "Power Supply Board Schedule")!;
const col = (name: (typeof SUPPLY_HEAD)[number]) => SUPPLY_HEAD.indexOf(name);

describe("the Power Supply Board Schedule", () => {
  it("marks the board Yes and says how to wire the relay when the job ties into the fire alarm", async () => {
    await acp();
    await door("101", "A6");
    const t = supplyTable();
    expect(t.rows[0]![col("Fire Alarm Tie-In")]).toBe("Yes");
    expect(t.foot).toContain("each board marked Yes");
  });

  it("marks no board Yes, and drops the wiring line, when the job adds no fire alarm tie-in", async () => {
    await acp();
    await door("101", "A6");
    ok("job", "fire-alarm", JOB, "no");
    const t = supplyTable();
    expect(t.rows.every((row) => row[col("Fire Alarm Tie-In")] === "No")).toBe(true);
    expect(t.foot).toBeUndefined();
  });

  it("sets a door's voltage switch to None where its relay only triggers a supply of its own", async () => {
    await acp();
    await door("101", "A6");
    await door("102", "A28");
    const settings = supplyTable().rows[0]![col("Dip Switch & Jumper Settings")]!;
    expect(settings).toMatch(/^Door voltage switches: 12VDC; Door \d+: None \(dry\)$/);
  });
});
