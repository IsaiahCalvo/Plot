// What the old set says, read off its words: the project, the Sheets, the
// Typicals, and the schedules' rows. Plain rules over `plot plan text`.
import { closetHeadings, headingAbove, readTable, rowsOf } from "./read-set.mjs";

const TAG = /^[A-Z]{1,4}-\d+-\d{2}$/;

/** The title block runs up the right edge, turned: its words sorted across it. */
function titleBlock(page) {
  const turned = page.lines.filter((line) => line.angle === -90).sort((a, b) => a.x - b.x || b.y - a.y);
  const after = (label) => {
    const at = turned.find((line) => line.text === label);
    return at ? turned.find((line) => line.x > at.x + 1 && Math.abs(line.y - at.y) < 30) : undefined;
  };
  // The project's four lines share one left edge (their y, turned) in the middle of the strip.
  const project = turned.filter((line) => line.text.startsWith("Job Number:"))[0];
  const block = project ? turned.filter((line) => Math.abs(line.y - project.y) < 2 && line.x <= project.x) : [];
  // The Drawing Title starts on the project lines' left edge, right of them; it can shrink to 70% to fit
  // its box (title-block-fit.ts), below the meta values' 7.88 pt, so its place finds it, not its size.
  const title = project
    ? turned.filter((line) => line.x > project.x + 1 && Math.abs(line.y - project.y) < 4).sort((a, b) => b.x - a.x)[0]
    : turned.filter((line) => line.size > 9.5).sort((a, b) => b.x - a.x)[0];
  const status = turned.find((line) => line.text === "REVISION");
  return {
    systems: after("Systems Description")?.text,
    name: block[0]?.text,
    site: block[1]?.text,
    address: block[2]?.text,
    jobNumber: project?.text.replace("Job Number:", "").trim(),
    title: title?.text,
    status: status ? turned.find((line) => Math.abs(line.x - status.x) < 1 && line !== status)?.text : undefined,
    scale: after("Drawing Scale")?.text,
  };
}

export function readFacts(pages) {
  for (const page of pages) page.title = titleBlock(page).title;
  const cover = pages[0];
  const tb = titleBlock(cover);
  const coverWords = (prefix) => cover.lines.find((line) => line.text.startsWith(prefix))?.text.slice(prefix.length).trim();
  const project = { ...tb, submittal: coverWords("Submittal Number:") };
  const list = pages.find((page) => page.title === "Drawing List");
  const listed = list.lines.filter((line) => /^[A-Z]\d{2}$/.test(line.text) && line.angle === undefined);
  const titles = list.lines.filter((line) => line.angle === undefined && !/^[A-Z]\d{2}$/.test(line.text));
  const sheetRows = listed.map((n) => ({ number: n.text, title: titles.find((t) => Math.abs(t.y - n.y) < 1 && t.x > n.x && t.x < n.x + 120)?.text })).filter((s) => s.title);
  const revision = readRevisionLog(cover, list);
  return {
    project,
    sheets: sheetRows,
    revision,
    scales: Object.fromEntries(pages.map((page) => [page.number, titleBlock(page).scale])),
    typicals: readTypicals(pages.find((page) => page.title === "Legend")),
    patching: readPatching(pages.filter((page) => page.title?.startsWith("Patching Schedule"))),
    cameras: readCameras(tablePages(pages, "Camera Schedule")),
    cables: readCables(tablePages(pages, "Cable Schedule")),
    doors: readDoors(tablePages(pages, "Access Control Point Schedule", "Access Control System Point Schedule")),
  };
}

/** A line that titles a table on a Sheet several tables share ("Camera Schedule" over its header row). */
const TABLE_TITLE = /^(.+ Schedule|Device Count and Bill of Materials|Demolition List|Storage and Bandwidth)$/;

/**
 * The pages that print one schedule: its own Sheets by their title, and a shared Sheet
 * ("Schedules") cut down to the lines between this table's title and the next table's. `printed` is the
 * title over the table when it differs from the Sheet's.
 */
function tablePages(pages, title, printed = title) {
  return pages.flatMap((page) => {
    if (page.title?.startsWith(title)) return [page];
    const flat = page.lines.filter((line) => line.angle === undefined);
    const own = flat.find((line) => line.text === printed);
    if (!own) return [];
    const next = Math.min(...flat.filter((line) => line.y > own.y && Math.abs(line.x - own.x) < 2 && TABLE_TITLE.test(line.text)).map((line) => line.y), Infinity);
    return [{ ...page, lines: page.lines.filter((line) => line.y > own.y && line.y < next) }];
  });
}

