# Circuit tracing

Isaiah, 2026-10-02: "The cables are not just lines; they're literal pathways
that the app can follow ... We'll know exactly what's been shorted out because
we'll be able to trace it from the lock power supply through the junction box,
through any splice, through the transfer hinge, to the actual device."

Plot now reads a Typical's wiring as a circuit. Code: `src/document/circuit/`.
UI: the terminal editor (`src/sheet/terminal-trace.ts`). Tests:
`test/circuit/`. Walk: `scripts/circuit-trace-walk.mjs`.

## The model

`buildNetlist(spec)` turns one Typical's wiring into a graph. It is pure.

Nodes:

- **Terminal**: one terminal on one part (`T:part:terminal`).
- **Home end**: the far end of a home run, off the sheet (`H:cable#i`), such as the
  lock power supply or the access control panel.
- **Conductor**: one conductor of one cable (`W:cable#i`). A box splice that
  stops a conductor and resumes it lower down cuts it into two nodes (`:low`).
- **Splice**: one splice row in the junction box (`S:k`).
- **Pass-through pin**: the conductor's pin in a power transfer hinge (`V:part:cable#i`).
- **Jack**: a part a cord plugs into with no terminal.

Edges:

- **conductor**, **splice**, **via** (the hinge), **jumper**, **clip** (a
  factory shorting clip) and **plug** (an RJ45 or coax cord): no resistance.
