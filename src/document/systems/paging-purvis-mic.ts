import type { Device, Block } from "../device.ts";
import type { Typical } from "../typicals.ts";
import { isExisting, isWork } from "../device-status.ts";
import { typicalOfDevice, type SystemHost } from "./host.ts";
import { isPurvisHead } from "./paging-purvis-head.ts";

/**
 * Paging mics on a Purvis job (KAL-612 fixes 181, blind test set 11 job 03 gap 8). A Bogen Nyquist mic (NQ-ZPMS-G2, V41)
 * sends its page over the network to a Nyquist controller; a Purvis head end takes its pages at its own SCU, from
 * Purvis's own mic (V50, "Handheld Wall Mount/Clip Mount Microphone", one a station on Purvis's bills). On a job whose
 * only paging head end is Purvis's, the Nyquist mic has nothing to page through.
 */

type Host = Pick<SystemHost, "devices" | "typicals" | "stencil">;

/** Library V41, the Nyquist desk mic: the PH Block's default. */
const NYQUIST_MIC = "lib-av-v41";
/** Library V17, the Nyquist head end. */
const NYQUIST_HEAD = "lib-av-v17";

const libraryOf = (typical: Typical | null | undefined): string | undefined => typical?.library?.id ?? (typical?.id.startsWith("lib-") ? typical.id : undefined);

/** A paging mic whose own part is a Bogen Nyquist station (NQ-ZPMS-G2 and the like). */
export function isNyquistMicTypical(typical: Typical | null | undefined): boolean {
  if (libraryOf(typical) === NYQUIST_MIC) return true;
  return !!typical?.wiring?.parts.some((part) => !part.byOthers && part.role !== "remote" && /\bNQ-ZPMS\b|\bNQ-T1\d{3}\b/i.test(part.productId ?? ""));
}

/** The job's Purvis head ends, new work only, when no Nyquist head end (new or kept) stands beside them. */
export function purvisOnlyHeads(host: Host): Device[] {
  const heads = host.devices.filter((device) => isWork(device) && isPurvisHead(host, device));
  if (heads.length === 0) return [];
  const nyquist = host.devices.some((device) => (isWork(device) || isExisting(device)) && libraryOf(typicalOfDevice(host, device)) === NYQUIST_HEAD);
  return nyquist ? [] : heads;
}

/** "V50" for a new mic of a Block on the Nyquist desk mic, on a job whose paging head end is Purvis's alone; else null. */
export function purvisMicTwinCode(host: Host, block: Pick<Block, "defaultTypicalId">, model: string | undefined): string | null {
  if (model?.trim() || !block.defaultTypicalId) return null;
  const own = host.typicals.find((one) => one.id === block.defaultTypicalId);
  const library = own ? libraryOf(own) : block.defaultTypicalId;
  if (library !== NYQUIST_MIC) return null;
  return purvisOnlyHeads(host).length > 0 ? "V50" : null;
}

/** The Nyquist mics placed on a job whose paging head end is Purvis's alone, new work only. */
export function nyquistMicsOnPurvis(host: Host): Device[] {
  if (purvisOnlyHeads(host).length === 0) return [];
  return host.devices.filter((device) => isWork(device) && isNyquistMicTypical(typicalOfDevice(host, device)));
}

/** Purvis's own paging mic (V50): its part is Purvis's handheld mic, 315-0320xx-131-E. */
export function isPurvisMic(host: Pick<SystemHost, "typicals" | "stencil">, device: Device): boolean {
  return !!typicalOfDevice(host, device)?.wiring?.parts.some((part) => !part.byOthers && /^Purvis 315-0320\d\d-131/i.test(part.productId ?? ""));
}
