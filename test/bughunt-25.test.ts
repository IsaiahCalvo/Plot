// Bughunt 25: bughunt 24's left list, then a school wing from scratch (docs/ui/build-v4/BUGHUNT-25.md).
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { findItemCommands } from "../src/shell/find-commands.ts";
import { panelAction } from "../src/shell/selection-panel.ts";

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};
const offPlanWords = (doc: PlotDocument): string[] => setWarnings(doc as never).filter((w) => w.kind === "offPlan").map(setWarningText);

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh25-"));
  panelAction.provide(() => undefined);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 25: bughunt 24's left list", () => {
  it("lists at Issue the Devices a hidden or Don't print Layer leaves off the plan (Left 1)", async () => {
    const JOB = "Wing";
    await ok("job", "new", JOB, "--name", "Wing");
    await ok("device", "add", JOB, "--block", "WAP", "--sheet", "B01", "--at", "4,8");
    await ok("device", "add", JOB, "--block", "WAP", "--sheet", "B01", "--at", "6,8");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "8,8");
    const tags = docOf(JOB).devices.filter((d) => d.name.startsWith("WAP-")).map((d) => d.name).sort();
    expect(offPlanWords(docOf(JOB))).toEqual([]);
    await ok("sheet", "layer", JOB, "B01", "WAPs", "--hide");
    expect(offPlanWords(docOf(JOB))).toEqual([`B01 hides the WAPs Layer, so ${tags[0]} and ${tags[1]} print on no plan, yet the schedules and the Bill of Materials list them. Show WAPs on B01 to print them.`]);
    const warning = setWarnings(docOf(JOB) as never).find((w) => w.kind === "offPlan") as { deviceId: string };
    expect(docOf(JOB).devices.find((d) => d.id === warning.deviceId)!.name).toBe(tags[0]);
    await ok("sheet", "layer", JOB, "B01", "WAPs", "--show");
    await ok("sheet", "layer", JOB, "B01", "Cameras", "--no-print");
    const cam = docOf(JOB).devices.find((d) => d.name.startsWith("C-"))!.name;
    expect(offPlanWords(docOf(JOB))).toEqual([`The Cameras Layer is set to Don't print, so ${cam} prints on no plan, yet the schedules and the Bill of Materials list it. Turn printing back on for Cameras to print it.`]);
    await ok("sheet", "layer", JOB, "B01", "Cameras", "--print");
    // An Isolate keeps its own warning and words (layers-v2.test.ts); it does not list the Devices again.
    await ok("sheet", "layer", JOB, "B01", "Cameras", "--isolate");
    const iso = setWarnings(docOf(JOB) as never);
    expect(iso.filter((w) => w.kind === "offPlan")).toEqual([]);
    expect(iso.filter((w) => w.kind === "isolated").map(setWarningText)).toEqual(["Layers are isolated on B01, so only Cameras prints there. Unisolate them to print the whole plan."]);
    await ok("sheet", "layer", JOB, "B01", "--unisolate");
  });

  it("reads a space in a tag search like a dash (Left 2)", () => {
    const doc = docOf("Wing");
    const wap = doc.devices.find((d) => d.name.startsWith("WAP-"))!.name; // WAP-1-01
    const spaced = wap.replaceAll("-", " ").toLowerCase();
    const found = findItemCommands(doc, spaced, { showDevice: () => {}, showCloset: () => {} });
    expect(found.map((f) => f.command.label)).toContain(wap);
    expect(found.find((f) => f.command.label === wap)!.score).toBe(95);
  });

  it("refuses a full path for plot job issue --out (Left 3)", async () => {
    const reply = await runCommand(root, ["job", "issue", "Wing", "--out", path.join(root, "elsewhere", "Set.pdf")]);
    expect(reply.ok).toBe(false);
    expect(reply.ok ? "" : reply.error).toBe("Give --out a file name, like Set.pdf, not a full path. The PDF goes in the job folder.");
    const win = await runCommand(root, ["job", "issue", "Wing", "--out", "C:\\Users\\me\\Set.pdf"]);
    expect(win.ok).toBe(false);
  });
});
