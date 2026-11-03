import { SOLAR_CR63_Q9, SOLAR_M10 } from "./typical-gen/presets/solar-pole.ts";
import { systemTypical } from "./typicals-builtin-systems.ts";
import type { Typical } from "./typicals.ts";

/**
 * Off-grid camera poles (Camden gap 1, Cape May gap 4), drawn from their
 * presets (presets/solar-pole.ts) as pole elevations: M10, the Gridless
 * Sentry 2 solar and LTE unit the SOL Block defaults to, and Q9, Verkada's
 * CR63-E remote camera on its own 12 ft pole, panel, battery and pole tap.
 */
export const BUILTIN_M10 = systemTypical(SOLAR_M10, "misc", "Solar Camera Pole, Gridless Sentry 2", ["Gridless"]);

export const BUILTIN_Q9 = systemTypical(SOLAR_CR63_Q9, "camera", "Verkada CR63-E Remote Camera – Solar Pole", ["Verkada"]);

export const BUILTIN_SOLAR: readonly Typical[] = [BUILTIN_M10, BUILTIN_Q9];
