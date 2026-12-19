import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { openJob } from "../src/agent/session.ts";
import { typicalAsPrinted } from "../src/document/detail-sheets.ts";
import { modelWatts, typedDescription, withModelWatts } from "../src/agent/typed-swap-words.ts";
import { ANALOG_HOME, ANALOG_OPERATION } from "../src/document/paging-analog-detail.ts";
import type { Typical } from "../src/document/typicals.ts";

/**
 * KAL-612 fixes 133 (blind test 8 job 01, Fox Lane HS: the owner's analog Bogen Multicom 2000 kept, every zone at 25 V
 * with 1/2, 1 or 2 W taps, speakers on West Penn 25357B; job 04 for the swap words):
 * - item 1: speaker and volume control details follow the zone's 25 V and draw no Nyquist amplifier for that head end;
 * - item 2: the Amplifier Schedule prints the kept head end's input and power as existing;
 * - item 3: swap-part to an AT10A says 10 W; to another product line it drops the old line's words;
 * - item 4: a row's typed words survive the next wiring write;
 * - item 5: speakers on U5 land on Plot's own speaker Typicals with no wiring edit.
 */

const tmp = mkdtempSync(path.join(tmpdir(), "plot-f133-"));
const rows = (name: string, list: object[]): string => {
  const file = path.join(tmp, `${name}.json`);
  writeFileSync(file, JSON.stringify(list));
  return file;
};
const spk = (at: string, zone: string, tap: string, more: object = {}) => ({ block: "SPK", sheet: "B01", at, location: `Classroom ${zone}`, zone, tap, closet: "PA Rack", cable: "U5", ...more });

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "PA Rack");
  await cli.ok("closet", "spot", JOB, "PA Rack", "--sheet", "B01", "--at", "1,2");
  await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "1,1", "--model", "Existing PA head end (Bogen Multicom 2000), stays", "--zone", "101, 102, 103", "--closet", "PA Rack");
  await cli.ok("device", "status", JOB, "PA-1-01", "existing");
  await cli.ok("device", "add", JOB, "--from", rows("spk", [
    spk("8,8", "101", "1/2 W @ 25 V"), spk("10,8", "101", "1/2 W @ 25 V"),
    spk("8,12", "102", "1 W @ 25 V"), spk("10,12", "102", "1 W @ 25 V"),
    spk("8,16", "103", "2 W @ 25 V", { ceilingType: "2x2 grid" }), spk("10,16", "103", "1 W @ 25 V", { ceilingType: "2x2 grid" }),
  ]));
  await cli.ok("device", "add", JOB, "--from", rows("vc", [{ block: "VC", sheet: "B01", at: "6,12", location: "Classroom 102", zone: "102", closet: "PA Rack", cable: "U5", model: "AT10A" }]));
});

const doc = () => openJob(root(), JOB).document;
const byLibrary = (library: string): Typical => doc().typicals.find((one) => one.library?.id === library)!;
const printed = (library: string): Typical => typicalAsPrinted(doc() as never, byLibrary(library));
const codeOf = (library: string): string => `${byLibrary(library).family}${byLibrary(library).number}`;

describe("item 1: details follow the zone's voltage and the owner's analog head end", () => {
  it("draws the round speaker's line from the existing head end at 25 V, with no Nyquist amplifier", () => {
    const shown = printed("lib-av-v11");
    const wiring = shown.wiring!;
    expect(wiring.parts.some((part) => part.kind === "amplifier")).toBe(false);
    expect(wiring.parts.some((part) => part.role === "enclosure" && part.slot === "backboard")).toBe(false);
    expect(wiring.cables.map((cable) => cable.home).filter(Boolean)).toEqual([`${ANALOG_HOME}, 25 V Zone Output`]);
    const taps = wiring.parts.filter((part) => part.kind === "speaker").map((part) => part.tapText);
    expect(taps.every((tap) => /@ 25 V/.test(tap ?? ""))).toBe(true);
    expect(wiring.operation?.paragraphs).toEqual([ANALOG_OPERATION]);
    const words = JSON.stringify([shown.notes, wiring.notes]);
    expect(words).not.toMatch(/Nyquist|70 V|bridged|Head-end swap/i);
    expect(shown.notes.join(" ")).toContain("Every speaker on the zone uses 25 V taps.");
    // New speakers on new cable: no head-end swap's existing-wire words.
    expect(JSON.stringify(wiring.context)).not.toMatch(/Existing Zone|existing, toned/);
  });

  it("sets the 2x2's rotary lead to 25 V and its line home at 25 V, though its taps differ", () => {
    const wiring = printed("lib-av-v20").wiring!;
    const lead = wiring.parts.find((part) => part.kind === "speaker" && part.role !== "remote")!;
    expect(lead.tapTerminal).toBe("25V");
    expect(lead.tapText).toMatch(/@ 25 V \(rotary switch\)$/);
    expect(wiring.cables.find((cable) => cable.home)!.home).toBe(`${ANALOG_HOME}, 25 V Zone Output`);
  });

  it("gives the volume control's line and its speakers 25 V", () => {
    const wiring = printed("lib-av-v9").wiring!;
    expect(wiring.cables.map((cable) => cable.home).filter(Boolean)).toEqual([`${ANALOG_HOME}, 25 V Zone Output`]);
    expect(wiring.parts.filter((part) => part.kind === "speaker").every((part) => /@ 25 V/.test(part.tapText ?? ""))).toBe(true);
  });
});

