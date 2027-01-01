import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Mt Holly schools (KAL-699 gap 10): the AD34's anodized aluminum back plate (ACC-AD-BP) is sold apart from the reader,
 * and EDC's calcs buy one with each new AD34, none on a mullion. It was a typed `bom add`.
 */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,9", "--model", "AC62");
});

const doc = () => readPlot(path.join(root(), FILE)).document;
const door = (room: string, ...more: string[]) =>
  ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${4 + (Number(room) % 20)},5`, "--door", room, "--typical", "A6", ...more);
const plates = (): string[][] =>
  bomSchedule(doc() as never).groups.flatMap((group) => group.rows.map((row) => [group.heading, ...row.cells])).filter((cells) => cells.includes("ACC-AD-BP"));

describe("the AD34 back plate", () => {
  it("is bought once with each new AD34, a takeover door's new reader too", async () => {
    await door("101");
    await door("102", "--hardware", "Existing, reused (owner)");
    const rows = plates();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain("Verkada");
    expect(rows[0]).toContain("AD34 Single Gang Anodized Aluminum Backplate");
    expect(rows[0]).toContain("2");
  });

  it("is not bought for a reader on a mullion", async () => {
    await door("101", "--location", "Vestibule, reader on the mullion");
    await door("102");
    expect(plates()[0]).toContain("1");
  });

  it("gives way to a line typed under Other Items", async () => {
    await door("101");
    await door("102");
    await ok("bom", "add", JOB, "--description", "Reader back plate", "--maker", "Verkada", "--part", "ACC-AD-BP", "--qty", "5");
    const rows = plates();
    expect(rows).toHaveLength(1);
    expect(rows[0]![0]).toBe("Other Items");
  });

  it("is not bought for an existing reader or with no AD34", async () => {
    await door("101");
    await ok("device", "status", JOB, "CR-1-01", "existing");
    expect(plates()).toEqual([]);
  });
});
