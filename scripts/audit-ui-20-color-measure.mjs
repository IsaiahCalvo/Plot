// UI audit 20: measure the open color popover (Isaiah, live v118: "All these items need to be in the
// same row ... evenly aligned"). Returns the boxes it checked; `check` gets one line per rule.
export default async function measure(page, check, label) {
  const m = await page.evaluate(() => {
    const pop = document.querySelector(".fs-color-pop");
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.left * 10) / 10, y: Math.round(r.top * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, r: Math.round(r.right * 10) / 10, b: Math.round(r.bottom * 10) / 10 };
    };
    const q = (s) => pop.querySelector(s);
    const text = (field, sel) => {
      // The words' baseline: the bottom of a zero-height inline box at the end of the text.
      const el = field?.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return Math.round((r.top + r.height / 2) * 10) / 10;
    };
    const style = (el) => (el ? getComputedStyle(el).borderTopLeftRadius : null);
    return {
      pop: box(pop),
      head: box(q(".fs-pop-head")),
      swatches: box(q(".sw-group")),
      swatch: box(q(".sw")),
      picker: box(q(".fs-picker")),
      alpha: box(q(".cp-alpha")),
      row: box(q(".cp-row")),
      dropper: box(q(".cp-dropper")),
      hex: box(q(".cp-hex")),
      pct: box(q(".cp-pct")),
      hexInput: box(q(".cp-hex input")),
      pctInput: box(q(".cp-pct input")),
      hash: text(q(".cp-hex"), "span"),
      percent: text(q(".cp-pct"), "span"),
      hexMid: text(q(".cp-hex"), "input"),
      pctMid: text(q(".cp-pct"), "input"),
      radii: [style(q(".cp-dropper")), style(q(".cp-hex")), style(q(".cp-pct"))],
    };
  });
  const fields = [m.dropper, m.hex, m.pct].filter(Boolean);
  const same = (key) => fields.every((f) => Math.abs(f[key] - fields[0][key]) <= 0.5);
  check(fields.length >= 2 && same("y") && same("h") && same("b"), `${label}: the foot's controls share one top, bottom and height (${fields.map((f) => `${f.y}/${f.h}`).join(", ")})`);
  check(fields.every((f) => Math.abs(f.h - 28) <= 0.5), `${label}: each foot control is 28 px tall`);
  check(new Set(m.radii.filter(Boolean)).size === 1, `${label}: one corner radius (${m.radii.join(", ")})`);
  check(Math.abs(m.hash - m.hexMid) <= 1 && Math.abs(m.percent - m.pctMid) <= 1 && Math.abs(m.hexMid - m.pctMid) <= 0.5, `${label}: "#", "%" and the words sit on one line (${m.hash}, ${m.hexMid}, ${m.pctMid}, ${m.percent})`);
  check(m.row.r <= m.pop.r && m.pct.r <= m.row.r + 0.5 && m.hexInput.w > 40, `${label}: the row fits, the hex field takes the room (${m.hexInput.w} px)`);
  const edges = [m.head, m.picker, m.alpha, m.row].map((b) => [b.x, b.r]);
  check(edges.every(([x, r]) => Math.abs(x - edges[0][0]) <= 0.5 && Math.abs(r - edges[0][1]) <= 0.5), `${label}: title, picker, opacity bar and foot share left and right edges (${edges.map((e) => e.join("-")).join(", ")})`);
  check(m.pop.w <= 240 && m.swatch.w <= 20, `${label}: compact (popover ${m.pop.w} px, swatch ${m.swatch.w} px)`);
  return m;
}
