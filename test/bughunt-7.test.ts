import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { landingWords, panelJob, powerBudget } from "../src/document/panel-layout/index.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";
import { panelNotes } from "../src/document/panel-layout/notes.ts";
import { applyPatchingExcelOn, editPatchingFieldOn, patchingRowsOf } from "../src/document/patching.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/** Bughunt 7 (docs/ui/build-v4/BUGHUNT-7.md): each test holds one finding, built with `plot` alone. */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});

const doc = () => readPlot(path.join(root(), FILE)).document;
const door = (room: string, typical: string) =>
  ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${4 + (Number(room) % 20)},5`, "--door", room, "--typical", typical);
const acp = (model: string) => ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5", "--model", model);

describe("PIMs chained on an AC42's Door 1", () => {
  it("draw no battery lock and no chained PIM from the controller's power", async () => {
    await acp("AC42");
    await door("101", "C2");
    const one = powerBudget(panelJob(doc()).builds[0]!)[0]!;
    expect(one.loads.filter((l) => l.kind === "lock")).toEqual([]);
    await door("102", "C2");
    await door("103", "C2");
    const three = powerBudget(panelJob(doc()).builds[0]!)[0]!;
    expect(three.totalMa).toBe(one.totalMa);
  });

  it("joins the PIMs to move with 'and', and says where each PIM sits on the chain", async () => {
    await acp("AC42");
    for (const room of ["101", "102", "103", "104", "105", "106"]) await door(room, "C2");
    const job = panelJob(doc());
    const build = job.builds[0]!;
    expect(checkPanel(build).map((f) => f.text)).toContain("Too many PIMs: 6 PIM400-485s share Door 1 on ACP-1-01's AC42, and Verkada allows 4. Move 105 and 106 to another controller.");
    const at = (n: number) => landingWords(job, build.landings.find((l) => l.pimBus === n)!.door.id);
    expect(at(1)).toBe("ACP-1-01, AC42 Position A, Door 1");
    expect(at(2)).toBe("ACP-1-01, AC42 Position A, Door 1 (PIM 2 on its chain)");
    expect(at(5)).toBe("ACP-1-01, AC42 Position A, Door 1 (PIM 5 on its chain; Verkada allows 4)");
  });
});

describe("the fire alarm note", () => {
  it("names the AC12 only on a page that draws one", async () => {
    await acp("AC42");
    await door("101", "A6");
    const ac42 = panelNotes(panelJob(doc()).builds[0]!).join(" ");
    expect(ac42).toContain("Wire the fire alarm relay (by others) to the controller's FAI.");
    expect(ac42).not.toContain("AC12");
  });

  it("tells an AC12 page to put the relay in series with the lock, with no FAI to wire", async () => {
    await acp("AC12");
    await door("101", "A6");
    const ac12 = panelNotes(panelJob(doc()).builds[0]!).join(" ");
    expect(ac12).not.toContain("to the controller's FAI");
    expect(ac12).toContain("The AC12 has no FAI.");
  });
});

describe("the paging head end on the Patching Schedule", () => {
  it("gives the head end and each amplifier a row with the switch and port Land all chose", async () => {
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "20,5");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,5", "--zone", "1");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "22,5", "--zone", "1");
    await ok("closet", "land-all", JOB);
    const rows = patchingRowsOf(doc());
    expect(rows.find((r) => r.tag === "PA-1-01")).toMatchObject({ switch: "SW-MDF" });
    expect(rows.find((r) => r.tag === "AMP-1-01")).toMatchObject({ switch: "PA-1-01", switchPort: "7" });
    expect(rows.find((r) => r.tag === "SPK-1-01")).toBeUndefined();
  });

  it("counts one speaker as one on the paging riser", async () => {
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "20,5");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,5", "--zone", "1");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "22,5", "--zone", "1");
    const made = await ok("sheet", "diagram", JOB, "--system", "paging");
    const id = (made.changes.added[0] as string).replace("Sheet ", "").replace(/^([A-Z])0*/, "$1");
    const sheet = doc().sections.flatMap((s) => s.sheets).find((s) => s.id === id)!;
    const texts = sheet.shapes.flatMap((shape) => (shape.geom.kind === "text" ? [(shape.geom as unknown as { text: string }).text] : []));
    expect(texts.some((t) => t.startsWith("Zone 1: 1 speaker,"))).toBe(true);
  });
});

describe("a patched amplifier in the Patching grid and Excel", () => {
  it("takes an IP typed in the grid and from Excel", async () => {
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "20,5");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,5", "--zone", "1");
    await ok("closet", "land-all", JOB);
    const d = doc();
    const amp = d.devices.find((x) => x.name === "AMP-1-01")!;
    const typed = editPatchingFieldOn({ document: d, deviceId: amp.id, field: "ip", value: "10.0.5.20" });
    expect(typed.find((x) => x.id === amp.id)!.patch.ip).toBe("10.0.5.20");
    const row = { tag: "AMP-1-01", description: "", switch: "PA-1-01", switchPort: "7", patchPanelPort: "", vlan: "", ip: "10.0.5.21", subnetMask: "", gateway: "", mac: "" };
    const made = applyPatchingExcelOn({ document: d, rows: [row] });
    expect(made.report.skipped).toEqual([]);
    expect(made.devices.find((x) => x.id === amp.id)!.patch.ip).toBe("10.0.5.21");
  });
});

describe("the cable schedule's Terminations for a door on a panel", () => {
  it("names the door's port and the board's own 12 V terminal, as H02 does", async () => {
    await acp("AC42");
    await door("101", "A6");
    const cable = await ok("schedule", "show", JOB, "cable");
    const rows = cable.groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
    const words = rows.map((cells: Record<string, string>) => cells.Terminations ?? "").join(" | ");
    expect(words).toContain("White: Door 1 REX1, Green: Door 1 GND (REX1), Red: 12V+ (AUX), Black: 12V− (AUX)");
    expect(words).not.toContain("AC12");
  });
});

describe("amplifiers and the paging head end", () => {
  it("moves an amplifier Land all put on SW-MDF to the head end's switch once a head end is placed", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,5", "--zone", "1");
    await ok("closet", "land-all", JOB);
    expect(doc().devices.find((d) => d.name === "AMP-1-01")!.patch).toMatchObject({ switch: "SW-MDF" });
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "20,5");
    await ok("closet", "land-all", JOB);
    expect(doc().devices.find((d) => d.name === "AMP-1-01")!.patch).toMatchObject({ switch: "PA-1-01", switchPort: "7" });
  });

  it("names the zone an amplifier's channel feeds on the cable schedule", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,5", "--zone", "3");
    const cable = await ok("schedule", "show", JOB, "cable");
    const rows = cable.groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
    const line = rows.find((cells: Record<string, string>) => cells.From === "AMP-1-01" && cells.Cable === "U1");
    expect(line?.To).toBe("Zone 3 Speakers (Type V11)");
  });
});
