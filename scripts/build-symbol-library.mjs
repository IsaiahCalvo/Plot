#!/usr/bin/env node
/**
 * Builds src/library/drawio-symbols.ts from the draw.io sources vendored in
 * vendor/drawio/ (Apache License 2.0, JGraph Ltd). Run it again after updating
 * those files: `node scripts/build-symbol-library.mjs`.
 *
 * Each symbol keeps draw.io's own geometry, converted to absolute M/L/C/Z in
 * the stencil's units, plus its real size in inches. Plot draws them in its
 * own ink; fills are either paper (hides what is under it) or ink.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { stencilParts, stencilShapes } from "./lib/stencil-xml.mjs";
import { loadFloorplanShapes, paintFloorplanShape } from "./lib/floorplan-js.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const vendor = (name) => readFileSync(join(root, "vendor", "drawio", name), "utf8");

const CM = 1 / 2.54;
const RACK = 19 / 161.9;

/** name in floorplan.xml -> [Plot name, category, search words] */
const FLOORPLAN = {
  Bathtub: ["Bathtub", "Plumbing", "bath tub"],
  Bathtub2: ["Bathtub, rounded", "Plumbing", "bath tub"],
  "Bed Double": ["Bed, double", "Furniture", "bedroom queen king"],
  "Bed Single": ["Bed, single", "Furniture", "bedroom twin"],
  Bookcase: ["Bookcase", "Furniture", "shelf shelving storage"],
  Chair: ["Chair", "Furniture", "seat"],
  Copier: ["Copier", "Appliances", "printer office"],
  Couch: ["Couch", "Furniture", "sofa lounge"],
  "CRT TV": ["TV, CRT", "Appliances", "television monitor"],
  "Desk Corner": ["Desk, corner", "Furniture", "office l-shaped workstation"],
  "Desk Corner 2": ["Desk, corner 2", "Furniture", "office l-shaped workstation"],
  Dresser: ["Dresser", "Furniture", "storage drawers"],
  "Drying Machine": ["Dryer", "Appliances", "laundry"],
  Elevator: ["Elevator", "Structure", "lift"],
  Fireplace: ["Fireplace", "Structure", "hearth"],
  "Flat TV": ["TV, flat", "Appliances", "television display monitor"],
  "Floor Lamp": ["Floor lamp", "Furniture", "light lighting"],
  Laptop: ["Laptop", "Appliances", "computer"],
  "Office Chair": ["Office chair", "Furniture", "seat task chair"],
  Piano: ["Piano", "Furniture", "music"],
  Plant: ["Plant", "Furniture", "decor"],
  Printer: ["Printer", "Appliances", "office"],
  "Range 1": ["Range", "Appliances", "stove oven kitchen"],
  "Range 2": ["Range, wide", "Appliances", "stove oven kitchen"],
  Refrigerator: ["Refrigerator", "Appliances", "fridge kitchen"],
  Shower: ["Shower", "Plumbing", "bathroom"],
  Shower2: ["Shower, corner", "Plumbing", "bathroom"],
  "Sink 1": ["Sink", "Plumbing", "lavatory basin"],
  "Sink 2": ["Sink, oval", "Plumbing", "lavatory basin"],
  "Sink 22": ["Sink, round", "Plumbing", "lavatory basin"],
  "Sink Double": ["Sink, double", "Plumbing", "kitchen basin"],
  "Sink Double2": ["Sink, double 2", "Plumbing", "kitchen basin"],
  Sofa: ["Sofa", "Furniture", "couch lounge"],
  "Spiral Stairs": ["Stairs, spiral", "Structure", "stair steps"],
  Table: ["Table", "Furniture", "desk"],
  "Table 1": ["Table with 4 chairs", "Furniture", "dining conference meeting"],
  "Table 2": ["Table with 6 chairs", "Furniture", "dining conference meeting"],
  "Table 3": ["Table with 6 chairs, 2", "Furniture", "dining conference meeting"],
  "Table 4": ["Round table with chairs", "Furniture", "dining conference meeting"],
  "Table 5": ["Conference table", "Furniture", "meeting boardroom"],
  Toilet: ["Toilet", "Plumbing", "wc water closet restroom"],
  "Toilet 2": ["Toilet 2", "Plumbing", "wc water closet restroom"],
  "Water Cooler": ["Water cooler", "Appliances", "drinking fountain"],
  "Water Cooler 2": ["Water cooler 2", "Appliances", "drinking fountain"],
  Workstation: ["Workstation", "Furniture", "desk computer office cubicle"],
  "Washing Machine": ["Washer", "Appliances", "laundry washing machine"],
};

