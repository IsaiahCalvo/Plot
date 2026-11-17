// A small WilsonPro booster job built the way the command line builds one (Black Horse Pike, hub job 169): head ends with
// two donors and 1 or 4 INSIDE ports, tap antennas (IN, drop, THRU) and end-of-run antennas (IN only), as
// clickup-rebuilds/169-black-horse-pike/work/make-specs.py makes them from the library's M7.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { CELLULAR_M7 } from "../src/document/typical-gen/presets/cellular.ts";
import { TAP_7DB, dome } from "../src/document/typical-gen/presets/cellular-parts.ts";
import type { AvLine, CableSpec, TypicalSpec } from "../src/document/typical-gen/types.ts";

export type Ok = (...argv: string[]) => Promise<any>;

const coax = (id: string, from: string, extra: Partial<CableSpec> = {}): CableSpec => ({ id, code: "J2", connector: "none", conductors: [], from, ...extra });
const link = (cable: string, from: string, out: string, to: string, inp: string): AvLine => ({ cable, from: { part: from, lands: [out] }, drops: [{ part: to, lands: [inp] }] });

/** A head end with two donors (each through its own surge protector) and `ports` INSIDE ports leaving the box. */
export function headSpec(code: string, ports: number): TypicalSpec {
  const byId = new Map(CELLULAR_M7.parts.map((part) => [part.id, part]));
  const extra = [{ ...byId.get("DON")!, id: "DON2", keyAs: "DON" }, { ...byId.get("SP")!, id: "SP2", keyAs: "SP" }];
  const keep = CELLULAR_M7.cables.filter((cable) => ["GND", "PWR", "NET"].includes(cable.id));
  const cables: CableSpec[] = [
    coax("DN1", "DON", { plugTo: "SP", label: "DN-yy-zz" }), coax("DN1A", "SP", { plugTo: "AMP" }),
    coax("DN2", "DON2", { plugTo: "SP2", label: "DN-yy-zz" }), coax("DN2A", "SP2", { plugTo: "AMP" }),
    ...Array.from({ length: ports }, (_, i) => coax(`IN${i + 1}`, "AMP", { label: "IN-yy-zz", home: `To Dome Run ${i + 1}` })),
    ...keep,
  ];
  const lines = [
    ...(CELLULAR_M7.avLines ?? []).filter((line) => ["DN1", "GND", "PWR", "NET"].includes(line.cable)).map((line) => (line.cable === "DN1" ? link("DN1", "DON", "N", "SP", "ANT") : line)),
    link("DN1A", "SP", "AMP", "AMP", "OUT1"), link("DN2", "DON2", "N", "SP2", "ANT"), link("DN2A", "SP2", "AMP", "AMP", "OUT2"),
  ];
  return { ...CELLULAR_M7, code, parts: [...CELLULAR_M7.parts, ...extra], cables, avLines: lines, cableLabelRule: "IN-yy-zz", subtitle: `Cellular Booster Head End, ${ports} INSIDE port${ports === 1 ? "" : "s"}` } as TypicalSpec;
}

/** A dome antenna with a tap (IN, drop, THRU), or at the end of its run (IN only). */
export function antennaSpec(code: string, tap: boolean): TypicalSpec {
  const parts = tap ? [TAP_7DB, dome("DM1")] : [dome("DM1")];
  const cables = tap
    ? [coax("IN", "TAP", { label: "IN-yy-zz", home: "From Amplifier INSIDE Port or the Run's Last Tap" }), coax("DROP", "TAP", { plugTo: "DM1" }), coax("THRU", "TAP", { label: "IN-yy-zz", home: "To Next Antenna on the Run" })]
    : [coax("IN", "DM1", { label: "IN-yy-zz", home: "From the Run's Last Tap THRU" })];
  const avLines: AvLine[] = tap
    ? [{ cable: "IN", drops: [{ part: "TAP", lands: ["IN"] }] }, link("DROP", "TAP", "TAP", "DM1", "N"), { cable: "THRU", from: { part: "TAP", lands: ["THRU"] }, drops: [] }]
    : [{ cable: "IN", drops: [{ part: "DM1", lands: ["N"] }] }];
  const view = { ...(CELLULAR_M7.context as unknown as { views: Record<string, unknown>[] }).views[0]!, parts: parts.map((part) => part.id), at: Object.fromEntries(parts.map((part, i) => [part.id, 40 + 30 * i])), runs: [], dims: [] };
  return { code, title: `Miscellaneous Type ${code} Detail`, subtitle: tap ? "Dome Antenna with -7 dB Tap" : "Dome Antenna, End of Run", font: "arial", leadPart: "DM1", context: { ...CELLULAR_M7.context!, views: [view] }, parts, cables, avLines, deviceOrder: parts.map((part) => part.id), labelLegend: CELLULAR_M7.labelLegend, cableLabelRule: "IN-yy-zz", notes: { heading: "Notes:", paragraphs: ["1. Coax J2."] } } as unknown as TypicalSpec;
}

/** A job "B" with closet MDF on floor 1, Blocks BDA, ANT (tap) and END (end of run); Typicals M1 (4 ports), M2 (1 port), M3 tap, M4 end. */
export async function boosterJob(run: (ok: Ok, root: string) => Promise<void>): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "plot-169-"));
  try {
    const ok: Ok = async (...argv) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "B", "--name", "B");
    await ok("closet", "add", "B", "--floor", "1");
    const specs: [string, TypicalSpec][] = [["M1", headSpec("M1", 4)], ["M2", headSpec("M2", 1)], ["M3", antennaSpec("M3", true)], ["M4", antennaSpec("M4", false)]];
    for (const [code, spec] of specs) {
      const file = path.join(root, `${code}.json`);
      writeFileSync(file, JSON.stringify(spec));
      await ok("typical", "new", "B", "--kind", "misc", "--wiring", file);
    }
    await ok("block", "add", "B", "--name", "BDA", "--figure", "equipment", "--prefix", "WP", "--category", "Cellular", "--typical", "M1");
    await ok("block", "add", "B", "--name", "ANT", "--figure", "repeater", "--prefix", "ANT", "--category", "Cellular", "--typical", "M3");
    await ok("block", "add", "B", "--name", "END", "--figure", "repeater", "--prefix", "END", "--category", "Cellular", "--typical", "M4");
    await run(ok, root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

/** Every row's cells in a schedule reply. */
export function cellsOf(result: unknown): Record<string, string>[] {
  const out: Record<string, string>[] = [];
  const walk = (o: unknown): void => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === "object") {
      const cells = (o as { cells?: unknown }).cells;
      if (cells && typeof cells === "object" && !Array.isArray(cells)) out.push(cells as Record<string, string>);
      Object.values(o).forEach(walk);
    }
  };
  walk(result);
  return out;
}

/** The J2 rows of the Cable Schedule. */
export async function coaxRows(ok: Ok): Promise<Record<string, string>[]> {
  return cellsOf(await ok("schedule", "show", "B", "cable")).filter((row) => row.Cable === "J2");
}
