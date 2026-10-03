import { RADIO_M8, RADIO_M9 } from "./typical-gen/presets/radio-ptp.ts";
import { systemTypical } from "./typicals-builtin-systems.ts";
import type { Typical } from "./typicals.ts";

/**
 * Point-to-point radios in the built-in library (kind "misc", family M), so a
 * Device can draw its beam on the Coverage Layer (docs/ui/build-v4/TOOLS-2.md)
 * and print its detail. M8 names no radio: it draws Plot's starting beam
 * (10°, 1,000 ft) until he types the maker's. M9 is Ubiquiti's airFiber 60
 * LR, with its figures from Ubiquiti's tech specs (radio-range.ts). Both are
 * drawn from their generator presets (presets/radio-ptp.ts): the radio on a
 * roof mast, a grounded Ethernet surge protector, outdoor CAT6 (A7) to the
 * PoE adapter in the IDF.
 */

const MAKERS = ["Ubiquiti"];

const radio = (spec: typeof RADIO_M8, subtitle: string): Typical => systemTypical(spec, "misc", subtitle, MAKERS);

export const BUILTIN_M8 = radio(RADIO_M8, "Point-to-Point Radio");

export const BUILTIN_M9 = radio(RADIO_M9, "Point-to-Point Radio, Ubiquiti airFiber 60 LR");

export const BUILTIN_RADIOS: readonly Typical[] = [BUILTIN_M8, BUILTIN_M9];
