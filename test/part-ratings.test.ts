import { describe, expect, it } from "vitest";
import { lintPart } from "../src/agent/lint.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { powerNotes } from "../src/document/circuit/check-power.ts";
import { switchStates } from "../src/document/circuit/walk.ts";
import { ratingsRequest, readRatingsAnswer } from "../src/document/part-ratings-ai.ts";
import { applyRatings, parseRatings } from "../src/document/part-ratings-edit.ts";
import { knownDraw, knownSheet, knownSpecs, poeIn, withKnown } from "../src/document/part-ratings-known.ts";
import { drawOf, notKnown, ratingsSummary, voltsFit, voltsText } from "../src/document/part-ratings.ts";
import type { CableSpec, PartSpec, TypicalSpec } from "../src/document/typical-gen/types.ts";
import { applyWiringEdit } from "../src/document/typical-wiring-edit.ts";
import { parseWiring } from "../src/document/typical-wiring-parse.ts";
import { newSpecsAi, specsSectionHtml } from "../src/sheet/terminal-editor-specs.ts";
import type { EditorView } from "../src/sheet/terminal-editor-view.ts";

/** What a part needs and gives (KAL-1009): reading values, checking them against each other, and the user's own AI. */

const part = (over: Partial<PartSpec>): PartSpec => ({
  id: "ML", kind: "maglock", label: "Maglock", productId: "Acme ML-62", size: { w: 10, h: 3, d: 2 }, mount: { heightIn: 80, ref: "floor" }, slot: "overDoor", face: "exit",
  terminals: [{ name: "+", role: "power+" }, { name: "-", role: "power-" }], ...over,
} as PartSpec);
const supply = (over: Partial<PartSpec> = {}): PartSpec => part({ id: "PS", kind: "powerSupply", label: "Power Supply", productId: "Altronix AL175ULX", terminals: [{ name: "OUT +", role: "source+" }, { name: "OUT -", role: "source-" }], ...over });
const wire = (id: string, to: string, from = "OUT"): CableSpec => ({ id, code: id, label: id, conductors: [
  { color: "Red", to: [{ part: "PS", terminal: `${from} +` }, { part: to, terminal: "+" }] },
  { color: "Black", to: [{ part: "PS", terminal: `${from} -` }, { part: to, terminal: "-" }] },
] } as CableSpec);
const spec = (parts: PartSpec[], cables = parts.filter((p) => p.id !== "PS").map((p, i) => wire(`L${i + 4}`, p.id))): TypicalSpec =>
  ({ code: "A1", title: "", context: { kind: "door" }, parts, cables } as unknown as TypicalSpec);
const problems = (s: TypicalSpec) => checkCircuit(s).problems.filter((p) => p.kind === "volts" || p.kind === "overload").map((p) => p.text);

