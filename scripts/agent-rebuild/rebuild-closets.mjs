// Closets from the riser, each Device's closet from the schedules, the
// Patching Schedule's ports through a CSV import, the home runs traced off
// the plan, door names, Typical numbers, and the set's issue.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { pageOf } from "./read-set.mjs";
import { deviceList } from "./rebuild-devices.mjs";

const csvCell = (v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function rebuildClosets({ plot, job, pages, facts, scratch }) {
  const out = [];
  const set = path.join(scratch, "..", "handed", "set.pdf");

  // Closets as the riser names them, the MDF first: "MDF (120)", "IDF 1 (110)".
  const riser = pages.find((page) => /Riser/.test(page.title ?? ""));
  const closets = [...new Set(riser.lines.map((l) => l.text).filter((t) => /^(MDF|IDF \d+) \(\w+\)$/.test(t)))]
    .map((t) => ({ name: t.split(" (")[0], room: t.match(/\((\w+)\)/)[1] }))
    .sort((a, b) => (a.name === "MDF" ? -1 : b.name === "MDF" ? 1 : a.name.localeCompare(b.name)));
  for (const c of closets) plot("closet", "add", job, "--floor", 1, "--name", c.name, "--room", c.room);
  out.push(`Closets from the riser: ${closets.map((c) => `${c.name} (${c.room})`).join(", ")}.`);

  // Each Device's closet: the Patching Schedule's heading, else the riser group it hangs in
  // ("To Card Readers (Typ. of 1): CR-1-06" under IDF 1), else the Cable Schedule's termination.
  const home = new Map();
  for (const row of facts.patching) if (row.closet) home.set(row.Tag, row.closet);
  for (const [tag, closet] of riserHomes(riser)) if (!home.has(tag)) home.set(tag, closet);
  for (const row of facts.cables) {
    const to = row["Location 2"]?.match(/^(MDF|IDF \d+) \(/)?.[1];
    if (to && row.From && !home.has(row.From)) home.set(row.From, to);
  }
  const moved = [];
  for (const d of deviceList(plot, job)) {
    const want = home.get(d.device);
    if (want && d.closet !== want) moved.push([d.device, want]);
  }
  for (const closet of [...new Set(moved.map(([, c]) => c))]) {
    plot("device", "set", job, ...moved.filter(([, c]) => c === closet).map(([d]) => d), "--closet", closet);
  }
  out.push(`Set ${moved.length} Devices' closet where Plot's nearest closet was not the old set's.`);

  // The Patching Schedule's switch ports, through a CSV import (match by Tag, Survey's rules).
  const rows = facts.patching.filter((r) => r.Switch || r["Switch port"]);
  const csv = ["Tag,Switch,Switch port", ...rows.map((r) => [r.Tag, r.Switch ?? "", r["Switch port"] ?? ""].map(csvCell).join(","))].join("\n");
  const file = path.join(scratch, "patching.csv");
  writeFileSync(file, `${csv}\n`);
  const imported = plot("schedule", "import", job, "patching", "--file", file, "--keep", "excel");
  out.push(`Patching: ${imported.message ?? JSON.stringify(imported.changes ?? {})}`);

  return [...out, ...doorsAndIssue({ plot, job, pages, facts, set })];
}

/**
 * Home runs: the plan's thin gray lines (444444), each ending in an arrowhead
 * (its tip is the closet end) beside a "TO <closet>" word. Drawn once the
 * Devices sit on their symbols, since a route takes the Devices it passes;
 * then the Cable Schedule's Pathway column says which cables really run in it.
 */
export function homeRuns({ plot, job, pages, facts, scratch }) {
  const out = [];
  const set = path.join(scratch, "..", "handed", "set.pdf");
  for (const sheet of facts.sheets.filter((s) => s.number.startsWith("B"))) {
    const page = pageOf(pages, sheet.number);
    const drawn = plot("plan", "text", set, "--page", page.page, "--strokes", "--color", "444444", "--find", "^TO ", "--job", job, "--sheet", sheet.number);
    for (const run of drawn.strokes) {
      const points = [...run.at];
      const end = points.at(-1);
      const before = points.at(-2);
      const near = (p) => Math.hypot(p.x - end.x, p.y - end.y);
      const head = drawn.fills.find((f) => f.at.some((p) => near(p) < 0.2));
      if (head) points[points.length - 1] = head.at.reduce((tip, p) => (Math.hypot(p.x - before.x, p.y - before.y) > Math.hypot(tip.x - before.x, tip.y - before.y) ? p : tip));
      const label = [...drawn.lines].sort((a, b) => near(a.at) - near(b.at))[0];
      const to = label ? label.text.replace(/^TO /, "") : "";
      plot("pathway", "add", job, "--sheet", sheet.number, "--kind", "homeRun", "--points", points.map((p) => `${p.x},${p.y}`).join(" "), ...(to ? ["--to", to] : []));
      const name = plot("pathway", "list", job, "--sheet", sheet.number).at(-1);
      // "Home run to IDF 1", or "Home run to IDF 1, backbone to MDF" for a door whose panel is in the MDF; an
      // "Estimate: ..." row rides no drawn route. Only this Sheet's cables: the site plan has its own home run to the MDF.
      const rides = (c) => c.Sheet === sheet.number && (c.Pathway === `Home run to ${to}` || c.Pathway?.startsWith(`Home run to ${to},`));
      const want = [...new Set(facts.cables.filter(rides).map((c) => c.From))];
      const have = name.devices.filter((d) => !/^(DC|MD|REX)-/.test(d));
      if (want.length !== have.length || want.some((d) => !have.includes(d))) plot("pathway", "edit", job, name.pathway, "--devices", want.length ? want.join(",") : "none");
      out.push(`Home run ${name.pathway} to ${to}: ${want.length ? want.join(", ") : "no Device's cable"} in it, as the old Cable Schedule says.`);
    }
  }
  return out;
}

/** Each tag a riser group lists, with the closet whose label stands nearest across the page. */
function riserHomes(riser) {
  const labels = riser.lines.filter((l) => /^(MDF|IDF \d+) \(\w+\)$/.test(l.text));
  const out = new Map();
  for (const head of riser.lines.filter((l) => /^To .*\(Typ\. of \d+\):$/.test(l.text))) {
    const list = riser.lines.find((l) => l.cy > head.cy + 3 && l.cy < head.cy + 10 && Math.abs(l.cx - head.cx) < 40);
    if (!list) continue;
    const closet = labels.sort((a, b) => Math.abs(a.cx - head.cx) - Math.abs(b.cx - head.cx))[0]?.text.split(" (")[0];
    for (const tag of expand(list.text)) out.set(tag, closet);
  }
  return out;
}

/** "C-1-05 thru C-1-23" as every tag in it; "CR-1-06" as itself. */
function expand(text) {
  const m = text.match(/^([A-Z]{1,4}-\d+-)(\d{2}) thru \1(\d{2})$/);
  if (!m) return /^[A-Z]{1,4}-\d+-\d{2}$/.test(text) ? [text] : [];
  const out = [];
  for (let n = Number(m[2]); n <= Number(m[3]); n += 1) out.push(`${m[1]}${String(n).padStart(2, "0")}`);
  return out;
}

/** Door names Plot would not make itself, Typical numbers closed up, and the set's issue. */
function doorsAndIssue({ plot, job, pages, facts, set }) {
  const out = [];
  // A door point named by hand ("Main Entry") goes on the reader whose Typical matches, and on the
  // Devices the plan says to see that reader for ("See CR-1-01").
  const plain = /^(D-\d+-\d{2}|.* door \d+)$/i;
  for (const row of facts.doors.filter((r) => r["Point Name"] && !plain.test(r["Point Name"]))) {
    const code = (row["Wiring Detail"] ?? "").match(/^([A-Z]\d+)\(/)?.[1];
    const readers = facts.tags.filter((t) => t.tag.startsWith("CR-") && t.typical === code);
    if (readers.length !== 1) continue;
    const reader = readers[0].tag;
    const plan = pageOf(pages, readers[0].sheet);
    const see = plan.lines.filter((l) => l.text === `See ${reader}`);
    const with_ = see.map((s) => plan.lines.filter((l) => /^[A-Z]{1,4}-\d+-\d{2}$/.test(l.text) && Math.abs(l.cx - s.cx) < 2 && s.cy - l.cy > 0 && s.cy - l.cy < 14)[0]?.text).filter(Boolean);
    plot("device", "set", job, reader, ...with_, "--door", row["Point Name"]);
    out.push(`Door "${row["Point Name"]}": ${[reader, ...with_].join(", ")}.`);
  }
  plot("typical", "renumber", job);
  const r = facts.revision;
  if (r) {
    plot("front", "revision", job, "--number", r.number, "--date", r.date, "--description", r.description, "--basis", r.basis, "--by", r.by);
    out.push(`Issue ${r.number} on ${r.date}: ${r.description}.`);
  }
  return out;
}
