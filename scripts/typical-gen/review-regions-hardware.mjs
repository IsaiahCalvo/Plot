// Review regions for the hardware presets, on the Schneider pages they follow.
// Same fields as review-regions.mjs, plus `pdf`: se011 (Rock Center), galaxy
// (Galaxy Core and Shell), madison (550 Madison). Anchors measured with
// PyMuPDF get_drawings(): junction boxes, device boxes, ceiling and floor lines.
// Defect-by-defect record of the 2026-10-01 fix round: audit/doors-fixes.md.

const RENDER = "Schneider's lines and words look heavier on screen: his CAD export stacks each line several times. Widths are the same; on paper they print the same.";
const OPEN_CIRCLE = "Every terminal is the plain open circle (Isaiah's ruling, 2026-10-01); Schneider's screw terminals are slashed circles.";
const FIX = "Rebuilt one to one with the page after the independent door audit (audit/doors.md, doors-2.md); every change is listed in audit/doors-fixes.md.";

const B4 = { pdf: "se011", page: 83, job: "b4" };
const G1 = { pdf: "se011", page: 87, job: "g1" };
const B3 = { pdf: "galaxy", page: 127, job: "b3" };
const D2 = { pdf: "galaxy", page: 129, job: "d2" };
const ceilingAt = (x) => ({ s: [x, 72], ours: { tag: "ceiling", at: "start" } });
const jbAt = (x) => ({ s: [x, 360], ours: { tag: "junctionBox", at: "topLeft" } });
const dev = (id, x) => ({ s: [x, 684], ours: { tag: `device:${id}`, at: "topLeft" } });

const B4_REX = "Flag for Isaiah: SE-011 labels the REX pair it splices to the button's NO pole Red / Black, the pair its own device end lands on the motion sensor's power. Spliced there the button would short the sensor's supply, so Plot splices the pair that lands on relay 1 (Green / White). Words differ only there.";

export const HARDWARE_REVIEW = [
  { ...B4, name: "b4-whole", title: "Door Type B4 (maglock, REX motion, push button), whole detail", rect: [490, 22, 865, 782], ...ceilingAt(559.1),
    changed: `${FIX} Lock power and REX spliced in the junction box exactly as SE-011 (L4, E1, D1); SE-011's reader, door, heights, words and layout.`,
    justified: [B4_REX, OPEN_CIRCLE, RENDER] },
  { ...B4, name: "b4-elevations", title: "B4 elevations: cage door", rect: [540, 40, 860, 182], ...ceilingAt(559.1),
    changed: `${FIX} Mesh of 6 x 11 heavy cells, trim plates at 42", bubbles and conduits where SE-011 has them, Floor label, both 42" dimensions, six-item key list.`,
    justified: ["Schneider's mesh is a raster fill; Plot draws the same 6 x 11 cells as 1 pt lines.", RENDER] },
  { ...B4, name: "b4-motion", title: "B4 wiring: REX motion detector (Bosch DS160 strip)", rect: [590, 610, 695, 765], ...dev("REX", 596.5),
    changed: `${FIX} E1 to relay 2, L2 over relay 1, the DIP switch strip under the box (1, 3, 7 on).`,
    justified: [OPEN_CIRCLE, RENDER] },
  { ...B4, name: "b4-push-maglock", title: "B4 wiring: push button and maglock", rect: [685, 610, 815, 770], ...dev("PB", 691.6),
    changed: `${FIX} Button drawn as SE-011's NO / NC plunger with bare leads on D1; maglock door contact on White, Black, Red as SE-011.`,
    justified: [RENDER] },
  { ...G1, name: "g1-whole", title: "Door Type G1 (strike, REX motion), whole detail", rect: [58, 22, 430, 782], ...ceilingAt(100.1),
    changed: `${FIX} No L4 (the strike's leads rise to an open peak, power by others), A1's Door Operation text, Arial Bold heading.`,
    justified: [OPEN_CIRCLE, RENDER] },
  { ...G1, name: "g1-elevations", title: "G1 elevations: storefront glass door", rect: [80, 40, 340, 182], ...ceilingAt(100.1),
    changed: `${FIX} Narrow frame with rails, hatch upper left and lower right, pull and L bar, 4-1-3 on the head with one conduit, home run from the box's side.`,
    justified: [RENDER] },
  { ...G1, name: "g1-wiring", title: "G1 wiring", rect: [85, 280, 345, 770], ...jbAt(98.6),
    changed: `${FIX} "Cable Label:" inside the column next to the CR tag, L2 Green and White slanting into relay 1, DIP switch strip, "Electric Lock".`,
    justified: [OPEN_CIRCLE, RENDER] },
  { ...B3, name: "b3-whole", title: "Door Type B3 (pair, exit devices), whole detail", rect: [400, 22, 756, 782], ...ceilingAt(418.5),
    changed: `${FIX} Galaxy's 8-pin reader, GRI 6644-1 assemblies on L2 (split to both leaves in the box) and on L3 (contacts in series), two 10-pin hinges, -310-Ryyzz labels.`,
    justified: [OPEN_CIRCLE, RENDER] },
  { ...B3, name: "b3-elevations", title: "B3 elevations: pair", rect: [405, 40, 700, 182], ...ceilingAt(418.5),
    changed: `${FIX} Meeting stiles as one line (no astragal), reader on the right, 5-3-4-5 at 42" and 1-1 at the head, 1", 1/2" and 3/4" callouts.`,
    justified: [RENDER] },
  { ...D2, name: "d2-whole", title: "Door Type D2 (overhead door), whole detail", rect: [650, 22, 972, 782], s: [670.5, 162], ours: { tag: "floor", at: "start" },
    changed: `${FIX} No ceiling, no junction box in the wiring, Galaxy's Door Operation words, armored cable from the low box, title all Calibri Bold.`,
    justified: ["Galaxy's revision deltas (triangle 2) are job marks and are not carried into a library typical (Isaiah's ruling).", RENDER] },
  { ...D2, name: "d2-wiring", title: "D2 wiring", rect: [670, 560, 960, 770], ...dev("CR", 688.5),
    changed: `${FIX} GRI 6644-1 assembly on L3, "Door Contact", "Push Button (by other)", operator "Open / Input" in the box.`,
    justified: [OPEN_CIRCLE, RENDER] },
  { pdf: "madison", page: 76, job: "t1", name: "t1-turnstile-io", title: "Turnstile T1: controller I/O against 550 Madison's Gunnebo access card", rect: [700, 330, 1010, 490], s: [900, 360], ours: { tag: "device:TS", at: "topLeft" },
    changed: `${FIX} Terminal words as Madison's Gunnebo access card and DTC card (Ground ... General Alarm, 24VDC, Common); FACP on E2 (Madison: 2C#18AWG), valid outputs on E1 (Madison: L4), General Alarm on D1 with its two spares, Madison's labels.`,
    justified: ["550 Madison draws the turnstile as a panel termination sheet, not a door column; Plot draws it as an EDC typical, so only the terminal words, cables and landings compare.", OPEN_CIRCLE] },
];

