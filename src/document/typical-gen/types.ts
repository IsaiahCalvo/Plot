/**
 * Input and output shapes for the typical generator.
 *
 * A Typical is generated from data, never drawn by hand: the door or wall
 * context, the parts with their mounting heights and terminals, and the
 * cables that join terminals. Output is paper-inch geometry (y grows down)
 * that can later drop onto a detail sheet.
 */

/** What a mounting height is measured from. */
export type HeightRef = "floor" | "frameTop" | "ceiling";

/**
 * A mounting height. `floor`: inches above finished floor to the part's
 * centre. `frameTop`: inches above (+) or below (-) the top of the door
 * frame opening. `ceiling`: inches below the finished ceiling (+ is down).
 */
export interface Mount {
  heightIn: number;
  ref: HeightRef;
}

/** Where a part sits on the elevation, left to right. */
export type Slot =
  | "wallLatch" // on the wall beside the latch jamb (readers, intercoms)
  | "wallHinge" // on the wall beside the hinge jamb
  | "frameHead" // in the frame head (door contacts)
  | "hingeJamb" // in the hinge jamb (power transfer hinges)
  | "latchEdge" // in the door's latch edge (mortise locks)
  | "latchJamb" // in the latch jamb of the frame (electric strikes)
  | "overDoor" // on the wall above the frame head (REX motion sensors)
  | "aboveCeiling" // junction boxes, outlets over the ceiling
  | "ceiling" // in the ceiling plane (dome cameras, ceiling speakers)
  | "operatorHead" // operator header over the opening (sliding door operator, roll-up operator)
  | "floor" // in the floor at the opening (overhead door contact on armored cable)
  | "wall" // on a plain wall (AV: wall speakers, horns, strobes, call switches)
  | "backboard"; // head-end equipment on the plywood backboard or in a rack

/** Which face of the door the part shows on. */
export type Face = "entry" | "exit" | "both";

export type PartKind =
  | "cardReader"
  | "doorContact"
  | "rex"
  | "lock"
  | "strike"
  | "mountKit"
  | "powerTransfer"
  | "junctionBox"
  | "telecomOutlet"
  | "camera"
  | "intercom"
  | "maglock"
  | "pushButton"
  | "exitDevice"
  | "glassBreak"
  | "turnstile"
  | "powerSupply"
  | "doorOperator"
  | "actuator"
  | "other"
  // AV / paging typicals (family V).
  | "speaker"
  | "horn"
  | "strobe"
  | "siren"
  | "attenuator"
  | "callSwitch"
  | "amplifier"
  | "pagingInterface"
  // Camera typicals (chain wiring): parts between the home run and the camera.
  | "surgeProtector"
  | "mediaConverter"
  | "mainUnit"
  | "sensorUnit"
  | "networkSwitch";

/**
 * How the conductor is held. Data only: every terminal draws as the same open
 * circle (IEEE 315 / ANSI terminal), whatever holds the wire.
 */
export type TerminalKind = "screw" | "spring" | "plain";

export const TERMINAL_KINDS: readonly TerminalKind[] = ["screw", "spring", "plain"];

export interface Terminal {
  /** Unique id on the part, used by connections, e.g. "RS-485:A". */
  name: string;
  /** Screw, spring or plain. Omitted: screw, or a flying lead when `lead` is set. */
  kind?: TerminalKind;
  /** Words printed on the product when they differ from `name` (two "Relay 1" pins). */
  text?: string;
  /** Pin number as printed on the product, if any. */
  pin?: string;
  /** Pigtail colour when the device has flying leads instead of screws. */
  lead?: string;
  /** First terminal of a new terminal block on the product: a pitch of space before it (Bosch DS160: power/inputs, then relays). */
  blockStart?: boolean;
  /**
   * AV wiring: the terminal is a jack a cord plugs into (RJ45, an RJ11
   * modular jack, a barrel power jack) or a cord wired into the chassis,
   * not a screw. `text` is the word printed by it ("ETHERNET", "FXS/FXO").
   */
  jack?: "rj45" | "rj11" | "barrel" | "cord";
  /** AV wiring: name of the printed terminal strip this terminal starts (UTI1 "AUX CONTACT", "TONES"), printed under the strip. */
  strip?: string;
}

