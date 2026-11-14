import type { Device } from "./device.ts";

/**
 * An analog phone link: a cable that lands on the closet's 66 block or voice panel, not a switch port (Mt Vernon
 * gap 7: three phone links, to the FACP and the elevator controller, took switch ports and counted as data).
 * Read from the Device's own words; a VoIP or SIP phone is a network Device and still takes a port.
 */
const VOICE = /\b66[- ]?block\b|\bRJ-?11\b|\banalog (?:phone|telephone|line|voice)\b|\bPOTS\b|\bvoice (?:link|line|jack|outlet)\b/i;
const NETWORK = /\b(?:VoIP|SIP|IP phone|PoE)\b/i;

export function isVoiceLink(device: Pick<Device, "description" | "name">): boolean {
  const words = `${device.description ?? ""}`;
  return VOICE.test(words) && !NETWORK.test(words);
}
