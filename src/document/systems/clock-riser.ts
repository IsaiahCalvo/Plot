import { floorLabel } from "../floor-label.ts";
import { tagList, type SystemHost } from "./host.ts";
import { closetSwitchWords } from "./closet-switch-name.ts";
import { clockDevices, isIpClock, isWireless } from "./clock-roles.ts";
import { poeWattsOf } from "./poe-check.ts";
import type { RiserBox, RiserLink, SystemRiser } from "./riser-seed.ts";

/**
 * The clock riser (docs/reference/clock-design.md 4b): the school's time
 * server and switch, the master clock with its 120 VAC outlet, the radio
 * link to the wireless clocks counted per floor, repeaters, IP clocks per
 * switch with their PoE watts, and 2-wire runs from the converter box.
 */
export function clockRiser(host: SystemHost): SystemRiser {
  const list = clockDevices(host);
  const masters = list.filter((x) => x.role === "mc").map((x) => x.device);
  // The closet switch by its own name, as G02 and the Patching Schedule print it (CLI-E2E-2).
  const sw = closetSwitchWords(host, masters, ", network switch");
  const boxes: RiserBox[] = [
    { id: "ntp", col: 0, text: "Internet or district NTP server (by others)" },
    { id: "sw", col: 0, text: sw ?? "MDF network switch (by others)" },
    { id: "ups", col: 0, text: "120 VAC outlet on the UPS (electrician)" },
  ];
  const links: RiserLink[] = [{ from: "ntp", to: "sw", label: "Network" }];
  const bluetooth = list.filter((x) => x.role === "bt").map((x) => x.device);
  const wifi = list.filter((x) => x.role === "wf").map((x) => x.device);
  const bridges = list.filter((x) => x.role === "cbh").map((x) => x.device);
  const sapling = list.some((x) => x.role !== "bt" && x.role !== "wf" && x.role !== "cbh");
  // Primex's Bluetooth and Wi-Fi clocks take no master clock: the bridges and the Wi-Fi get the time over the network (clock-primex.ts).
  if (!sapling) return primexRiser(boxes, links, bluetooth, wifi, bridges);
  boxes.push({ id: "mc", col: 1, text: masters.length ? `${tagList(masters)} master clock: Sapling SMA 3000, 900 MHz transmitter, 4 relays. Static IP, UDP 123 out.` : "Master clock (MC): add one" });
  links.push({ from: "sw", to: "mc", label: "A1 (CAT6)" }, { from: "ups", to: "mc", label: "120 VAC" });
  const wireless = list.filter((x) => isWireless(x.role)).map((x) => x.device);
  for (const f of [...new Set(wireless.map((d) => d.buildingFloor))].sort((a, b) => a - b)) {
    const n = wireless.filter((d) => d.buildingFloor === f).length;
    boxes.push({ id: `w-${f}`, col: 2, text: `Wireless clocks, floor ${floorLabel(f)}: ${n}` });
    links.push({ from: "mc", to: `w-${f}`, label: "900 MHz radio", dashed: true });
  }
  for (const r of list.filter((x) => x.role === "rpt")) {
    boxes.push({ id: r.device.id, col: 2, text: `${r.device.name} wireless repeater (120 VAC)` });
    links.push({ from: "mc", to: r.device.id, label: "900 MHz radio", dashed: true });
  }
  const ip = list.filter((x) => isIpClock(x.role)).map((x) => x.device);
  const bySwitch = new Map<string, typeof ip>();
  for (const d of ip) bySwitch.set(d.patch.switch.trim() || "IDF switch", [...(bySwitch.get(d.patch.switch.trim() || "IDF switch") ?? []), d]);
  for (const [sw, ds] of bySwitch) {
    const watts = ds.reduce((s, d) => s + (poeWattsOf(host, d) || 4), 0);
    boxes.push({ id: `ip-${sw}`, col: 2, text: `IP clocks on ${sw}: ${ds.length}, ${Math.round(watts * 10) / 10} W PoE` });
    links.push({ from: "sw", to: `ip-${sw}`, label: "A1 (CAT6) each" });
  }
  const cb = list.filter((x) => x.role === "cb").map((x) => x.device);
  const wired = list.filter((x) => x.role === "cl").map((x) => x.device);
  if (cb.length || wired.length) {
    boxes.push({ id: "cb", col: 1, text: `${cb.length ? tagList(cb) : "CB"} converter box: up to 3 runs, 5.5 A at ±24 VDC` });
    boxes.push({ id: "runs", col: 2, text: `2-wire clocks: ${wired.length}` });
    links.push({ from: "mc", to: "cb", label: "RS-485" }, { from: "cb", to: "runs", label: "W1 (18/2), daisy chain" });
  }
  if (bluetooth.length || wifi.length || bridges.length) primexBoxes(boxes, links, bluetooth, wifi, bridges);
  boxes.push({ id: "bells", col: 2, text: "Bells: by the paging schedule (no relay cable)" });
  return {
    title: "Clock Riser",
    columns: ["Network and Power", "Head End", "Clocks"],
    boxes,
    links,
    notes: [
      "Wireless clocks hear the master or a neighbor clock (mesh). Past about 150 ft indoors, add a repeater or ask Sapling for a site survey.",
      "A PCM2000 that stays gets one 18/2 (U3) from master relay zone 1 to its EM/SC input, \"Class change tone\" (Type Z8).",
    ],
  };
}

type D = SystemHost["devices"][number];

function primexBoxes(boxes: RiserBox[], links: RiserLink[], bluetooth: readonly D[], wifi: readonly D[], bridges: readonly D[]): void {
  for (const b of bridges) {
    boxes.push({ id: b.id, col: 1, text: `${b.name} clock Bluetooth bridge: Primex 141-000001, PoE (802.3af)` });
    links.push({ from: "sw", to: b.id, label: "A1 (CAT6)" });
  }
  for (const f of [...new Set(bluetooth.map((d) => d.buildingFloor))].sort((a, b) => a - b)) {
    const n = bluetooth.filter((d) => d.buildingFloor === f).length;
    const bridge = bridges.find((b) => b.buildingFloor === f);
    boxes.push({ id: `bt-${f}`, col: 2, text: `Bluetooth clocks, floor ${floorLabel(f)}: ${n}` });
    if (bridge) links.push({ from: bridge.id, to: `bt-${f}`, label: "Bluetooth mesh", dashed: true });
  }
  if (wifi.length) {
    boxes.push({ id: "wf", col: 2, text: `Wi-Fi clocks: ${wifi.length} (the school's Wi-Fi)` });
    links.push({ from: "sw", to: "wf", label: "Wi-Fi", dashed: true });
  }
}

function primexRiser(boxes: RiserBox[], links: RiserLink[], bluetooth: readonly D[], wifi: readonly D[], bridges: readonly D[]): SystemRiser {
  const kept = boxes.filter((box) => box.id !== "ups");
  primexBoxes(kept, links, bluetooth, wifi, bridges);
  kept.push({ id: "bells", col: 2, text: "Bells: by the paging schedule (no relay cable)" });
  return {
    title: "Clock Riser",
    columns: ["Network and Power", "Bridges", "Clocks"],
    boxes: kept,
    links,
    notes: [
      "Bluetooth clocks take the time from the bridge on their floor and pass it on to each other, about 50 ft apart through one wall (Primex).",
      "Wi-Fi clocks join the school's Wi-Fi and need no bridge. Open NTP (UDP 123) and the clock server to them.",
    ],
  };
}
