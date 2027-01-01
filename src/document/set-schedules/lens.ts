import { floorLabel } from "../floor-label.ts";
import { deviceField, type Device } from "../device.ts";
import { fmt, runLengths, typicalOfDevice } from "../systems/host.ts";
import { sameEdcPart } from "../drawn-part-checks.ts";
import { isLens3, lensDevices, LENS_ROLE_WORDS, strobeProduct, type LensRole } from "../systems/lens-roles.ts";
import { lensPlan } from "../systems/lens-power.ts";
import { SYSTEM_PRODUCTS } from "../systems/products.ts";
import { bubbleCableText, byFloorThenTag, locationOf, sheetOf, typicalText, type SetColumn, type SetScheduleHost, type SetTable } from "./table.ts";

/**
 * The LENS Device Schedule: every head end, expansion, button, box, strobe
 * and signboard, grouped by what it is. A strobe says which supply it lands
 * on (its Panel, else Plot's fill order, marked "auto") and its steady amps;
 * a supply says its load against its rating.
 */

const COLUMNS: readonly SetColumn[] = [
  { key: "tag", header: "Block Name", weight: 0.9, edit: { kind: "field", field: "tag" }, align: "center" },
  { key: "location", header: "Location", weight: 1.3, edit: { kind: "field", field: "location" }, align: "center" },
  { key: "floor", header: "Floor", weight: 0.45, align: "center" },
  { key: "device", header: "Description", weight: 1.8 },
  { key: "maker", header: "Manufacturer", weight: 0.9, align: "center" },
  { key: "model", header: "Model Number", weight: 1, edit: { kind: "field", field: "model" }, align: "center" },
  { key: "edc", header: "EDC Part", weight: 0.9, align: "center" },
  { key: "landsOn", header: "Lands On", weight: 0.9, edit: { kind: "field", field: "panel" }, align: "center" },
  { key: "amps", header: "Load (A at 12 VDC)", weight: 0.8, align: "center" },
  { key: "cable", header: "Cable", weight: 0.6, edit: { kind: "link", field: "cable" }, align: "center" },
  { key: "run", header: "Run (ft)", weight: 0.5, align: "center" },
  { key: "type", header: "Type", weight: 0.5, edit: { kind: "link", field: "typical" }, align: "center" },
  // Each row names its plan Sheet, last, as on the Cable Schedule (beat Schneider, VA 28 05 00 1.6.F; look pass six, Nov 10).
  { key: "sheet", header: "Page", weight: 0.5, align: "center" },
];

const PRODUCT: Readonly<Record<LensRole, string>> = {
  headIp: "lens-ip", head2: "lens-2", exp: "lens-exp", ldbIp: "ldb-ip", ldbWired: "ldb-wired", strobeExt: "rect37", strobeInt: "rect37", bb2: "bb2", bb4: "bb4", rss: "rss", ats: "ats",
};

const GROUPS: readonly { readonly heading: string; readonly roles: readonly LensRole[] }[] = [
  { heading: "Head Ends and Expansions", roles: ["headIp", "head2", "exp"] },
  { heading: "Lockdown Buttons and Button Boxes", roles: ["ldbIp", "ldbWired", "bb2", "bb4", "rss"] },
  { heading: "Strobes", roles: ["strobeExt", "strobeInt"] },
  { heading: "Signboards", roles: ["ats"] },
];

export function lensScheduleDevices(host: SetScheduleHost): Device[] {
  return lensDevices(host).map((x) => x.device);
}

export function lensSchedule(host: SetScheduleHost): SetTable {
  const list = lensDevices(host);
  // The same expansion count as the checker, riser and wall layout (lens-power.ts lensPlan).
  const power = lensPlan(list);
  const runs = runLengths(host);
  const landsOn = new Map<string, string>();
  const supplyText = new Map<string, string>();
  for (const load of power.loads) {
    // "4 of 10" beside five strobes read as a count one short (hub look pass 26): the amps say so in the cell.
    supplyText.set(load.supply.device.id, `${fmt(load.totalA)} A of ${fmt(load.model.ratingA, 0)} A`);
    for (const s of load.strobes) landsOn.set(s.id, deviceField(s, "panel").trim() ? load.supply.device.name : `${load.supply.device.name} (auto)`);
  }
  const row = (device: Device, role: LensRole) => {
    const lens3 = role === "head2" && isLens3(device);
    const product = role === "strobeExt" || role === "strobeInt" ? strobeProduct(device) : SYSTEM_PRODUCTS.get(lens3 ? "lens-3" : PRODUCT[role]);
    const amps = supplyText.get(device.id) ?? (product?.steadyA ? fmt(product.steadyA, 2) : "");
    const feet = runs.get(device.id);
    return {
      deviceIds: [device.id],
      cells: [
        device.name,
        locationOf(device, host),
        floorLabel(device.buildingFloor),
        device.description || (lens3 ? "LENS-3 Controller and Wireless Base Station" : LENS_ROLE_WORDS[role]),
        product?.maker ?? "",
        deviceField(device, "model") || product?.model || "",
        rowEdcPart(host, device, product?.edcPart ?? ""),
        landsOn.get(device.id) ?? deviceField(device, "panel"),
        amps,
        bubbleCableText(host, device),
        feet === undefined ? "" : String(feet),
        typicalText(host, device),
        sheetOf(device),
      ],
    };
  };
  // An expansion Plot adds has a row of its own, with no Device behind it.
  const auto = (device: Device) => {
    const cells = row(device, "exp").cells.slice();
    cells[1] = "";
    cells[2] = floorLabel(power.floor);
    cells[3] = "LENS Expansion, added for the strobe load (see the wall layout)";
    for (const i of [7, 9, 10, 11, 12]) cells[i] = "";
    return { deviceIds: [] as string[], cells };
  };
  const groups = GROUPS.map((g) => ({
    heading: g.heading,
    rows: [
      ...list.filter((x) => g.roles.includes(x.role)).sort((a, b) => byFloorThenTag(a.device, b.device)).map((x) => row(x.device, x.role)),
      ...(g.roles.includes("exp") ? power.added.map(auto) : []),
    ],
  })).filter((g) => g.rows.length > 0);
  return { title: "LENS Block Schedule", columns: COLUMNS, groups };
}

/** The Typical row's color of EDC's strobe number (LENSRECT37R on a red strobe's row), else the catalog's. */
function rowEdcPart(host: SetScheduleHost, device: Device, edc: string): string {
  if (!edc) return edc;
  const typical = typicalOfDevice(host as never, device);
  const row = typical?.parts.find((part) => sameEdcPart(edc.toLowerCase(), part.partNumber.trim().toLowerCase()));
  return row ? row.partNumber.trim() : edc;
}
