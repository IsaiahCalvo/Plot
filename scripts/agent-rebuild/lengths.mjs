// The last check against the old Cable Schedule: Plot rounds each run up to
// the next whole foot, and a plan read off a PDF is true to about a
// thousandth of an inch. A run the old set prints as a whole foot (137 ft)
// can then come back a foot long (138 ft) from a hair of drawing error. The
// old schedule's number wins: the Device moves a hair (0.003 in, under a
// pixel at any print size) toward its route, or away for a foot short.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { deviceList } from "./rebuild-devices.mjs";

const feet = (text) => Number(String(text ?? "").match(/^(\d+) ft$/)?.[1] ?? NaN);

/** The nearest point to `p` on a polyline of [x, y] pairs. */
function nearestOn(points, p) {
  let best = null;
  for (let i = 1; i < points.length; i += 1) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * (bx - ax) + (p[1] - ay) * (by - ay)) / len2));
    const q = [ax + t * (bx - ax), ay + t * (by - ay)];
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (!best || d < best.d) best = { q, d };
  }
  return best;
}

export function checkLengths({ plot, job, facts, scratch }) {
  const rebuilt = plot("schedule", "show", job, "cable").groups.flatMap((g) => g.rows.map((r) => r.cells));
  const sheetIds = Object.fromEntries(plot("sheet", "list", job).map((s) => [s.sheet, s.id]));
  const routes = plot("pathway", "list", job);
  const devices = deviceList(plot, job);
  const actions = [];
  const words = [];
  for (const old of facts.cables) {
    const mine = rebuilt.find((r) => r["Cable Tag"] === old["Cable Tag"]);
    const off = feet(mine?.Length) - feet(old.Length);
    if (!mine || Math.abs(off) !== 1) continue;
    const route = routes.find((r) => r.label === mine.Pathway);
    const device = devices.find((d) => d.device === mine.From);
    if (!route || !device) continue;
    const near = nearestOn(route.points, device.at);
    if (!near || near.d < 0.01) continue;
    const step = 0.003 * off;
    actions.push({ type: "moveDevices", sheetId: sheetIds[device.sheet], deviceIds: [device.id], dxIn: ((near.q[0] - device.at[0]) / near.d) * step, dyIn: ((near.q[1] - device.at[1]) / near.d) * step });
    words.push(`${mine["Cable Tag"]} ${mine.Length} to ${old.Length}`);
  }
  if (actions.length === 0) return "Every cable length matches the old Cable Schedule.";
  const file = path.join(scratch, "lengths.json");
  writeFileSync(file, JSON.stringify(actions));
  plot("act", job, "--actions", file, "--label", "Match the old Cable Schedule's lengths");
  return `Matched the old Cable Schedule's lengths by moving ${actions.length} Devices 0.003 in toward their route: ${words.join(", ")}.`;
}
