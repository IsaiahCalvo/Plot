import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";
import { modelProblems } from "../src/document/links/document.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/** The two items decisions audit 5 left (docs/ui/build-v4/DECISIONS-AUDIT-5.md), ruled 2026-10-03. */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
  await cli.ok("block", "add", JOB, "--name", "GW", "--figure", "gateway", "--typical", "M4");
});

const doc = () => readPlot(path.join(root(), FILE)).document;
const cableRows = async (): Promise<Record<string, string>[]> => {
  const cable = await ok("schedule", "show", JOB, "cable");
  return cable.groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
};
const door = (room: number, typical?: string) =>
  ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${4 + (room % 20)},5`, "--door", String(room), ...(typical ? ["--typical", typical] : []));

describe("PIM tags are numbered across C2 doors and M4 gateways on a floor", () => {
  it("tags the C2 door PIM-01-01 and the gateway PIM-01-02, and Issue finds no shared tag", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5");
    await door(101, "C2");
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B01", "--at", "12,8");
    const rows = await cableRows();
    const tagOf = (from: string) => rows.filter((cells) => cells.From === from && /^PIM-/.test(cells["Cable Tag"] ?? "")).map((cells) => cells["Cable Tag"]);
    expect(tagOf("CR-1-01")).toEqual(["PIM-01-01"]);
    expect(tagOf("GW-1-01")).toEqual(["PIM-01-02"]);
    expect(modelProblems(doc()).map((finding) => finding.text).filter((text) => /are tagged PIM/.test(text))).toEqual([]);
  });

  it("leaves other Blocks on their own Device numbers", async () => {
    await door(101);
    await door(102, "C2");
    const rows = await cableRows();
    expect(rows.find((cells) => cells.From === "CR-1-02" && /^PIM-/.test(cells["Cable Tag"] ?? ""))!["Cable Tag"]).toBe("PIM-01-01");
    expect(rows.some((cells) => cells.From === "CR-1-01" && cells["Cable Tag"] === "CR-D-01-01")).toBe(true);
  });
});

describe("an M4 gateway on an AC41 lands on AUX", () => {
  it("takes no door port, so four wired doors still fit", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5", "--model", "AC41");
    for (const room of [101, 102, 103, 104]) await door(room);
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B01", "--at", "12,8");
    const build = panelJob(doc()).builds[0]!;
    const gw = build.landings.find((l) => l.door.gateway)!;
    expect([gw.board?.product.model, gw.aux]).toEqual(["AC41", true]);
    expect(build.landings.filter((l) => !l.door.gateway).map((l) => l.port)).toEqual([1, 2, 3, 4]);
    expect(checkPanel(build).map((f) => f.text).join("\n")).not.toContain("No port");
    const pim = (await cableRows()).find((cells) => cells.From === "GW-1-01")!;
    expect(pim.Terminations).toContain("AUX A");
    expect(pim.Terminations).not.toMatch(/Door \d/);
  });
});
