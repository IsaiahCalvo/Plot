import type { Typical } from "./typicals.ts";

/**
 * An IR illuminator's Typical (library Q25, the Axis T90D20 PoE IR-LED, or a copy): a camera-family detail whose own
 * device is an illuminator part, with no camera in it. It sits beside a camera and runs on its own PoE port, but it is
 * no camera: it draws no cone, counts in no camera total and the riser and System Diagram list it apart. The design
 * that asks for one adds "PoE IR-LED Illuminators" to its exterior cameras (blind test 11 job 04, DLMS 8589-M6 p.3).
 * KAL-612 fixes 173 item 2.
 */
export function isIlluminatorTypical(typical: Pick<Typical, "kind" | "wiring"> | null | undefined): boolean {
  if (!typical || typical.kind !== "camera") return false;
  const parts = typical.wiring?.parts ?? [];
  return parts.some((part) => part.kind === "illuminator") && !parts.some((part) => part.kind === "camera" || part.kind === "sensorUnit");
}

/**
 * A Device that is an IR illuminator: its Block draws the illuminator figure, or its Typical is an illuminator's. The
 * tester's IR Block sat in Category Cameras (blind test 11 job 04, commands.log), so the Category alone does not say.
 */
export function isIlluminatorDevice(block: { readonly figure: string } | null | undefined, typical: Pick<Typical, "kind" | "wiring"> | null | undefined): boolean {
  return block?.figure === "illuminator" || isIlluminatorTypical(typical);
}
