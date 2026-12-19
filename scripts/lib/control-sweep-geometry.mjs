// Control sweep 4: what a PDF page draws, as a bag of marks, not a list of
// commands. Two pages that draw the same lines, fills, images and words in
// the same places, colors and widths read the same here, whatever order the
// drawing commands came in and however they were nested in save/restore.

// Places to a twentieth of a point, widths to a hundredth: a 0.008 in line is not a 0.010 in one.
const r = (v) => Math.round(v * 20) / 20 || 0;
const rw = (v) => Math.round(v * 100) / 100 || 0;

/** p -> m(t(p)): the PDF's `cm` applied inside the current matrix. */
export function times(m, t) {
  return [
    m[0] * t[0] + m[2] * t[1],
    m[1] * t[0] + m[3] * t[1],
    m[0] * t[2] + m[2] * t[3],
    m[1] * t[2] + m[3] * t[3],
    m[0] * t[4] + m[2] * t[5] + m[4],
    m[1] * t[4] + m[3] * t[5] + m[5],
  ];
}

const at = (m, x, y) => `${r(m[0] * x + m[2] * y + m[4])},${r(m[1] * x + m[3] * y + m[5])}`;
const scaleOf = (m) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;

/** A path's subpaths in page points: "M x,y L x,y C … Z", each its own mark. */
function subpaths(data, m) {
  const out = [];
  let now = [];
  const flush = () => {
    if (now.length) out.push(now.join(" "));
    now = [];
  };
  for (let i = 0; i < data.length; ) {
    const op = data[i++];
    if (op === 0) {
      flush();
      now.push(`M${at(m, data[i++], data[i++])}`);
    } else if (op === 1) now.push(`L${at(m, data[i++], data[i++])}`);
    else if (op === 2) {
      now.push(`C${at(m, data[i++], data[i++])} ${at(m, data[i++], data[i++])} ${at(m, data[i++], data[i++])}`);
    } else if (op === 3) now.push("Z");
    else break;
  }
  flush();
  return out;
}

/**
 * Every mark a page's operator list paints, sorted: a path's subpaths with
 * how they are painted, an image's place and size, the color of each run of
 * text. `OPS` is pdf.js's operator table.
 */
export function marksOf(fnArray, argsArray, OPS, strip = (t) => t) {
  const name = Object.fromEntries(Object.entries(OPS).map(([k, v]) => [v, k]));
  const FILLS = new Set(["fill", "eoFill", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke", "rawFillPath"]);
  const STROKES = new Set(["stroke", "closeStroke", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke"]);
  let s = { m: [1, 0, 0, 1, 0, 0], fill: "#000000", stroke: "#000000", lw: 1, dash: "[]", cap: 0, join: 0, alpha: "" };
  const stack = [];
  const marks = [];
  const plain = (v) => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && "length" in x && !Array.isArray(x) ? Array.from(x) : typeof x === "number" ? Math.round(x * 100) / 100 : x));
  for (let i = 0; i < fnArray.length; i += 1) {
    const op = name[fnArray[i]];
    const a = argsArray[i] ?? [];
    switch (op) {
      case "save":
        stack.push(s);
        s = { ...s };
        break;
      case "restore":
        s = stack.pop() ?? s;
        break;
      case "transform":
        s.m = times(s.m, a);
        break;
      case "paintFormXObjectBegin":
        stack.push(s);
        s = { ...s, m: Array.isArray(a[0]) || a[0]?.length ? times(s.m, Array.from(a[0])) : s.m };
        break;
      case "paintFormXObjectEnd":
        s = stack.pop() ?? s;
        break;
      case "setFillRGBColor":
      case "setFillGray":
      case "setFillCMYKColor":
      case "setFillColor":
      case "setFillColorN":
        s.fill = plain(a);
        break;
      case "setStrokeRGBColor":
      case "setStrokeGray":
      case "setStrokeCMYKColor":
      case "setStrokeColor":
      case "setStrokeColorN":
        s.stroke = plain(a);
        break;
      case "setLineWidth":
        s.lw = a[0];
        break;
      case "setDash":
        s.dash = plain(a);
        break;
      case "setLineCap":
        s.cap = a[0];
        break;
      case "setLineJoin":
        s.join = a[0];
        break;
      case "setGState":
        s.alpha = plain((a[0] ?? []).filter((kv) => kv[0] === "CA" || kv[0] === "ca"));
        break;
      case "constructPath": {
        const paint = name[a[0]] ?? String(a[0]);
        const fills = FILLS.has(paint);
        const strokes = STROKES.has(paint);
        const how = [paint === "endPath" ? "clip" : fills && strokes ? "fill+stroke" : fills ? "fill" : strokes ? "stroke" : paint];
        if (fills) how.push(`f${s.fill}`);
        if (strokes) how.push(`s${s.stroke} w${rw(s.lw * scaleOf(s.m))} d${s.dash} c${s.cap}${s.join}`);
        if (s.alpha) how.push(`a${s.alpha}`);
        const head = how.join(" ");
        for (const sub of subpaths(a[1]?.[0] ?? [], s.m)) marks.push(`${head}|${sub}`);
        break;
      }
      case "showText":
      case "showSpacedText":
      case "nextLineShowText":
      case "nextLineSetSpacingShowText": {
        const glyphs = (Array.isArray(a[0]) ? a[0] : a[a.length - 1] ?? []).filter((g) => g && typeof g === "object");
        const words = glyphs.map((g) => g.unicode ?? "").join("");
        if (words.trim()) marks.push(`text f${s.fill}|${strip(words)}`);
        break;
      }
      case "paintImageXObject":
      case "paintImageMaskXObject":
      case "paintInlineImageXObject":
      case "paintImageXObjectRepeat":
      case "paintSolidColorImageMask":
        marks.push(`image ${op === "paintImageXObject" ? "" : `f${s.fill}`}|${at(s.m, 0, 0)} ${at(s.m, 1, 1)}${typeof a[1] === "number" ? ` ${a[1]}x${a[2]}` : ""}`);
        break;
      case "shadingFill":
        marks.push(`shade|${at(s.m, 0, 0)} ${at(s.m, 1, 1)}`);
        break;
      default:
        break;
    }
  }
  return marks.sort();
}

/** The page's words as a bag: each run of text with where it sits, so order does not matter. */
export function wordsOf(items, strip = (t) => t) {
  return items
    .filter((item) => (item.str ?? "").trim())
    .map((item) => `${strip(item.str.replace(/\s+/g, " ").trim())}@${Math.round(item.transform?.[4] ?? 0)},${Math.round(item.transform?.[5] ?? 0)}`)
    .sort();
}
