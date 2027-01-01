import vm from "node:vm";
import { PathRecorder } from "./symbol-path.mjs";

/**
 * draw.io's doors, windows and stairs are not stencil XML: they are mxGraph
 * shapes that paint themselves on a canvas (vendor/drawio/mxFloorplan.js).
 * This runs that file unchanged against a canvas that records the path calls,
 * so the symbol is draw.io's own geometry, not a redrawing of it.
 */

class RecordingCanvas {
  constructor() {
    this.parts = [];
    this.path = null;
  }
  translate() {}
  setShadow() {}
  setDashed() {}
  setStrokeWidth() {}
  setFillColor() {}
  setStrokeColor() {}
  setAlpha() {}
  save() {}
  restore() {}
  begin() {
    this.path = new PathRecorder();
  }
  moveTo(x, y) {
    (this.path ??= new PathRecorder()).moveTo(x, y);
  }
  lineTo(x, y) {
    this.path?.lineTo(x, y);
  }
  quadTo(a, b, c, d) {
    this.path?.quadTo(a, b, c, d);
  }
  curveTo(a, b, c, d, e, f) {
    this.path?.curveTo(a, b, c, d, e, f);
  }
  arcTo(rx, ry, angle, large, sweep, x, y) {
    this.path?.arcTo(rx, ry, angle, large, sweep, x, y);
  }
  close() {
    this.path?.close();
  }
  rect(x, y, w, h) {
    this.path = new PathRecorder();
    this.path.rect(x, y, w, h);
  }
  roundrect(x, y, w, h, dx) {
    this.path = new PathRecorder();
    this.path.roundrect(x, y, w, h, dx);
  }
  ellipse(x, y, w, h) {
    this.path = new PathRecorder();
    this.path.ellipse(x, y, w, h);
  }
  paint(fill, stroke) {
    if (this.path && this.path.d) {
      this.parts.push({ d: this.path.d, fill: fill ? "paper" : null, stroke });
    }
    this.path = null;
  }
  stroke() {
    this.paint(false, true);
  }
  fill() {
    this.paint(true, false);
  }
  fillAndStroke() {
    this.paint(true, true);
  }
}

/** Load mxFloorplan.js in a sandbox and return its shape classes by style name. */
export function loadFloorplanShapes(source) {
  const registry = {};
  function mxShape() {}
  mxShape.prototype.paintVertexShape = function () {};
  const sandbox = {
    mxShape,
    mxUtils: {
      extend(ctor, base) {
        ctor.prototype = Object.create(base.prototype);
        ctor.prototype.constructor = ctor;
      },
      getValue(style, key, fallback) {
        return style && style[key] !== undefined ? style[key] : fallback;
      },
    },
    mxCellRenderer: {
      registerShape(name, ctor) {
        registry[name] = ctor;
      },
    },
    mxConstants: {},
    mxPoint: function mxPoint(x, y) {
      this.x = x;
      this.y = y;
    },
    mxRectangle: function mxRectangle() {},
    Graph: { createHandle() {}, handleFactory: {} },
    mxVertexHandler: { prototype: { createCustomHandles() {} } },
    Math,
    parseFloat,
    Number,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  try {
    vm.runInContext(source, sandbox);
  } catch (error) {
    // Handle registration at the foot of the file may need editor objects we
    // do not stub. Every shape above it is already registered by then.
    if (Object.keys(registry).length === 0) {
      throw error;
    }
  }
  return registry;
}

/** Paint one registered shape at `w` x `h` with its sidebar style. */
export function paintFloorplanShape(registry, name, w, h, style = {}) {
  const Ctor = registry[`mxgraph.floorplan.${name}`];
  if (!Ctor) {
    throw new Error(`draw.io floorplan shape ${name} is missing`);
  }
  const shape = new Ctor({ x: 0, y: 0, width: w, height: h }, "#ffffff", "#000000", 1);
  shape.style = style;
  shape.state = { style };
  const canvas = new RecordingCanvas();
  shape.paintVertexShape(canvas, 0, 0, w, h);
  return canvas.parts;
}
