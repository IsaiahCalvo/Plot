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
combination (up to 64 states). With more, it tries every pair. Each finding is
one plain line with the path it follows.

- **Short**: a `source+` joined to a `source-` (or ground) with nothing in
  between. Only conductors, splices, the hinge, jumpers, clips and closed
  contacts count. Example, SE-011 B4 as Schneider drew it: "Short. When the
  Pneumatic Push Button is pressed: Access Control Panel + → L2 Red → splice
  → D1 Green → Pneumatic Push Button NO 2 → NO contact, pressed → Pneumatic
  Push Button NO 1 → D1 White → splice → L2 Black → Access Control Panel −."
- **Unpowered**: a `power+`, `power-` or `power~` terminal that no state joins
  to a matching supply. A series end-of-line resistor still passes. A lock that a
  relay powers only when it closes is not unpowered.
- **Floating or open conductor**: a conductor that is not spare and that has
  no landing and no splice. Also an in-box conductor that touches only one end,
  a conductor cut at a splice whose run to the device never resumes, or one
  whose circuit reaches no device terminal in any state. A spare that is cut
  in the box is exempt.
- **Wrong polarity**: a supply's + reaching a device's − (or − reaching +),
  or one home-run conductor feeding both a + and a −. Polarity is not
  reported when that supply is already shorted.

A finding a typical keeps on purpose goes in `TypicalSpec.circuitExceptions`
as `{ key, why }`. `test/circuit/builtin-circuits.test.ts` runs the checker
over every built-in typical: 11 door presets, 74 camera presets, AV V1 to V10,
and the library's A1, A2, A3, A5, N1 and V1 to V10. Every one must pass. Every
exception needs a reason and must still match a finding. Every device terminal
must have a role. No built-in carries an exception today.

## Trace view

In the terminal editor, open **Whole wiring diagram**. Every wire is a click
target. A click lights the wire's whole circuit, through splices, the hinge,
jumpers and contacts that are closed at rest. A coil stops the trace. One line
under the picture reads the circuit from its home end to the farthest device,
for example "Lock Power Supply + → L4 Red → Electrified Power Transfer Hinge
→ L4 Red → Electric Lock w/ Built-in REX Switch Lock +". Each conductor row has
a trace button (Lucide `route`).

The left pane has a **Circuit** section with the checker's findings for the
whole typical, one line each. **Show** lights that finding's path in red on
the diagram. Tracing only reads the wiring, so it also works on a read-only job.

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