describe("reading values", () => {
  it("writes volts one way, whatever the sheet prints", () => {
    expect(["12", "12 VDC", "12/24 VDC", "12 or 24V", "10-30 VDC", "100 to 240 VAC, 50/60 Hz", "24V AC/DC", "12 V ±10%"].map(voltsText)).toEqual(["12", "12", "12 or 24", "12 or 24", "10 to 30", "100 to 240", "24", "12"]);
    expect(["", "low", "12-", "0", "24-12", "-12", "5000"].map(voltsText)).toEqual(Array(7).fill(null));
  });
  it("counts 13.8 V as 12 V, but keeps to a range the maker prints", () => {
    expect(voltsFit("13.8", "12")).toBe(true);
    expect(voltsFit("27.6", "24")).toBe(true);
    expect(voltsFit("24", "12")).toBe(false);
    expect(voltsFit("12 or 24", "24")).toBe(true);
    expect(voltsFit("24", "10 to 30")).toBe(true);
    expect(voltsFit("24", "8 to 21")).toBe(false);
  });
  it("takes a number with its unit, and refuses anything else in plain words", () => {
    expect(applyRatings(part({}), { drawMa: "0.5 A" }).drawMa).toBe(500);
    expect(applyRatings(part({}), { poeBudgetW: "1,440 W" }).ratings?.poeBudgetW).toBe(1440);
    expect(applyRatings(part({}), { storageTb: "8000 GB" }).ratings?.storageTb).toBe(8);
    expect(() => applyRatings(part({}), { drawMa: "about 5" })).toThrow('Most current it draws: "about 5" is not a number Plot can use. Type a number in mA, like 250.');
    expect(() => applyRatings(part({}), { drawMa: "5 V" })).toThrow(/not a number/);
    expect(() => applyRatings(part({}), { doors: 1.5 })).toThrow(/not a whole number/);
    expect(() => applyRatings(part({}), { amps: 3 } as never)).toThrow(/no value named amps/);
  });
  it("clears a value, and drops the page of a value typed over", () => {
    const read = applyRatings(part({}), { inputVolts: "12", drawMa: 500, sheet: "M62 sheet", pages: { inputVolts: "2", drawMa: "2" } });
    expect(applyRatings(read, { inputVolts: "24" }).ratings).toEqual({ inputVolts: "24", sheet: "M62 sheet", pages: { drawMa: "2" } });
    expect(applyRatings(part({ ratings: { inputVolts: "12" } }), { inputVolts: "" }).ratings).toBeUndefined();
    const same = part({ ratings: { inputVolts: "12" } });
    expect(applyRatings(same, { inputVolts: "12 V" })).toBe(same);
  });
  it("keeps the PoE watts when the class changes, unless they no longer fit", () => {
    const cam = applyRatings(part({ kind: "camera" }), { poeClass: 3 });
    expect(cam.poe).toEqual({ class: 3, watts: 15.4 });
    expect(applyRatings(cam, { poeClass: 4 }).poe).toEqual({ class: 4, watts: 30 });
    expect(applyRatings(part({ poe: { class: 3, watts: 11 } }), { poeClass: 4 }).poe).toEqual({ class: 4, watts: 11 });
    expect(applyRatings(cam, { poeClass: "" }).poe).toBeUndefined();
    expect(() => applyRatings(part({}), { poeWatts: 12 })).toThrow(/pick the class first/);
    expect(() => applyRatings(cam, { poeWatts: 40 })).toThrow(/more than class 3 allows/);
  });
  it("opens a job with a bad value in it: the bad one is not known, the rest stay", () => {
    expect(parseRatings({ class: "nvr", ports: 16, storageTb: "lots", inputVolts: "??", outputs: [{ name: "A", volts: "12" }, 7], pages: { ports: 3, nope: "1" } })).toEqual({ class: "nvr", ports: 16, outputs: [{ name: "A", volts: "12" }], pages: { ports: "3" } });
    expect(parseRatings("12 V")).toBeUndefined();
    const made = spec([part({ ratings: { inputVolts: "12", inputKind: "DC" }, drawMa: 500 }), supply({ ratings: { outputs: [{ name: "Output", volts: "12", kind: "DC", mA: 1750 }] } })]);
    expect(parseWiring(JSON.parse(JSON.stringify(made)))!.parts).toEqual(made.parts);
  });
  it("says what is not known, by the part's type", () => {
    expect(notKnown(part({}))).toEqual(["volts in", "current or watts it draws"]);
    expect(notKnown(part({ kind: "camera", terminals: [{ name: "RJ45", jack: "rj45" }], poe: { class: 3, watts: 11 } }))).toEqual([]);
    expect(notKnown(part({ kind: "other", terminals: [], ratings: { class: "nvr", inputVolts: "120", inputW: 90, ports: 2 } }))).toEqual(["storage"]);
    const mains = supply({ productId: "Acme PS-1" });
    expect(notKnown({ ...mains, terminals: [{ name: "L", role: "mains" }, ...mains.terminals] })).toEqual(["volts in", "current or watts it draws", "what it gives"]);
    // A battery or a plug-in supply is drawn with its outputs only.
    expect(notKnown(mains)).toEqual(["what it gives"]);
    expect(notKnown(part({ kind: "doorContact", terminals: [{ name: "C", role: "relayC" }] }))).toEqual([]);
    expect(ratingsSummary(part({ drawMa: 500, ratings: { inputVolts: "12", inputKind: "DC" } }))).toBe("12 V DC, 500 mA");
  });
  it("works watts out to current only when one voltage is known", () => {
    expect(drawOf(part({ ratings: { inputW: 6, inputVolts: "12" } }))).toBe(500);
    expect(drawOf(part({ ratings: { inputW: 6, inputVolts: "12 or 24" } }))).toBeUndefined();
    expect(drawOf(part({ ratings: { inputW: 6, inputVolts: "12 or 24" } }), "24")).toBe(250);
  });
});

