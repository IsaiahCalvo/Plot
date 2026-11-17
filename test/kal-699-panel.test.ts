import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { lockText } from "../src/document/panel-layout/draw-tables.ts";
import { panelNotes } from "../src/document/panel-layout/notes.ts";
import { panelPageDrawing, panelPages } from "../src/document/panel-layout/pages.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Mt Holly schools (KAL-699): gap 4, an exit device on its own supply takes a dry contact, not wet lock power; gap 8,
 * a Panel Type page's Termination Schedule lists every panel the type stands for, not its first alone.
 */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});

const doc = () => readPlot(path.join(root(), FILE)).document;
const acp = (x: number) => ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", `${x},9`, "--model", "AC62");
const door = (room: string, typical: string, ...more: string[]) =>
  ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${4 + (Number(room) % 20)},5`, "--door", room, "--typical", typical, ...more);
const landingOf = (room: string) => panelJob(doc()).builds.flatMap((build) => build.landings).find((l) => l.door.name === room || l.door.members.some((m) => m.fields?.door === room))!;
const words = () => {
  const job = panelJob(doc());
  const page = panelPages(job, () => "L01", 10.6, 15.6).find((p) => p.kind === "type")!;
  return panelPageDrawing(job, page, 15.6, 10.6, () => "L01").prims.flatMap((p) => (p.t === "text" ? [p.s] : []));
};

describe("an exit device on its own supply (gap 4)", () => {
  it("takes a dry contact that triggers its supply, while a strike stays wet", async () => {
    await acp(20);
    await door("101", "A6");
    await door("102", "A28");
    expect(lockText(landingOf("101"))).toMatch(/^Door \d+ relay \(wet\)$/);
    expect(lockText(landingOf("102"))).toMatch(/^Door \d+ relay \(dry\): exit device supply$/);
    const notes = panelNotes(panelJob(doc()).builds[0]!).join("\n");
    expect(notes).toContain("Locks are wet");
    expect(notes).toContain("Where Lock Power says dry, the lock runs on its own supply at the door");
    expect(notes).toContain("voltage switch to None");
  });

  it("is wet again when its Exit Device Supply says Off (the panel powers the latch)", async () => {
    await acp(20);
    await door("102", "A28", "--exitSupply", "Off");
    expect(lockText(landingOf("102"))).toMatch(/relay \(wet\)$/);
    expect(panelNotes(panelJob(doc()).builds[0]!).join("\n")).not.toContain("dry contact");
  });

  it("says every lock is dry when every door's lock has its own supply", async () => {
    await acp(20);
    await door("102", "A28");
    await door("103", "A6", "--lockPower", "at door");
    expect(lockText(landingOf("103"))).toMatch(/relay \(dry\): lock supply at door$/);
    const notes = panelNotes(panelJob(doc()).builds[0]!).join("\n");
    expect(notes).not.toContain("Locks are wet");
    expect(notes).toContain("Each lock runs on its own supply at the door");
  });
});

describe("a Panel Type that stands for several panels (gap 8)", () => {
  it("prints every panel's doors in its Termination Schedule", async () => {
    await acp(20);
    await acp(22);
    await door("101", "A6", "--panel", "ACP-1-01");
    await door("102", "A6", "--panel", "ACP-1-01");
    await door("103", "A28", "--panel", "ACP-1-02");
    await door("104", "A6", "--panel", "ACP-1-02");
    const job = panelJob(doc());
    expect(job.builds.map((b) => b.landings.length)).toEqual([2, 2]);
    const text = words();
    expect(text).toContain("Termination Schedule");
    expect(text).toContain("Panel");
    // Every door of both panels has a row, each led by its panel.
    for (const name of job.builds.flatMap((b) => b.landings.map((l) => l.door.name))) expect(text).toContain(name);
    expect(text.filter((s) => s === "ACP-1-02").length).toBeGreaterThanOrEqual(2);
    expect(text.some((s) => /relay \(dry\): exit device supply/.test(s))).toBe(true);
  });

  it("keeps one panel's page as it was: no Panel column", async () => {
    await acp(20);
    await door("101", "A6");
    const text = words();
    expect(text.some((s) => /^Termination Schedule \(ACP-1-01\)$/.test(s))).toBe(true);
    expect(text).not.toContain("Panel");
  });
});
