// Review regions for the hardware presets (2026-10-01 hardware round), on the
// Schneider pages they follow. Same fields as review-regions.mjs, plus `pdf`:
// se011 (Rock Center), galaxy (Galaxy Core and Shell), madison (550 Madison).
// Anchors measured with PyMuPDF get_drawings(): junction boxes, device boxes,
// ceiling and floor lines.

const RENDER = "Schneider's lines and words look heavier on screen: his CAD export stacks each line several times. Widths are the same; on paper they print the same.";
const DOOR = "Plot's default door is 3'-0\" x 7'-0\" with a 2\" frame; Schneider's elevations are 3'-6\" x 8'-0\" with a 3\" frame. Both use the 72 pt leaf, so the view is a little narrower.";
const OPEN_CIRCLE = "Every terminal is the plain open circle (IEEE 315), as decided for A1; Schneider's screw terminals are slashed circles.";

const B4 = { pdf: "se011", page: 83, job: "b4" };
const G1 = { pdf: "se011", page: 87, job: "g1" };
const B3 = { pdf: "galaxy", page: 127, job: "b3" };
const D2 = { pdf: "galaxy", page: 129, job: "d2" };
const ceilingAt = (x) => ({ s: [x, 72], ours: { tag: "ceiling", at: "start" } });
const jbAt = (x) => ({ s: [x, 360], ours: { tag: "junctionBox", at: "topLeft" } });
const dev = (id, x) => ({ s: [x, 684], ours: { tag: `device:${id}`, at: "topLeft" } });

