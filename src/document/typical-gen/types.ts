/**
 * Input and output shapes for the typical generator.
 *
 * A Typical is generated from data, never drawn by hand: the door or wall
 * context, the parts with their mounting heights and terminals, and the
 * cables that join terminals. Output is paper-inch geometry (y grows down)
 * that can later drop onto a detail sheet.
 */

import type { PartRatings } from "../part-ratings.ts";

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
  | "display"
  | "microphone"
  | "dsp"
  | "av_control"
  // Camera typicals (chain wiring): parts between the home run and the camera.
  | "surgeProtector"
  | "mediaConverter"
  | "mainUnit"
  | "sensorUnit"
  | "networkSwitch"
  // An IR illuminator beside a camera (KAL-612 fixes 173): drawn and wired where a camera would be, never counted as one.
  | "illuminator"
  // Network typicals: access points and the IDF rack.
  | "accessPoint"
  | "patchPanel"
  | "cableManager"
  | "fiberEnclosure"
  | "ups"
  | "pdu"
  | "rack"
  // Cellular booster typicals: the outdoor (donor) antenna, the indoor (server) antennas, coax splitters and taps.
  | "donorAntenna"
  | "serverAntenna"
  | "splitter"
  // A standby battery a supply charges (Altronix BAT + and −).
  | "battery";

/**
 * How the conductor is held. Data only: every terminal draws as the same open
 * circle (IEEE 315 / ANSI terminal), whatever holds the wire.
 */
export type TerminalKind = "screw" | "spring" | "plain";

export const TERMINAL_KINDS: readonly TerminalKind[] = ["screw", "spring", "plain"];

/** Every jack a terminal can be (Terminal.jack). */
export const JACK_KINDS = ["rj45", "rj11", "barrel", "xlr", "3.5mm", "n", "bnc", "lc", "hdmi", "cord"] as const;
export type JackKind = (typeof JACK_KINDS)[number];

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
   * modular jack, a barrel power jack, an XLR or mini-XLR audio jack, a
   * 3.5 mm audio jack, an N coax connector) or a cord wired into the
   * chassis, not a screw. `text` is the word printed by it ("ETHERNET", "FXS/FXO").
   */
  jack?: JackKind;
  /** AV wiring: name of the printed terminal strip this terminal starts (UTI1 "AUX CONTACT", "TONES"), printed under the strip. */
  strip?: string;
  /**
   * What the terminal does in the circuit, from the product's own sheet. The
   * circuit checker (document/circuit) reads it; it never guesses from the
   * terminal's words. Omitted: unknown, traced but left out of the power checks.
   */
  role?: TerminalRole;
  /**
   * For relay roles: the contact set the terminal belongs to, e.g. "Relay 1".
   * C and NO of one set make a normally open contact, C and NC a normally closed one.
   */
  contact?: string;
  /**
   * A supervised loop input on a panel: an intrusion zone or a bell output.
   * `loop` names it ("Zone 2", "Bell"); `end` is the side of the loop the
   * terminal is on (hi: the zone's HI or + screw, lo: its return). The circuit
   * checker reads the loop at rest through its end-of-line resistor of
   * `eolOhms` and expects each device on it to open or short the loop when it
   * trips (circuit/check-supervision.ts). VISTA-21iP: 2000 ohms on zones 1-8
   * (installation guide 800-25358V1A p. 8), 820 ohms on the bell output (p. 6).
   */
  zone?: { loop: string; end: "hi" | "lo"; eolOhms: number };
}

/**
 * A terminal's part in the circuit (docs/spec/v2/circuit-tracing.md).
 * source+ / source-: the device supplies DC power (a supply's output).
 * power+ / power-: the device takes DC power. power~: takes power either way
 * round (12-24 VAC/VDC, a not-polarized latch retraction). mains: a line cord
 * to building power, by others. signal: inputs, outputs, data pairs, audio
 * lines, I/O commons. data: a jack or port a cord plugs into (RJ45, BNC).
 * relayC / relayNO / relayNC: a dry contact's common, normally open and
 * normally closed terminals. ground: earth (a surge protector's ground lug).
 * battery+ / battery-: a standby battery's terminals, on the battery and on
 * the supply's BAT screws that charge it and that feed the load from it when
 * mains power fails. They pair with each other only, never with a device.
 * audioOut / audioIn: which way audio flows. audioOut drives (a line out, an
 * amplifier's 70 V output); audioIn listens (a line in, an amplifier's TEL
 * BAL input, a speaker's tap). Control inputs such as MUSIC MUTE stay signal.
 * videoOut / videoIn: which way video flows (an HDMI out, a camera's HDMI, an
 * HDBaseT transmitter's input), so a diagram tells an HDMI line from an audio
 * pair (job 108 gap 1).
 */
export type TerminalRole =
  | "source+"
  | "source-"
  | "power+"
  | "power-"
  | "power~"
  | "mains"
  | "signal"
  | "data"
  | "relayC"
  | "relayNO"
  | "relayNC"
  | "ground"
  | "battery+"
  | "battery-"
  | "audioOut"
  | "audioIn"
  | "videoOut"
  | "videoIn";

export const TERMINAL_ROLES: readonly TerminalRole[] = ["source+", "source-", "power+", "power-", "power~", "mains", "signal", "data", "relayC", "relayNO", "relayNC", "ground", "battery+", "battery-", "audioOut", "audioIn", "videoOut", "videoIn"];