export interface PartSpec {
  /** Short id used by connections, e.g. "CR". */
  id: string;
  kind: PartKind;
  /** Words for the key and the wiring box, e.g. "Card Reader". */
  label: string;
  /**
   * Screw terminals drawn inside printed terminal blocks, as SE-011 SEC-L07
   * draws the Bosch DS160: each block a 6.75 pt strip under the box top,
   * terminals in it, words below it in Calibri.
   */
  terminalBlocks?: boolean;
  /**
   * The wiring-box name as set lines, when the drawing breaks it on purpose
   * (SE-011: "Electric Lock w/" / "Built-in REX Switch"). Without it the name
   * wraps to its box.
   */
  nameLines?: readonly string[];
  /** Maker and model, e.g. "HID, RP40". Placeholder until the library fills it. */
  productId: string;
  byOthers?: boolean;
  /** Real size in inches: width, height, depth (depth is the protrusion). */
  size: { w: number; h: number; d: number };
  mount: Mount;
  slot: Slot;
  face: Face;
  /**
   * Which leaf of a pair of doors the part is on. Active (default) is the
   * leaf on the hinge side the context names; inactive is its mirror.
   */
  leaf?: "active" | "inactive";
  /** Operable parts must stay in the 15"–48" AFF reach range. */
  operable?: boolean;
  /** Higher keeps its spot in a collision; the lower one moves. Default 0. */
  priority?: number;
  /** Parts that pass wires through (hinges) or hold jacks (outlets). */
  /** remote: shown only in the wiring (the next speakers on a line); takes no room on the views. */
  role?: "device" | "passThrough" | "enclosure" | "inEnclosure" | "remote";
  terminals: Terminal[];
  /** Inside the device box: switch or coil pictures, grouped by terminals. */
  internals?: Internal[];
  /** Words written sideways in the box, e.g. "When the door is open". */
  /** AV wiring: a factory shorting clip between two adjacent screws (Bogen TPU COM and GND), drawn round both, not as a wire. */
  clip?: [string, string];
  boxNote?: string;
  /** Draw a floor-to-centre height dimension on the elevation. */
  dimension?: boolean;
  /** Words in the keyed list when they differ from `label`, e.g. "Axis, Fixed Camera, P3265-LV". */
  keyText?: string;
  /** False: no circled key number, the part is named by a callout instead. */
  keyed?: boolean;
  /**
   * Draw every terminal the product has. By default the wiring diagram shows
   * only the terminals the typical uses (plus pigtails, which exist either way).
   */
  showAllTerminals?: boolean;
  /**
   * A code band the part's center must stay in, beside ADA: NFPA 72 puts a
   * wall strobe's lens 80–96 in AFF. Heights never leave it; an override
   * outside it is a conflict.
   */
  codeBand?: { minIn: number; maxIn: number; rule: string; /** Height of the part that must sit wholly inside the band (a strobe lens); omitted = the centre only. */ spanIn?: number };
  /** On a 25 V or 70 V speaker line: the tap the installer sets, in watts. */
  tapWatts?: number;
  /** AV wiring: the tap as the box prints it under the name, e.g. "Tap: 1 W @ 70 V" or "Tap: Position 4 (7.5 W @ 70 V)". */
  tapText?: string;
  /** AV wiring: the strip terminal the line's hot lands on (the transformer art is wired from it). */
  tapTerminal?: string;
  /**
   * The line art drawn for this part in the views. Camera typicals: a symbol
   * id (Axis's vector art in symbols/camera-art.ts, or a shape from
   * camera-shapes.ts). AV typicals: the mounting hardware picture
   * ("backCan", "tileBridge", "rails", "backBox", "weatherBox", "backboard").
   */
  art?: string;
  /** Chain wiring: the enclosure part (dashed box) this part sits in. */
  within?: string;
  /** Camera typicals: what a mount kit does in the mounting views. */
  mountRole?: "recessed" | "pendant" | "arm" | "bracket" | "box" | "pipe" | "lens";
}

/** A small picture inside a device box, drawn under the named terminals. */
export interface Internal {
  kind: "contactNO" | "contactNC" | "coil" | "jack";
  terminals: string[];
  caption?: string;
}

/** One end of a wire: a part's terminal. */
export interface TermRef {
  part: string;
  terminal: string;
}

/** An end-of-line or other resistor the product calls for at the device. */
export interface Resistor {
  ohms: number;
  /** Series: in line with the conductor. Parallel: across two terminals. */
  mode: "series" | "parallel";
  /** For parallel: the other terminal the resistor spans to. */
  across?: string;
}

/** One conductor of a cable landing on one or more terminals. */
export interface Conductor {
  color: string;
  /**
   * Several terminals = the conductor lands on each (parallel). Empty = a spare
   * conductor: it breaks out in the junction box and stops there (SE-011's
   * red and black in the REX cable).
   */
  to: TermRef[];
  /**
   * Meant to land nowhere: cut and left in the box. A conductor with no
   * landing and no `spare` is a mistake the terminal editor warns about.
   */
  spare?: boolean;
  resistor?: Resistor;
}

