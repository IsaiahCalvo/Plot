import { deviceField, type Device } from "../device.ts";
import { isExisting, isWork } from "../device-status.ts";
import { systemHead } from "../closet-homes.ts";
import { typicalOfDevice, type SystemHost } from "./host.ts";
import { ampProduct, isAmplifier } from "./paging-zones.ts";

/**
 * An add-on to the owner's existing Nyquist system (blind test set 3, job 04, Hawthorne Christian Academy): EDC adds
 * amplifiers, speakers and a phone to the campus C4000 it already put in, and buys no new system controller. The
 * proposal (Rev 2.0, Feb 7 2025, p.3) sells "NQ-C4000CCLX ... Concurrent Call License Expansion Pk. (Add 10 CCLs)"
 * (LENSNQ4CCLX) instead, with the amplifiers, an NQ-T2000 phone, an NQ-P0100 pre-amp and a W29 Bluetooth adapter.
 *
 * Plot reads a job as one when it shows the owner's head end as an existing PA (`device status PA-1-01 existing`, a
 * Nyquist head end: the library's V17 or a Nyquist model), brings no new head end of its own, and adds new Nyquist
 * amplifiers (NQ-A models).
 */

type Host = Pick<SystemHost, "devices" | "stencil" | "typicals">;

const NYQUIST_WORDS = /nyquist|\bNQ-SYSCTRL\b|\bC4000\b/i;

/** A paging head end Device: the library's V17, or a PA by its Block or tag. */
function isPagingHead(host: Host, device: Device): boolean {
  const typical = typicalOfDevice(host as SystemHost, device);
  if (typical?.library?.id === "lib-av-v17") return true;
  return systemHead(host, device) === "pa";
}

/** The owner's Nyquist head end, already on site: an existing PA on V17 or with a Nyquist model. */
export function ownersNyquistHead(host: Host): Device | undefined {
  return host.devices.find((device) => {
    if (!isExisting(device) || !isPagingHead(host, device)) return false;
    const words = `${deviceField(device, "model")} ${device.description}`;
    if (NYQUIST_WORDS.test(words)) return true;
    // A model typed that names another head end ("Bogen Multicom 2000") is not Nyquist, whatever Block drew it: Fox Lane's
    // existing analog head end on V17 bought a C4000 call license and counted a controller set-up (blind test 8 job 01).
    if (namesOtherHead(deviceField(device, "model"))) return false;
    const typical = typicalOfDevice(host as SystemHost, device);
    return typical?.library?.id === "lib-av-v17";
  });
}

/** A typed model that names a head end or amplifier of another maker than Nyquist ("Bogen M300", "Multicom 2000"). */
export const namesOtherHead = (model: string): boolean => !NYQUIST_WORDS.test(model) && !/\bNQ-/i.test(model) && (/\d/.test(model) || /\b(multicom|quantum|rauland|telecenter|dukane|valcom)\b/i.test(model));

/** The new Nyquist amplifiers (NQ-A models) a job adds. */
export function newNyquistAmps(host: Host): Device[] {
  return host.devices.filter((device) => isWork(device) && isAmplifier(host, device) && /^NQ-A\d/i.test(ampProduct(device, host as never)?.model ?? ""));
}

/** True on an add-on to the owner's existing Nyquist system (see above). */
export function nyquistAddOn(host: Host): boolean {
  if (!ownersNyquistHead(host)) return false;
  if (host.devices.some((device) => isWork(device) && isPagingHead(host, device))) return false;
  return newNyquistAmps(host).length > 0;
}
