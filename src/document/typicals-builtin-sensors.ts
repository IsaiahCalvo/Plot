import { cableTypeIdFor } from "./cable-types.ts";
import { SENSOR_AIR_M14, SENSOR_VAPE_M5 } from "./typical-gen/presets/sensor-vape.ts";
import { emptyOperation, type Typical } from "./typicals.ts";

/**
 * EDC's ceiling sensors in the built-in library (kind "misc", family M): M5,
 * a Verkada SV23 vape and air quality sensor on one CAT6 (A1) PoE home run,
 * grid and hard lid. Drawn from its generator preset, so it prints on the
 * detail sheet and its bubble shows its code. Sources:
 * docs/ui/build-v3/typical-gen/wireless-lock-vape.md.
 */

export const BUILTIN_M5: Typical = {
  id: "lib-misc-m5",
  kind: "misc",
  family: "M",
  number: 5,
  title: "Detail",
  subtitle: "Vape and Air Quality Sensor, Ceiling (Grid and Hard Lid)",
  drawing: { kind: "generated", generator: "typical-gen", spec: null },
  parts: [
    { key: 1, description: "Air Quality and Vape Sensor with Mount Plate", maker: "Verkada", partNumber: "SV23-HW", byOthers: false },
    { key: 2, description: "M4 x 50 mm Machine Screws, Wing Nuts and Washers (Qty 3, in the box)", maker: "Verkada", partNumber: "", byOthers: false },
  ],
  operation: emptyOperation(),
  notes: SENSOR_VAPE_M5.notes?.paragraphs ?? [],
  defaultCable: { kind: "list", items: [{ cableTypeId: cableTypeIdFor("A1"), count: 1 }] },
  cableLabelRule: "VS-yy-zz",
  pinned: false,
  library: { id: "lib-misc-m5", version: 1 },
  wiring: SENSOR_VAPE_M5,
};

/** M14: a Verkada SV21 air quality sensor (no vape) for a closet or server room, as M5 draws the SV23 (Daybright, hub job 50). */
export const BUILTIN_M14: Typical = {
  ...BUILTIN_M5,
  id: "lib-misc-m14",
  number: 14,
  subtitle: "Air Quality Sensor, Ceiling (Grid and Hard Lid)",
  parts: [
    { key: 1, description: "Air Quality Sensor with Mount Plate", maker: "Verkada", partNumber: "SV21-HW", byOthers: false },
    { key: 2, description: "M4 x 50 mm Machine Screws, Wing Nuts and Washers (Qty 3, in the box)", maker: "Verkada", partNumber: "", byOthers: false },
  ],
  notes: SENSOR_AIR_M14.notes?.paragraphs ?? [],
  library: { id: "lib-misc-m14", version: 1 },
  wiring: SENSOR_AIR_M14,
};

export const BUILTIN_SENSORS: readonly Typical[] = [BUILTIN_M5, BUILTIN_M14];
