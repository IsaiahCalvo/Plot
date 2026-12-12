import type { Device } from "./device.ts";

/**
 * A door that reaches its panel over a wireless reader link (Mt Holly, KAL-699 gap 6): EDC's design puts the
 * Folwell Equipment Garage's three doors on Sure-Fi, a Remote Interface at the door and a Controller Interface
 * beside the panel. Sure-Fi's Access Pro kit (SFK-DS011-ACCESS-PRO) carries the reader's OSDP or Wiegand and the
 * door's inputs and lock relay over 900 MHz, so the panel sees the door as if it were wired. The door's cables
 * stop at the Remote Interface, a few feet away; nothing runs between the buildings, and each door buys one kit.
 * Set on the door's Device as its Wireless Link field (`device set CR-1-01 --link sure-fi`); blank is wired.
 */

export const LINK_VALUES = ["Sure-Fi"] as const;
export type WirelessLink = (typeof LINK_VALUES)[number];

/** What he typed as a wireless link, whatever the case; blank or anything else is wired. */
export function linkValue(text: string): WirelessLink | "" {
  return /^\s*sure[\s-]*fi\b/i.test(text) ? "Sure-Fi" : "";
}

export function linkProblem(text: string): string | null {
  return !text.trim() || linkValue(text) ? null : "Wireless Link is Sure-Fi (a Sure-Fi Access Pro kit between the door and its panel) or blank (wired).";
}

/** The door's link, or blank. Set on a door's own Device. */
export function wirelessLinkOf(device: Partial<Pick<Device, "fields">>): WirelessLink | "" {
  return linkValue(device.fields?.link ?? "");
}

/** The kit a linked door buys: one Remote Interface and one Controller Interface (Sure-Fi listing, read 2026-11-17). */
export const SURE_FI_KIT = {
  maker: "Sure-Fi",
  part: "SFK-DS011-ACCESS-PRO",
  description: "Access Pro Wireless Reader Link Kit, OSDP: Remote Interface at the door, Controller Interface beside the panel",
} as const;

/** Where a linked door's cables end, as the Cable Schedule's To says it. */
export const REMOTE_INTERFACE_TO = "Sure-Fi Remote Interface at the door";

/** What the riser and the System Diagram say of a door on the link. */
export function linkWordsOf(link: WirelessLink): string {
  return `${link} wireless link`;
}
