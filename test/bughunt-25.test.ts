// Bughunt 25: bughunt 24's left list, then a school wing from scratch (docs/ui/build-v4/BUGHUNT-25.md).
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { findItemCommands } from "../src/shell/find-commands.ts";
import { panelAction } from "../src/shell/selection-panel.ts";
import { typicalsInSet } from "../src/document/detail-sheets.ts";
import { bubbleWordsOf } from "../src/document/tag-bubble.ts";
import { coverItems } from "../src/document/front-layout-cover.ts";
import { panelSheetColumn } from "../src/document/panel-sheets.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";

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

  it("writes plot job issue --out with a full path there, not inside the job folder (Left 3, Rutgers gap 14)", async () => {
    const where = path.join(root, "elsewhere", "Set.pdf");
    const reply = await runCommand(root, ["job", "issue", "Wing", "--out", where]);
    expect(reply.ok).toBe(true);
    expect(reply.ok && (reply.result as { pdf: string }).pdf).toBe(where);
    expect(existsSync(where)).toBe(true);
    const win = await runCommand(root, ["job", "issue", "Wing", "--out", "C:\\Users\\me\\Set.pdf"]);
    expect(win.ok).toBe(false);
  });
});

describe("bughunt 25: the school wing", () => {
  it("prints no detail and no bubble codes for a Typical only Remove or Existing Devices use", async () => {
    const JOB = "School";
    await ok("job", "new", JOB, "--name", "School");
    await ok("device", "add", JOB, "--block", "Verkada CD43", "--sheet", "B01", "--at", "4,8");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,8");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "8,8");
    const [, old1, old2] = docOf(JOB).devices.map((d) => d.name);
    const oldTypical = docOf(JOB).devices.find((d) => d.name === old1)!.typical;
    expect(oldTypical?.kind).toBe("ref");
    const oldId = (oldTypical as { typicalId: string }).typicalId;
    expect(typicalsInSet(docOf(JOB)).map((t) => t.id)).toContain(oldId);
    await ok("device", "status", JOB, old1!, "remove");
    await ok("device", "status", JOB, old2!, "existing");
    const doc = docOf(JOB);
    // The old cameras' Typical (the generic mini-dome) prints on no detail page and is not on the Legend.
    expect(typicalsInSet(doc).map((t) => t.id)).not.toContain(oldId);
    // Existing and to-remove Devices print only their tag in the ring (River Edge gap 7; Nov 9 look gap 4).
    expect(bubbleWordsOf(doc, doc.devices.find((d) => d.name === old2)!)).toEqual({ name: old2, cable: "", typical: "", nameOnly: true });
    expect(bubbleWordsOf(doc, doc.devices.find((d) => d.name === old1)!)).toEqual({ name: old1, cable: "", typical: "", nameOnly: true });
    expect(bubbleWordsOf(doc, doc.devices[0]!).typical).not.toBe("--");
  });

  it("keeps the blank line under the cover's name and a wrapped Systems line tight", () => {
    const facts = { projectName: "Elm Street Elementary North Wing", site: "", address: "", submittal: "", systems: "Access Control, Video Surveillance, Intercom and Network", date: "", jobNumber: "26-250", revision: "", basis: "", company: { address: "1 Main St, Town, NJ 07000", phone: "", site: "" } };
    const words = coverItems(facts as never, 32.5, 22.9).filter((item) => item.kind === "text") as unknown as { y: number; text: string; anchor: string }[];
    const at = (start: string) => words.find((item) => item.anchor === "middle" && item.text.startsWith(start))!.y;
    // The name wraps at this width ("... North", "Wing"); the Systems line sits a blank line under it, and its second piece close under its first.
    expect(at("Access") - at("Wing")).toBeCloseTo(2.3, 2);
    expect(at("and Network") - at("Access")).toBeCloseTo(0.89, 2);
  });

  it("keeps H01's Power Budget inside the frame when an intercom and three doors share the panel", async () => {
    const JOB = "Panel";
    await ok("job", "new", JOB, "--name", "Panel");
    await ok("device", "add", JOB, "--block", "IC", "--sheet", "B01", "--at", "3,8", "--door", "100");
    for (const [x, door] of [[5, "101"], [7, "102"], [9, "103"]] as const) await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${x},8`, "--door", door);
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "11,8");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
    const doc = docOf(JOB);
    const sheet = allSheets(doc).find((s) => drawingNumber(s.id) === "H01")!;
    const column = panelSheetColumn(doc as never, sheet, () => "L01")!;
    const right = Math.max(...column.drawing.prims.flatMap((p) => (p.t === "rect" ? [p.x + p.w] : p.t === "line" ? [p.x1, p.x2] : [])));
    expect(right).toBeLessThan(column.box.w - 0.2);
  });
});
