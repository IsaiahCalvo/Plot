import { describe, expect, it } from "vitest";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";
import { EDC_R24 } from "../src/document/typical-gen/presets/camera-mounts.ts";
import { READER_ELEVATOR } from "../src/document/typical-gen/presets/reader-elevator.ts";
import { DOOR_VERKADA_TD53_OPERATOR } from "../src/document/typical-gen/presets/door-verkada-td53-operator.ts";

/** Passes the circuit checker and draws. */
function checksAndDraws(spec: TypicalSpec) {
  expect(checkCircuit(spec).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
  expect(generateTypical(spec).drawing).toBeTruthy();
}

type LibTypical = { family: string; number: number; title: string; parts: { key: number; description: string; maker: string; partNumber: string; byOthers: boolean }[] };
const lib = () => (builtinTypicalsLibrary() as unknown as { typicals: LibTypical[] }).typicals;
const byCode = (code: string) => lib().find((t) => `${t.family}${t.number}` === code);

/** KAL-622 item 2: pendant caps (Rocket arena, hub job 146 gap 7; Marine Park, hub job 166 gap 4). */
describe("KAL-622: pendant caps", () => {
  it.each(["R1", "R5"])("%s buys Verkada's ACC-MNT-HPEND-1 pendant cap", (code) => {
    expect(byCode(code)!.parts.map((p) => p.partNumber)).toContain("ACC-MNT-HPEND-1");
  });
  it("ships N39, the CD63-E on the ACC-MNT-8 cap", () => {
    expect(byCode("N39")!.parts.map((p) => p.partNumber)).toEqual(expect.arrayContaining(["ACC-MNT-8", "ACC-MNT-ARM-1"]));
  });
});

/** KAL-622 item 3: the CY53-E flat to an exterior wall, no mount box (Manasquan DPW, hub job 77 gap 1). */
describe("KAL-622: CY53-E flat to an exterior wall", () => {
  it("ships R24 with the camera and the outlet's junction box only", () => {
    const r24 = byCode("R24")!;
    expect(r24.parts.map((p) => p.partNumber.trim() || p.description)).toEqual(["CY53-E", "Junction Box (See Note 2)"]);
  });
  it("passes the circuit checker and draws", () => checksAndDraws(EDC_R24));
});

/** KAL-622 item 5: elevator call-button relay (Alpine Learning, hub job 31 gap 9; Cape May, hub job 04 gap 9). */
describe("KAL-622: elevator call-button relay", () => {
  it("ships A34: the reader plus E1 from the door relay to the elevator's call leads", () => {
    const a34 = byCode("A34")!;
    expect(a34.parts.map((p) => p.partNumber || p.description)).toEqual(["AD34", "Junction Box"]);
    const e1 = READER_ELEVATOR.cables.find((c) => c.code === "E1")!;
    expect(e1.homeTerminals).toEqual({ Red: "NO", Black: "COM" });
    checksAndDraws(READER_ELEVATOR);
  });
});

/** KAL-622 item 4: the existing automatic operator opens on a grant (Daybright, hub job 143 gap 1). */
describe("KAL-622: automatic door operator", () => {
  it("ships A35: A17 plus the operator on the lock supply's second output", () => {
    expect(byCode("A35")!.parts.map((p) => p.description)).toContain("Automatic Door Operator, existing");
    const e1 = DOOR_VERKADA_TD53_OPERATOR.cables.find((c) => c.label === "OP-D-xx-yy")!;
    expect(e1.conductors.flatMap((c) => c.to.map((t) => `${c.color}:${t.part}.${t.terminal}`))).toEqual(["Red:OP.Open", "Black:OP.Open Com"]);
    checksAndDraws(DOOR_VERKADA_TD53_OPERATOR);
  });
});
