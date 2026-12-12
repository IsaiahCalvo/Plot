import { PathRecorder } from "./symbol-path.mjs";

/**
 * draw.io stencil XML (the format documented in mxStencil.js) to line art.
 * A shape element (path, rect, roundrect, ellipse) makes the current path; a
 * paint element (stroke, fill, fillstroke) paints it and uses it up. The
 * background's shape is the first thing the foreground paints. Text, alpha and
 * dash are left out: Plot draws symbols as plain line art in its own ink.
 */

function attrs(text) {
  const out = {};
  for (const m of text.matchAll(/([\w-]+)="([^"]*)"/g)) {
    out[m[1]] = m[2];
  }
  return out;
}

/** Every `<shape>` in a stencil file, as `{ name, w, h, body }`. */
export function stencilShapes(xml) {
  const out = [];
  for (const m of xml.matchAll(/<shape\b([^>]*)>([\s\S]*?)<\/shape>/g)) {
    const a = attrs(m[1]);
    out.push({ name: a.name, w: Number(a.w), h: Number(a.h), body: m[2] });
  }
  return out;
}

function luminance(hex) {
  const h = hex.replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(h)) {
    return 1;
  }
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Paper for the default and light fills, ink for near-black ones, null for none. */
export function fillKind(color) {
  if (!color || color === "none") {
    return color === "none" ? null : "paper";
  }
  return luminance(color) < 0.3 ? "ink" : "paper";
}

/** One stencil shape to parts: `{ d, fill: "paper" | "ink" | null, stroke: boolean }`. */
export function stencilParts(body) {
  const parts = [];
  let current = null;
  let fill = "paper";
  const stack = [];
  const tokens = body.matchAll(/<(\/?)([a-z-]+)\b([^>]*?)(\/?)>/g);
  let path = null;
  const paint = (withFill, withStroke) => {
    if (!current || !current.d) {
      current = null;
      return;
    }
    const f = withFill ? fill : null;
    if (f || withStroke) {
      parts.push({ d: current.d, fill: f, stroke: withStroke });
    }
    current = null;
  };
  for (const m of tokens) {
    const [, closing, name, rest, self] = m;
    const a = attrs(rest);
    const n = (key) => Number(a[key] ?? 0);
    if (closing) {
      if (name === "path" && path) {
        current = path;
        path = null;
      }
      continue;
    }
    switch (name) {
      case "path":
        path = new PathRecorder();
        if (self) {
          path = null;
        }
        break;
      case "move":
        path?.moveTo(n("x"), n("y"));
        break;
      case "line":
        path?.lineTo(n("x"), n("y"));
        break;
      case "quad":
        path?.quadTo(n("x1"), n("y1"), n("x2"), n("y2"));
        break;
      case "curve":
        path?.curveTo(n("x1"), n("y1"), n("x2"), n("y2"), n("x3"), n("y3"));
        break;
      case "arc":
        path?.arcTo(n("rx"), n("ry"), n("x-axis-rotation"), n("large-arc-flag"), n("sweep-flag"), n("x"), n("y"));
        break;
      case "close":
        path?.close();
        break;
      case "rect": {
        current = new PathRecorder();
        current.rect(n("x"), n("y"), n("w"), n("h"));
        break;
      }
      case "roundrect": {
        current = new PathRecorder();
        const size = (a.arcsize ? n("arcsize") : 15) / 100;
        current.roundrect(n("x"), n("y"), n("w"), n("h"), Math.min(n("w") * size, n("h") * size));
        break;
      }
      case "ellipse": {
        current = new PathRecorder();
        current.ellipse(n("x"), n("y"), n("w"), n("h"));
        break;
      }
      case "fillcolor":
        fill = fillKind(a.color);
        break;
      case "save":
        stack.push(fill);
        break;
      case "restore":
        fill = stack.pop() ?? "paper";
        break;
      case "stroke":
        paint(false, true);
        break;
      case "fill":
        paint(true, false);
        break;
      case "fillstroke":
        paint(true, true);
        break;
      default:
        break;
    }
  }
  return parts;
}
