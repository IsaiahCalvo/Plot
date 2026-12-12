import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { terminationRows } from "../src/document/panel-layout/terminals.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Mt Holly (KAL-709, gap 4 leftover): a door whose exit device has its own supply prints "Door N relay (dry): exit
 * device supply" on the panel and NO / COM on the Cable Schedule, so Typical Terminations draws that pair to the
 * supply's trigger input, not to the QEL.
 */

const { ok, root } = useJob();

const doc = () => readPlot(path.join(root(), FILE)).document;
const door = (room: string, typical: string, ...more: string[]) =>
  ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${4 + (Number(room) % 20)},5`, "--door", room, "--typical", typical, ...more);
const rowsOf = (room: string) => {
  const landing = panelJob(doc()).builds.flatMap((b) => b.landings).find((l) => l.door.members.some((m) => m.fields?.door === room))!;
  return terminationRows(landing).filter((r) => r.cable === "L4").map((r) => [r.panel, r.field]);
};

describe("Typical Terminations on a dry relay door", () => {
  it("draws an own-supply exit device's L4 to the supply's trigger input", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,9", "--model", "AC62");
    await door("101", "A6");
    await door("102", "A28");
    await door("103", "A28", "--exitSupply", "Off");
    await door("104", "A6", "--lockPower", "at door");
    expect(rowsOf("102")).toEqual([
      [expect.stringMatching(/^Door \d NO$/), "Exit Device Supply Trigger IN"],
      [expect.stringMatching(/^Door \d COM$/), "Exit Device Supply Trigger GND"],
    ]);
    expect(rowsOf("104").map((r) => r[1])).toEqual(["Lock Supply at Door Trigger IN", "Lock Supply at Door Trigger GND"]);
    // The panel powers these locks (wet): the pair still lands on the lock.
    expect(rowsOf("103").map((r) => r[1])).toEqual([expect.stringMatching(/QEL 1$/), expect.stringMatching(/QEL 2$/)]);
    expect(rowsOf("101").map((r) => r[1])).toEqual([expect.stringMatching(/\+$/), expect.stringMatching(/[−-]$/)]);
  });
});
