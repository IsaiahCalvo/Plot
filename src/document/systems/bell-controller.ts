import { deviceField, type Device } from "../device.ts";
import type { CableType } from "../cable-types.ts";
import { parseCableText, withCableChoice, withTypicalChoice } from "../device-links.ts";

/**
 * EDC's bell controller: Amity's paging quote (2025-05-27) sells LENSBELLWM, "ASAPLING Wall Mount Bell Controller"
 * ("Sapling bell controller" in its scope), and EDC's answer lists it with the head end as "Wall Mount Bell
 * Controller, Quantity 1 - LENSBELL WM" (blind test 04, PAGING Bethany p3), with no detail page. The sale names
 * Sapling but no model (docs/reference/products/lens.md), so it is not the SMA 3000 900 MHz master clock of Type Z1:
 * an MC typed LENSBELLWM takes no Typical, prints no clock detail, and lists by EDC's number. Amity printed Z01, the
 * Sapling master clock detail, and "MC-1-01, Sapling SMA-3S0-1004-1" on its wall layout (blind test 04 round 5 gap 1).
 * Made by Claude 2026-11-17; Isaiah may overrule.
 */
export const BELL_CONTROLLER_PART = "LENSBELLWM";
export const BELL_CONTROLLER_WORDS = "Wall Mount Bell Controller";
const MC_BLOCK = "block-mc";

const squash = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** A model typed as EDC's bell controller ("LENSBELLWM", "LENSBELL WM"). */
export const isBellControllerModel = (model: string): boolean => squash(model) === BELL_CONTROLLER_PART;

/** An MC Device typed as EDC's bell controller. */
export const isBellController = (device: Device): boolean => device.blockId === MC_BLOCK && isBellControllerModel(deviceField(device, "model"));

/**
 * The Devices after his Model edit on `deviceId`: an MC just typed LENSBELLWM that still follows its Block's master
 * clock Typical leaves it, and takes one CAT6 (A1) to a switch port, as Sapling's networked masters do (Type Z1 note
 * 1). A Typical he picked by hand stays.
 */
export function withBellControllerLinks(host: { readonly cableTypes: readonly CableType[] }, devices: readonly Device[], deviceId: string): Device[] {
  const device = devices.find((one) => one.id === deviceId);
  if (!device || !isBellController(device) || device.typical?.override === true || device.typical?.kind !== "ref") return [...devices];
  let cable: ReturnType<typeof parseCableText> | null = null;
  try {
    cable = parseCableText("A1", host.cableTypes);
  } catch {
    cable = null;
  }
  const none = withTypicalChoice(device, { kind: "blank" });
  const next = cable && device.cable?.override !== true ? withCableChoice(none, cable) : none;
  return devices.map((one) => (one.id === deviceId ? next : one));
}
