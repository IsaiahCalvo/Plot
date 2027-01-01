import { describe, expect, it } from "vitest";
import { jobTypeWords, withJobWords } from "../src/document/typical-job-words.ts";
import type { Typical } from "../src/document/typicals.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

// Look pass 11 (Saddle River, Watchung): the job's head end is V2 and its speakers V1, yet the wall key
// said "(Type V17)" and the head end's detail "(Type V15)" and "(Type V11)", Typicals the job does not hold.
const typical = (family: string, number: number, library: string, more: Partial<Typical> = {}): Typical =>
  ({ id: `${family}${number}`, family, number, kind: "av", title: "Detail", notes: [], library: { id: library, version: 1 }, ...more }) as unknown as Typical;

describe("library words name a Typical as the job numbers it", () => {
  const head = typical("V", 2, "lib-av-v17", {
    notes: ["4. LENS lands on NQ-E7010 input 1 as an emergency all-call routine (Type V15).", "2. Amplifiers hang beside it (Type V3)."],
    operation: { ingress: "Each channel drives one zone (Type V11).", egress: "", fireAlarm: "" },
  });
  const host = { typicals: [typical("V", 1, "lib-av-v2"), head, typical("V", 3, "lib-av-v18")], devices: [] };

  it("moves a library number to the job's code, and drops a Typical the job does not hold", () => {
    expect(jobTypeWords(host, "10U Wall Cabinet with the Bogen Nyquist Paging Head End (Type V17)", "library codes")).toBe("10U Wall Cabinet with the Bogen Nyquist Paging Head End (Type V2)");
    expect(jobTypeWords(host, "Master Clock, 900 MHz Transmitter, 4 Relays (Type Z1)", "library codes")).toBe("Master Clock, 900 MHz Transmitter, 4 Relays");
    expect(jobTypeWords({ typicals: [] }, "Head End (Type V17), with amplifier", "library codes")).toBe("Head End, with amplifier");
  });

  it("keeps a code the job has in a job Typical's words, and drops one it has not", () => {
    const out = withJobWords(host, head);
    expect(out.notes).toEqual(["4. LENS lands on NQ-E7010 input 1 as an emergency all-call routine.", "2. Amplifiers hang beside it (Type V3)."]);
    expect(out.operation?.ingress).toBe("Each channel drives one zone.");
    // The same words give the same object, so the drawing's cache holds.
    expect(withJobWords(host, head)).toBe(out);
    // Words he typed on his own Typical print as typed.
    const own = { ...typical("X", 1, ""), library: undefined, notes: ["See the head end (Type V15)."] } as unknown as Typical;
    expect(withJobWords({ ...host, typicals: [...host.typicals, own] }, own)).toBe(own);
  });

  it("names the library's speaker by the job's code once the job holds it", () => {
    const withSpeaker = { ...host, typicals: [...host.typicals, typical("V", 4, "lib-av-v11")] };
    expect(withJobWords(withSpeaker, head).operation?.ingress).toBe("Each channel drives one zone (Type V4).");
  });
});

// Look pass 11 (Noor, Saint James, YMCA): outdoor camera details said "To Ditek Surge Protector in IT Room" on jobs that buy no Ditek.
describe("a camera's home run names no surge protector its wiring does not draw", () => {
  const camera = (parts: { id: string; productId?: string; label?: string }[]): Typical =>
    ({ id: "R1", family: "R", number: 1, kind: "camera", title: "Detail", notes: [], wiring: { parts, cables: [{ id: "A1", code: "A1", home: "To Ditek Surge Protector in IT Room", conductors: [] }, { id: "G1", code: "GND", home: "To Ground", conductors: [] }] } }) as unknown as Typical;
  const host = { typicals: [] as Typical[], devices: [] };

  it("reads To PoE Network Switch when no Ditek is drawn, and keeps the other cables", () => {
    const plain = camera([{ id: "CAM", productId: "Verkada CH52-E" }]);
    const out = withJobWords(host, plain);
    expect(out.wiring!.cables.map((cable) => cable.home)).toEqual(["To PoE Network Switch", "To Ground"]);
    expect(withJobWords(host, plain)).toBe(out);
  });

  it("keeps the words on a Typical that draws its Ditek", () => {
    const surged = camera([{ id: "CAM", productId: "Axis P3265-LVE" }, { id: "SP", label: "Surge Suppressor (See note 1)" }]);
    expect(withJobWords(host, surged)).toBe(surged);
  });
});

// Look pass 11, second round: other ways the library's words named what the job does not hold.
describe("older library words read as this job's", () => {
  const pole = typical("N", 5, "lib-camera-n16", { kind: "camera", notes: ["2. Fiber, or a longer run, gets the NetWay pole switch (N13)."] });
  const tie = typical("X", 6, "lib-lens-x6", { kind: "lens", notes: ["3. A LENS relay closes an NQ-E7010 input (Paging Type V15)."] });
  const radio = typical("M", 1, "lib-misc-m8", { kind: "misc", notes: ["4. This detail names no radio. Type the maker's radio, its mount and its PoE injector, and its beam and reach on the Device."] });

  it("drops a bare pole switch code and a Paging Type the job does not hold, and keeps one it does", () => {
    const host = { typicals: [pole, tie, radio], devices: [] };
    expect(withJobWords(host, pole).notes).toEqual(["2. Fiber, or a longer run, gets the NetWay pole switch."]);
    expect(withJobWords(host, tie).notes).toEqual(["3. A LENS relay closes an NQ-E7010 input."]);
    const withSwitch = { typicals: [pole, typical("N", 6, builtinTypicalsLibrary().typicals.find((one) => typicalCode(one) === "N13")!.id, { kind: "camera" }), typical("V", 4, "lib-av-v15")], devices: [] };
    expect(withJobWords(withSwitch, pole).notes).toEqual(["2. Fiber, or a longer run, gets the NetWay pole switch (Type N6)."]);
    expect(jobTypeWords(withSwitch, "closes an NQ-E7010 input (Paging Type V15).", "library codes")).toBe("closes an NQ-E7010 input (Paging Type V4).");
  });

  it("prints the radio note for the installer, not the words that told the designer what to type", () => {
    const out = withJobWords({ typicals: [radio], devices: [] }, radio).notes[0]!;
    expect(out).toBe("4. Radio, mount and PoE injector by the radio's maker. Aim and align each end by the maker's sheet.");
  });
});
