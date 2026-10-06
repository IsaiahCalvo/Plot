// Reading an issued set the way the playbook says: `plot plan text` on each
// page, then plain rules over its words (tables by their header row, the
// title block by its labels). Nothing here opens a PLT.

/** Every page's words and its drawing number (the title block's, at the far right). */
export function readSet(plot, pdf) {
  const first = plot("plan", "text", pdf, "--page", 1);
  const pages = [];
  for (let page = 1; page <= first.pages; page += 1) {
    const text = page === 1 ? first : plot("plan", "text", pdf, "--page", page);
    const numbers = text.lines.filter((line) => /^[A-Z]\d{2}$/.test(line.text)).sort((a, b) => b.cx - a.cx);
    pages.push({ page, number: numbers[0]?.text ?? null, lines: text.lines, size: text.size });
  }
  return pages;
}

export const pageOf = (pages, number) => pages.find((page) => page.number === number);

/** Lines on one baseline, left to right. */
export function rowsOf(lines, tolerance = 1) {
  const rows = [];
  for (const line of [...lines].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const row = rows.find((r) => Math.abs(r.y - line.y) <= tolerance);
    if (row) row.cells.push(line);
    else rows.push({ y: line.y, cells: [line] });
  }
  return rows;
}

/**
 * A printed table read by its header: each header word names a column; a
 * cell belongs to the header nearest it (by left edge or by middle, so left
 * and centered columns both read). Rows are the baselines whose leftmost
 * cell matches `key`. A header printed twice ("Location" for the Device and
 * for its termination) gives "Location" and "Location 2", left to right.
 * `within` keeps lines inside an x range (the title block strip is out).
 */
export function readTable(lines, headers, { key = /./, within = [0, 1110] } = {}) {
  const inside = lines.filter((line) => line.x >= within[0] && line.x < within[1] && line.angle === undefined);
  const rows = rowsOf(inside).map((row) => ({ ...row, cells: row.cells.sort((a, b) => a.x - b.x) }));
  // The header is the band (12 pt deep) where most of the header words sit.
  const words = inside.filter((line) => headers.includes(line.text));
  const band = (line) => words.filter((other) => other.y >= line.y && other.y - line.y <= 12);
  const top = words.reduce((best, line) => (best && band(best).length >= band(line).length ? best : line), null);
  if (!top) return [];
  const heads = band(top).sort((a, b) => a.x - b.x);
  const bottom = Math.max(...heads.map((h) => h.y));
  const first = { y: bottom + 1 };
  const seen = new Map();
  const named = heads.map((head) => {
    const n = (seen.get(head.text) ?? 0) + 1;
    seen.set(head.text, n);
    return { ...head, name: n === 1 ? head.text : `${head.text} ${n}` };
  });
  if (named.length === 0) return [];
  const left = Math.min(...named.map((h) => h.x)) - 6;
  const out = [];
  for (const row of rows.filter((r) => r.y > first.y)) {
    if (!key.test(row.cells[0].text) || row.cells[0].x < left) continue;
    const record = { _y: row.y };
    for (const cell of row.cells) {
      const near = (h) => Math.min(Math.abs(cell.x - h.x), Math.abs(cell.cx - h.cx));
      const head = named.reduce((best, h) => (near(h) < near(best) ? h : best));
      record[head.name] = record[head.name] ? `${record[head.name]} ${cell.text}` : cell.text;
    }
    out.push(record);
  }
  return out;
}

/** The lines just under a label in the title block, like "Sample School" under the strip's top. */
export function textNear(lines, label, { dx = [-5, 400], dy = [-2, 40] } = {}) {
  const at = lines.find((line) => line.text === label);
  if (!at) return [];
  return lines
    .filter((line) => line !== at && line.x - at.x >= dx[0] && line.x - at.x <= dx[1] && line.y - at.y >= dy[0] && line.y - at.y <= dy[1])
    .sort((a, b) => a.y - b.y || a.x - b.x);
}

/** Groups of rows under a closet heading ("MDF (120), switch by others"), as the Patching Schedule prints them. */
export function closetHeadings(lines) {
  return lines.filter((line) => /^(MDF|IDF \d+) \(\w+\)(, .*)?$/.test(line.text)).map((line) => ({ y: line.y, closet: line.text.split(" (")[0], room: line.text.match(/\((\w+)\)/)[1] }));
}

/** The heading a row sits under. */
export function headingAbove(headings, y) {
  return [...headings].filter((h) => h.y < y).sort((a, b) => b.y - a.y)[0] ?? null;
}
