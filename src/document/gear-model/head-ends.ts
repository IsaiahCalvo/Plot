import type { Device } from "../device.ts";
import type { Typical } from "../typicals.ts";
import { AMP, UTI1 } from "../typical-gen/presets/av-head-parts.ts";
import { LENS_CABINET } from "../panel-layout/catalog.ts";
import type { Equipment } from "../wall-fields/catalog.ts";

/**
 * Paging and LENS head ends as real gear on the closet wall, not reserved
 * rack space. They are the parts Type V10 already draws, with the sizes
 * Bogen prints (av-head-parts.ts), so the wall field, the V10 typical and the
 * enclosure schedule name the same boxes.
 *
 * - Paging: one Bogen UTI1 telephone interface per closet that has 25 V or
 *   70 V speakers (U1), and Bogen TPU60B amplifiers for their taps. Plot loads
 *   an amplifier to 80% of its 60 W, its own rule, and takes each speaker's
 *   tap from its Typical (1 W when the Typical sets none).
 * - LENS: one LENS controller enclosure per closet with LENS devices, unless
 *   an ACP whose Model is LENS is already there. Its size is to be confirmed
 *   until EDC sends a photo of a real cabinet.
 */

export const AMP_WATTS = 60;
export const AMP_LOAD = 0.8;
export const DEFAULT_TAP_W = 1;

const fromPart = (id: string, part: typeof AMP, description: string, partNumber: string, kind: Equipment["kind"], amps: number): Equipment => ({
  id, kind, label: part.label, maker: "Bogen", description, partNumber, size: { h: part.size.h, w: part.size.w, d: part.size.d ?? 0 }, amps,
});

/** Bogen spec sheets: UTI1 120 VAC 0.5 A, TPU60B 120 VAC 1.5 A (docs/reference/products/closet-gear-sources.md section 9). */
export const PAGING_INTERFACE = fromPart("UTI1", UTI1, "Universal Telephone Interface", "UTI1", "pagingHead", 0.5);
export const PAGING_AMP = fromPart("TPU60B", AMP, "60 W Telephone Paging Amplifier", "TPU60B", "pagingHead", 1.5);
export const LENS_HEAD: Equipment = {
  id: "LENS", kind: "lensHead", label: "LENS", maker: "EDC", description: "LENS Controller Enclosure (size to be confirmed)", partNumber: "LENS",
  size: { h: LENS_CABINET.h, w: LENS_CABINET.w, d: LENS_CABINET.d ?? 6 }, power: "To be confirmed", drops: 1,
};

/** The speaker's tap from its Typical, in watts; null when the Typical sets none. */
export function tapOf(typical: Typical | undefined): number | null {
  const taps = typical?.wiring?.parts.flatMap((p) => (p.tapWatts ? [p.tapWatts] : [])) ?? [];
  return taps.length ? taps.reduce((s, t) => s + t, 0) : null;
}

export type HeadEndInput = {
  readonly floor: number;
  /** Devices on a 25 V or 70 V speaker line (U1). */
  readonly speakers: readonly { readonly device: Device; readonly typical: Typical | undefined }[];
  /** LENS buttons, strobes and signs homed here. */
  readonly lens: readonly Device[];
  /** True when an ACP with Model LENS is already in the closet. */
  readonly lensPanel: boolean;
};

export type HeadEndBox = { readonly equipment: Equipment; readonly tag: string; readonly lands: readonly { deviceId: string; tag: string; at: string }[] };

export function headEnds(input: HeadEndInput, warnings: string[]): HeadEndBox[] {
  const out: HeadEndBox[] = [];
  const floor = String(input.floor);
  if (input.speakers.length > 0) {
    const taps = input.speakers.map((s) => ({ s, w: tapOf(s.typical) }));
    const guessed = taps.filter((t) => t.w === null).length;
    const load = taps.reduce((sum, t) => sum + (t.w ?? DEFAULT_TAP_W), 0);
    const amps = Math.max(1, Math.ceil(load / (AMP_WATTS * AMP_LOAD)));
    out.push({ equipment: PAGING_INTERFACE, tag: `UTI-${floor}-01`, lands: [] });
    // Speakers fill the amplifiers in tag order, each to 80% of 60 W.
    let amp = 0, used = 0;
    const lands: { deviceId: string; tag: string; at: string }[][] = Array.from({ length: amps }, () => []);
    for (const t of taps) {
      const w = t.w ?? DEFAULT_TAP_W;
      if (used + w > AMP_WATTS * AMP_LOAD && amp < amps - 1) { amp += 1; used = 0; }
      used += w;
      lands[amp]!.push({ deviceId: t.s.device.id, tag: t.s.device.name, at: `70 V (${w} W)` });
    }
    lands.forEach((l, k) => out.push({ equipment: PAGING_AMP, tag: `AMP-${floor}-${String(k + 1).padStart(2, "0")}`, lands: l }));
    if (guessed > 0) warnings.push(`${guessed === 1 ? "1 speaker has" : `${guessed} speakers have`} no tap in its Typical. Plot sized the paging amplifiers for ${DEFAULT_TAP_W} W each.`);
  }
  if (input.lens.length > 0 && !input.lensPanel) {
    out.push({ equipment: LENS_HEAD, tag: `LENS-${floor}-01`, lands: input.lens.map((d) => ({ deviceId: d.id, tag: d.name, at: "Input" })) });
  }
  return out;
}