describe("item 2: the Amplifier Schedule", () => {
  it("prints the kept analog head end's input and power as existing, not Nyquist parts", async () => {
    const table = await ok("schedule", "show", JOB, "amps");
    const cells = (table.groups as { rows: { cells: Record<string, string> }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));
    expect(cells.length).toBeGreaterThan(0);
    for (const row of cells) expect([row.Input, row.Power]).toEqual(["Existing", "Existing"]);
  });
});

describe("item 3: swap-part --as words", () => {
  it("names the AT10A's own 10 W in its row and note", async () => {
    await ok("typical", "swap-part", JOB, codeOf("lib-av-v9"), "1", "--as", "Bogen AT10A");
    const shown = await ok("typical", "show", JOB, codeOf("lib-av-v9"));
    expect(shown.parts[0]).toBe("1. Bogen, 10 W Speaker Line Attenuator, AT10A");
    expect(shown.notes[0]).toBe("1. Total taps of the speakers after the volume control shall not exceed 10 W.");
  });

  it("reads watts from a model only when the models differ in that number", () => {
    expect(modelWatts("AT35A", "AT10A")).toEqual({ from: "35", to: "10" });
    expect(modelWatts("TPU35B", "TPU100B")).toEqual({ from: "35", to: "100" });
    expect(modelWatts("IX-DV", "IX-DVF")).toBeNull();
    expect(modelWatts("CD42-E", "CD52-TE")).toBeNull();
    expect(withModelWatts("Keep 35 W, 135 W and 3.5 W", "AT35A", "AT10A")).toBe("Keep 10 W, 135 W and 3.5 W");
  });

  it("drops another product line's words: an IX master swapped to an IS-IPMV (job 04)", () => {
    const old = { maker: "Aiphone", model: "IX-MV7-HB-L" };
    expect(typedDescription("IX Series Video Master Station, 7 in Touchscreen, T-Coil Handset, Desk Stand", old, "Aiphone IX-MV7-HB-L", "Aiphone", "Aiphone IS-IPMV")).toBe("Video Master Station, Desk Stand");
    // The same line keeps its words (IX-DV to IX-DVF, fixes 132).
    expect(typedDescription("IX Series Video Door Station", { maker: "Aiphone", model: "IX-DV" }, "Aiphone IX-DV", "Aiphone", "Aiphone IX-DVF")).toBe("IX Series Video Door Station");
  });
});

describe("item 4: typed row words and the next wiring write", () => {
  it("keeps a row's typed description when the wiring comes back for another change", async () => {
    const code = codeOf("lib-av-v9");
    await ok("typical", "edit", JOB, code, "--patch", JSON.stringify({ parts: [{ key: 1, description: "Wall Volume Control, 10 W" }] }));
    const file = path.join(tmp, "v9.json");
    await ok("spec", "from", JOB, code, "--out", file);
    const spec = JSON.parse(readFileSync(file, "utf8"));
    spec.notes = { ...(spec.notes ?? { heading: "Notes:" }), paragraphs: [...(spec.notes?.paragraphs ?? []), "4. Label the box."] };
    writeFileSync(file, JSON.stringify(spec));
    await ok("typical", "wiring", JOB, code, "--wiring", file);
    const row = byLibrary("lib-av-v9").parts.find((part) => part.key === 1)!;
    expect(row.description).toBe("Wall Volume Control, 10 W");
  });
});

describe("item 5: speakers on the classroom station cable (U5)", () => {
  it("land on Plot's own speaker Typicals with no wiring edit", async () => {
    const texts = JSON.stringify(await ok("job", "check", JOB));
    expect(texts).not.toContain("U5 cable is not in Typical");
    expect(texts).not.toMatch(/bubble says U5/);
  });

  it("print the job's cable on the details", () => {
    const wiring = printed("lib-av-v11").wiring!;
    expect(wiring.cables.map((cable) => cable.code)).toEqual(["U5"]);
    const v20 = printed("lib-av-v20").wiring!;
    expect(v20.context.kind === "av" && v20.context.cableCallout?.[0]).toBe("West Penn 25357B Speaker Cable (U5)");
  });
});