describe("checking the power", () => {
  const out = (over: object = {}) => ({ outputs: [{ name: "Output", volts: "24", kind: "DC" as const, mA: 1000, ...over }] });
  it("finds a 12 V part on a 24 V output", () => {
    expect(problems(spec([part({ ratings: { inputVolts: "12", inputKind: "DC" } }), supply({ ratings: out() })]))).toEqual([
      "Wrong volts: the power supply's Output gives 24 V DC, but the maglock takes 12 V DC. Use an output that gives 12 V DC, or give the maglock its own power supply.",
    ]);
    expect(problems(spec([part({ ratings: { inputVolts: "12 or 24" } }), supply({ ratings: out() })]))).toEqual([]);
  });
  it("finds DC into an AC part", () => {
    expect(problems(spec([part({ ratings: { inputVolts: "24", inputKind: "AC" } }), supply({ ratings: out() })]))[0]).toContain("gives 24 V DC, but the maglock takes 24 V AC");
  });
  it("says a part needs its own supply when it alone is too much, and to move one when together they are", () => {
    expect(problems(spec([part({ drawMa: 1200 }), supply({ ratings: out() })]))).toEqual(["Overload: the power supply's Output feeds the maglock (1200 mA). It gives 1000 mA at most. Give the maglock its own power supply."]);
    expect(problems(spec([part({ drawMa: 600 }), part({ id: "CR", kind: "cardReader", label: "Card Reader", drawMa: 500 }), supply({ ratings: out() })]))).toEqual([
      "Overload: the power supply's Output feeds the maglock (600 mA) and the card reader (500 mA), 1100 mA in all. It gives 1000 mA at most. Power one of them from another output.",
    ]);
  });
  it("adds up all the outputs against the supply's own limit", () => {
    const two = supply({ terminals: ["1", "2"].flatMap((n) => [{ name: `${n} +`, role: "source+" as const }, { name: `${n} -`, role: "source-" as const }]), ratings: { outputs: [{ name: "Fused output", count: 2, volts: "12", mA: 1000 }], outputMa: 1500 } });
    const s = spec([part({ drawMa: 900 }), part({ id: "CR", kind: "cardReader", label: "Card Reader", drawMa: 800 }), two], [wire("L4", "ML", "1"), wire("L5", "CR", "2")]);
    expect(problems(s)).toEqual(["Overload: all outputs of the power supply feed the maglock (900 mA) and the card reader (800 mA), 1700 mA in all. They give 1500 mA at most. Power one of them from another power supply."]);
  });
  it("finds nothing where a value is not known, and says so under the part", () => {
    const s = spec([part({}), supply({ ratings: out() })]);
    expect(problems(s)).toEqual([]);
    const { net } = checkCircuit(s);
    expect(powerNotes(net, switchStates(net), "PS")).toEqual(["The power supply's Output feeds the maglock. Not counted: the maglock, current not known."]);
    expect(powerNotes(net, switchStates(net), "ML")).toEqual(["Power comes from the power supply's Output: 24 V DC, 1 A at most."]);
    const bare = checkCircuit(spec([part({}), supply({ productId: "Acme PS-1" })]));
    expect(powerNotes(bare.net, switchStates(bare.net), "ML")).toEqual(["Power comes from the power supply. What it gives is not known."]);
  });
});

