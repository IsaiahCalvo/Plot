import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { accessButtonTwinCode } from "../src/document/access-button-typical.ts";

/**
 * KAL-612 fixes 142 (blind test set 9: buttons, doors and gates).
 * - Job 02 (Baxter ES): door release and lockdown buttons land on an access panel input (A57, A58), also after
 *   `job alarm bosch`; a door Typical with a key switch inside (A59).
 * - Job 01 (Fox Lane MS): a 2N IP Verso gate pedestal (D5); a gate intercom that is not Verkada takes no panel port.
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

const devices = async (job: string) => (await ok("device", "list", job)) as { device: string; typical: string | null }[];
const typicalOf = async (job: string, tag: string) => (await devices(job)).find((one) => one.device === tag)!.typical;
const failing = async (job: string) => ((await ok("job", "check", job)) as { checks: { issue: { failing?: string[] } } }).checks.issue.failing ?? [];

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f142-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

async function panelJob(job: string, model?: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  if (model) await ok("panel", "set", job, "ACP-1-01", "--model", model);
}

describe("the PB rule", () => {
  it("reads door release and lockdown, and leaves a panic or duress button alone", () => {
    const pb = { id: "block-pb" };
    expect(accessButtonTwinCode(pb, "Door release button at the office desk")).toBe("A57");
    expect(accessButtonTwinCode(pb, "Lockdown button, main office")).toBe("A58");
    expect(accessButtonTwinCode(pb, "Lock-down pushbutton")).toBe("A58");
    expect(accessButtonTwinCode(pb, "Panic button under the front desk on a DSC zone")).toBeNull();
    expect(accessButtonTwinCode(pb, "Duress button, lockdown office")).toBeNull();
    expect(accessButtonTwinCode({ id: "block-db" }, "Door release")).toBeNull();
  });
});

describe("door release and lockdown buttons (job 02 gap 1)", { timeout: 240_000 }, () => {
  it("stay access buttons on a Bosch job, while a panic button is still the wired panic", async () => {
    await panelJob("B", "MP1502");
    await ok("device", "add", "B", "--block", "BP", "--sheet", "B01", "--at", "9,8", "--location", "MDF");
    const picked = await ok("job", "alarm", "B", "bosch");
    expect(picked.note).toContain("door release or lockdown");
    await ok("device", "add", "B", "--block", "PB", "--sheet", "B01", "--at", "5,3", "--description", "Door release button at the office desk");
    await ok("device", "add", "B", "--block", "PB", "--sheet", "B01", "--at", "6,3", "--description", "Lockdown button, main office");
    await ok("device", "add", "B", "--block", "PB", "--sheet", "B01", "--at", "7,3", "--description", "Panic button under the front desk");
    expect(await typicalOf("B", "PB-1-01")).toBe("A57");
    expect(await typicalOf("B", "PB-1-02")).toBe("A58");
    expect(await typicalOf("B", "PB-1-03")).toBe("I31");
  });

  it("land on the panel's inputs, not on reader ports, on Mercury and on Verkada", async () => {
    await panelJob("M", "MP1502");
    await ok("device", "add", "M", "--block", "PB", "--sheet", "B01", "--at", "5,3", "--typical", "A57");
    await ok("device", "add", "M", "--block", "PB", "--sheet", "B01", "--at", "6,3", "--typical", "A58");
    const mercury = await ok("panel", "show", "M", "ACP-1-01");
    expect(mercury.boards.map((board: { model: string }) => board.model)).toContain("MR16IN");
    const cables = await ok("schedule", "show", "M", "cable");
    const rows = (cables.groups ?? []).flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
    expect(rows.find((row: Record<string, string>) => row["Cable Tag"] === "REL-01-01")!["Terminations"]).toContain("Input 1");
    expect(rows.find((row: Record<string, string>) => row["Cable Tag"] === "LKD-01-02")!["Terminations"]).toContain("Input 2");

    await panelJob("V", "AC42");
    await ok("device", "add", "V", "--block", "PB", "--sheet", "B01", "--at", "5,3", "--typical", "A57");
    const verkada = await ok("panel", "show", "V", "ACP-1-01");
    expect(JSON.stringify(verkada.findings ?? [])).not.toContain("Two systems");
  });

  it("finds A57 first for door release, and names A58 beside the LENS lockdown Blocks", async () => {
    await ok("job", "new", "F", "--name", "F");
    const release = await ok("block", "find", "F", "door release");
    expect(release.library[0]).toMatchObject({ code: "A57", figure: "button", category: "Buttons" });
    expect((await ok("block", "find", "F", "lockdown")).hint).toContain("--typical A58");
  });
});

describe("a door with a key switch inside (job 02 gap 2)", { timeout: 240_000 }, () => {
  it("runs the key switch on its own E1 to a panel input and buys it", async () => {
    await panelJob("K", "MP1502");
    await ok("device", "add", "K", "--block", "CR", "--sheet", "B01", "--at", "3,3", "--typical", "A59");
    const shown = await ok("typical", "show", "K", "A59");
    expect(JSON.stringify(shown)).toContain("Key Switch");
    const cables = await ok("schedule", "show", "K", "cable");
    const tags = (cables.groups ?? []).flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells["Cable Tag"]));
    expect(tags).toContain("KS-D-01-01");
    expect((await failing("K")).filter((text) => /Wrong landing|Not landed: .*KS/.test(text))).toEqual([]);
  });
});

describe("a gate intercom that is not Verkada (job 01 gap 3, bug 1)", { timeout: 240_000 }, () => {
  it("D5's 2N gate takes no port on a V100 and buys its reader and keypad modules", async () => {
    await panelJob("G", "V100");
    await ok("device", "add", "G", "--block", "CR", "--sheet", "B01", "--at", "3,3");
    await ok("device", "add", "G", "--block", "CR", "--sheet", "B01", "--at", "2,6", "--typical", "D5");
    const panel = await ok("panel", "show", "G", "ACP-1-01");
    expect(panel.boards).toHaveLength(1);
    expect(panel.landings.map((one: { devices: string[] }) => one.devices[0])).not.toContain("CR-1-02");
    const parts = JSON.stringify(await ok("typical", "show", "G", "D5"));
    for (const number of ["9155101C", "9155086", "9155031", "9155023"]) expect(parts).toContain(number);
    expect((await failing("G")).filter((text) => /EXIT|OPEN 1|D5 key/.test(text))).toEqual([]);
  });

  it("D2 with its intercom swapped for a 2N IP Verso stays off the V100, and lands nothing on a reader port", async () => {
    await panelJob("S", "V100");
    await ok("device", "add", "S", "--block", "CR", "--sheet", "B01", "--at", "3,3");
    await ok("device", "add", "S", "--block", "CR", "--sheet", "B01", "--at", "4,3");
    await ok("block", "add", "S", "--name", "Gate", "--figure", "cardReader", "--category", "Doors", "--prefix", "GT", "--typical", "D2");
    await ok("typical", "swap-part", "S", "D2", "IC", "--as", "2N IP Verso");
    await ok("device", "add", "S", "--block", "Gate", "--sheet", "B01", "--at", "2,6");
    const panel = await ok("panel", "show", "S", "ACP-1-01");
    expect(panel.boards).toHaveLength(1);
    expect(panel.landings.map((one: { devices: string[] }) => one.devices[0])).not.toContain("GT-1-01");
    expect((await failing("S")).filter((text) => /lands on EXIT/.test(text))).toEqual([]);
  });
});
