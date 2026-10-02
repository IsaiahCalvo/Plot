import { describe, expect, it } from "vitest";
import { checkCircuit } from "../../src/document/circuit/check.ts";
import { buildNetlist, conductorId, terminalId } from "../../src/document/circuit/netlist.ts";
import { traceFrom } from "../../src/document/circuit/trace.ts";
import { switchStates } from "../../src/document/circuit/walk.ts";
import { DOOR_MAGLOCK } from "../../src/document/typical-gen/presets/door-separate.ts";
import { DOOR_CAGE } from "../../src/document/typical-gen/presets/openings.ts";
import { DOOR_STRIKE } from "../../src/document/typical-gen/presets/door-strike.ts";
import { DOOR_A1 } from "../../src/document/typical-gen/presets/door-a1.ts";
import type { TypicalSpec } from "../../src/document/typical-gen/types.ts";
import { BUILTIN_A5 } from "../../src/document/typicals-builtin-wiring.ts";
import { parseWiring } from "../../src/document/typical-wiring-parse.ts";
import { wiringWarnings } from "../../src/document/typical-wiring-check.ts";

/** SE-011 page 83 as Schneider drew it: the button's NO spliced onto L2 Red / Black, the sensor's power. */
const B4_AS_DRAWN: TypicalSpec = {
  ...DOOR_MAGLOCK,
  boxSplices: DOOR_MAGLOCK.boxSplices!.map((s) => ({ ...s, ends: s.ends.map((e) => (e.cable === "L2" ? { ...e, color: e.color === "White" ? "Red" : "Black" } : e)) })),
};

const withCable = (spec: TypicalSpec, id: string, change: (c: TypicalSpec["cables"][number]) => TypicalSpec["cables"][number]): TypicalSpec => ({
  ...spec,
  cables: spec.cables.map((c) => (c.id === id ? change(c) : c)),
});

describe("circuit checker", () => {
  it("catches the SE-011 B4 short: pressing the button joins the sensor's + and −", () => {
    const { problems } = checkCircuit(B4_AS_DRAWN);
    const shorts = problems.filter((p) => p.kind === "short");
    expect(shorts).toHaveLength(1);
    expect(shorts[0]!.text).toBe(
      "Short. When the Pneumatic Push Button is pressed: Access Control Panel + → L2 Red → splice → D1 Green → Pneumatic Push Button NO 2 → NO contact, pressed → Pneumatic Push Button NO 1 → D1 White → splice → L2 Black → Access Control Panel −.",
    );
  });

  it("passes Plot's B4, with the button's NO on Green / White", () => {
    expect(checkCircuit(DOOR_MAGLOCK).problems).toEqual([]);
  });

  it("catches a push button spliced across the lock supply", () => {
    // D5 with the button's NO pole landed on the strike's own pair instead of the REX pair.
    const broken: TypicalSpec = {
      ...DOOR_CAGE,
      boxSplices: [
        ...DOOR_CAGE.boxSplices!.slice(0, 2),
        { y: 131.13, ends: [{ cable: "L4", color: "Black" }, { cable: "D1", color: "Green" }] },
        { y: 131.7, ends: [{ cable: "L4", color: "Red", part: "resume" }, { cable: "D1", color: "White" }] },
      ],
    };
    const short = checkCircuit(broken).problems.find((p) => p.kind === "short");
    expect(short?.text).toMatch(/^Short\. When the Pneumatic Push Button is pressed: Lock Power Supply \+ → L4 Red → splice → D1 Red → Pneumatic Push Button NC 1/);
    expect(short?.text).toMatch(/NO contact, pressed .* L4 Black → Lock Power Supply −\.$/);
  });

  it("reports a lock with no supply on one side", () => {
    const broken = withCable(DOOR_STRIKE, "L4", (c) => ({ ...c, conductors: [c.conductors[0]!, { ...c.conductors[1]!, to: [], spare: true }] }));
    const texts = checkCircuit(broken).problems.map((p) => p.text);
    expect(texts).toContain("Unpowered. Electric Strike − has no path to a power supply − in any state.");
  });

  it("reports a conductor that ends nowhere, but not a capped spare", () => {
    const broken = withCable(DOOR_A1, "L2", (c) => ({ ...c, conductors: c.conductors.map((k) => (k.color === "Red" ? { ...k, spare: false } : k)) }));
    const problems = checkCircuit(broken).problems;
    expect(problems.map((p) => p.text)).toEqual(["Floating conductor. L2 Red ends nowhere: land it on a terminal, splice it, or mark it spare."]);
  });

  it("reports an in-box conductor that stops in the box", () => {
    const broken: TypicalSpec = { ...DOOR_CAGE, boxSplices: DOOR_CAGE.boxSplices!.filter((s) => !s.ends.some((e) => e.cable === "D1" && e.color === "Green")) };
    const texts = checkCircuit(broken).problems.map((p) => p.text);
    expect(texts).toContain("Open conductor. D1 Green runs from Pneumatic Push Button NO 2 and stops in the box.");
  });

  it("reports wrong polarity when the supply's sides are known", () => {
    const swapped = withCable(DOOR_STRIKE, "L4", (c) => ({
      ...c,
      homeRoles: { Red: "source+", Black: "source-" },
      conductors: [{ ...c.conductors[0]!, to: [{ part: "ES", terminal: "-" }] }, { ...c.conductors[1]!, to: [{ part: "ES", terminal: "+" }] }],
    }));
    const texts = checkCircuit(swapped).problems.filter((p) => p.kind === "polarity").map((p) => p.text);
    expect(texts).toContain("Wrong polarity. Lock Power Supply + → L4 Red → Electric Strike −.");
  });

  it("reports the panel's + landed beside the lock supply's −", () => {
    const crossed = withCable(DOOR_STRIKE, "L2", (c) => ({ ...c, conductors: c.conductors.map((k) => (k.color === "Red" ? { ...k, to: [...k.to, { part: "ES", terminal: "-" }] } : k)) }));
    const texts = checkCircuit(crossed).problems.map((p) => p.text);
    expect(texts).toContain("Short. Access Control Panel + → L2 Red → Electric Strike − → L4 Black → Lock Power Supply −.");
  });

  it("reports one home-run conductor feeding a + and a −, when its supply's sides are not written down", () => {
    const loose = withCable(withCable(DOOR_STRIKE, "L4", (c) => ({ ...c, homeRoles: undefined })), "L2", (c) => ({ ...c, homeRoles: undefined }));
    const crossed = withCable(loose, "L2", (c) => ({ ...c, conductors: c.conductors.map((k) => (k.color === "Red" ? { ...k, to: [...k.to, { part: "ES", terminal: "-" }] } : k)) }));
    const polarity = checkCircuit(crossed).problems.filter((p) => p.kind === "polarity");
    expect(polarity.map((p) => p.text)).toContain("Wrong polarity. L2 Red from the Access Control Panel feeds a + and a −: REX Motion Sensor Power + → L2 Red → Electric Strike −.");
  });

  it("tries every combination of a few switches", () => {
    const net = buildNetlist(DOOR_MAGLOCK);
    expect(net.switches.map((s) => s.words)).toEqual([
      "Magnetic Lock w/ Built-in Door Contact",
      "Request-to-Exit Motion Detector Relay 1",
      "Request-to-Exit Motion Detector Relay 2",
      "Pneumatic Push Button",
    ]);
    expect(switchStates(net)).toHaveLength(16);
  });
});

