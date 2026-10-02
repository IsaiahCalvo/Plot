import { isLockCable } from "../typical-gen/lock-home.ts";
import {
  ALTRONIX_BOARD, ALTRONIX_LOCK, ALTRONIX_TROVE, BATTERY_18AH, BATTERY_4AH, BATTERY_7AH, IPRO_LP1502, IPRO_MR52, LENS_CABINET, LENS_PARTS,
  LSP_E8M, LSP_FPO150, LSP_FPO250, MERCURY_LP1502, MERCURY_MR52, VERKADA_AC12, VERKADA_AC42, VERKADA_AC62,
  type Battery, type Board, type Enclosure, type PanelFamily, type Product, type Supply,
} from "./catalog.ts";
import type { JobDoor, JobPanel } from "./doors.ts";
import { boardCount, lockSupplyCount, verkadaControllers } from "../gear-model/rules.ts";

/**
 * What goes in one panel, from its doors: the boards (each at a lettered
 * position, as Schneider's A to P), the power supplies, the batteries, and
 * which board port and which lock output each door lands on.
 */

export interface PlacedBoard {
  /** Position letter: A, B, C. */
  readonly position: string;
  readonly product: Board;
  /** On the main backplate or the door backplate. */
  readonly where: "main" | "door";
}

export interface PlacedSupply {
  /** LPS1 (lock power), DPS1 (board power), as Schneider names them, with the panel tag. */
  readonly tag: string;
  readonly product: Supply;
  readonly role: "lock" | "board";
  /** Hangs in its own box beside the enclosure, not inside it. */
  readonly outside?: boolean;
}

export interface Landing {
  readonly door: JobDoor;
  /** Null: more doors than the panel has ports. */
  readonly board: PlacedBoard | null;
  /** 1-based door port on the board. */
  readonly port: number;
  /** Null: the lock is powered by the board's own relay (Verkada, wet), or the door has no lock. */
  readonly lockOutput: { readonly supply: PlacedSupply; readonly output: number } | null;
  /** The lock goes "To Lock Power Supply". */
  readonly dryLock: boolean;
}