export const HARDWARE_REVIEW = [
  { ...B4, name: "b4-whole", title: "Door Type B4 (maglock, REX motion, push button), whole detail", rect: [490, 22, 865, 782], ...ceilingAt(559.1),
    changed: "New preset from SE-011 SEC-L03 B4: cage door, card reader, Securitron M62 class maglock with built-in door position switch, Bosch DS160 REX motion sensor, pneumatic push button, junction box.",
    justified: [
      "Lock power: Schneider splices L4, E1 and D1 in the junction box. Plot draws the same circuit as two links at the devices (relay 2 of the motion sensor, then the button's NC contact, then the lock's red lead), the way SE-011 SEC-L02 links a pair's contacts, because each device keeps its own cable and nothing crosses.",
      "Schneider ties the push button's NO pair into the REX cable. That tie has to cross the lock loop on paper (every route crosses it), so Plot leaves the NO pair as spare leads; the motion sensor's relay 1 gives the REX signal and the button drops lock power directly, which IBC 1010.2.11 requires anyway.",
      "No separate D1/E1 cables: the motion sensor's relay 2 and the button sit on the L4 loop.",
      DOOR, RENDER] },
  { ...B4, name: "b4-elevations", title: "B4 elevations: cage door", rect: [540, 40, 860, 182], ...ceilingAt(559.1),
    changed: "Cage (mesh) door drawn as SE-011 draws it: sixteen rows of square cells inside the leaf frame. Maglock at the head on the secure side, motion sensor over the door, push button 42\" beside the latch jamb.",
    justified: ["Schneider's mesh is a fill pattern; Plot draws the cells as 0.25 pt lines of the same pitch.", "Push button at 42\" (ADA reach), where Schneider shows it level with the reader.", DOOR, RENDER] },
  { ...B4, name: "b4-motion", title: "B4 wiring: REX motion detector (Bosch DS160 strip)", rect: [590, 610, 695, 765], ...dev("REX", 596.5),
    changed: "All twelve DS160 terminals in SE-011's two printed blocks (power, R, D, tamper; then the two relays), 6.75 pt pitch, two pitches between blocks, words in Calibri from 11.08 pt down, box 90 pt wide as Schneider's 90.56 pt.",
    justified: [OPEN_CIRCLE, "Schneider's L2 Green and White slant across the box to relay 1; Plot fans them above the box and drops them straight.", RENDER] },
  { ...B4, name: "b4-push-maglock", title: "B4 wiring: push button and maglock", rect: [685, 610, 815, 770], ...dev("PB", 691.6),
    changed: "Form Z button: White/White NO, Red/Red NC, as SE-011 and Columbia draw it. Maglock leads are Securitron's: Red +, Black 0 V, Blue/Yellow/Brown door switch.",
    justified: ["Schneider's maglock box shows White/Black/Red door switch leads; Securitron's M62 instructions (PN 500-10420, 5.3.5) give Blue, Yellow (common), Brown, which Plot uses.", RENDER] },
  { ...G1, name: "g1-whole", title: "Door Type G1 (strike, REX motion), whole detail", rect: [58, 22, 430, 782], ...ceilingAt(100.1),
    changed: "New preset from SE-011 SEC-L07 G1: storefront glass door, card reader, door contact, electric strike, DS160 motion sensor, junction box. Cable and device order as Schneider's.",
    justified: ["Schneider draws the strike's leads up to an open loop (power by others); Plot draws L4 from the lock power supply.", DOOR, RENDER] },
  { ...G1, name: "g1-elevations", title: "G1 elevations: storefront glass door", rect: [80, 40, 340, 182], ...ceilingAt(100.1),
    changed: "Glass lite in the leaf with Schneider's two pairs of hatch strokes.",
    justified: ["Schneider's exit view shows a pull handle; Plot draws hardware only as key bubbles, plus the lever on the entry face.", DOOR, RENDER] },
  { ...G1, name: "g1-wiring", title: "G1 wiring", rect: [85, 280, 345, 770], ...jbAt(98.6),
    changed: "Reader, motion detector, strike, contact in Schneider's order; L1, L2, L4, L3 columns over their devices.",
    justified: [OPEN_CIRCLE, "L4 is drawn (Schneider leaves the strike's power to others).", RENDER] },
  { ...B3, name: "b3-whole", title: "Door Type B3 (pair, exit devices), whole detail", rect: [400, 22, 756, 782], ...ceilingAt(418.5),
    changed: "New preset from Galaxy SEC-L03 B3: pair of doors under an astragal, a door contact and an exit device on each leaf, a power transfer at each hinge edge.",
    justified: [
      "Galaxy uses electrified trim on one leaf; EDC's version retracts the active leaf's latch electrically (Von Duprin QEL), on L4 from its PS914 power supply.",
      "Galaxy splices the two leaves' REX switches into one L2 through a resistor assembly; Plot gives each bar its own REX input (the panel has two per door) so nothing crosses.",
      "The two contacts are in series, linked at the devices as SE-011 SEC-L02 B1 links them.",
      "Inactive leaf: Von Duprin EPT-2 (two wires), as the Von Duprin booklet calls for; Galaxy draws a second 8-wire hinge.",
      DOOR, RENDER] },
  { ...B3, name: "b3-elevations", title: "B3 elevations: pair with astragal", rect: [405, 40, 700, 182], ...ceilingAt(418.5),
    changed: "Pair drawn with the astragal (1-1/2 in flat bar over the meeting stiles), a lever on each leaf on the entry face, push bars on the exit face, hinges on both jambs.",
    justified: ["Galaxy draws the meeting stiles as one line; the task asks for the astragal.", DOOR, RENDER] },
  { ...D2, name: "d2-whole", title: "Door Type D2 (overhead door), whole detail", rect: [650, 22, 972, 782], s: [670.5, 162], ours: { tag: "floor", at: "start" },
    changed: "New preset from Galaxy SEC-L05 D2: roll-up door with sixteen sections, floor contact on armored cable, card reader outside, push button inside, roll-up operator open input.",
    justified: [
      "Plot runs the cables through a junction box over the ceiling, as every other Schneider door does; Galaxy's D2 wiring shows the cables with no box.",
      "Galaxy's resistor assembly (GRI 6644-1, 1 kΩ series and 1 kΩ across) is drawn with Plot's resistor symbols at the contact.",
      RENDER] },
  { ...D2, name: "d2-wiring", title: "D2 wiring", rect: [670, 560, 960, 770], ...dev("CR", 688.5),
    changed: "Reader, contact, push button, operator in Galaxy's order; contact Red NO / Black C / White NC; button White NO / Black C / Red NC; operator open input on D1.",
    justified: ["Galaxy's reader is its 8-pin Wiegand block; Plot's D2 uses the OSDP reader of A1.", OPEN_CIRCLE, RENDER] },
  { pdf: "madison", page: 76, job: "t1", name: "t1-turnstile-io", title: "Turnstile T1: controller I/O against 550 Madison's Gunnebo access card", rect: [700, 330, 1010, 490], s: [900, 360], ours: { tag: "device:TS", at: "topLeft" },
    changed: "New preset. Input words Enter, Exit, Ground, FACP, General Alarm, 24VDC, Common are the Gunnebo cards' (550 Madison SEC-T04).",
    justified: ["550 Madison draws the turnstile as a panel termination sheet, not a door column; Plot draws it as a typical (pedestal elevation, wiring box), so only the terminal words compare.", "Passage outputs are the generic dry-contact form (dormakaba Alvarado, Boon Edam, 2M); the job's turnstile sheet supplies the printed words."] },
];

export const PLOT_ONLY = [
  { job: "d5", name: "d5-whole", title: "Door Type D5 (cage gate: reader, strike, contact, push button)", changed: "New EDC preset on the cage door context (SE-011 B4's mesh door).", justified: [] },
  { job: "g5", name: "g5-whole", title: "Door Type G5 (automatic sliding glass door)", changed: "New EDC preset: bi-parting glass slider with its operator header, operator open input, door contact where the panels meet, glass-break detector.", justified: ["No sliding door typical in the four Schneider jobs (Galaxy G6 is a revolving door)."] },
  { job: "t1", name: "t1-whole", title: "Turnstile Type T1, whole detail", changed: "New EDC preset: pedestal lane, entry and exit readers, controller I/O.", justified: [] },
];