describe("what Plot knows of a product", () => {
  const m62 = (over: Partial<PartSpec> = {}): PartSpec => part({ productId: "Securitron M62", ...over });
  it("fills the blanks, and a value the user typed wins", () => {
    expect(ratingsSummary(m62())).toBe("12 or 24 V DC, 250 mA");
    expect(notKnown(m62())).toEqual([]);
    expect(knownSheet(m62())).toContain("Securitron M62");
    expect(withKnown(m62({ drawMa: 300 })).drawMa).toBe(300);
    expect(withKnown(m62({ ratings: { inputVolts: "24" } })).ratings).toEqual({ inputVolts: "24" });
    const own = part({});
    expect(withKnown(own)).toBe(own);
    expect(knownSheet(own)).toBe("");
  });
  it("never writes them into the part, so clearing a typed value brings Plot's back", () => {
    const typed = applyRatings(m62(), { drawMa: 300 });
    expect(typed.ratings).toBeUndefined();
    expect(applyRatings(typed, { drawMa: "" })).toEqual(m62());
  });
  it("uses the draw at the volts it is fed", () => {
    expect([12, 24, undefined].map((v) => knownDraw(m62(), v))).toEqual([250, 150, undefined]);
    expect([drawOf(m62(), "24"), drawOf(m62(), "12 or 24"), drawOf(m62({ drawMa: 300 }), "24")]).toEqual([150, 250, 300]);
    const two = spec([m62(), supply({ productId: "Acme PS-1", ratings: { outputs: [{ name: "Output", volts: "24", kind: "DC", mA: 200 }] } })]);
    expect(problems(two)).toEqual([]);
  });
  it("leaves a draw not known where the maker gives only a range (Verkada WH32, 5 to 750 mA)", () => {
    expect(notKnown(m62({ productId: "Verkada WH32", label: "Wireless Lock Hub" }))).toEqual(["current or watts it draws"]);
  });
  it("reads a camera's PoE words", () => {
    expect(poeIn("802.3af Class 0, 11.5 W")).toEqual({ class: 0, watts: 11.5 });
    expect(poeIn("PoE Class 3")).toEqual({ class: 3, watts: 15.4 });
    expect(poeIn("802.3bt Type 3 (51 W)")).toEqual({ class: 6, watts: 51 });
    expect(poeIn("12 VDC")).toBeUndefined();
  });
  it("knows a switch's ports and PoE budget, a recorder's storage and a door controller's outputs", () => {
    expect(knownSpecs({ productId: "HPE Aruba, JL675A" })?.ratings).toMatchObject({ class: "networkSwitch", ports: 48, poeBudgetW: 370 });
    expect(knownSpecs({ productId: "i-PRO NVR-RL-1-48TB-V8" })?.ratings).toMatchObject({ class: "nvr", storageTb: 32 });
    expect(knownSpecs({ productId: "Verkada AC42" })?.ratings).toMatchObject({ class: "accessPanel", doors: 4, outputs: [{ name: "Reader port", count: 4, volts: "12", mA: 250 }, { name: "AUX output" }, { name: "Lock output" }] });
    // A supply's one output never gives more than the whole supply does.
    expect(knownSpecs({ productId: "Altronix AL175ULX" })?.ratings).toMatchObject({ outputMa: 1750, outputs: [{ count: 2, mA: 1750 }] });
  });
  it("keeps the known class when only the watts are typed, and the known rows gone when all are removed", () => {
    const camera = part({ kind: "camera", productId: "Axis P3265-LV", terminals: [{ name: "RJ45", jack: "rj45" }] });
    expect(applyRatings(camera, { poeWatts: 12 }).poe).toEqual({ class: 3, watts: 12 });
    const none = applyRatings(supply(), { outputs: [] });
    expect(withKnown(none).ratings?.outputs).toEqual([]);
    expect(parseRatings(none.ratings)?.outputs).toEqual([]);
  });
  it("does not hold a panel's battery to its transformer's volts", () => {
    const panel = part({ id: "ACP", kind: "alarmPanel" as PartSpec["kind"], label: "Alarm Panel", productId: "Honeywell VISTA-21iP", terminals: [{ name: "1", role: "power~" }, { name: "2", role: "power~" }, { name: "+", role: "power+" }, { name: "-", role: "power-" }].map((t) => (t.name === "+" ? { ...t, name: "BAT+" } : t.name === "-" ? { ...t, name: "BAT-" } : t)) as PartSpec["terminals"] });
    const battery = supply({ productId: "Honeywell 467", label: "Battery" });
    const lead = { id: "L1", code: "L1", label: "L1", conductors: [{ color: "Red", to: [{ part: "PS", terminal: "OUT +" }, { part: "ACP", terminal: "BAT+" }] }, { color: "Black", to: [{ part: "PS", terminal: "OUT -" }, { part: "ACP", terminal: "BAT-" }] }] } as CableSpec;
    expect(problems(spec([panel, battery], [lead]))).toEqual([]);
  });
  it("shows them in the Specs section and says where they came from", () => {
    const s = spec([m62(), supply()]);
    const view = { spec: s, part: s.parts[0]!, edit: true } as unknown as EditorView;
    const html = specsSectionHtml(view);
    expect(html).toContain('value="12 or 24"');
    expect(html).toContain("Plot filled in the numbers it knows for Securitron M62");
  });
});

