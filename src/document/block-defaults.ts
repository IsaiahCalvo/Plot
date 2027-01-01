import type { CableType } from "./cable-types.ts";
import { HANWHA_CAMERA_BLOCK_IDS, IPRO_CAMERA_BLOCK_IDS, VERKADA_CAMERA_BLOCK_IDS, type Stencil } from "./device.ts";
import { builtinTypicalsLibrary } from "./typicals-builtin.ts";
import { copyLibraryTypical, libraryIdOf, type TypicalsLibrary } from "./typicals-library.ts";
import { nextTypicalNumber, typicalCode, type Typical } from "./typicals.ts";

/**
 * EDC's default Typical per Block (typicals decision 5): a dropped dome is an
 * N1, a dropped door (the card reader stands for the door) is a Verkada A6,
 * with no typing. EDC sells Verkada first (docs/reference/edc-project-types.md).
 *
 * A new job's Blocks point at the library Typical by its library id. Nothing
 * is copied until a Device of that Block is made: then the library Typical
 * comes into the job (or the job's own copy of it is used) and the Block
 * points at that. So a job keeps only the Typicals it uses.
 *
 * Door parts (D, DC, MD, PB) sit inside the door Typical, so they get none.
 * Panels, switches and furniture get none.
 */
export const EDC_BLOCK_DEFAULTS: Readonly<Record<string, string>> = {
  "block-c": "lib-camera-n1",
  // The generic fisheye and bullet (hub job 165 gap 2).
  "block-c-fisheye": "lib-camera-p9",
  "block-c-bullet": "lib-camera-q14",
  // Verkada's cameras (first-use ruling 2026-10-03): each Block its own detail (typicals-builtin-cameras.ts).
  ...Object.fromEntries([...VERKADA_CAMERA_BLOCK_IDS, ...IPRO_CAMERA_BLOCK_IDS, ...HANWHA_CAMERA_BLOCK_IDS].map(([id, , typicalId]) => [id, typicalId])),
  "block-cr": "lib-door-a6",
  "block-ic": "lib-door-a9",
  // A wireless lock gateway: the Verkada WH32 hub for AL54 locks (Perth Amboy, Plumsted); a Schlage job sets M10.
  "block-gw": "lib-misc-m16",
  "block-wap": "lib-net-w1",
  // A data outlet is a two-jack wall outlet, J1, until he picks another (bughunt 12).
  "block-do": "lib-net-j1",
  // LENS (2026-10-02): LENS IP is the default; each field Device gets its X typical.
  "block-ldb": "lib-lens-x1",
  "block-ldb-wired": "lib-lens-x2",
  "block-bb": "lib-lens-x3",
  "block-bb4": "lib-lens-x4",
  "block-st-i": "lib-lens-x5",
  "block-st-e": "lib-lens-x6",
  // The ATS signboard on its integrator (CLI-E2E-2, 2026-10-03): a bare ATS drew seven spec warnings.
  "block-ats": "lib-lens-x8",
  // Paging (2026-10-02): a Nyquist C4000 head end on the existing 70 V wire is EDC's default.
  "block-pa": "lib-av-v17",
  "block-spk": "lib-av-v11",
  // Horns and PoE IP speakers (ClickUp rebuilds, 2026-11-03): the SPT15A horn and the Algo 8180.
  "block-hrn": "lib-av-v3",
  "block-ips": "lib-av-v21",
  // An amplifier on its own (2026-10-03): the NQ-A4060-G2 in a wall cabinet.
  "block-amp": "lib-av-v18",
  // The desk paging mic (KAL-612 set 10 job 03): the Nyquist NQ-ZPMS-G2 on its data outlet.
  "block-ph": "lib-av-v41",
  // Clocks (2026-10-02): Sapling wireless by default.
  "block-cw": "lib-clock-z2",
  "block-cwg": "lib-clock-z3",
  "block-cw2": "lib-clock-z4",
  "block-cp": "lib-clock-z5",
  "block-mc": "lib-clock-z1",
  "block-rpt": "lib-clock-z6",
  "block-cl": "lib-clock-z7",
  // Verkada intrusion alarm (Davion, 2026-11-02); the wireless hub and panic button (Cape May, 2026-11-03).
  "block-bp": "lib-alarm-i1",
  "block-be": "lib-alarm-i2",
  "block-kp": "lib-alarm-i3",
  "block-ms": "lib-alarm-i4",
  "block-ss": "lib-alarm-i5",
  "block-dpc": "lib-alarm-i6",
  "block-wh": "lib-alarm-i7",
  "block-db": "lib-alarm-i8",
  "block-wds": "lib-alarm-i11",
  // Off-grid camera pole (Camden gap 1): the Gridless Sentry 2.
  "block-sol": "lib-misc-m11",
  // A point-to-point radio on a wall or pole, on the switch's PoE (Perth Amboy Marina, hub job 79).
  "block-ptp": "lib-misc-m15",
  // A VX52 viewing station on its data outlet behind the display (Perth Amboy Marina, hub job 79).
  "block-vs": "lib-net-j5",
  // A Verkada SV23 vape sensor on the ceiling; an SV25 is a part swap (hub jobs 78, 129).
  "block-sv": "lib-misc-m5",
};