/** mxFloorplan.js style name -> [Plot name, category, w, h, style, words] (sizes from Sidebar-Floorplan.js) */
const FLOORPLAN_JS = {
  doorLeft: ["Door, left", "Doors", 80, 85, {}, "swing single"],
  doorRight: ["Door, right", "Doors", 80, 85, {}, "swing single"],
  doorDouble: ["Door, double", "Doors", 160, 85, {}, "pair swing"],
  doorUneven: ["Door, uneven pair", "Doors", 160, 85, { dx: 0.5 }, "pair swing"],
  doorOpposing: ["Door, opposing", "Doors", 160, 165, { dx: 0.5 }, "pair swing"],
  doorRevolving: ["Door, revolving", "Doors", 80, 85, {}, "entrance"],
  doorPocket: ["Door, pocket", "Doors", 104, 10, { dx: 0.5 }, "sliding"],
  doorDoublePocket: ["Door, double pocket", "Doors", 104, 10, { dx: 0.25 }, "sliding"],
  doorBypass: ["Door, by-pass", "Doors", 104, 10, { dx: 0.25 }, "sliding closet"],
  doorBifold: ["Door, bi-fold", "Doors", 160, 40, { dx: 0.3 }, "folding closet"],
  doorSlidingGlass: ["Door, sliding glass", "Doors", 104, 10, { dx: 0.25 }, "patio slider"],
  doorOverhead: ["Door, overhead", "Doors", 104, 30, {}, "garage roll-up"],
  doorAccordion: ["Door, accordion", "Doors", 160, 30, { dx: 0.6 }, "folding"],
  doorDoubleAction: ["Door, double action", "Doors", 80, 165, {}, "swing café"],
  opening: ["Opening", "Doors", 50, 10, {}, "cased doorway"],
  window: ["Window", "Windows", 100, 10, {}, "glazing"],
  windowGlider: ["Window, glider", "Windows", 100, 10, { dx: 0.25 }, "sliding glazing"],
  windowGarden: ["Window, garden", "Windows", 100, 20, { dx: 0.25 }, "glazing"],
  windowBow: ["Window, bow", "Windows", 100, 20, {}, "glazing"],
  windowBay: ["Window, bay", "Windows", 100, 40, {}, "glazing"],
  stairs: ["Stairs", "Structure", 300, 100, {}, "stair steps"],
  stairsRest: ["Stairs with landing", "Structure", 300, 200, {}, "stair steps landing"],
};

/** rack/general.xml name -> [Plot name, words] */
const RACK_GENERAL = {
  "12U Rack 19 Standard": ["Rack, 12U wall mount", "cabinet idf enclosure elevation"],
  "26U Rack 19 Standard": ["Rack, 26U", "cabinet idf enclosure elevation"],
  "42U Rack 19 Standard": ["Rack, 42U", "cabinet mdf idf enclosure elevation server rack"],
  "48U Rack 19 Standard": ["Rack, 48U", "cabinet mdf enclosure elevation server rack"],
  "CAT5e Rack Mount Patch Panel 24 ports": ["Patch panel, 24 port", "1u cat6 cat5e network"],
  "CAT5e Enhanced Patch Panel 48 ports": ["Patch panel, 48 port", "2u cat6 cat5e network"],
  "CAT5e Rack Mount Patch Panel 96 ports": ["Patch panel, 96 port", "4u cat6 cat5e network"],
  "Switches 1": ["Switch, 1", "network poe ethernet"],
  "Switches 2": ["Switch, 2", "network poe ethernet"],
  Hub: ["Hub", "network"],
  "1U Rack Server": ["Server, 1U", "nvr rack"],
  "2U Rack Server": ["Server, 2U", "nvr rack"],
  "3U Rack Server": ["Server, 3U", "nvr rack"],
  "1U": ["Blank panel, 1U", "filler"],
  "2U": ["Blank panel, 2U", "filler"],
  "Server 1": ["Tower server", "nvr computer"],
};

function slug(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function round(value) {
  return Math.round(value * 100) / 100;
}

const symbols = [];
function add(set, name, category, words, w, h, unitIn, parts) {
  if (parts.length === 0) {
    throw new Error(`${name} drew nothing`);
  }
  symbols.push({
    id: `${set}/${slug(name)}`,
    set,
    name,
    category,
    words,
    w: round(w),
    h: round(h),
    worldW: round(w * unitIn),
    worldH: round(h * unitIn),
    parts,
  });
}

for (const shape of stencilShapes(vendor("floorplan.xml"))) {
  const entry = FLOORPLAN[shape.name];
  if (entry) {
    add("drawio-floorplan", entry[0], entry[1], entry[2], shape.w, shape.h, CM, stencilParts(shape.body));
  }
}

const registry = loadFloorplanShapes(vendor("mxFloorplan.js"));
for (const [style, [name, category, w, h, props, words]] of Object.entries(FLOORPLAN_JS)) {
  add("drawio-floorplan", name, category, words, w, h, CM, paintFloorplanShape(registry, style, w, h, props));
}

for (const shape of stencilShapes(vendor("rack-general.xml"))) {
  const entry = RACK_GENERAL[shape.name];
  if (entry) {
    add("drawio-rack", entry[0], "Racks and IT", entry[1], shape.w, shape.h, RACK, stencilParts(shape.body));
  }
}

const out = join(root, "src", "library", "drawio-symbols.ts");
const head = [
  "// Generated by scripts/build-symbol-library.mjs from vendor/drawio/. Do not edit.",
  "// draw.io shapes (c) JGraph Ltd, Apache License 2.0. See vendor/drawio/NOTICE.",
  'import type { LibrarySymbol } from "./types.ts";',
  "",
  "export const DRAWIO_SYMBOLS: readonly LibrarySymbol[] = [",
];
const body = symbols.map((symbol) => `  ${JSON.stringify(symbol)},`);
writeFileSync(out, `${[...head, ...body, "];", ""].join("\n")}`);
console.log(`Wrote ${symbols.length} symbols to ${out}`);