describe("one wiring edit", () => {
  it("sets values in one step, refuses a bad one, and follows a renamed terminal", () => {
    const s = spec([part({}), supply({ ratings: { outputs: [{ name: "Output", terminal: "OUT +", mA: 500 }] } })]);
    const next = applyWiringEdit(s, { op: "setRatings", part: "ML", values: { inputVolts: "12 VDC", drawMa: 500 } });
    expect(next.parts[0]).toMatchObject({ drawMa: 500, ratings: { inputVolts: "12", inputKind: "DC" } });
    expect(applyWiringEdit(next, { op: "setRatings", part: "ML", values: { drawMa: 500 } })).toBe(next);
    expect(() => applyWiringEdit(s, { op: "setRatings", part: "ML", values: { inputVolts: "lots" } })).toThrow(/Type 12, 12 or 24, or 10 to 30/);
    const named = applyWiringEdit(s, { op: "renameTerminal", part: "PS", terminal: "OUT +", label: "DC +" });
    expect(named.parts[1]!.ratings!.outputs![0]!.terminal).toBe("DC +");
    const gone = applyWiringEdit(spec(s.parts, []), { op: "deleteTerminal", part: "PS", terminal: "OUT +" });
    expect(gone.parts[1]!.ratings!.outputs![0]!.terminal).toBeUndefined();
  });
});

describe("the user's own AI", () => {
  const answer = {
    product: "Altronix AL175ULX", sheet: "AL175ULX, Rev. 031519",
    values: { class: { value: "powerSupply" }, inputVolts: { value: "115 VAC", page: "1" }, outputMa: { value: "1.75 A", page: "1" }, storageTb: { value: null }, colour: { value: "red" }, doors: { value: "many", page: "2" } },
    outputs: [{ name: "PTC output", count: 2, volts: "12 or 24", kind: "DC", mA: 2500, page: "1" }],
  };
  it("asks for the names Plot reads, and never for a guess", () => {
    const words = ratingsRequest(supply());
    expect(words).toContain("Altronix AL175ULX");
    expect(words).toContain('one of: "OUT +"');
    expect(words).toContain("Never guess");
    for (const key of ["inputVolts", "drawMa", "poeBudgetW", "storageTb", "doors", "zones"]) expect(words).toContain(`- ${key}`);
  });
  it("reads an answer with words, a fence and curly quotes round it, and says what it left out", () => {
    const text = `Here you go:\n\`\`\`json\n${JSON.stringify(answer, null, 2).replace('"product"', "\u201cproduct\u201d").replace(/\]\n\}$/, "],\n}")}\n\`\`\`\nLet me know!`;
    const read = readRatingsAnswer(supply(), text);
    expect(read.found.map((f) => [f.label, f.words, f.page])).toEqual([
      ["Type", "Power supply", undefined], ["Volts in", "115 V", "1"], ["Outputs", "PTC output x 2: 12 or 24 V DC, 2.5 A", "1"], ["Most from all outputs", "1750 mA", "1"],
    ]);
    expect(read.skipped).toEqual(['"colour" has no place in Plot.', 'Doors it controls: "many" is not a number Plot can use. Type a number, like 4.']);
    expect(read.other).toBeUndefined();
    const saved = applyRatings(supply(), read.patch);
    expect(saved.ratings).toMatchObject({ inputVolts: "115", inputKind: "AC", outputMa: 1750, sheet: "AL175ULX, Rev. 031519", pages: { inputVolts: "1", outputs: "1", outputMa: "1" } });
  });
  it("warns when the answer is for another model, and shows what it would change", () => {
    const read = readRatingsAnswer(part({ drawMa: 250 }), JSON.stringify({ product: "Securitron M32", values: { drawMa: 300 } }));
    expect(read.other).toBe("This answer is for Securitron M32, but the part is Acme ML-62.");
    expect(read.found).toEqual([{ key: "drawMa", label: "Most current it draws", words: "300 mA", was: "250 mA" }]);
  });
  it("refuses an answer it can't read", () => {
    expect(() => readRatingsAnswer(part({}), "I could not open the file.")).toThrow(/no answer here/);
    expect(() => readRatingsAnswer(part({}), '{"values": {"drawMa": ')).toThrow(/cut short/);
    expect(() => readRatingsAnswer(part({}), '{"values": {}}')).toThrow(/no values in it/);
  });
});

