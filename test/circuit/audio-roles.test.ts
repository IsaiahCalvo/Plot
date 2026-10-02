import { describe, expect, it } from "vitest";
import { checkCircuit } from "../../src/document/circuit/index.ts";
import { DOOR_VERKADA_MAGLOCK } from "../../src/document/typical-gen/presets/door-verkada-maglock.ts";
import type { Jumper, PartSpec, TerminalRole, TypicalSpec } from "../../src/document/typical-gen/types.ts";
import { lintPart } from "../../src/agent/lint.ts";

/**
 * Audio direction (audioOut / audioIn), from the Algo 8301 proof run: a paging
 * interface's line out into the amplifier's TEL BAL input, its 70 V output to
 * a speaker's tap. Mistakes an installer could make: the line out landed on
 * MUSIC MUTE, two outputs tied together, two inputs tied with no source.
 */

const part = (id: string, kind: PartSpec["kind"], label: string, terminals: [string, TerminalRole][]): PartSpec => ({
  id, kind, label, productId: `Maker ${id}`, size: { w: 4, h: 4, d: 2 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "exit",
  terminals: terminals.map(([name, role]) => ({ name, role })),
});

const PI = part("PI", "pagingInterface", "Paging Interface", [["LINE OUT", "audioOut"]]);
const AMP = part("AMP", "amplifier", "Amplifier", [["TEL BAL", "audioIn"], ["70V OUT", "audioOut"], ["MUSIC MUTE", "signal"]]);
const SP = part("SP", "speaker", "Speaker", [["TAP", "audioIn"]]);

const j = (a: string, b: string): Jumper => {
  const [pa, ta] = a.split(".") as [string, string];
  const [pb, tb] = b.split(".") as [string, string];
  return { a: { part: pa, terminal: ta }, b: { part: pb, terminal: tb } };
};
const spec = (...jumpers: Jumper[]): TypicalSpec => ({ ...DOOR_VERKADA_MAGLOCK, parts: [...DOOR_VERKADA_MAGLOCK.parts, PI, AMP, SP], jumpers: [...(DOOR_VERKADA_MAGLOCK.jumpers ?? []), ...jumpers] });
const audio = (s: TypicalSpec) => checkCircuit(s).problems.filter((p) => p.kind === "audio").map((p) => p.text);

describe("audio direction", () => {
  it("lints: audioOut and audioIn are roles Plot knows", () => {
    expect(lintPart(AMP).errors).toEqual([]);
  });

  it("passes output into input down the line", () => {
    expect(audio(spec(j("PI.LINE OUT", "AMP.TEL BAL"), j("AMP.70V OUT", "SP.TAP")))).toEqual([]);
  });

  it("catches the line out landed on the mute input (audio and mute swapped)", () => {
    expect(audio(spec(j("PI.LINE OUT", "AMP.MUSIC MUTE")))).toEqual([
      "Audio wiring: the paging interface's LINE OUT runs to the amplifier's MUSIC MUTE, which is not an audio input. Land the audio on an input.",
    ]);
  });

  it("catches output into output", () => {
    expect(audio(spec(j("PI.LINE OUT", "AMP.70V OUT")))).toEqual([
      "Audio wiring: the paging interface's LINE OUT runs into the amplifier's 70V OUT. Two outputs drive each other. Land an output on an input.",
    ]);
  });

  it("catches input into input with nothing feeding them", () => {
    expect(audio(spec(j("AMP.TEL BAL", "SP.TAP")))).toEqual([
      "Audio wiring: the amplifier's TEL BAL and the speaker's TAP are joined with no output feeding them. Land an audio output on them.",
    ]);
  });
});