export interface CableSpec {
  id: string;
  /** Cable type code from the legend, e.g. "L1", "A1". */
  code: string;
  /** Cable label pattern, e.g. "CR-D-xx-yy". Empty = no label box. */
  label?: string;
  /** Home-run end words, e.g. "To Access Control Panel". Omit for local cables. */
  home?: string;
  /** Local cable start part (e.g. patch cord from the telecom outlet). */
  from?: string;
  /** Pass-through parts in order (e.g. the power transfer hinge). */
  via?: string[];
  /** Words on the tick instead of the code, e.g. "CAT6 Patch Cord". */
  tickText?: string;
  /** No conductors: the whole cable plugs into `plugTo` (RJ45 and similar). */
  plugTo?: string;
  /** Chain wiring: the plug drawn at each end. Default RJ45; BNC for coax; none for fiber or a wire. */
  connector?: "rj45" | "bnc" | "none";
  /** AV wiring: a cord that stays inside its rack (to the rack power strip): its words sit inside the rack, not at the top. */
  inRack?: boolean;
  conductors: Conductor[];
}

/** A link between two device terminals, used to put devices in series. */
export interface Jumper {
  a: TermRef;
  b: TermRef;
  color?: string;
}

/**
 * The opening a door typical shows. `pair`: two leaves meeting at an
 * astragal, the active leaf on `hingeSide`. `slider`: an automatic sliding
 * glass door with its operator header. `gate`: a mesh cage door or gate.
 * `overhead`: an overhead or roll-up door. `turnstile`: a pedestal lane.
 */
export type Opening = "single" | "pair" | "slider" | "gate" | "overhead" | "turnstile";

/** A door opening seen in elevation. Inches. */
export interface DoorContext {
  kind: "door";
  /** Default single. */
  opening?: Opening;
  /** Glass lite in each leaf (aluminum storefront), drawn with Schneider's hatch marks. */
  glass?: boolean;
  /** Door leaf size, from the job's door schedule or the architect. Default 36 x 84 (3'-0" x 7'-0"). */
  widthIn: number;
  heightIn: number;
  /** Frame face width (jambs and head). */
  frameIn: number;
  /** Hinge side as seen from the entry (unsecured) side. */
  hingeSide: "left" | "right";
  ceilingIn: number;
  /**
   * Wall shown each side of the frame. Omitted: chosen so the view is as wide
   * as the door is tall (SE-011's 42 x 96 door shows 24 in of wall, a square view).
   */
  wallIn?: number;
  /** Conduit callout, e.g. `3/4" Conduit`. */
  conduit?: string;
}

/** A ceiling section for ceiling-mounted devices (cameras). Inches. */
export interface CeilingContext {
  kind: "ceiling";
  ceilingIn: number;
  /** Clear space from finished ceiling to the underside of the slab. */
  plenumIn: number;
  /** Ceiling tile thickness. */
  tileIn: number;
  /** Width of the section shown. */
  spanIn: number;
  caption: string;
  /**
   * Mounting views drawn side by side, each from the same parts list
   * (SE-011 N1: recessed and surface). Omitted = one recessed view titled `caption`.
   */
  views?: CeilingView[];
  /** Callout lines for the home cable, e.g. ["CAT6 Cable", `thru J-hooks or 3/4" conduit`]. */
  homeCallout?: string[];
}

/**
 * How the camera is held in one mounting view. `recessed` and `surface` are
 * ceiling mounts (SE-011 N1); the rest are drawn by camera-view.ts.
 */
export type MountKind =
  | "recessed" // in a ceiling tile or hard ceiling, mount kit above
  | "surface" // on a box under the slab or ceiling
  | "pendant" // on a pipe hung from the slab (through the finished ceiling if any)
  | "recessedWall" // box in the wall, camera on its face
  | "surfaceWall" // conduit and box on the wall face
  | "wallArm" // wall bracket, camera hung from its pendant kit
  | "corner" // corner bracket on an outside corner, then the arm
  | "pole" // pole bracket strapped to a pole, then the arm
  | "soffit" // under a soffit or eave, at the head of a window wall
  | "elevatorCab" // in the cab ceiling, main unit or converter on the cab roof
  | "elevatorCorner" // corner camera in the cab ceiling corner
  | "topSurface" // standing on a horizontal surface (door canopy, revolving door top)
  | "pinhole"; // sensor head in the wall, main unit above the ceiling

/** Where a callout in a mounting view points. */
export type CalloutTarget = "camera" | "mount" | "box" | "outlet" | "patch" | "cable" | "conduit" | "surface" | "surge" | "unit";