/** The title block's first revision row (#, DATE, DESCRIPTION, BY), and its basis off the Drawing List's Revision Log. */
function readRevisionLog(cover, list) {
  const turned = cover.lines.filter((line) => line.angle === -90);
  const hash = turned.find((line) => line.text === "#");
  if (!hash) return null;
  const heads = turned.filter((line) => Math.abs(line.x - hash.x) < 1);
  const [low, high] = [Math.min(...heads.map((h) => h.y)) - 12, Math.max(...heads.map((h) => h.y)) + 12];
  const row = turned.filter((line) => line.x > hash.x + 2 && line.x < hash.x + 14 && line.y > low && line.y < high);
  const cell = (name) => {
    const head = heads.find((h) => h.text === name);
    return row.filter((line) => heads.reduce((best, h) => (Math.abs(h.y - line.y) < Math.abs(best.y - line.y) ? h : best)) === head).map((line) => line.text).join(" ");
  };
  const log = list.lines.find((line) => line.text === "Revision Log");
  // The first row under the log's two-line header: the one whose first cell is the revision number.
  const under = log ? rowsOf(list.lines.filter((line) => line.y > log.y && line.y < log.y + 80 && line.angle === undefined)) : [];
  const logRow = (under.find((r) => /^\d+$/.test(r.cells.sort((a, b) => a.x - b.x)[0].text))?.cells ?? []).sort((a, b) => a.x - b.x);
  return { number: cell("#"), date: cell("DATE"), description: cell("DESCRIPTION"), by: cell("BY"), basis: logRow.at(-1)?.text };
}

function readTypicals(page) {
  if (!page) return [];
  const head = page.lines.find((line) => line.text === "Typical");
  const desc = page.lines.find((line) => line.text === "Description" && Math.abs(line.y - head.y) < 1 && line.x > head.x);
  const codes = page.lines.filter((line) => Math.abs(line.x - head.x) < 1 && line.y > head.y && /^[A-Z]\d+$/.test(line.text));
  return codes.map((code) => ({
    code: code.text,
    title: page.lines.filter((line) => Math.abs(line.x - desc.x) < 1 && Math.abs(line.y - code.y) < 8).sort((a, b) => a.y - b.y).map((line) => line.text).join(" "),
  }));
}

function readPatching(pages) {
  const rows = [];
  for (const page of pages) {
    const heads = closetHeadings(page.lines);
    for (const row of readTable(page.lines, ["Tag", "Description", "Location", "Switch", "Switch port", "Patch-panel port", "VLAN", "IP", "Subnet mask", "Gateway", "MAC"], { key: TAG })) {
      // A left-set Description sits nearer the centered Tag header than its own (UI audit 15 prints the Block's
      // name in a blank one): the Tag is the first word, the rest is the Description.
      const [tag, ...rest] = row.Tag.split(" ");
      const description = [rest.join(" "), row.Description ?? ""].filter(Boolean).join(" ");
      rows.push({ ...row, Tag: tag, ...(description ? { Description: description } : {}), closet: headingAbove(heads, row._y)?.closet ?? null });
    }
  }
  return rows;
}

function readCameras(pages) {
  const heads = ["Name", "Floor", "Location", "Camera Type", "Device Description", "In/Out", "Surface", "Type", "Installation", "Cables", "Manufacturer", "Number", "Part Number 1", "Number 2", "Detail", "Height", "Lens (H)", "Angle", "Heading", "Purpose", "Reach"];
  return pages.flatMap((page) => readTable(page.lines, heads, { key: TAG }));
}

function readCables(pages) {
  const heads = ["Cable Tag", "Cable", "Cable Type", "From", "Location", "To", "Terminations", "Pathway", "Length", "Typical", "Sheet"];
  // A cable with no label rule carries its Device's own name (a landed panel's network drop, "ACP-1-01").
  return pages.flatMap((page) => readTable(page.lines, heads, { key: /^[A-Z0-9]+(-[A-Z])?-\d{1,2}-\d{2}$/ }));
}

function readDoors(pages) {
  const heads = ["Location", "Enclosure", "Point Name", "Floor", "Point Description", "Board", "Device List", "Cables", "Access Control Board Terminations", "Lock Power Terminations", "Wiring Detail", "Detail", "Safe/Secure)", "FA", "Notes"];
  // A door's row is the line with its Floor; its terminations wrap above and below it.
  // "Typical Wiring Detail" prints on one line or wraps ("Typical Wiring" over "Detail"): either is the Wiring Detail.
  return pages
    .flatMap((page) => readTable(page.lines, heads, { key: /\S/ }))
    .filter((row) => row.Floor && row["Point Name"])
    .map(({ Detail, ...row }) => ({ ...row, "Wiring Detail": row["Wiring Detail"] ?? Detail }));
}