export interface PanelBuild {
  readonly panel: JobPanel;
  readonly family: PanelFamily;
  /** Null for Verkada: the controller is its own sealed box. */
  readonly enclosure: Enclosure | null;
  readonly boards: readonly PlacedBoard[];
  readonly supplies: readonly PlacedSupply[];
  readonly batteries: readonly Battery[];
  /** LENS parts and other plain boxes. */
  readonly others: readonly Product[];
  readonly landings: readonly Landing[];
  /** True when he typed the model, so Plot did not size it. */
  readonly fixed: boolean;
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Verkada when any door's typical is wired for a Verkada controller, else Mercury. */
export function familyOfDoors(doors: readonly JobDoor[]): PanelFamily {
  const verkada = doors.some((door) => door.wiring?.parts.some((part) => /verkada/i.test(`${part.productId} ${part.keyText ?? ""}`)) || /verkada/i.test(door.typical?.subtitle ?? ""));
  return verkada ? "verkada" : "mercury";
}

/** The lock's home run goes to a lock power supply, not the board. */
export function hasDryLock(door: JobDoor, family: PanelFamily): boolean {
  const spec = door.wiring;
  if (!spec) return family !== "verkada";
  return spec.cables.some((cable) => isLockCable(spec, cable) && /lock power/i.test(cable.home ?? ""));
}

function verkadaBoards(model: string, count: number): { boards: Board[]; fixed: boolean } {
  const m = model.toUpperCase();
  const typed = /AC\s?12/.test(m) ? VERKADA_AC12 : /AC\s?42/.test(m) ? VERKADA_AC42 : /AC\s?62/.test(m) ? VERKADA_AC62 : null;
  if (typed) return { boards: [typed], fixed: true };
  const byModel = { AC12: VERKADA_AC12, AC42: VERKADA_AC42, AC62: VERKADA_AC62 };
  return { boards: verkadaControllers(count).map((m) => byModel[m]), fixed: false };
}

function mercuryBoards(family: PanelFamily, count: number): Board[] {
  const [first, more] = family === "ipro" ? [IPRO_LP1502, IPRO_MR52] : [MERCURY_LP1502, MERCURY_MR52];
  const n = boardCount(count);
  return [first, ...Array.from({ length: n - 1 }, () => more)];
}

function place(boards: readonly Board[], enclosure: Enclosure | null): PlacedBoard[] {
  return boards.map((product, index) => ({
    position: LETTERS[index % 26]!,
    product,
    where: enclosure && index >= enclosure.slots ? "door" : "main",
  }));
}

function supplies(family: PanelFamily, tag: string, dryLocks: number): PlacedSupply[] {
  if (family === "lens") return [];
  if (family === "verkada") {
    const lock = lockSupplyCount(dryLocks, ALTRONIX_LOCK.outputs);
    return Array.from({ length: lock }, (_, i) => ({ tag: `LPS${i + 1}-${tag}`, product: ALTRONIX_LOCK, role: "lock" as const }));
  }
  const lockProduct = family === "ipro" ? LSP_FPO250 : ALTRONIX_LOCK;
  const boardProduct = family === "ipro" ? LSP_FPO150 : ALTRONIX_BOARD;
  const locks = Math.max(1, lockSupplyCount(dryLocks, lockProduct.outputs));
  return [
    ...Array.from({ length: locks }, (_, i) => ({ tag: `LPS${i + 1}-${tag}`, product: lockProduct, role: "lock" as const })),
    { tag: `DPS1-${tag}`, product: boardProduct, role: "board" as const },
  ];
}

function batteries(family: PanelFamily, boards: readonly PlacedBoard[], power: readonly PlacedSupply[]): Battery[] {
  if (family === "verkada") {
    const own = boards.flatMap((b) => (b.product.model === "AC42" ? [BATTERY_4AH] : b.product.model === "AC62" ? [BATTERY_18AH] : []));
    return [...own, ...power.flatMap(() => [BATTERY_7AH, BATTERY_7AH])];
  }
  if (family === "lens") return [BATTERY_7AH, BATTERY_7AH];
  return power.flatMap(() => [BATTERY_7AH, BATTERY_7AH]);
}

export function buildPanel(panel: JobPanel, doors: readonly JobDoor[]): PanelBuild {
  const family = panel.family ?? familyOfDoors(doors);
  const enclosure = family === "verkada" ? null : family === "ipro" ? LSP_E8M : family === "lens" ? LENS_CABINET : ALTRONIX_TROVE;
  const access = family !== "lens";
  const chosen = family === "verkada" ? verkadaBoards(panel.model, doors.length) : { boards: access ? mercuryBoards(family, doors.length) : [], fixed: false };
  const boards = place(chosen.boards, enclosure);
  const dry = access ? doors.filter((door) => hasDryLock(door, family)) : [];
  const power = supplies(family, panel.tag, dry.length);
  const lockSupplies = power.filter((s) => s.role === "lock");
  let dryIndex = 0;
  const landings: Landing[] = (access ? doors : []).map((door, index) => {
    let at = index;
    const board = boards.find((b) => {
      if (at < b.product.doors) return true;
      at -= b.product.doors;
      return false;
    }) ?? null;
    const dryLock = dry.includes(door);
    let lockOutput: Landing["lockOutput"] = null;
    if (dryLock && lockSupplies.length > 0) {
      const per = lockSupplies[0]!.product.outputs;
      const supply = lockSupplies[Math.floor(dryIndex / per)];
      if (supply) lockOutput = { supply, output: (dryIndex % per) + 1 };
      dryIndex += 1;
    }
    return { door, board, port: board ? at + 1 : 0, lockOutput, dryLock };
  });
  return {
    panel, family, enclosure, boards, supplies: power, batteries: batteries(family, boards, power),
    others: family === "lens" ? LENS_PARTS : [], landings, fixed: chosen.fixed,
  };
}
