import { deviceField, type Device } from "../device.ts";
import type { SystemHost } from "./host.ts";
import { ownersHeadEndLines } from "./paging-zones.ts";

/**
 * The owner's analog head end, kept: an existing PA (or an existing amplifier of no model Plot knows) that runs one line
 * to each zone it lists (ownersHeadEndLines), and whose words name no Nyquist. Fox Lane HS keeps its Bogen Multicom 2000
 * and extends it to 48 room zones and more, every room labeled on the 66 blocks by the rack (blind test 8 job 01, spec
 * 27 51 16.10 3.02 G, E5.01 to E5.03). Its details and Amplifier Schedule printed a new Nyquist amplifier, its NQ-E7010
 * input and a wall cabinet UPS that the job does not have. An existing head end typed "Bogen Nyquist (existing)" (NWR7)
 * is the owner's Nyquist system: it keeps the Nyquist words.
 */
export function isAnalogOwnersHead(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  return ownersHeadEndLines(host, device) && !/nyquist|\bNQ-/i.test(deviceField(device, "model"));
}
