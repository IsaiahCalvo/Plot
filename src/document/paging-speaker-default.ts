import { deviceField, withDeviceField, type Device, type Stencil } from "./device.ts";
import type { Typical } from "./typicals.ts";
import { deviceTypical } from "./view-cone-resolve.ts";

/**
 * EDC's ceiling speaker: a new SPK Device on the library's speaker detail (V11) with no Model takes LENSSPKR2, EDC's
 * number for the Bogen S86T725PG8WVR. EDC sells it on every paging job we hold: all 24 rows of NWR7's Elements list
 * (SO 118541, 2025-11-06) and Amity's paging quote (2025-05-27, "Indoor Ceiling Speaker w/ Vol Control"), see
 * docs/reference/products/lens.md. With no Model the Bill of Materials bought the library's S86T725PG8WBR, a part EDC
 * does not sell (NWR7, blind test 05 round 4 gap 2). A Model he types wins, and a speaker dropped on another Typical
 * keeps none.
 */
export const EDC_SPEAKER_MODEL = "LENSSPKR2";

const SPEAKER_BLOCK = "block-spk";
const SPEAKER_TYPICAL = "lib-av-v11";

type Host = { readonly devices: readonly Device[]; readonly typicals: readonly Typical[]; readonly stencil: Stencil };

/** `after` with each Device new since `before` that is an SPK on V11 with no Model given EDC's speaker. */
export function withDroppedSpeakerModel<T extends Host>(before: Pick<Host, "devices">, after: T): T {
  const had = new Set(before.devices.map((device) => device.id));
  let changed = false;
  const devices = after.devices.map((device) => {
    if (had.has(device.id) || device.blockId !== SPEAKER_BLOCK || deviceField(device, "model").trim()) return device;
    if (deviceTypical(after as never, device)?.library?.id !== SPEAKER_TYPICAL) return device;
    changed = true;
    return withDeviceField(device, "model", EDC_SPEAKER_MODEL);
  });
  return changed ? { ...after, devices } : after;
}

/**
 * The library speaker a new SPK takes for its room, as EDC draws it (blind test 2 job 08, OWNCS Rev G):
 * - A lay-in grid ceiling (its Ceiling type reads grid, 2x2, lay-in, drop, ACT or acoustic) takes V20, Bogen's
 *   CSD2X2VRU 2x2 drop-in with volume control: OWNCS's 79 ceiling speakers, and EDC's LENS tool sells the same 2x2
 *   (LENSSPKR10, LENSSPKR11).
 * - A stair (its Location says stair) takes V22, the MB8TSLVR angled metal wall speaker: OWNCS's 6 stair speakers,
 *   the LENS tool's LENSSPKR8 "EDC Preferred Speaker".
 * A blank or hard ceiling keeps the Block's V11 and EDC's LENSSPKR2 (NWR7, Amity). Null keeps the Block's Typical.
 */
export function speakerRoomCode(block: { readonly id: string; readonly defaultTypicalId?: string }, typicals: readonly Typical[], location: string, ceiling: string): string | null {
  if (block.id !== SPEAKER_BLOCK) return null;
  const id = block.defaultTypicalId;
  const own = id === SPEAKER_TYPICAL || typicals.some((t) => t.id === id && t.library?.id === SPEAKER_TYPICAL);
  if (!own) return null;
  if (/\bstair/i.test(location)) return "V22";
  if (/\b(grid|2\s*x\s*2|2'\s*x\s*2'|lay-?in|drop|act|acoustic)\b/i.test(ceiling)) return "V20";
  return null;
}
