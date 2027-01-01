import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { openJob } from "../src/agent/session.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { typicalAsPrinted } from "../src/document/detail-sheets.ts";
import { bothSpeakersHint } from "../src/document/paging-speaker-default.ts";
import { wireRunWords } from "../src/document/labor/estimate.ts";
import { hidReader, namedReaderWire } from "../src/document/reader-models.ts";
import type { Typical } from "../src/document/typicals.ts";

/**
 * KAL-612 fixes 139 (blind test 8 round 3: job 01 Fox Lane HS, job 03 Harrison, job 04 DEP Waterfowl):
 * - items 1 and 2: the volume control detail names the speakers' own Typical and, on a 25 V zone, a 25V lead;
 * - item 3: the labor note counts home runs and speaker-to-speaker legs apart;
 * - item 4: the `ceiling` hint counts the rows that typed a grid ceiling;
 * - item 5: clocks the notes put on the owner's existing clock system need no master clock drawn;
 * - item 6: a Signo reader swapped in by its HID number takes its own words;
 * - item 7: a Wiegand reader named over an OSDP drawing gets a warning, in the swap reply and in `plot check`.
 */

const CLK = "Clock Wing";
const DOORS = "Door Wing";

const spk = (at: string, zone: string, more: string[] = []) => ["device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", at, "--zone", zone, "--location", `Classroom ${zone}`, "--closet", "PA Rack", "--tap", "1 W @ 25 V", ...more];

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "PA Rack");
  await cli.ok("closet", "spot", JOB, "PA Rack", "--sheet", "B01", "--at", "1,2");
  await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "1,1", "--model", "Existing PA head end (Bogen Multicom 2000), stays", "--zone", "101, 102", "--closet", "PA Rack");
  await cli.ok("device", "status", JOB, "PA-1-01", "existing");
  await cli.ok(...spk("8,8", "101"));
  await cli.ok(...spk("10,8", "101"));
  await cli.ok(...spk("8,12", "102", ["--ceilingType", "2x2 grid"]));
  await cli.ok(...spk("10,12", "102", ["--ceilingType", "2x2 grid"]));
  await cli.ok("device", "add", JOB, "--block", "volume control", "--sheet", "B01", "--at", "6,12", "--zone", "102", "--location", "Classroom 102", "--closet", "PA Rack", "--model", "AT10A");
  // Renumbered, the volume control's detail is V1: the library label "(Type V1)" then named the control itself.
  await cli.ok("typical", "renumber", JOB);
  await cli.ok("job", "new", CLK, "--name", "Clock Wing Test");
  await cli.ok("device", "add", CLK, "--block", "CW", "--sheet", "B01", "--at", "4,4", "--at", "8,4", "--location", "Classroom 101");
  await cli.ok("job", "new", DOORS, "--name", "Door Wing Test");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

const doc = () => openJob(root(), JOB).document;
const byLibrary = (library: string): Typical => doc().typicals.find((one) => one.library?.id === library)!;
const codeOf = (typical: Typical): string => `${typical.family}${typical.number}`;
const strings = (value: unknown): string[] => (typeof value === "string" ? [value] : Array.isArray(value) ? value.flatMap(strings) : value && typeof value === "object" ? Object.values(value).flatMap(strings) : []);

describe("items 1 and 2: the volume control detail", () => {
  it("names the Typical the zone's speakers use, not the volume control's own code", () => {
    const control = byLibrary("lib-av-v9");
    const speakers = byLibrary("lib-av-v20");
    expect(codeOf(control)).toBe("V1");
    const sample = typicalAsPrinted(doc() as never, control).wiring!.parts.find((part) => part.kind === "speaker" && part.role === "remote" && /^Ceiling Speaker/.test(part.label ?? ""))!;
    expect(sample.label).toBe(`Ceiling Speaker (Type ${codeOf(speakers)})`);
  });

  it("prints the input lead as 25V on a 25 V zone; the leads still land the same", () => {
    const wiring = typicalAsPrinted(doc() as never, byLibrary("lib-av-v9")).wiring!;
    const lead = wiring.parts.find((part) => part.kind === "attenuator")!.terminals.find((t) => t.name === "70V")!;
    expect(lead.text).toBe("25V");
    expect(lead.lead).toBe("RED");
    expect(wiring.cables.some((cable) => cable.conductors.some((wire) => wire.to.some((end) => end.part === "AT" && end.terminal === "70V")))).toBe(true);
  });
});

describe("item 3: the labor note on speaker wire", () => {
  it("counts home runs and speaker-to-speaker legs apart", async () => {
    const notes = ((await ok("labor", "show", JOB)) as { notes: string[] }).notes.join(" ");
    expect(notes).toMatch(/: \d+ home runs? and \d+ speaker-to-speaker legs?\./);
  });

  it("words one kind or both", () => {
    expect(wireRunWords(61, 66)).toBe("61 home runs and 66 speaker-to-speaker legs");
    expect(wireRunWords(1, 1)).toBe("1 home run and 1 speaker-to-speaker leg");
    expect(wireRunWords(3, 0)).toBe("3 runs");
  });
});

