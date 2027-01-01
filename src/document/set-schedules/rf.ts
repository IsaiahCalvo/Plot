import { isRemoved } from "../device-status.ts";
import { deviceField } from "../device.ts";
import { equipmentOf, runsOf } from "../links/types.ts";
import { rfBranches, rfInventory } from "../links/rf.ts";
import { byFloorThenTag, locationOf, typicalOf, type SetScheduleHost, type SetTable } from "./table.ts";

export function rfDevices(host: SetScheduleHost) {
  return host.devices.filter((device) => !isRemoved(device) && (
    typicalOf(host, device)?.wiring?.parts.some(({ kind }) => kind === "donorAntenna" || kind === "serverAntenna")
    || /\b(?:ERRCS|BDA|DAS)\b/i.test(`${device.name} ${deviceField(device, "model")} ${device.description}`)
  ));
}

export function rfSchedule(host: SetScheduleHost): SetTable {
  const equipment = equipmentOf(host);
  const name = (id: string) => equipment.find((item) => item.id === id)?.name || id;
  const rows = rfDevices(host).sort(byFloorThenTag).map((device) => ({
    deviceIds: [device.id], cells: [device.name, deviceField(device, "model") || device.description || typicalOf(host, device)?.title || "", locationOf(device, host), ""],
  }));
  const inventory = rfInventory(runsOf(host));
  const used = new Set(inventory.runs.flatMap(({ a, b }) => [a, b].flatMap((end) => end.kind === "port" ? [end.equipmentId] : [])));
  const branches = rfBranches(runsOf(host)).map(({ path, lossDb }) => {
    const ends = [path[0]!.from, ...path.map(({ to }) => to)];
    return {
      deviceIds: [], cells: [ends.map((end) => `${name(end.equipmentId)} ${end.port}`.trim()).join(" → "),
        path.map(({ run }) => run.label ?? run.id).join(", "), ends.at(-1)?.rf.band ?? "", lossDb === null ? "TBD" : `${lossDb.toFixed(2)} dB`],
    };
  });
  for (const item of equipment.filter((item) => used.has(item.id) && !rows.some((row) => item.deviceId && row.deviceIds.includes(item.deviceId)))) {
    rows.push({ deviceIds: [], cells: [item.name, [item.maker, item.model].filter(Boolean).join(" "), "", ""] });
  }
  return {
    title: "RF / Cellular / DAS Schedule",
    columns: [
      { key: "tag", header: "Equipment / Branch", weight: 2.5 },
      { key: "description", header: "Model / Cable", weight: 1.4 },
      { key: "area", header: "Location / Band", weight: 1 },
      { key: "loss", header: "Loss", weight: 0.7 },
    ],
    groups: [...(rows.length ? [{ heading: "Equipment", rows }] : []), ...(branches.length ? [{ heading: "Branch Loss", rows: branches }] : [])],
  };
}
