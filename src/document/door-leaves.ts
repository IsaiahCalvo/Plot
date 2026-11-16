import { deviceField, type Device } from "./device.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import type { Typical } from "./typicals.ts";

/**
 * How many leaves a door Device has: 2 when its Leaves field says so (a pair on a single-door Typical, Whippany
 * Actuation, ClickUp job 95 gap 2), or when its Typical draws a pair (the wiring's opening "pair", as A15, A32, B7
 * and B8 do: Davion's double doors, Meadowbrook ES hub job 167 gap 4, Linden PAL hub job 97, Guardian Moonachie hub
 * job 137 gap 3); else 1. A Typical row marked one per leaf buys this many times its count.
 */
export function deviceLeaves(device: Pick<Device, "fields">, typical: Typical | undefined): number {
  if (deviceField(device, "leaves") === "2") return 2;
  const context = typical ? (typicalWiring(typical)?.context as { opening?: string } | undefined) : undefined;
  return context?.opening === "pair" ? 2 : 1;
}
