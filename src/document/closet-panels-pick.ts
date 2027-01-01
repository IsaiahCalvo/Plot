import type { Device } from "./device.ts";
import { isOwnerFurnished } from "./device-status.ts";

/**
 * Whose patch panels a closet on the owner's network lands its new cable on, when nobody said (fix 112).
 *
 * Patch panels follow the cable (fixes 101): while you pull the CAT6, the Bill of Materials buys them, as on EDC's
 * Bellmawr set (set 1 job 02), where EDC furnished every Verkada camera and landed them on its own panels beside a
 * "PoE Switch (By Others)". But when the owner furnishes the devices too, the owner's IT has the panels: St. Joseph
 * High School's bid set (blind test set 7, job 04; general note 4, the owner procures most cameras with mounts and
 * licenses) terminates in each tech closet on an "existing patch panel by owner" (T405, p.33), and Yonkers' spec
 * (job 02, 1.01 b) has the contractor "punch down the devices to the patch panel / control panel designated". So a
 * closet on the owner's network whose new data drops serve mostly owner-furnished Devices lands them on the owner's
 * panels: no patch panel or cable manager bought there. `closet wall <job> <closet> --patch-panels contractor` buys them again;
 * `--patch-panels others` marks them the owner's in any closet on the owner's network.
 */

/** The hand pick, kept as a hand value so `override list` shows it: `job/closet/<closet id>/patchPanels`. */
export const panelsPickKey = (closetId: string): string => `job/closet/${closetId}/patchPanels`;

type OverrideHost = { readonly overrides?: Readonly<Record<string, unknown>> };

/** The closet's typed pick: "edc", "others", or none. */
export function closetPanelsPick(host: OverrideHost, closetId: string): "edc" | "others" | null {
  const saved = host.overrides?.[panelsPickKey(closetId)] as { readonly value?: unknown } | string | undefined;
  const value = typeof saved === "object" && saved !== null ? saved.value : saved;
  return value === "edc" || value === "others" ? value : null;
}

/** True when more than half the closet's new data drops serve owner-furnished Devices. */
export function ownerDropsMostly(drops: readonly Device[]): boolean {
  if (drops.length === 0) return false;
  return drops.filter(isOwnerFurnished).length * 2 > drops.length;
}