/**
 * Wiring the maker puts inside a part at the factory: a link from one of its
 * terminals to another (Altronix AL600ULACM: the supply board's DC output to
 * the ACM8's Power and Control inputs). The circuit checker treats it as a
 * real conductor; the wiring diagram draws it dashed inside the box, never as
 * a jumper outside it. `from` and `to` are terminal names on the same part.
 */
export interface FactoryLink {
  from: string;
  to: string;
  /** Words for the trace and the drawing when "Factory wired" is not enough. */
  note?: string;
}

export interface PartSpec {
  /** Short id used by connections, e.g. "CR". */
  id: string;
  /** How many the key row buys a Device (two panel pairs, two adapters): the drawing may show each, keyed once. Omitted: one. */
  qty?: number;
  kind: PartKind;
  /** Words for the key and the wiring box, e.g. "Card Reader". */
  label: string;
  /** Typeface of the wiring-box name when it is not the body face (SE-011 captions the reader in Arial). */
  nameFont?: "calibri" | "arial";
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
  /**
   * Already on site and kept (the Typical's part row marked existing): the wiring diagram draws its box dashed with
   * "(existing)" under its name, and a cable that lands only on existing parts dashed too, Schneider's way (Waldo gap 6).
   */
  existing?: boolean;
  /**
   * Most current the part draws from a DC supply, in mA, from its datasheet
   * (Verkada AD34: 250, AD34 datasheet p.2). The circuit checker adds it up
   * against the rating of the port that feeds it (CableSpec.homeRatings).
   */
  drawMa?: number;
  /**
   * Power over Ethernet the part takes through its data jack, from its
   * datasheet: the 802.3 class (0-8) and the most watts it draws (HALO 3C:
   * class 3, 11 W, datasheet p.2). Plot checks the watts fit the class and,
   * when the home run names one, the switch port (CableSpec.homePoeW).
   */
  poe?: { class: number; watts: number };
  /** The rest of what it needs and gives, from its sheet: volts in and out, ports, storage (part-ratings.ts). Blank: not known. */
  ratings?: PartRatings;
  /** Real size in inches: width, height, depth (depth is the protrusion). */
  size: { w: number; h: number; d: number };
  /** A video intercom's wall mount, which sets its depth (intercom-mount.ts). Absent: semi-flush. */
  wallMount?: "semiFlush" | "surface";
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
  /** Links the maker wires inside the part at the factory (FactoryLink). */
  factoryWiring?: FactoryLink[];
  /** Screw terminal circles this far under the box top, points (Galaxy D2's operator: 6.75, where pigtail circles sit). Default 3.38. */
  pinY?: number;
  /** Contacts drawn high, plates 18 pt and the bus 31.5 pt under the box top, as beside a coil (Galaxy B3's exit device). */
  compactContacts?: boolean;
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
   * How the part sits on a rack shelf. "upright" (default): it stands as it
   * hangs on a wall, so the elevation shows w x h (Bogen's UTI1). "flat": it
   * lies on its back, so the elevation shows w x d (Algo's 8301, 7.1 x 1.3 in).
   */
  onShelf?: "upright" | "flat";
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
  /**
   * Elevation views (ElevContext): the product stencil model (`honeywell/6160`)
   * and its view drawn at the view's true scale. Omitted: an outline at `size`.
   */
  stencil?: { model: string; view: string };
  /** Chain wiring: the enclosure part (dashed box) this part sits in. */
  within?: string;
  /** Camera typicals: what a mount kit does in the mounting views. */
  mountRole?: "recessed" | "pendant" | "arm" | "bracket" | "box" | "pipe" | "lens";
  /**
   * The wiring box as Schneider measures it, points: box width and each
   * terminal's x from the box's left edge, in terminal order. Omitted: the
   * generator's pitch and padding.
   */
  boxLayout?: { w: number; pins: number[] };
  /** Pigtails land straight on the picture inside the box, with no terminal circle (SE-011 B4 push button). */
  bareLeads?: boolean;
  /** A 10-way DIP switch drawn under the box, switches set ON by number (SE-011 B4 and G1 Bosch DS160: 1, 3 and 7). */
  dipSwitch?: number[];
  /** One plain line under the DIP switch picture saying what the settings do (Isaiah, 2026-10-01). */
  dipNote?: string;
  /** Galaxy's 8-pin reader: terminal words under the leads, pin numbers in a strip along the box bottom. */
  pinRow?: boolean;
  /** Words centred in the box (Galaxy D2's operator: "Open", "Input"). */
  boxCaption?: string[];
  /** Shows this part's key number on the elevation and stays out of the key list (Galaxy D2's second junction box). */
  keyAs?: string;
  /** Elevation placement as the Schneider page draws it. */
  elevation?: PartElevation;
  /** Lifted scenes: the art for one of Schneider's art boxes, by the box's tag, when one product shows two views (a front and a side). */
  sceneArt?: Record<string, string>;
  /** Rack items: the lowest rack unit the item fills (1 at the bottom) and its height in units. */
  rackU?: { at: number; units: number };
  /** Rack items: amps at 120 VAC, summed into the rack's current table. */
  amps?: number;
}

/** Where a part sits on the door elevation when Schneider puts it somewhere the slot rule would not. */
export interface PartElevation {
  /** Real inches from the opening's centre toward the latch side (+) or the hinge side (-). */
  fromCenterIn?: number;
  /** Real inches in from the latch-side edge of the opening (SE-011 A1's door contact: 9), for a part that keeps its
   * place by the latch whatever the door's width. */
  fromLatchIn?: number;
  /** Conduit from the junction box: true forces one (an integrated door contact), false draws none. */
  conduit?: boolean;
  /** The conduit's run out of the junction box, points under the box top (SE-011 B4's run to 5: 2.25). */
  lane?: number;
  /** False: its conduit gets no tap on the conduit callout (Galaxy D2's push button). */
  tap?: boolean;
  /** Fed from another part's bubble instead of the junction box (Galaxy D2: the floor contact from the low box), with a callout on that run. */
  from?: string;
  callout?: string;
  /** False: no push bar drawn across the leaf for an exit device (Galaxy B3). */
  bar?: boolean;
  /** The conduit comes down beside the bubble to its centre height instead of onto its top (SE-011 B4's 1). */
  conduitTo?: "top" | "side";
  /**
   * Its height dimension as Schneider drafts it: the line `dx` points outboard of the bubble's centre (default 15.75;
   * SE-011 G1: 16.88; B4's button: 13.5), and the floor extension from `floor[0]` to `floor[1]` points right of the
   * line (default 5 outboard to 13.25 inboard; G1: -5 to 13.25; B4's button: -5.37 to 5). `gap`: points of white
   * between the bubble's edge and the extension line (default 2.5; SE-011 G1 runs it from the bubble, 0.25).
   */
  dim?: { dx?: number; floor?: [number, number]; gap?: number };
  /** A conduit from this bubble's edge to another part's bubble on the same view, midway up the frame head (Galaxy B3: the pair's two door contacts). */
  linkTo?: string;
}

/** A small picture inside a device box, drawn under the named terminals. */
export interface Internal {
  /** pushButtonZ: SE-011's form Z push button, NO and NC contacts on one plunger, over four leads. */
  kind: "contactNO" | "contactNC" | "coil" | "jack" | "pushButtonZ";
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
  /** Words under the hinge strip for this conductor when they are not its own colour (Galaxy B3: the REX pair's "Wt", "Gn"). */
  hingeColor?: string;
}

export type CableConnector = "rj45" | "bnc" | "lc" | "sc" | "f" | "n" | "sma" | "none";

export interface CableSpec {
  id: string;
  /** Cable type code from the legend, e.g. "L1", "A1". */
  code: string;
  /**
   * The customer (or another trade) furnishes and pulls it; EDC routes and lands it (River Edge gap 5).
   * The Cable Schedule marks it "(by others)" and the Bill of Materials buys none of it.
   */
  byOthers?: boolean;
  /** A cable already pulled and reused (an existing reader pair): drawn dashed. A cable landing only on existing parts is drawn so too. */
  existing?: boolean;
  /** Cable label pattern, e.g. "CR-D-xx-yy". Empty = no label box. */
  label?: string;
  /**
   * What the cable carries, when its code's own words name something else: A45's L1 is the L composite's reader leg,
   * but it carries the intercom's relay to the lock supply's trigger and the motion sensor's power. The Cable Schedule's
   * Cable Type cell prints these words before the code's wire sizes. Omitted: the code's own words.
   */
  carries?: string;
  /**
   * Home-run end words, e.g. "To Access Control Panel". Omit for local cables.
   * A lock cable's home is one of `LOCK_HOMES` (lock-home.ts), chosen per typical.
   */
  home?: string;
  /**
   * What the home end of each conductor is, by colour (the panel's aux power
   * output: "source+"). Omitted: the home end gives what the conductor's own
   * landings take (a conductor landed on a lock's + is fed by a supply's +).
   */
  homeRoles?: Record<string, TerminalRole>;
  /**
   * The terminal each conductor lands on at the home end, by colour, as the
   * panel prints it (a Verkada door port: L4 Red "NO", Black "COM"). The
   * circuit trace reads it ("Access Control Panel NO +"). The wiring prints
   * it in the home part's box, or beside the home words when there is no
   * home part and the notes do not list it. Omitted: the home end is named
   * only by `home`.
   */
  homeTerminals?: Record<string, string>;
  /**
   * The head-end part the home end lands on, by id: a lock power supply
   * (role "remote", slot "backboard"). The wiring draws it as a box at the
   * top of the cable with its `homeTerminals` and `homeRatings`; the door
   * elevation and key list leave it out (home-part.ts). Omitted: a remote
   * backboard part with every `homeTerminals` name is used, if there is one.
   */
  homePart?: string;
  /**
   * The supply rating of each home end that powers something, by colour:
   * which output it is ("reader port", "12V output") and the most it
   * gives, in mA (Verkada AC12 guide p.4: reader port 250 mA, 12V Out 100 mA).
   * Two home ends that name the same port share its rating.
   */
  homeRatings?: Record<string, { port: string; mA: number; /** Volts the output gives, as "12" or "12 or 24" (part-ratings.ts), when the maker states them. */ volts?: string }>;
  /**
   * How a fire alarm cuts this lock cable's power at its home end, in words,
   * when nothing on the sheet does it (Verkada AC42 or AC62: the controller's
   * fire alarm interface; AC12: a fire alarm relay by others in series with
   * L4 Red). The circuit checker needs it, or a fire alarm part on the sheet,
   * before a typical may promise that the lock releases on a fire alarm.
   */
  fireRelease?: string;
  /**
   * Word printed under the cable's cut spare conductors in the junction box
   * (Galaxy SEC-L03 pages 124 and 132: "Spare"). Omitted: SE-011's way, the
   * spares stop short with their colour words only.
   */
  spareLabel?: string;
  /**
   * Drawn at a head end, but run, tagged and counted by the far Device's own Typical: a Purvis rack's dorm remote CAT6,
   * noise sensor pair and beacon light pairs (V48), each already a row of its dorm remote, sensor or speaker. The head
   * end's Cable Schedule, labels and parts list leave it out (KAL-612 fixes 178, blind test set 11 job 03 bug 4).
   */
  fieldRun?: boolean;
  /** Local cable start part (e.g. patch cord from the telecom outlet). */
  from?: string;
  /** Pass-through parts in order (e.g. the power transfer hinge). */
  via?: string[];
  /** Words on the tick instead of the code, e.g. "CAT6 Patch Cord". */
  tickText?: string;
  /** No conductors: the whole cable plugs into `plugTo` (RJ45 and similar). */
  plugTo?: string;
  /**
   * The jack on `plugTo` the cord plugs into, by terminal name, when the part
   * has more than one (HALO 3C: "IN", not "OUT"). A file may also write
   * `plugTo: "SNS:IN"` or `plugTo: { part: "SNS", terminal: "IN" }`.
   */
  plugJack?: string;
  /** The most PoE watts the home end's switch port gives (802.3af 15.4, at 30, bt 60 or 90). Plot checks the PoE parts behind it. */
  homePoeW?: number;
  /** Chain wiring: the plug drawn at each end. Default RJ45; BNC for coax; LC (duplex fiber) into a media converter's SFP; none for a wire. */
  connector?: CableConnector;
  startConnector?: CableConnector;
  endConnector?: CableConnector;
  /** AV wiring: a cord that stays inside its rack (to the rack power strip): its words sit inside the rack, not at the top. */
  inRack?: boolean;
  conductors: Conductor[];
  /** Starts in the junction box at its splices (SE-011 B4's D1 and E1): no home run, no label box. */
  inBox?: boolean;
  /** Conductors broken out inside the junction box, by colour, left to right. Default: every conductor. */
  boxConductors?: string[];
  /**
   * The box conductors the cable's column centres on (default: all of them).
   * Galaxy B3: White/Green sit where Galaxy draws its REX pair, the cut spares
   * fan to the right; SE-011 B4: Green/White stay put, the sensor's power pair
   * runs through on their left.
   */
  boxCenter?: string[];
  /** Column over these terminals' pins (SE-011 B4: L2 over relay 1) instead of over all its landings. */
  columnOver?: TermRef[];
  /** Then this far right of them, points (SE-011 G1: a pitch past the motion sensor's power pins). */
  columnShift?: number;
  /** Side of the code tag's leader. Default: by the neighbouring column. */
  tickSide?: "left" | "right";
  /** Side of the tag a hinge cable carries where it regroups in the box (Galaxy B3: left). Default: as tickSide. */
  boxTickSide?: "left" | "right";
  /** The code tag under a pass-through strip sits this far right of the regroup, points (SE-011 A1's L4: 0.84, on every detail of page 81). */
  stripTagDx?: number;
  /** The breakout over a pass-through strip peaks this far right of the cable line, points (SE-011 A1's L4: -0.34). */
  breakoutDx?: number;
  /** This cable's label box this tall, points, instead of the typical's one height (SE-011 G1's "REX-D-xx-yy": 41.63). */
  labelH?: number;
  /** Side of the top tag's leader, in the junction box (SE-011 B4: L2 on the right). Default left. */
  topTickSide?: "left" | "right";
  /** Home-run words this far right of the usual place, points (SE-011 B4's L2 words sit 2.23 pt further left). */
  homeDx?: number;
  /** Both code tags (box top and breakout) this far right of the cable, points (SE-011 G1: L2's tags 0.73 pt left). */
  tagDx?: number;
  /**
   * Conductors fan to evenly spaced slots under the tag, then run down and
   * slant across to pins that are not under their slot (SE-011 G1's L2 into relay 1).
   */
  fanSlots?: boolean;
  /** No cable drawn: the device's leads only rise to an open peak (SE-011 G1's electric lock, powered by others). */
  peakOnly?: boolean;
  /**
   * Galaxy's drafting: the fan and its splice dots sit this far (points, - is
   * left) from the leads they join, which rise from the device on their own (Galaxy B3's L1: -4.5).
   */
  fanShift?: number;
  /** Colour words low, where a pigtail's colour would sit (Galaxy D2's D1 into the operator). */
  fanWordsLow?: boolean;
  /** An end-of-line resistor assembly spliced into the cable's two conductors (Galaxy's GRI 6644-1). */
  assembly?: ResistorAssembly;
}

/**
 * GRI 6644-1 end-of-line resistor assembly as Galaxy draws it (SEC-L03, SEC-L05):
 * the cable's pair spliced to its Blue leads, a 1K in series on the left lead
 * and a 1K across, inside a dashed box, out on two Black leads. Points under
 * the junction box top (a typical with no box keeps the same bands).
 */
export interface ResistorAssembly {
  /** Code tag on the run before it (Galaxy: 166.4), and where the cable breaks out (173.3). Omitted: the cable is broken out by its splices. */
  tag?: number;
  fan?: number;
  /** Splice dots onto the Blue leads, the box top, and the dots onto the Black leads (one per conductor, or one for both). */
  dots: number;
  box: number;
  out: number | [number, number];
  /** False: the out dots belong to splices drawn elsewhere. */
  outDots?: boolean;
}

/**
 * Conductors joined in the junction box, on one splice row, so every joint
 * can be tested there (SE-011 B4). Each end names a cable and a conductor
 * colour; `stop` ends a home-run conductor at this splice, `resume` starts
 * its lower run here (the lock power broken by the sensor relay and the button).
 */
export interface BoxSplice {
  /** Row, points under the junction box top. */
  y: number;
  ends: { cable: string; color: string; part?: "stop" | "resume"; dot?: boolean }[];
  /** First end drops this far (points) on a slant before the link runs across (SE-011 B4's L2 to D1 White). */
  jog?: number;
}

/** Layout measured on the Schneider page a reproduction copies, in points. Generated typicals leave it out. */
export interface SchneiderLayout {
  /** Gap before each device box after the first, left to right. */
  deviceGaps?: number[];
  /** Junction box beyond the outermost device: left, right. */
  jbPad?: [number, number];
  /** Cable label legend right of the last home run (SE-011 B4), first line this far from it. */
  legendRight?: number;
  /** Home-run cables break out this far under the junction box top when they splice there. */
  breakout?: number;
  /** Cable label legend left of the first home run, its last line this far from it (SE-011 G1: 18.4). */
  legendLeft?: number;
  /** First key bubble's centre, points from the column's top left (SE-011 B4: 211, 71.4). */
  keysAt?: [number, number];
  /** Key list rows, points: row pitch and the extra per wrapped line (SE-011: 7.875 and 5.625; Galaxy: 9 and 4.5). */
  keysRow?: [number, number];
  /** Every label box this tall, points (Galaxy keeps 40.5 for "REX-310-Ryyzz"). Default: grows with the longest label. */
  labelH?: number;
  /** Key list words wrap at this width, points (SE-011 B4 keeps "Door Contact (integrated with lock by others)" on one line). */
  keysWidth?: number;
  /** Least distance between two cable columns, points (default 21.6; SE-011 B4 runs L2 and E1 12.9 apart). */
  columnGap?: number;
  /** No junction box in the wiring diagram, though the elevation shows one (Galaxy D2). */
  noWiringBox?: boolean;
  /** With no junction box: the first device box's left edge, points from the column's left edge (Galaxy D2: 54.5). */
  devicesLeft?: number;
  /** Junction box left edge in the wiring diagram, points from the column's left edge (the column's left edge is 36.5 pt left of the ceiling line). */
  jbLeft?: number;
  /** Door Operation heading's start and baseline, points from the column's top left. */
  notesAt?: [number, number];
  /** Door Operation paragraphs wrap at this width, points (SE-011 G1 runs each on one line). */
  notesWidth?: number;
  /** Door Operation heading typeface (SE-011 G1: Arial Bold). Default: the body face. */
  notesHeadingFont?: "calibri" | "arial";
  /** A hinge strip's sideways name sits this far left of it, points (SE-011: 5.48; Galaxy: 2.2). */
  stripNameGap?: number;
  /** Least room between a hinge strip's name and the strip before it, points (default 6.75; Galaxy: 0). */
  stripClear?: number;
  /** Cable label legend typeface. Default: Calibri on the right (SE-011 B4), Arial on the left (A1, G1). */
  legendFont?: "calibri" | "arial";
  /** Door Operation lines may break after a hyphen ("Fail-" / "secure", Galaxy B3). */
  notesHyphenate?: boolean;
  /** Door Operation paragraphs' typeface (Galaxy D2: Calibri). Default Arial. */
  notesFont?: "calibri" | "arial";
  /** "Junction Box" baseline this far left of the box, points (default 1.86, SE-011 A1; B4: 3.19; G1: 5.65). */
  jbLabelGap?: number;
  /** Cable label legend's last line ends this far above the junction box top, points, instead of at the label box's bottom (SE-011 G1: 0.91). */
  legendAbove?: number;
  /** Spliced cables regroup this far under the junction box top (SE-011 B4: 166.4; Galaxy B3: 151.9). */
  /** Their colour words sit this far above the regroup, points (SE-011 B4: 13; Galaxy B3: 9.6). */
  convergeWords?: number;
  converge?: number;
}

/** A link between two device terminals, used to put devices in series. */
export interface Jumper {
  a: TermRef;
  b: TermRef;
  color?: string;
  /** On the splice row itself, not 4.5 pt above it (Galaxy B3). */
  atSplice?: boolean;
  /** Splice dots at each end; default a dot on every pigtail. */
  dots?: [boolean, boolean];
}

/**
 * The opening a door typical shows. `pair`: two leaves meeting at an
 * astragal, the active leaf on `hingeSide`. `slider`: an automatic sliding
 * glass door with its operator header. `gate`: a mesh cage door or gate.
 * `overhead`: an overhead or roll-up door. `turnstile`: a pedestal lane. `barrier`: a vehicle lane closed by a barrier
 * arm, its operator cabinet on the hinge side and the station's pedestal on the latch side (door-openings.ts).
 */
export type Opening = "single" | "pair" | "slider" | "gate" | "overhead" | "turnstile" | "barrier";

/** A door opening seen in elevation. Inches. */
export interface DoorContext {
  kind: "door";
  /**
   * The door opens to the outside of the building: labor counts its side EXTERIOR whatever its Location says, and
   * false counts it INTERIOR. Omitted: the Device's own words decide (labor/estimate.ts). A64 and A65 hang the A1210
   * "inside the building, directly above the door it controls" (Worcester NCC bid 8734-M7, spec p.6).
   */
  exterior?: boolean;
  /** Default single. */
  opening?: Opening;
  /** Glass lite in each leaf (aluminum storefront), drawn with Schneider's hatch marks. */
  glass?: boolean;
  /**
   * A vehicle gate (D2's slide gate). Its views read "Approach (Outside the Gate)" and "Exit (Inside the Gate)", not a
   * door's sides; a barrier arm lane reads so without it (annotate.ts viewCaption).
   */
  vehicle?: boolean;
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
  /** Door hardware drawn on each face at the lock height. Default: a lever on the entry face only (SE-011 A1). */
  trim?: { entry?: TrimKind; exit?: TrimKind };
  /**
   * Cage mesh as SE-011 B4 fills its leaf (a tiled pattern): bars `bar` points wide every `pitch` points,
   * starting `dx` points left of the opening and at its head, cut at the opening; no leaf outline
   * (B4: pitch 6, bar 0.75, dx 0.37). `dxEntry`: the entry view's own `dx` (SE-011's tile runs in page
   * phase, so B4's entry view, 81 pt left of the exit view, is half a tile off: 3.43).
   * Default: sixteen rows of square cells inside a 1-1/2 in leaf frame.
   */
  mesh?: { pitch: number; bar: number; dx: number; dxEntry?: number };
  /** "Floor" in italics at the floor line (SE-011 B4). */
  floorLabel?: boolean;
  /**
   * Conduit callouts, points. one: a view with one conduit, its tap `below`
   * the ceiling (SE-011 A1: 13.5; G1: 11.3), the leader `dx` from the tap
   * (A1: 15.75; G1: 4.84), on the `side` of the words (Galaxy: left). many:
   * taps `below` the ceiling (A1: 9; B4: 3; Galaxy: 4.5), stub `above` it (A1:
   * 6.75; Galaxy: 9), `dx` right of the view (A1: 0; Galaxy: 14.62). home:
   * a callout on the home run (Galaxy: `1” Conduit`), its tap `at` points right of the box.
   */
  callout?: {
    one?: { below?: number; dx?: number; side?: "left" | "right" };
    /** many.stub / many.text: the stub's length and the words' start right of where the leaders meet (default 4.5 and 6.52; Galaxy B3: 7.88 and 8.82). */
    many?: { below?: number; above?: number; dx?: number; stub?: number; text?: number };
    /**
     * The leader rises `rise` to a knee `knee`
     * right of the tap, then runs flat to `end` (Galaxy B3: 9, 3.88, 10.63; D2: 6.75, 4.5, 11.25).
     */
    home?: { text: string; at: number; rise?: number; knee?: number; end?: number };
  };
  /** The home run leaves the junction box from its top (SE-011 A1, default) or its right side a quarter down (G1). */
  homeRunFrom?: "top" | "side";
  /** The home run's slash this far right of the box centre, points, instead of at the view's edge (Galaxy B3 and D2: 36; SE-011 G1: 39.37). */
  homeRunLength?: number;
  /** View captions' first baseline under the floor, points (SE-011 A1 and B4: 6.53; G1: 13.3). */
  captionDrop?: number;
  /** Conduit callout words per view when they differ (Galaxy B3: 3/4" entry, 1/2" exit), and their typeface (Galaxy: Calibri). */
  conduitByFace?: { entry?: string; exit?: string };
  calloutFont?: "calibri" | "arial";
  /** False: a pair's meeting stiles are one line, no astragal (Galaxy B3). */
  astragal?: boolean;
  /** No ceiling drawn or labelled (Galaxy D2's overhead door). */
  noCeiling?: boolean;
  /** A `barrier` lane: the height the station's pedestal post reaches, the station's foot (inches above grade). */
  pedestalIn?: number;
  /** A `barrier` lane: the station's outline on its pedestal, inches. */
  stationIn?: { readonly w: number; readonly h: number };
  /** The junction box on both elevations this far right of the view's middle, points (SE-011 G1: -1.1). */
  jbDx?: number;
}

/**
 * Door hardware on the elevation. lever: the lever trim (SE-011 A1). plate:
 * a trim plate with its cylinder (SE-011 B4 cage door). pull: a full-height
 * storefront pull (SE-011 G1 entry). bar: a storefront push bar, an L on the
 * leaf (SE-011 G1 exit). none: nothing drawn.
 */
export type TrimKind = "lever" | "plate" | "pull" | "bar" | "none";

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
  /** Dimension the camera's center above grade (a pole camera whose height matters, Q3's LPR at 9'-0"). */
  heightDim?: boolean;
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
  /** tile: lay-in ceiling with tile bridge; hardLid: drywall with back can on rails; wall / outdoor: wall elevation; backboard: head-end; cabinet: a head-end cabinet from the front with its boards (av-cabinet.ts); hung: a loudspeaker hung from open steel (av-hung.ts); pendant: a pendant speaker on its hanging kit under an open ceiling (av-pendant.ts); pole: a speaker on a U-bracket banded to a pole (av-pole.ts). */
  mount: "tile" | "hardLid" | "wall" | "outdoor" | "backboard" | "rack" | "cabinet" | "hung" | "pendant" | "pole";
  caption: string;
  /** Parts drawn in this view, by id. Omitted: every part whose slot suits the view. */
  parts?: string[];
  /** Width of wall shown, inches (wall, outdoor and backboard views). */
  widthIn?: number;
  /** cabinet: every board in the cabinet, row by row from the top, inches; `part` names this typical's own part (drawn bold), the rest is the cabinet's other equipment. Omitted: the typical's parts, packed. */
  layout?: { part?: string; words: string; w: number; h: number }[][];
  /** Wall section style: SEC-O01 N2's narrow gray wall (default) or SEC-M01 M3's hatched wall with "Wall" under it. */
  wall?: "gray" | "hatched";
  /** wall view only: the device hangs under a desk or counter top that stands off the wall (a discreet duress button), not on the wall. */
  under?: "desk";
  /** wall view only: a tablet on its stand on a desk or counter top (a desk station), not on the wall; floor: a switch on the floor under an overhead door (av-wall-floor.ts). */
  /** deskMic: a PoE desk mic on its base on the desk, its patch cord down to a data outlet in the wall under it (av-wall-mic.ts). */
  on?: "desk" | "floor" | "deskMic";
}

/**
 * Network and structured-cabling views (Plot's network typicals: data
 * outlets, Wi-Fi access points, IDF racks), side by side. Inches.
 * apGrid / apHardLid: an access point under a lay-in tile on the T-bar, or on
 * a box in a gypsum ceiling. outletWall / outletCeiling: a data outlet in a
 * wall box with mud ring and faceplate, or in a ceiling. outletSurface: one jack
 * in a surface box under the ceiling, beside the AP it feeds (W5). rack2 / rack4: a rack
 * elevation, two-post or four-post, items as Schneider's labeled bars.
 */
export interface NetContext {
  kind: "net";
  ceilingIn: number;
  plenumIn: number;
  views: NetView[];
  /** Callout on the horizontal cable in the views, e.g. ["CAT6 Cable (A1)", "thru J-hooks to IDF"]. */
  cableCallout?: string[];
}

export interface NetView {
  mount: "apGrid" | "apHardLid" | "outletWall" | "outletCeiling" | "outletSurface" | "rack2" | "rack4";
  caption: string;
  /** Parts drawn in this view, by id. Omitted: every part whose slot suits the view. */
  parts?: string[];
  /** Rack views: the rack's height in rack units. */
  units?: number;
}

/**
 * Ceiling sensors (vape and air quality, Plot's M family): the sensor on its
 * mount plate under a lay-in tile (screwed through the tile) and on a box in a
 * gypsum ceiling, side by side. Inches.
 */
export interface SensorContext {
  kind: "sensor";
  ceilingIn: number;
  plenumIn: number;
  views: SensorView[];
  /** Callout on the horizontal cable, e.g. ["CAT6 Cable (A1)", "thru J-hooks to IDF"]. */
  cableCallout?: string[];
  /** Callout on the finished ceiling, e.g. the maker's highest mounting height. */
  ceilingCallout?: string[];
  /** Callout on the sensor and its plate, in the maker's words (Verkada: "Mount Plate (with sensor)"). Omitted: none, the key number names it. */
  sensorCallout?: string[];
  /** Cable hole through the tile or board under the plate, inches (HALO 3C: 0.75). Default 1. */
  holeIn?: number;
  /** Callout on that hole in the grid view, e.g. ["3/4\" Hole in Tile"]. Omitted: none. */
  holeCallout?: string[];
}

export interface SensorView {
  mount: "sensorGrid" | "sensorHardLid";
  caption: string;
  /** Parts drawn in this view, by id. Omitted: every part. */
  parts?: string[];
  /** This view's own sensor callout, when it differs from the context's. */
  sensorCallout?: string[];
}

/**
 * Front elevations and building sections drawn from the parts' own heights,
 * each device as its maker's stencil at one true scale per view (intrusion
 * alarm M6, cellular booster M7). Inches. elev-view.ts draws them.
 */
export interface ElevContext {
  kind: "elev";
  /** Finished ceiling above the floor, for parts mounted from the ceiling. */
  ceilingIn: number;
  views: ElevView[];
}
export interface ElevView {
  caption: string;
  /**
   * wall: a wall from floor to ceiling, seen from the room. section: a building cut from the floor to a flat roof.
   * pole: a free-standing pole on open ground (a solar camera pole): finished grade, no ceiling, the pole drawn
   * full height behind the gear strapped to it (Camden gap 2).
   */
  mount: "wall" | "section" | "pole";
  /** Parts on this view, by id. */
  parts: string[];
  /** Wall shown, inches, left to right. */
  widthIn: number;
  /** Finished ceiling height above the floor (a pole view draws no ceiling). */
  ceilingIn: number;
  /** section: the roof deck's top above the floor. */
  roofIn?: number;
  /** Paper inches per real inch (1/24 is 1/2" = 1'-0"). */
  scale: number;
  /** A door opening in the wall: its left edge, width and height, inches. */
  door?: { xIn: number; wIn: number; hIn: number };
  /** Each part's centre, inches from the view's left edge, by id. */
  at: Record<string, number>;
  /** Parts joined by a run drawn in the view (coax, ground wire): square routed, with words on a callout. */
  runs?: { from: string; to: string; words?: string[]; dash?: boolean; /** Across first, then down (a ground wire leaving a roof part sideways). Default: down first. */ across?: boolean }[];
  /** Height dimensions, by part id: floor to the part's centre. */
  dims?: string[];
}
export type Context = DoorContext | CeilingContext | AvContext | NetContext | SensorContext | ElevContext;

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
  /**
   * The part that names the Device, when it is not key 1: V17's key 1 is its wall cabinet, but the
   * Device is the paging head end, its system controller (bughunt 19). The library subtitle and the
   * Bill of Materials' Device row read from it.
   */
  leadPart?: string;
  /**
   * Set only by the detail Sheet paging, never saved: this detail is too big for one Page at 4.5 pt, so it
   * prints over two (detail.ts splitDetail). Part 1 holds the views, keys, notes and the first wiring rows,
   * part 2 the rest of the wiring; `other` is the other Page's drawing number ("M02"), blank while counting.
   */
  sheetPart?: { part: 1 | 2; other: string };
  /** The library subtitle, when the lead part's label does not say what the Device is. */
  subtitle?: string;
  /**
   * Title typeface on a door typical. `mixed` (default): Schneider's SE-011 and
   * Galaxy habit, "Door Type A1" in Calibri Bold and " Layout and Wiring" in
   * Arial Bold. `calibri`: the whole title in Calibri Bold (SE-011 B4, Galaxy D2).
   */
  titleFont?: "mixed" | "calibri";
  /** Where the title starts, points from the column's left edge, when Schneider's is not centred. */
  titleAt?: number;
  context: Context;
  parts: PartSpec[];
  cables: CableSpec[];
  /**
   * Typical parts rows the drawing does not show (a second pair of sensors, a license, a corner mount
   * added by hand): listed in the key under the drawn parts with their own numbers, so the key matches
   * the Bill of Materials (YMCA Camp Mason 5, Camden 4). Filled from the Typical, never by a preset.
   */
  keyExtras?: { key: number; text: string; byOthers?: boolean }[];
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
  font?: "calibri" | "arial" | "verdana";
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
  /** Splices inside the junction box (SE-011 B4: lock power through the sensor relay and the button). */
  boxSplices?: BoxSplice[];
  /** Spacing measured on the Schneider page this typical reproduces. */
  layout?: SchneiderLayout;
  /**
   * Lifted Schneider scene the column is drawn from (scenes/index.ts, by id,
   * e.g. "rc-n2"): his construction path for path, device art in his boxes,
   * words bound to this data. Omitted: drawn by the generic generator.
   */
  scene?: string;
  /** Parts whose product differs from the scene's (an EDC library swap): their Schneider device line work is left out and their art fills his box. */
  sceneSwap?: string[];
  /**
   * Swapped parts drawn as one mounting stack at their real sizes, joined
   * where the maker says they join (a pendant cap screwed onto the arm's
   * thread, the camera on the cap). The first part fills its scene box,
   * turned `rot` degrees (or fills `box`, inches, where the device must sit
   * elsewhere, such as a pole mount that ends at the pole's face, not inside
   * it); each next part hangs from the one before at the same
   * scale. Without it each swapped part fills its own Schneider box.
   */
  sceneStack?: { parts: string[]; rot?: number; box?: [number, number, number, number] };
  /** Scene items (by index) to leave out: line work of a Schneider device that the swap replaced but the lift did not tag. */
  sceneDrop?: number[];
  /**
   * A job's own words for a scene's unbound word runs, keyed by the words the scene draws ("A1" to "A8": the cable
   * code its Devices really run). Set at print time (camera-run-detail.ts); wins over the EDC swap words (scene-words.ts).
   */
  sceneWords?: Record<string, string>;
  /** Where note paragraphs the scene has no lines for start (inches, first baseline); omitted: under the scene's last note. */
  sceneNotesAt?: [number, number];
  /** Scene paths (by index) redrawn with new path data: a cord that now ends at a different part. */
  scenePaths?: Record<number, string>;
  /** Scene items (by index) to move, in inches: a bubble that follows its swapped device. */
  sceneMove?: { items: number[]; by: [number, number] }[];
  /**
   * Scene items (by index) drawn again, moved by `by` inches: a key line and
   * a bubble for a part the Schneider page did not have (N5's corner mount).
   * `text` gives a copied word run new words; `bind` binds it to new data.
   */
  sceneCopy?: { items: number[]; by: [number, number]; text?: Record<number, string>; bind?: Record<number, string> }[];
  /**
   * Circuit check findings this typical keeps on purpose, each with its reason
   * (document/circuit/check.ts). `key` is the finding's key. A built-in may
   * carry one only with a reason written for Isaiah.
   */
  circuitExceptions?: { key: string; why: string }[];
  /**
   * True on an intercom door whose relay only triggers the lock supply's input in the closet, where the maker's design
   * buys no security relay (ACC-IOX-RELAY) for it: the Bill of Materials buys none and the detail draws none. A45, from
   * EDC's Norwood modular building (design REV A notes 1 and 5, calculator: no ACC-IOX-RELAY).
   */
  noSecurityRelay?: boolean;
}