describe("trace", () => {
  it("follows the B4 lock supply through both splices, the sensor relay and the button to the lock", () => {
    const net = checkCircuit(DOOR_MAGLOCK).net;
    const t = traceFrom(net, conductorId("L4", 0));
    expect(t.nodes.has(terminalId("ML", "Lock +"))).toBe(true);
    expect(t.nodes.has(terminalId("ML", "Lock -"))).toBe(false);
    expect(t.words).toBe(
      "Lock Power Supply + → L4 Red → splice → E1 Red → Request-to-Exit Motion Detector Relay 2 Normal Closed (NC) → NC contact, closed at rest → Request-to-Exit Motion Detector Relay 2 COMMON (C) → E1 Black → splice → D1 Black → Pneumatic Push Button NC 2 → NC contact, closed at rest → Pneumatic Push Button NC 1 → D1 Red → splice → L4 Red → Magnetic Lock w/ Built-in Door Contact Lock +",
    );
    expect([...t.nets]).toEqual(expect.arrayContaining(["L4#0", "L4#0~low", "E1#0", "splice#0", "splice#2", "D1#3"]));
  });

  it("goes through the power transfer hinge", () => {
    const t = traceFrom(checkCircuit(DOOR_A1).net, terminalId("LK", "Lock +"));
    expect(t.words).toBe("Lock Power Supply + → L4 Red → Electrified Power Transfer Hinge → L4 Red → Electric Lock w/ Built-in REX Switch Lock +");
  });
});

describe("jobs saved before roles", () => {
  /** A typical as a job saved before this change holds it: no roles, no home roles. */
  const old = (spec: TypicalSpec): TypicalSpec => ({
    ...spec,
    parts: spec.parts.map((p) => ({ ...p, terminals: p.terminals.map(({ role: _r, contact: _c, ...t }) => t) })),
    cables: spec.cables.map(({ homeRoles: _h, ...c }) => c),
  });

  it("take each terminal's role from the same product's built-in part, and still trace with signs", () => {
    const report = checkCircuit(old(BUILTIN_A5.wiring!));
    expect(report.problems).toEqual([]);
    expect(traceFrom(report.net, conductorId("L4", 0)).words).toBe("Lock Power Supply + → L4 Red → Electric Strike +");
  });

  it("keeps roles through the file", () => {
    const back = parseWiring(JSON.parse(JSON.stringify(DOOR_MAGLOCK)));
    expect(back?.parts.find((p) => p.id === "REX")?.terminals.find((t) => t.name === "Relay 2 NC")).toMatchObject({ role: "relayNC", contact: "Relay 2" });
  });

  it("does not warn in the terminal editor about a conductor landed at a splice", () => {
    expect(wiringWarnings(DOOR_CAGE).filter((w) => w.kind === "unlanded")).toEqual([]);
  });
});
