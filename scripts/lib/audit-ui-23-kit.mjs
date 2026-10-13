// UI audit 23's measuring kit (from round 22's rail measure): every visible
// word or control under a root, with its font size, weight and height, and
// a summary that names whatever is off Rayon's 12 px words and 28 px controls.

export async function measure(page, root) {
  return page.evaluate((sel) => {
    const host = document.querySelector(sel);
    if (!host) return { missing: sel };
    const rows = [];
    for (const el of host.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cs = getComputedStyle(el);
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const control = el.matches("input, select, button, textarea, [role=button], .pp-input, .pp-select");
      if (!own && !control) continue;
      const clipped = own && (el.scrollWidth > el.clientWidth + 1) && cs.overflow !== "visible";
      rows.push({ tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 40), text: (el.textContent || "").trim().slice(0, 32), font: cs.fontSize, weight: cs.fontWeight, h: Math.round(r.height * 10) / 10, control, clipped });
    }
    const box = host.getBoundingClientRect();
    return { box: { x: box.x, y: box.y, w: box.width, h: box.height }, scrolls: host.scrollHeight > host.clientHeight + 1, rows };
  }, root);
}

export function summary(name, m) {
  if (m.missing) {
    console.log(name, "missing", m.missing);
    return { missing: m.missing };
  }
  const fonts = {};
  for (const r of m.rows) fonts[r.font] = (fonts[r.font] ?? 0) + 1;
  const heights = {};
  for (const r of m.rows.filter((x) => x.control)) heights[r.h] = (heights[r.h] ?? 0) + 1;
  const odd = m.rows.filter((r) => !["12px", "11px", "14px"].includes(r.font) || (r.control && r.h > 8 && ![28, 26, 24, 22, 20].includes(Math.round(r.h))));
  const clipped = m.rows.filter((r) => r.clipped).map((r) => `${r.tag}.${r.cls.split(" ")[0]} "${r.text}"`);
  console.log(`${name}: box ${Math.round(m.box.w)}x${Math.round(m.box.h)} fonts ${JSON.stringify(fonts)} controls ${JSON.stringify(heights)}${clipped.length ? ` clipped ${clipped.length}` : ""}`);
  for (const r of odd.slice(0, 12)) console.log("   ", r.tag, r.cls, JSON.stringify(r.text), r.font, r.weight, r.h);
  return { box: m.box, fonts, controls: heights, odd: odd.slice(0, 12), clipped: clipped.slice(0, 12) };
}
