// Bughunt 12: a brand-new job start to finish on the desk (docs/ui/build-v4/BUGHUNT-12.md).
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { accessDoors } from "../src/document/set-schedules/access.ts";
import { sheetDeleteRefusal } from "../src/document/sheet-actions.ts";
import { sheetHoldsText } from "../src/sheet/sheet-delete.ts";
import { plotPathForBoot, sessionPathOk } from "../src/document/boot-plot.ts";
import { validatePlotName } from "../src/document/names.ts";

let root = "";
const JOB = "Hunt";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, "Oak Ridge.plt"), "utf8"));

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh12-"));
  await ok("job", "new", JOB, "--name", "Oak Ridge");
}, 60000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 12", { timeout: 60000 }, () => {
  it("gives every door its own point name when a reader or button sits on no door", async () => {
    // A Door with its contact, a card reader far from it, a push button far from both, and a panel.
    await ok("device", "add", JOB, "--block", "D", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", JOB, "--block", "DC", "--sheet", "B01", "--at", "5.2,5");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "9,5", "--typical", "A6");
    await ok("device", "add", JOB, "--block", "PB", "--sheet", "B01", "--at", "12,8");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "14,8");
    const names = accessDoors(doc() as never).map((door) => `${door.door}<-${door.lead.name}`);
    expect(names).toEqual(["D-1-01<-D-1-01", "D-1-02<-CR-1-01"]);
    const build = panelJob(doc()).builds.find((item) => item.panel.tag === "ACP-1-01")!;
    const panel = build.landings.map((landing) => `${landing.door.name}<-${landing.door.lead.name}`).sort();
    // The same names on the H Sheets, and a lone push button takes no door port.
    expect(panel).toEqual(["D-1-01<-D-1-01", "D-1-02<-CR-1-01"]);
  });

  it("places a data outlet: a DO Device on J1 with its two CAT 6 home runs, in old jobs too", async () => {
    await ok("device", "add", JOB, "--block", "Data outlet", "--sheet", "B01", "--at", "3,3");
    const outlet = doc().devices.find((device) => device.name === "DO-1-01")!;
    const typical = doc().typicals.find((item) => item.id === (outlet.typical as { typicalId: string }).typicalId)!;
    expect(`${typical.family}${typical.number}`).toBe("J1");
    expect(outlet.cable).toMatchObject({ kind: "list", items: [{ cableTypeId: "cable-a1", count: 2 }] });
    // A job saved before the Block existed gets it, with J1 as its default.
    const old = JSON.parse(readFileSync(path.join(root, JOB, "Oak Ridge.plt"), "utf8"));
    old.stencil.blocks = old.stencil.blocks.filter((block: { id: string }) => block.id !== "block-do");
    old.stencil.series = old.stencil.series.filter((item: { id: string }) => item.id !== "series-do");
    old.stencil.categories = old.stencil.categories.filter((item: { id: string }) => item.id !== "data");
    const block = parsePlot(JSON.stringify(old)).stencil.blocks.find((item) => item.id === "block-do")!;
    expect(block).toMatchObject({ name: "Data outlet", figure: "dataOutlet", defaultTypicalId: "lib-net-j1" });
  });

  it("says why a rename onto a name that differs only by capitals is refused, and ends the dot message", async () => {
    await ok("job", "new", JOB, "--name", "Gym");
    const reply = await runCommand(root, ["job", "rename", `${JOB}/Oak Ridge.plt`, "--name", "gym"]);
    expect(reply.ok).toBe(false);
    expect((reply as { error: string }).error).toBe("Gym.plt already exists in this job folder. Windows counts names that differ only by capitals as the same file, so pick another name.");
    expect(() => validatePlotName("..", "Job folder")).toThrow("Job folder needs a real name, not a dot.");
  });

  it("never reopens a job called undefined after a reload cut a save short", () => {
    expect(sessionPathOk("Hunt Twelve/Oak Ridge MS.plt")).toBe(true);
    expect(sessionPathOk("undefined")).toBe(false);
    expect(sessionPathOk(undefined)).toBe(false);
    expect(plotPathForBoot({ dev: false, requested: null, savedPath: undefined, plots: ["A/A.plt"] })).toBeNull();
    // A reply whose body never arrives is no answer, not a 200 with no path.
    const guard = readFileSync("src/shell/save-guard.ts", "utf8");
    const post = guard.slice(guard.indexOf("async function post("), guard.indexOf("function stopRetrying"));
    expect(post).toContain("return { status: 0, body: { error: NO_ANSWER } };");
    expect(readFileSync("src/main.ts", "utf8")).toContain("sessionPathOk(session.openPath) ? session : { ...session, openPath: undefined }");
  });

  it("hides the split before the whole set measures the desk", () => {
    const whole = readFileSync("src/shell/whole-set.ts", "utf8");
    const body = whole.slice(whole.indexOf("export function setWholeSet"));
    // The split gives the desk back before doSync measures it, so the board fills the desk, not one pane.
    expect(body.indexOf("beforeShow?.()")).toBeGreaterThan(0);
    expect(body.indexOf("beforeShow?.()")).toBeLessThan(body.indexOf("doSync(true)"));
    expect(readFileSync("src/shell/split-view.ts", "utf8")).toContain("beforeWholeSetShows(() => doSync(true));");
  });

  it("says why the riser can't go before asking to delete it", () => {
    const words = readFileSync("src/sheet/sheet-delete.ts", "utf8");
    // The question opens only after the refusal check.
    expect(words.indexOf("sheetDeleteRefusal(sheet)")).toBeGreaterThan(0);
    expect(words.indexOf("sheetDeleteRefusal(sheet)")).toBeLessThan(words.indexOf("Ctrl Z brings it all back."));
    const sheet = (kind: string) => ({ ...doc().sections[1]!.sheets[0]!, kind }) as never;
    expect(sheetDeleteRefusal(sheet("riser"))).toMatch(/^Plot draws the riser from your closets/);
    expect(sheetDeleteRefusal(sheet("detail"))).toMatch(/^Plot lays out Detail Sheets/);
    expect(sheetDeleteRefusal(sheet("plan"))).toBeNull();
    expect(sheetHoldsText({ shapes: 0, notes: 0, markers: 0, views: 0 } as never)).toBe("You drew nothing on it, so nothing else goes.");
  });
});
