import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { estimatesOver } from "../src/document/max-run.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { AT_THE_RADIO } from "../src/document/set-schedules/cable.ts";
import type { PlotDocument } from "../src/document/model.ts";

/**
 * Hub job 151 (Perth Amboy Housing): a site whose buildings are linked to the DVR's building by point-to-point radios.
 * The far radio of a pair is powered from its own PoE adapter at its building (Ubiquiti NS-5AC quick start: radio to
 * the adapter's POE port, the adapter's LAN port to the local network; Cambium the same), so it runs no cable
 * to the DVR closet. A camera landed on that radio draws on the riser at the DVR closet across the wireless link, and
 * stays off the closet's patch panel: its cable lands on the radio.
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
const rows = async (): Promise<Record<string, string>[]> => (await ok("schedule", "show", JOB, "cable")).groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
const feet = (cell: string | undefined) => Number.parseInt(cell ?? "", 10);
const idOf = (name: string) => doc().devices.find((device) => device.name === name)!.id;

describe("the far radio of a point-to-point pair runs no cable to the closet (hub job 151)", () => {
  it("ends its cable at its own PoE adapter, a short run, with no long-run warning", async () => {
    const all = await rows();
    const far = all.find((row) => row.From === "PTP-1-02")!;
    expect(far["Termination Location"]).toBe("PoE adapter at PTP-1-02");
    expect(feet(far.Length)).toBeLessThan(30);
    expect(far.Pathway).toBe(AT_THE_RADIO);
    expect(far.To).toBe("PoE Adapter at the Radio");
    expect(estimatesOver(doc() as never).map((over) => over.tag)).not.toContain("PTP-1-02");
    // The radio at the DVR's building still runs home to the DVR closet.
    expect(all.find((row) => row.From === "PTP-1-01")!["Termination Location"]).toBe("DVR-1");
  });

  it("is not landed on the closet switch by Land all, and Issue does not ask for a far end", async () => {
    await ok("closet", "land-all", JOB);
    expect((await rows()).find((row) => row.From === "PTP-1-02")!["Termination Location"]).toBe("PoE adapter at PTP-1-02");
    const issue = await ok("job", "issue", JOB);
    expect((issue.warnings as string[]).filter((line) => line.includes("PTP-1-02"))).toEqual([]);
  });

  it("follows the radio it is aimed at", async () => {
    await ok("device", "range", JOB, "PTP-1-02", "--aim", "PTP-1-01");
    expect((await rows()).find((row) => row.From === "PTP-1-02")!["Termination Location"]).toBe("PoE adapter at PTP-1-02");
  });

  it("runs home again when sent to the closet by hand", async () => {
    await ok("device", "set", JOB, "PTP-1-02", "--closet", "DVR-1");
    expect((await rows()).find((row) => row.From === "PTP-1-02")!["Termination Location"]).toBe("DVR-1");
  });

  it("draws on the riser at the DVR closet across the link, with no cable into it", async () => {
    const model = buildRiserModel(doc() as never);
    const group = model.groups.find((one) => one.deviceIds.includes(idOf("PTP-1-02")))!;
    expect(group.wireless).toBe(true);
    expect(group.tags).toBe("PTP-1-02; Wireless Link PTP-1-02 to PTP-1-01");
    expect(group.cables).toEqual([]);
    expect(group.codeText).toBe("Wireless Link");
  });
});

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