describe("part check", () => {
  it("names each value of a file Plot can't use, and takes a good one", () => {
    const bad = part({ ratings: { inputVolts: "loads", drawMa: 5, outputs: "two", colour: "red" } as never });
    const words = lintPart(bad).errors.join("\n");
    expect(words).toContain('Volts in: "loads" is not volts Plot can use');
    expect(words).toContain("ratings.drawMa goes on the part itself: drawMa");
    expect(words).toContain("ratings.outputs is a list");
    expect(words).toContain("Plot has no value named colour");
    const before = lintPart(part({})).errors;
    expect(lintPart(part({ ratings: { inputVolts: 12, inputKind: "", outputs: [], pages: { inputVolts: "2" } } as never })).errors).toEqual(before);
    expect(lintPart(supply()).errors.filter((e) => e.includes("ratings"))).toEqual([]);
  });
});

describe("the Specs section", () => {
  const view = (p: PartSpec, over: Partial<EditorView> = {}): EditorView => ({ code: "A1", spec: spec([p]), part: p, edit: true, confirmDelete: null, savingAs: false, libraryParts: [], note: null, wholeOpen: false, ...over });
  const keys = (html: string): string[] => [...html.matchAll(/data-te-spec="(\w+)"/g)].map((m) => m[1]!);
  it("asks each type for its own numbers, and always shows one the part has", () => {
    const shown = (cls: string, more = {}) => keys(specsSectionHtml(view(applyRatings(part({ terminals: [] }), { class: cls, ...more }))));
    expect(shown("networkSwitch")).toEqual(expect.arrayContaining(["ports", "poeBudgetW"]));
    expect(shown("nvr")).toEqual(expect.arrayContaining(["storageTb", "bays"]));
    expect(shown("amplifier")).toEqual(expect.arrayContaining(["zones", "outputW"]));
    expect(shown("accessPanel")).not.toContain("storageTb");
    expect(shown("accessPanel", { storageTb: 1 })).toContain("storageTb");
  });
  it("shows the answer's values before any is saved, and locks when the job is read-only", () => {
    const ai = { ...newSpecsAi(), text: '{"product":"M62","values":{"inputVolts":{"value":"12 <b>VDC","page":"3"},"drawMa":{"value":500}}}' };
    const html = specsSectionHtml(view(part({}), { specsAi: ai }));
    expect(html).toContain("Use this value");
    expect(html).toContain("500 mA");
    expect(html).not.toContain("<b>");
    expect((html.match(/<(input|select|button|textarea)\b[^>]*>/g) ?? []).filter((tag) => !/data-te-key=/.test(tag))).toEqual([]);
    const locked = specsSectionHtml(view(supply(), { edit: false, specsAi: ai }));
    expect(locked).not.toContain("data-te-ai-use");
    expect(locked).not.toContain("data-te-out-add");
    expect(locked.match(/<select[^>]*>/g)!.every((tag) => tag.includes("disabled"))).toBe(true);
  });
  it("says a power problem beside the specs of each part it is about, and no other", () => {
    const ps = applyRatings(supply(), { outputs: [{ name: "OUT", volts: "24", kind: "DC", mA: 1000 }] });
    const ml = applyRatings(part({}), { inputVolts: "12 VDC", drawMa: 500 });
    const dc = part({ id: "DC", label: "Door Contact", kind: "doorContact", terminals: [] });
    const whole = spec([ps, ml, dc], [wire("L4", "ML")]);
    const words = (p: PartSpec) => specsSectionHtml(view(p, { spec: whole }));
    expect(words(ml)).toContain("own power supply");
    expect(words(ps)).toContain("Wrong volts");
    expect(words(dc)).not.toContain("Wrong volts");
  });
});