export const PLOT_ONLY = [
  { job: "a1-osdp", name: "a1-osdp-whole", title: "Door Type A1-OSDP (EDC's copy of A1, OSDP reader)", changed: "EDC library typical (library A3): SE-011's A1 with only the reader swapped for the 4-wire OSDP reader, on EDC's 3'-0\" x 7'-0\" door.", justified: [] },
  { job: "d5", name: "d5-whole", title: "Door Type D5 (cage gate: reader, strike, contact, push button)", changed: "EDC preset on the cage door context. The push button breaks the fail-safe strike's power on its NC pole and sends REX on its NO pole, spliced in the junction box as SE-011 B4.", justified: [] },
  { job: "g5", name: "g5-whole", title: "Door Type G5 (automatic sliding glass door)", changed: "EDC preset: bi-parting glass slider, operator open input on D1 (Red/Black, White/Green spare), glass-break detector on its own L2 cable.", justified: ["No sliding door typical in the four Schneider jobs (Galaxy G6 is a revolving door)."] },
  { job: "a6", name: "a6-verkada-whole", title: "Door Type A6 (Verkada: AD34 reader, electric strike, door contact, REX motion sensor)", changed: "EDC library typical: Verkada AD34 on an AC12, AC42 or AC62. Lock wet on the door relay NO and COM, To Access Control Panel. REX motion sensor's relay 1 to REX1 and GND, its power from 12V+ and 12V− in the AUX block (AC42, AC62) or 12V Out on the AC12, which needs PoE+, PoE++ or DC (audit/edc-library-fixes-2.md). Bosch's DS160 strip order, the reader shield note. Every controller landing listed under Door Operation (Verkada's printed words).", justified: ["No Schneider counterpart: Verkada doors are EDC's own (sources in verkada-doors.md)."] },
  { job: "a7", name: "a7-verkada-whole", title: "Door Type A7 (Verkada: AD34 reader, electrified mortise lock with built-in REX)", changed: "A1-OSDP with the Verkada AD34 and the controller's words. No REX device: L2 Green/White to the lock's REX switch through the hinge, Red/Black cut in the box. Lock on NO and COM, To Access Control Panel.", justified: [] },
  { job: "a8", name: "a8-verkada-whole", title: "Door Type A8 (Verkada: AD34 reader, electric strike, door contact, no REX)", changed: "A6 without the REX motion sensor and without L2: mechanical free egress, the K-12 add-on door EDC's jobs call 'no REX'.", justified: [] },
  { job: "b5", name: "b5-verkada-whole", title: "Door Type B5 (Verkada: maglock, REX motion sensor and push button, wired as B4)", changed: "B4's safe wiring on a Verkada controller: the fail-safe maglock wet on NC and COM; motion relay 2 and the button's NC pole break lock power in the box; relay 1 and the button's NO pole on the REX pair (Green/White) to REX1.", justified: ["Five crossings where the splice rows run across the in-box cables, as B4 has them; the REX-pair jumpers splice like color to like color, so they no longer cross each other."] },
  { job: "a9", name: "a9-verkada-intercom-whole", title: "Door Type A9 (Verkada main-entrance intercom door: the TD53 with its built-in reader is the door's controller; electric strike, door contact, REX motion sensor)", changed: "Rewired per the 2026-10-02 ruling (typicals-decisions.md): the TD53 is the door's own controller, wired as its install guide p.20 shows. A1 PoE home run to the switch. L3 door contact on IN 1 and GND, L2 REX relay on IN 2 and GND (Red and Black spare). E1 from relay 1 NO and COM to the lock power supply's trigger input. L4 strike on the supply's output, fail secure on NO and COM. E2 brings the sensor's 12 VDC from the supply's AUX. No RS-485 to a panel. Top of the intercom no higher than 48 in.", justified: ["No Schneider counterpart: the intercom door is EDC's own.", "The circuit checker flags relay 1 as an exposed release on the unsecured side. A9 keeps it as a written exception: it is Verkada's own wiring, and the supply sits on the secure side."] },
  { job: "t1", name: "t1-whole", title: "Turnstile Type T1, whole detail", changed: "EDC preset: pedestal lane, entry and exit readers, controller I/O with 550 Madison's words and cables.", justified: [] },
];