export interface CeilingView {
  mount: MountKind;
  caption: string;
  /** What the wall or ceiling is made of; sets its hatch. Default drywall (walls) or concrete slab. */
  substrate?: "drywall" | "concrete" | "stone" | "glass" | "metal" | "panel";
  /** Outdoor: weather-rated conduit, "Exterior | Interior" on a wall. */
  exterior?: boolean;
  /** A finished (drop) ceiling under the slab. Default: on for recessed and wall views. */
  finishedCeiling?: boolean;
  /** Words on the main surface, e.g. "Stone Wall", "Outdoor Panel", "Cab Roof". */
  surfaceLabel?: string;
  /** Conduit words, e.g. `3/4" Conduit to above finished ceiling`. Omitted: none drawn. */
  conduit?: string[];
  /** Extra or replacement callouts, e.g. { target: "surface", lines: ["See Note 1"] }. */
  callouts?: { target: CalloutTarget; lines: string[] }[];
}

/**
 * AV and paging views, side by side (Plot's V family): ceiling sections for
 * ceiling speakers (lay-in tile, gypsum board), wall sections for wall
 * devices (heights dimensioned to centre), and the head-end rack elevation.
 * Inches.
 */
export interface AvContext {
  kind: "av";
  /** Finished ceiling, inches above finished floor. */
  ceilingIn: number;
  /** Finished ceiling to the underside of the slab. */
  plenumIn: number;
  views: AvView[];
  /** Callout on the field cable in the views, e.g. ["16/2 Speaker Cable", "thru J-hooks"]. */
  cableCallout?: string[];
}

export interface AvView {
  /** tile: lay-in ceiling with tile bridge; hardLid: drywall with back can on rails; wall / outdoor: wall elevation; backboard: head-end. */
  mount: "tile" | "hardLid" | "wall" | "outdoor" | "backboard" | "rack";
  caption: string;
  /** Parts drawn in this view, by id. Omitted: every part whose slot suits the view. */
  parts?: string[];
  /** Width of wall shown, inches (wall, outdoor and backboard views). */
  widthIn?: number;
  /** Wall section style: SEC-O01 N2's narrow gray wall (default) or SEC-M01 M3's hatched wall with "Wall" under it. */
  wall?: "gray" | "hatched";
}

export type Context = DoorContext | CeilingContext | AvContext;

/**
 * A line drawn the way paging lines are wired: a trunk cable with a parallel
 * drop to each device (Bogen's own parallel drawing), never a chain through
 * the devices. Used for 25 V / 70 V speaker lines, CAN buses and head-end
 * links instead of the Schneider fan-out.
 */
export interface AvLine {
  /** The cable (in `cables`) whose code, label, home words and conductor colors the line uses. */
  cable: string;
  /** Where the line starts. Omitted: a home run from the top. Else a device's terminals, one per conductor. */
  from?: { part: string; lands: (string | null)[] };
  /** Devices fed in parallel, left to right; one terminal per conductor (null = not landed there). */
  drops: { part: string; lands: (string | null)[] }[];
  /** Words at the far end of the trunk, e.g. "To Next Speaker". */
  end?: string;
  /**
   * PoE home run: the cable lands on a Telecom Outlet in the device's box and
   * a CAT6 patch cord runs from the outlet to the device's jack (SE-011 N1).
   */
  outlet?: boolean;
  /** Name of the box the PoE home run lands on, when not a "Telecom Outlet" (a rack's "Patch Panel"). */
  outletLabel?: string;
}

export interface TypicalSpec {
  /** Family letter plus number, e.g. "A1". */
  code: string;
  /** "Door Type A1 Layout and Wiring". */
  title: string;
  context: Context;
  parts: PartSpec[];
  cables: CableSpec[];
  jumpers?: Jumper[];
  /** Cable label rule explanation, e.g. ["Cable Label:", "xx-Floor Number", ...]. */
  labelLegend?: string[];
  /** Door Operation or Note paragraphs: heading then paragraphs. */
  notes?: { heading: string; paragraphs: string[] };
  /** AV: an Operation block above the notes, as SEC-M01 M3's "Local Alarm Operation" / "Activation: ...". */
  operation?: { heading: string; paragraphs: string[] };
  /** Job overrides of mounting heights, by part id. */
  overrides?: Record<string, Mount>;
  /** Body typeface: SE-011 sets door details in Calibri, camera details in Arial. Default calibri. */
  font?: "calibri" | "arial";
  /** Minimum gap between parts on the elevation. Inches. Default 2. */
  clearanceIn?: number;
  /** AV lines: when set, the wiring diagram draws these trunks and drops instead of the junction-box fan-out. */
  avLines?: AvLine[];
  /**
   * Device boxes left to right in the wiring diagram, by part id, when the
   * cable order alone would not give it (a lock circuit through a sensor relay
   * and a push button needs them side by side). Parts not named follow.
   */
  deviceOrder?: string[];
  /**
   * Wiring diagram layout. `fanout` (default): home runs fan out to device
   * terminals (doors, N1). `chain`: one cable passes from part to part down
   * a column (outlet, surge protector, media converter, main unit, camera),
   * as Schneider draws most camera typicals (camera-wiring.ts).
   */
  wiringLayout?: "fanout" | "chain";
}
