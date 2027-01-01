import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import type { PlotDocument } from "../src/document/model.ts";

/**
 * Hub job 151 (Perth Amboy Housing), what round 2 left open: a camera whose Switch names the radio at its own building
 * (`--switch PTP-1-02`) draws on the riser at the DVR closet the link lands in, on a dashed branch that names the link,
 * as EDC drew radio hops on Paramus and Englewood. It stays off that closet's patch panel: its cable lands on the radio.
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const { ok, root } = useJob(async (cli) => {
  await cli.ok("sheet", "plan", JOB, "B01", "--file", PLAN, "--printed", `1" = 20'-0"`, "--scale", `1" = 60'-0"`);
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "DVR-1");
  await cli.ok("closet", "spot", JOB, "DVR-1", "--sheet", "B01", "--at", "3,3");
  // A new radio at the DVR's building and its mate at the far building.
  await cli.ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "4,3", "--at", "25,18");
  await cli.ok("device", "add", JOB, "--block", "Verkada CD43", "--sheet", "B01", "--at", "27,19");
});

const doc = (): PlotDocument => readPlot(path.join(root(), FILE)).document as PlotDocument;
const idOf = (name: string) => doc().devices.find((device) => device.name === name)!.id;

describe("a camera landed on the far radio draws across the link (hub job 151)", () => {
  it("hangs on the DVR closet's riser on a dashed branch that names the link", async () => {
    await ok("device", "set", JOB, "C-1-01", "--switch", "PTP-1-02");
    const model = buildRiserModel(doc() as never);
    const group = model.groups.find((one) => one.deviceIds.includes(idOf("C-1-01")))!;
    expect(model.closets.find((one) => one.closet.id === group.closetId)!.closet.name).toBe("DVR-1");
    expect(group.wireless).toBe(true);
    expect(group.tags).toBe("C-1-01; over Wireless Link PTP-1-02 to PTP-1-01");
    const sheet = doc().sections.flatMap((section) => section.sheets).find((one) => one.kind === "riser")!;
    const items = riserItemsForSheet(doc() as never, sheet as never);
    const branch = items.find((item) => item.kind === "path" && item.trace?.kind === "group" && item.trace.key === group.key);
    expect(branch && "dash" in branch && branch.dash).toBeTruthy();
    const words = items.flatMap((item) => (item.kind === "text" ? [item.text] : [])).join(" ");
    expect(words).toContain("over Wireless Link PTP-1-02 to PTP-1-01");
  });

  it("stays off the closet's patch panel: only the near radio's cable comes in", async () => {
    const before = buildRiserModel(doc() as never).closets.find((one) => one.closet.name === "DVR-1")!;
    const count = (info: typeof before) => info.bundles.left.reduce((sum, item) => sum + item.count, 0);
    expect(count(before)).toBe(2);
    await ok("device", "set", JOB, "C-1-01", "--switch", "PTP-1-02");
    const after = buildRiserModel(doc() as never).closets.find((one) => one.closet.name === "DVR-1")!;
    expect(count(after)).toBe(1);
    expect((after.feedCodes ?? []).join(" ")).not.toContain("A1");
  });
});
