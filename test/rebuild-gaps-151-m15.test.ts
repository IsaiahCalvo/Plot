import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { isDetailSheet, typicalsOnDetailSheet } from "../src/document/detail-sheets.ts";
import type { PlotDocument } from "../src/document/model.ts";
import type { Typical } from "../src/document/typicals.ts";

/**
 * Hub job 151 (Perth Amboy Housing): M15's detail ran the radio's cable "To PoE Switch Port (NetWay or Closet Switch)"
 * at both ends of a link. The far radio is powered from its own PoE adapter beside it, and its cable row says
 * "PoE Adapter at the Radio" (test/rebuild-gaps-151-radio.test.ts). The detail now says so too.
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const SWITCH_PORT = "To PoE Switch Port (NetWay or Closet Switch)";
const { ok, root } = useJob(async (cli) => {
  await cli.ok("sheet", "plan", JOB, "B01", "--file", PLAN, "--printed", `1" = 20'-0"`, "--scale", `1" = 60'-0"`);
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "DVR-1");
  await cli.ok("closet", "spot", JOB, "DVR-1", "--sheet", "B01", "--at", "3,3");
  await cli.ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "4,3", "--at", "25,18");
  await cli.ok("device", "add", JOB, "--block", "Verkada CD43", "--sheet", "B01", "--at", "27,19");
});

const doc = (): PlotDocument => readPlot(path.join(root(), FILE)).document as PlotDocument;
const printed = (raw = false): Typical[] => {
  const document = doc();
  const sheets = document.sections.flatMap((section) => section.sheets).filter(isDetailSheet);
  return sheets.flatMap((sheet) => typicalsOnDetailSheet(document as never, sheet as never, raw));
};
const m15 = (raw = false): Typical => printed(raw).find((typical) => `${typical.family}${typical.number}` === "M15")!;
const homeOf = (typical: Typical): string => typical.wiring!.cables.find((cable) => cable.id === "PTP")!.home!;
const noteThree = (typical: Typical): string => typical.wiring!.notes!.paragraphs.find((words) => words.startsWith("3."))!;

describe("M15's detail follows the far radio's cable row (hub job 151)", () => {
  it("names both ends when both radios of the link use it (the PTP Block's own Typical)", () => {
    expect(homeOf(m15(true))).toBe(SWITCH_PORT);
    expect(homeOf(m15())).toBe(`${SWITCH_PORT}; Far Radio: To PoE Adapter at the Radio`);
    expect(m15().wiring!.notes!.paragraphs.join(" ")).toContain("At the far radio of a link, set its adapter beside the radio");
    // Note 3's cable run says both ends too (bughunt Nov 17: it said only the switch port).
    expect(noteThree(m15())).toBe("3. Outdoor cable A7 from the switch port to the radio (at the far radio of a link, from the radio's PoE adapter to the radio), with shielded RJ45 plugs. Bond the bracket to the pole or building ground.");
    expect(m15().notes.find((words) => words.startsWith("3."))).toBe(noteThree(m15()));
  });

  it("says the far radio's PoE adapter when only far radios use it", async () => {
    await ok("device", "set", JOB, "PTP-1-01", "--typical", "M8");
    expect(homeOf(m15())).toBe("To PoE Adapter at the Radio");
    expect(noteThree(m15())).toBe("3. Outdoor cable A7 from the radio's PoE adapter to the radio, with shielded RJ45 plugs. Bond the bracket to the pole or building ground.");
  });

  it("keeps the switch port when no radio on it is a far end", async () => {
    await ok("device", "set", JOB, "PTP-1-02", "--closet", "DVR-1");
    expect(homeOf(m15())).toBe(SWITCH_PORT);
    expect(m15().wiring!.notes!.paragraphs.join(" ")).not.toContain("far radio");
    expect(noteThree(m15())).toContain("from the switch port to the radio, with");
  });

  it("changes no other Typical on the job", () => {
    const mine = m15().id;
    for (const typical of printed().filter((one) => one.id !== mine)) {
      const raw = printed(true).find((one) => one.id === typical.id)!;
      expect(typical.wiring?.cables.map((cable) => cable.home)).toEqual(raw.wiring?.cables.map((cable) => cable.home));
    }
  });
});
