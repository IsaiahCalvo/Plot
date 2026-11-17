import { ownNumber, type Device } from "../device.ts";
import { tagBuildingOf } from "../tag-buildings.ts";
import { findTypical, type Typical } from "../typicals.ts";

/**
 * A cable whose tag starts with another Device's letters: a LENS cabinet's PA tie-in runs PA-yy-zz (X8, X12) beside a
 * Nyquist head end tagged PA-1-01. Its port number is only known once it lands, so the tag fell back to the LENS's own
 * number and read PA-01-01, the head end's own alert cable's tag (Amity, blind test round 3 gap 2). A tag names one
 * cable, so the tie-in numbers after the Devices that own those letters on its floor and Building: PA-01-02.
 * With no Device of those letters there (the tie-in goes to a head end by others), it keeps its own number.
 * Made by Claude 2026-11-17; Isaiah may overrule.
 */

type Host = {
  readonly devices: readonly Device[];
  readonly typicals: readonly Typical[];
  readonly sections?: Parameters<typeof tagBuildingOf>[1];
};

/** "PA" of PA-1-01: the letters a tag starts with, upper case. */
export const tagHead = (name: string): string => (/^([A-Za-z][A-Za-z0-9]*)-/.exec(name.trim())?.[1] ?? "").toUpperCase();

const ruleHead = (host: Host, device: Device): string => {
  const typical = device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
  return (typical?.cableLabelRule.trim().split("-")[0] ?? "").toUpperCase();
};

const placeOf = (host: Host, device: Device): string => `${tagBuildingOf(device, host.sections).replace(/\s+/g, " ").toUpperCase()}|${device.buildingFloor}`;

/** The number a borrowed-head cable takes, or null when its letters are its own or nobody else on its floor has them. */
export function borrowedHeadNumber(host: Host, device: Device, head: string): number | null {
  const letters = head.toUpperCase();
  if (!letters || tagHead(device.name) === letters) return null;
  const place = placeOf(host, device);
  const here = host.devices.filter((one) => one.id !== device.id && placeOf(host, one) === place);
  const owners = here.filter((one) => tagHead(one.name) === letters);
  if (owners.length === 0) return null;
  const top = Math.max(...owners.map((one) => ownNumber(one)));
  const borrowers = [device, ...here.filter((one) => tagHead(one.name) !== letters && ruleHead(host, one) === letters)];
  borrowers.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }) || a.id.localeCompare(b.id));
  return top + borrowers.indexOf(device) + 1;
}