- **contact**: a device's own switch, normally open or normally closed. It
  comes from the pictures in the box (`contactNO`, `contactNC`, a form Z
  button's two poles) and from relay roles on the terminals (C with NO, C with NC).
- **resistor**: an end-of-line resistor or a GRI assembly in series.
- **load**: a coil, or a resistor across two terminals. It carries current
  but never shorts a supply.

Contacts that share a terminal move together as one **switch** (a form C
switch). A form Z button's poles share one plunger. Each relay's contacts are
one switch per contact set.

## Terminal roles

Every terminal in a part definition has a `role`. A relay terminal also has
the `contact` set it belongs to ("Relay 2"). The checker reads roles from the
part definition. It never guesses from the terminal's words.

| Role | Meaning | Examples |
| --- | --- | --- |
| `source+` / `source-` | supplies DC power | PS914 O1, O2 and GND; a Nyquist speaker's 5V and GND for its call switch; UTI1 PAGE ONLY + and − |
| `power+` / `power-` | takes DC power | lock and strike leads, reader + and −, DS160 12-30 VDC |
| `power~` | takes power either way round | ADA actuator 12-24 VAC/VDC, QEL latch retraction |
| `mains` | line cord or 120 VAC leads, by others | TPU60B and UTI1 line cords, siren L1 and L2 |
| `signal` | inputs, outputs, data pairs, audio, I/O commons | RS-485 A and B, Wiegand data, 70 V taps, turnstile Enter |
| `data` | a jack a cord plugs into | RJ45, camera PoE port, BNC |
| `relayC` / `relayNO` / `relayNC` | a dry contact | door contacts, REX switches, DS160 relays, push buttons |
| `ground` | earth | surge protector GND, TPU60B GND, siren EG |
| `audioOut` / `audioIn` | which way audio flows: an output drives, an input listens | Algo 8301 line out (out), amplifier TEL BAL (in), amplifier 70 V output (out), speaker tap (in) |
| `battery+` / `battery-` | a standby battery's terminals: the supply charges it and runs the load from it on mains loss | Altronix BAT + and −, the battery's own + and − |

Battery terminals pair only with each other. Left spare they pass; landed,
both must reach the battery the right way round. The checker reports a short
across BAT, a battery landed backwards, one side left off, and a device or
supply output wired to BAT (check-battery.ts).

Audio roles are read at rest. The checker reports an output into another
output, an output landed on a terminal that is not an audio input (a MUSIC
MUTE input stays `signal`, so audio landed there is caught), and inputs on two
parts tied together with no output or home run feeding them (check-audio.ts).

**Factory wiring.** A part's `factoryWiring` lists links the maker wires
inside the box (`{ from, to, note? }`, terminal names on that part). Each is a
`factory` edge with no resistance, so the Altronix ACM8's Power and Control
inputs reach the supply board's output. The wiring diagram draws it dashed
inside the box with "Factory wired", never as a jumper.

A pass-through part such as a hinge needs no roles. Its pins are the hinge's
pass-through nodes.

**Home ends.** A cable can say what its far end is: `homeRoles`, by colour.
Built-in L4 lock cables, L1 reader cables and L2 REX cables carry
`SUPPLY_PAIR` (Red `source+`, Black `source-`), following Isaiah's
four-conductor rule. When a cable says nothing, the home end gives what its
own circuit takes. A conductor that reaches a lock's + at rest is fed by a
supply's +. A conductor that reaches both a + and a − gets no role and is
reported as wrong polarity.

**Older jobs.** A PLT saved before roles existed still gets checked. Each
terminal without a role takes the role that the built-in part with the same
product and terminal name gives it (`circuit/catalog.ts`). A terminal the
catalog does not know stays without a role and is left out of the power checks.
`parseWiring` now keeps `role` and `contact` through the file.

## The checks

`checkCircuit(spec)` tries every switch state. It starts with everything at
rest, then moves each switch alone. With six switches or fewer it tries every
combination (up to 64 states). With more, it tries every pair.

### How a finding reads

Each finding follows Isaiah's writing rules (`docs/ui/writing-rules.md`):
plain words, "you", present tense, the answer first.

- **Headline** (`text`): one sentence that says what goes wrong and when. The
  label before the colon shows in bold. Parts go by plain names ("the push
  button", "the motion sensor", "the maglock"), not catalog labels. A part
  keeps its label only when two parts would share a plain name.
- **Steps** (`steps`): the path, one hop per line, such as "Access Control
  Panel + (L2 Red)", "Splice in the junction box (L2 Red to D1 Green)", "Push
  button NO 2 (D1 Green)", "Through the push button's NO contact". The steps
  sit behind **Show**, so the headline stands alone in the list.

Code: `src/document/circuit/plain.ts`.

### What it finds

- **Short**: a `source+` joined to a `source-` (or ground) with nothing in
  between. Only conductors, splices, the hinge, jumpers, clips and closed
  contacts count. "Short: the motion sensor's + and − connect when you press
  the push button." When two supplies meet: "Short: the access control
  panel's + and the lock power supply's − are connected all the time."
- **No power**: a `power+`, `power-` or `power~` terminal that no state joins
  to a matching supply. "No power: nothing connects the strike's − to a power
  supply's −." A series end-of-line resistor still passes. A lock that a relay
  at the panel (off the sheet) powers is not unpowered.
- **No power at rest**: a power terminal that only a moved switch on the
  sheet joins to its supply, such as a sensor relay or a push button. "No
  power at rest: the maglock's + gets power only when the motion sensor's
  relay 2 trips, so the maglock is off the rest of the time." **Show** lights
  the path the power takes once the switch moves. A terminal already reported
  as wrong polarity is not also reported as unpowered.
- **Loose wire / open wire**: a conductor that is not spare and that has no
  landing and no splice ("Loose wire: L2 Red ends nowhere. Land it on a
  terminal, splice it, or mark it spare."). Also an in-box conductor that
  touches only one end ("Open wire: D1 Green runs from the push button's NO 2
  and stops in the junction box."), a conductor cut at a splice whose run to
  the device never resumes, or one whose circuit reaches no device. A spare
  that is cut in the box is exempt.
- **Wrong polarity**: a supply's + reaching a device's − (or − reaching +):
  "Wrong polarity: the strike's − gets + from the lock power supply on L4
  Red." Or one home-run conductor feeding both a + and a −. Polarity is not
  reported when that supply is already shorted.

The terminal editor's own warnings read the same way: "Two wires on one
terminal: the lock's REX NO has L4 Red and L2 White.", "Loose wire: L2 Red is
not landed. Land it on a terminal or mark it spare."

A finding a typical keeps on purpose goes in `TypicalSpec.circuitExceptions`
as `{ key, why }`. `test/circuit/builtin-circuits.test.ts` runs the checker
over every built-in typical: 11 door presets, 74 camera presets, AV V1 to V10,
and the library's A1, A2, A3, A5, N1 and V1 to V10. Every one must pass. Every
exception needs a reason and must still match a finding. Every device terminal
must have a role. No built-in carries an exception today.

## Installer mistakes the tests and the walk use

Every broken example is a mistake a tech could really make on a door. Each
one says in a comment what the mistake is. The first three are on B4 (maglock,
REX motion sensor, push button, junction box) in
`test/circuit/circuit-check.test.ts`:

1. **Button NO on the sensor's power.** The push button's NO is spliced onto
   the REX cable's Red / Black, which power the motion sensor, instead of onto
   Green / White. This is SE-011 B4 page 83 read as drawn. The checker says:
   "Short: the motion sensor's + and − connect when you press the push
   button." Show lists the path from Access Control Panel + (L2 Red) through
   both splices and the button's NO contact to Access Control Panel − (L2
   Black).
2. **Lock on the relay's NO.** The lock's power leg (E1 Red) is landed on the
   sensor relay's NO instead of its NC. Nothing shorts, but the maglock is off
   at rest, so the door is unlocked. The checker says: "No power at rest: the
   maglock's + gets power only when the motion sensor's relay 2 trips, so the
   maglock is off the rest of the time."
3. **Sensor power reversed.** L2 Red is on the motion sensor's − and L2 Black
   on its +. The checker says: "Wrong polarity: the motion sensor's − gets +
   from the access control panel on L2 Red." and the same for Black.

The other tests use a strike lead left capped, a REX conductor left loose
instead of marked spare, a button conductor never spliced, strike leads
landed reversed, and the REX Red doubled up under the strike's − screw.

The walk (`scripts/circuit-trace-walk.mjs`) makes mistakes 2 and 3 in the
terminal editor on the library's B5 door (B4's wiring on a Verkada
controller), shows each finding with **Show**, and undoes it. Mistake 1 is a
splice change, which the editor cannot make, so only the test has it. Every
screenshot of a broken typical is named `deliberate-mistake-…`, so no one
takes it for Plot's wiring. The earlier demo landed a lock's power across a
mortise lock's built-in REX switch. No installer does that, and Isaiah took
its screenshot for Plot's real wiring, so it was dropped.

## Trace view

In the terminal editor, open **Whole wiring diagram**. Every wire is a click
target. A click lights the wire's whole circuit, through splices, the hinge,
jumpers and contacts that are closed at rest. A coil stops the trace. One line
under the picture reads the circuit from its home end to the farthest device,
for example "Lock Power Supply + → L4 Red → Electrified Power Transfer Hinge
→ L4 Red → Electric Lock w/ Built-in REX Switch Lock +". Each conductor row has
a trace button (Lucide `route`).

The left pane has a **Circuit** section with the checker's findings for the
whole typical, one headline each. **Show** lights that finding's path in red
on the diagram and lists its steps under the picture. Tracing only reads the wiring, so it also works on a read-only job.

## Bugs found

- **SE-011 B4 as Schneider drew it.** The push button's NO is spliced onto L2
  Red / Black, which are the motion sensor's 12-30 VDC + and −. Pressing the
  button shorts the sensor's supply. Plot had already moved the NO to
  Green / White. The checker reports Schneider's version (test
  "catches the SE-011 B4 short"). Plot's B4 passes.
- **Terminal editor false warning.** Conductors landed only at a box splice
  were flagged as "landed nowhere": D5's L2 Green and White, and T1's
  OUT-VALID, FACP and alarm returns. `wiringWarnings` now counts a splice as a
  landing.
- **Roles were lost on save.** `parseWiring` dropped every terminal field it
  did not know. It now keeps `role` and `contact`.
- No built-in preset shorts, leaves a device unpowered, leaves a conductor
  floating or has wrong polarity. After roles were added, every door, camera
  and AV preset passed as it stands.

## Assumptions to confirm with Isaiah

- Turnstile T1: the Gunnebo DTC card's 24VDC and Common are marked as a supply
  output (`source+` / `source-`). Madison lands nothing on them.
- Siren V4: the Edwards input board's +VS and GND are marked as the board's
  own supply, which the UTI1 AUX contact closes onto IN4.
- REX motion sensor relays at rest: NC closed. The DS160's fail-safe DIP
  setting energizes the relay at rest. The checker treats the drawn shelf state
  as rest and tries the moved state too, so a short shows up either way.

## Left for later

- Plan-level cables: a circuit that leaves one typical on a cable and enters
  another device on another sheet. Home ends are off-sheet stubs today.
- Power budgets: supply current against device draw (lock 250 mA, DS160,
  readers), voltage drop over the run, and PoE class against switch budget.
  PoE ports are `data` and are not power-checked yet.
- AC and mains: `mains` terminals are not checked.
- Signal sense: a panel input receiving supply voltage, an RS-485 A landed on
  B. Signal roles carry no direction yet.
- Role editing in the terminal editor: a terminal added by hand has no role
  until the catalog knows its product. It is traced, but left out of the power checks.

## Checks added after the EDC library audit (2026-10-02)

The audit (`docs/ui/build-v3/typical-gen/audit/edc-library-audit.md`) found defects the checks above cannot see. Four more checks now run in `checkCircuit` (`circuit/check-rules.ts`, `circuit/check-promises.ts`; tests `test/circuit/circuit-rules.test.ts`):

- **No wires**: a discrete-wire cable (C, D, E, F, G, L, U codes) with no conductors. "No wires: F1 runs from the power supply with no conductors. Add each conductor the cable has, so you can land it." The generator also reports `undrawn`, a conductor the drawing leaves off.
- **Overload**: the parts one supply port feeds draw more than the port gives. A home end carries `homeRatings` (Verkada reader port 250 mA, AC12 12V Out 100 mA), and a part carries `drawMa`. "Overload: the access control panel's reader port feeds the card reader (250 mA) and the motion sensor (65 mA), 315 mA in all. It gives 250 mA at most. Power one of them from another output."
- **Not wired**: the door operation promises something no wiring does: a fire alarm release, a REX signal to the panel, or a REX that breaks lock power. A lock power supply counts as a fire alarm release, and so does a lock cable's `fireRelease` (a Verkada AC42 or AC62 FAI, or a relay by others on an AC12).
- **End-of-line supervision** (2026-10-02, `circuit/check-supervision.ts`): a panel terminal marked `zone` (an alarm zone or a bell output, with its resistor value) must read that resistor at rest, through a resistor at the device, not at the panel, and each device contact on the loop must open or short it. "Resistor at the panel: zone 2's 2000 Ω resistor sits at the panel, so a cut wire still reads as normal. Move it to the last device." Also Open loop, No end-of-line resistor, Wrong resistor, Not supervised.
- **Surge protection** (2026-10-02, `circuit/check-surge.ts`): every coax path from a donor antenna to the amplifier passes a surge protector whose ground screw is wired to ground. "No surge protector: …", "Ungrounded surge protector: …".
- **Exposed release**: a relay on a part on the unsecured side (`face: "entry"`) wired to the panel or a lock. "Exposed release: the intercom's relay 1 is on the unsecured side and wired to open the door. Anyone who takes the intercom off the wall can short its wires and get in. Move the release relay to the secure side."
