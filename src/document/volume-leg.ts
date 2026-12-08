import type { PartSpec } from "./typical-gen/types.ts";
import type { CableSpec as WiringCable } from "./typical-gen/types.ts";
import type { Typical } from "./typicals.ts";

/**
 * A network volume controller's lead from its own speaker, inside one Device's Typical (V42: the AXIS C8310 under its
 * C1710). Axis's C8310 datasheet (02741-001): "Power is supplied from the device that the AXIS C8310 is connected to",
 * on a "4-pin 2.5 mm terminal block (connected to a network audio device)"; it is "Recessed-mounted in single gangbox".
 * Worcester wires "an output on the display speaker to an input on the volume controller", the controller "at light
 * switch height directly below the display speaker" (blind test set 11 job 02, Addendum 3 Q21; bid page 66). So the
 * lead runs a few feet down the wall: no home run, no closet, no riser. Round 2 bug B1 measured all 205 to the closet
 * (22,550 ft, 23 boxes) and drew "(31)U2" into each closet.
 */
const own = (part: PartSpec | undefined): part is PartSpec => !!part && part.role !== "remote" && !part.byOthers;

/** The parts a Typical's cable lands on: its conductors' ends and, for an AV preset, its lines' start and drops. */
export function cableEndParts(typical: Typical | null | undefined, cable: WiringCable): Set<string> {
  const ids = new Set(cable.conductors.flatMap((one) => one.to.map((ref) => ref.part)));
  if (cable.from) ids.add(cable.from);
  for (const line of (typical?.wiring?.avLines ?? []).filter((one) => one.cable === cable.id)) {
    if (line.from) ids.add(line.from.part);
    for (const drop of line.drops) ids.add(drop.part);
  }
  return ids;
}

/** The volume controller's lead: no home, both ends on the Device's own parts, one a speaker and one a volume controller. */
export function isVolumeLeg(typical: Typical | null | undefined, cable: WiringCable): boolean {
  if ((cable.home ?? "").trim() || cable.inBox || cable.inRack) return false;
  const parts = typical?.wiring?.parts ?? [];
  const ends = [...cableEndParts(typical, cable)].map((id) => parts.find((part) => part.id === id));
  if (ends.length < 2 || !ends.every(own)) return false;
  return ends.some((part) => part!.kind === "speaker") && ends.some((part) => part!.kind === "attenuator");
}

/** The leg's length on the wall: the drop between the two parts' mount heights, plus a foot of slack at each box. */
export function volumeLegFeet(typical: Typical | null | undefined, cable: WiringCable): number {
  const parts = typical?.wiring?.parts ?? [];
  const heights = [...cableEndParts(typical, cable)].map((id) => parts.find((part) => part.id === id)?.mount).filter((mount) => mount?.ref === "floor").map((mount) => mount!.heightIn);
  const drop = heights.length >= 2 ? (Math.max(...heights) - Math.min(...heights)) / 12 : 4;
  return Math.max(1, Math.ceil(drop + 2));
}

/** The leg's far end, the volume controller, by its label ("Volume Controller"). */
export function volumeLegEnd(typical: Typical | null | undefined, cable: WiringCable): string {
  const parts = typical?.wiring?.parts ?? [];
  const control = [...cableEndParts(typical, cable)].map((id) => parts.find((part) => part.id === id)).find((part) => part?.kind === "attenuator");
  return control?.label ?? "Volume Controller";
}
