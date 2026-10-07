// Bughunt 12: a brand-new job start to finish on the desk (docs/ui/build-v4/BUGHUNT-12.md).
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { accessDoors } from "../src/document/set-schedules/access.ts";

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
});