describe("item 4: the ceiling hint after a mixed batch", () => {
  it("counts the speakers that typed a grid and the ones that stay round", () => {
    expect(bothSpeakersHint(59, 59)).toBe("59 speakers you typed a grid ceiling for get the 2x2 drop-in. The plan lists both a 2x2 lay-in speaker and a round ceiling speaker, but no room's ceiling, so the other 59 stay round. Type --ceilingType \"2x2 grid\" for each of those rooms with a grid.");
    expect(bothSpeakersHint(1, 1)).toMatch(/^1 speaker you typed a grid ceiling for gets the 2x2 drop-in\..* so the other one stays round\./);
    expect(bothSpeakersHint(0, 4)).toMatch(/so the speakers stay round/);
  });
});

describe("item 5: clocks on the owner's existing clock system", () => {
  it("still asks for a master clock when nothing says so, and says how to show the owner's", async () => {
    const texts = strings(await ok("job", "check", CLK)).join("\n");
    expect(texts).toMatch(/Add a master clock \(MC\).*If they join the owner's existing clock system, say so in a plan note/);
  });

  it("needs no master clock drawn once a plan note says they join it", async () => {
    await ok("sheet", "notes", CLK, "B01", "--add", "New wireless clocks join the district's existing wireless clock system.");
    const texts = strings(await ok("job", "check", CLK)).join("\n");
    expect(texts).not.toMatch(/Add a master clock/);
    expect(texts).toMatch(/take their time from the owner's existing master clock/);
  });
});

describe("item 6: a Signo reader by its HID number", () => {
  it("reads HID's model from the order number", () => {
    expect(hidReader("HID 20KTKS-00-000000")).toEqual({ words: "Signo 20K Mullion Card Reader with Keypad", wire: null });
    expect(hidReader("HID 40TKS-00-000000")).toEqual({ words: "Signo 40 Card Reader", wire: null });
    expect(hidReader("HID Signo 40K")?.words).toBe("Signo 40K Card Reader with Keypad");
    expect(hidReader("HID RPK40")?.wire).toBe("wiegand");
    expect(hidReader("Schlage MT11")).toBeNull();
  });

  it("drops the Schlage reader's words for the Signo's own, with the wire the drawing lands", async () => {
    await ok("typical", "new", DOORS, "--from-library", "A41");
    await ok("typical", "swap-part", DOORS, "A41", "2", "--as", "HID 20KTKS-00-000000");
    const shown = await ok("typical", "show", DOORS, "A41");
    // A Signo brings its own 12 VDC, HID Signo reader family datasheet PLT-04831: "Operating Voltage 12V DC" (set 10 job 01 round 4: no voltage failed Issue); owner OK 2026-12-02.
    expect(shown.parts[1]).toBe("2. HID, Signo 20K Mullion Card Reader with Keypad, OSDP, 12 VDC, 20KTKS-00-000000");
    expect(JSON.stringify(shown.parts)).not.toMatch(/Multi-Technology/);
  }, 60_000);
});

describe("item 7: a Wiegand reader on a door wired for OSDP", () => {
  it("warns in the swap reply and fails plot check", async () => {
    await ok("typical", "new", DOORS, "--from-library", "A1");
    const reply = await ok("typical", "swap-part", DOORS, "A1", "2", "--as", "HID RPK40");
    expect(reply.readerWire).toBe("A1 wires its reader for OSDP on RS-485, but the HID RPK40 talks Wiegand. Use a door Typical wired for Wiegand, or type the wire the reader is set to in its row.");
    const checked = await ok("check", DOORS, "A1");
    expect(checked.pass).toBe(false);
    expect(checked.results[0].wiring.map((one: { kind: string }) => one.kind)).toContain("readerWire");
    // It clears once the row says the reader is set to OSDP.
    await ok("typical", "edit", DOORS, "A1", "--patch", JSON.stringify({ parts: [{ key: 2, description: "Card Reader, set to OSDP, +24 VDC" }] }));
    const cleared = await ok("check", DOORS, "A1");
    expect(cleared.results[0].wiring.map((one: { kind: string }) => one.kind)).not.toContain("readerWire");
  }, 60_000);

  it("says nothing for a Signo, which talks either wire, or a reader on the wire it talks", async () => {
    expect(namedReaderWire("HID Signo 20K")).toBeNull();
    expect(namedReaderWire("Multiclass Card Reader with Keypad, Wiegand, HID RPK40")).toBe("wiegand");
    expect(namedReaderWire("HID RPK40, set to OSDP")).toBe("osdp");
    await ok("typical", "new", DOORS, "--from-library", "A41");
    const reply = await ok("typical", "swap-part", DOORS, "A41", "2", "--as", "HID 40KTKS-00-000000");
    expect(reply.readerWire).toBeUndefined();
  }, 60_000);
});
