import { deviceTapWatts } from "../systems/paging-zones.ts";
import { floorLabel } from "../floor-label.ts";
import type { Device } from "../device.ts";
import type { Typical } from "../typicals.ts";
import { AMP, UTI1 } from "../typical-gen/presets/av-head-parts.ts";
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
 * - LENS: not here. The real LENS IP cabinet and its expansions go in one
 *   closet (lens-head.ts, ruling 2026-10-02).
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
/** The speaker's tap from its Typical, in watts; null when the Typical sets none. */
export function tapOf(typical: Typical | undefined): number | null {
  const taps = typical?.wiring?.parts.flatMap((p) => (p.tapWatts ? [p.tapWatts] : [])) ?? [];
  return taps.length ? taps.reduce((s, t) => s + t, 0) : null;
}

export type HeadEndInput = {
  readonly floor: number;
  /** Devices on a 25 V or 70 V speaker line (U1). */
  readonly speakers: readonly { readonly device: Device; readonly typical: Typical | undefined }[];
  /** Tags already on the plan (a real AMP-1-01): a stand-in amplifier takes the next free number, never one of these. */
  readonly taken?: ReadonlySet<string>;
};

export type HeadEndBox = { readonly equipment: Equipment; readonly tag: string; readonly deviceId?: string; readonly lands: readonly { deviceId: string; tag: string; at: string }[] };

export function headEnds(input: HeadEndInput, warnings: string[]): HeadEndBox[] {
  const out: HeadEndBox[] = [];
  const floor = floorLabel(input.floor);
  if (input.speakers.length > 0) {
    const taps = input.speakers.map((s) => ({ s, w: deviceTapWatts(s.device) ?? tapOf(s.typical) }));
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
    // A stand-in amplifier never shares a real AMP's tag (decisions audit 6): AMP-1-01 on the plan makes this AMP-1-02.
    const taken = new Set([...(input.taken ?? [])].map((t) => t.toUpperCase()));
    let n = 0;
    const nextTag = () => {
      let tag: string;
      do { n += 1; tag = `AMP-${floor}-${String(n).padStart(2, "0")}`; } while (taken.has(tag));
      taken.add(tag);
      return tag;
    };
    lands.forEach((l) => out.push({ equipment: PAGING_AMP, tag: nextTag(), lands: l }));
    if (guessed > 0) warnings.push(`${guessed === 1 ? "1 speaker has" : `${guessed} speakers have`} no tap in its Typical. Plot sized the paging amplifiers for ${DEFAULT_TAP_W} W each.`);
  }
  return out;
}