let builtin: TypicalsLibrary | null = null;
function library(): TypicalsLibrary {
  builtin ??= builtinTypicalsLibrary();
  return builtin;
}

/** A Stencil whose Blocks carry EDC's default Typicals (a new job's). A default he set stays. */
export function withEdcBlockDefaults(stencil: Stencil): Stencil {
  return {
    ...stencil,
    blocks: stencil.blocks.map((block) => {
      const id = EDC_BLOCK_DEFAULTS[block.id];
      return id && !block.defaultTypicalId ? { ...block, defaultTypicalId: id } : block;
    }),
  };
}

/** The library Typical a Block's default names while it waits to be copied in, if any. */
export function pendingLibraryTypical(defaultTypicalId: string | null | undefined, typicals: readonly Typical[]): Typical | null {
  if (!defaultTypicalId || typicals.some((item) => item.id === defaultTypicalId)) return null;
  return library().typicals.find((item) => libraryIdOf(item) === defaultTypicalId) ?? null;
}

/**
 * The code a Block's default will print once a drop copies it in. A library N1 lands as N5 when the
 * job's own N1 is another Typical (Varisco: a hand-built CD63-E took N1, the CD43 Block's default):
 * "N1" there named the wrong detail (S21-2). Null when the default is not pending.
 */
export function pendingTypicalCode(defaultTypicalId: string | null | undefined, typicals: readonly Typical[]): string | null {
  const source = pendingLibraryTypical(defaultTypicalId, typicals);
  if (!source) return null;
  const own = typicals.find((item) => item.library?.id === libraryIdOf(source));
  if (own) return typicalCode(own);
  const taken = typicals.some((item) => item.family === source.family && item.number === source.number);
  return typicalCode({ ...source, number: taken ? nextTypicalNumber(typicals, source.family) : source.number });
}

type Host = {
  readonly stencil: Stencil;
  readonly typicals: readonly Typical[];
  readonly cableTypes: readonly CableType[];
};

/**
 * Before a Device of this Block is made: bring the Block's library default
 * into the job and point the Block at it. The same host comes back when there
 * is nothing to do.
 */
export function readyBlockDefault<T extends Host>(host: T, blockId: string, newId: () => string = () => `typical-${crypto.randomUUID()}`): T {
  const block = host.stencil.blocks.find((item) => item.id === blockId);
  const source = pendingLibraryTypical(block?.defaultTypicalId, host.typicals);
  if (!block || !source) return host;
  const libraryId = libraryIdOf(source);
  const own = host.typicals.find((item) => item.library?.id === libraryId);
  const copied = own ? null : copyLibraryTypical(host, source, library().cableTypes, newId());
  const typicalId = own?.id ?? copied!.typical.id;
  const stencil = { ...host.stencil, blocks: host.stencil.blocks.map((item) => (item.id === blockId ? { ...item, defaultTypicalId: typicalId } : item)) };
  return copied ? { ...host, stencil, typicals: [...host.typicals, copied.typical], cableTypes: copied.cableTypes } : { ...host, stencil };
}
