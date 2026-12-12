import type { JobDoor } from "./doors.ts";
import type { PortPin } from "./hand.ts";

/**
 * Door ports with his picks (slice 11). Every board's ports, in board order,
 * are the slots; Door 1 of a board that carries the PIM chain is not one. His
 * picks take their ports first (the oldest pick wins a port), then Plot fills
 * the free ports in door order, as it always has. With no picks this gives
 * the very ports Plot gave before.
 */

export interface HandNote {
  readonly door?: string;
  readonly text: string;
}

type BoardLike = { readonly position: string; readonly product: { readonly doors: number; readonly portWord: string; readonly model: string } };

export type PortAt<B extends BoardLike> = { readonly board: B; readonly port: number; readonly pinned: boolean; readonly kept?: true };

/** "CR-1-02 (Exterior door 1)": a door by its lead tag, and its door name when it has one. */
export function doorWords(door: Pick<JobDoor, "name" | "lead">): string {
  return door.name && door.name !== door.lead.name ? `${door.lead.name} (${door.name})` : door.lead.name;
}

/** "Reader 2 on board A". */
export function portOnBoard(board: BoardLike, port: number): string {
  return `${board.product.portWord} ${port} on board ${board.position}`;
}

/** The ports a board offers a wired door, in words: "Reader 1 and Reader 2", "Door 2 to 4". */
export function portsOf(board: BoardLike, reserved: boolean): string {
  const first = reserved ? 2 : 1;
  const word = board.product.portWord;
  const n = board.product.doors;
  if (n < first) return `no ${word.toLowerCase()} ports`;
  if (n === first) return `${word} ${n} only`;
  return n - first === 1 ? `${word} ${first} and ${word} ${n}` : `${word} ${first} to ${n}`;
}

export function assignPorts<B extends BoardLike>(
  boards: readonly B[],
  reservedOn: ReadonlySet<B>,
  doors: readonly JobDoor[],
  pins: ReadonlyMap<string, PortPin>,
  tag: string,
  held: ReadonlyMap<string, PortPin> = new Map(),
  /** "A|2": other ports a wireless lock gateway bus holds (a second Mercury bus on Reader 2). */
  busPorts: ReadonlySet<string> = new Set(),
): { at: Map<JobDoor, PortAt<B>>; notes: HandNote[] } {
  const slots = boards.flatMap((board) => Array.from({ length: board.product.doors }, (_, i) => i + 1).filter((port) => !(port === 1 && reservedOn.has(board)) && !busPorts.has(`${board.position}|${port}`)).map((port) => ({ board, port })));
  const taken = new Map<string, JobDoor>();
  const slotKey = (board: B, port: number): string => `${board.position}|${port}`;
  const at = new Map<JobDoor, PortAt<B>>();
  const lost: { door: JobDoor; why: (where: string) => string }[] = [];
  const byId = new Map(doors.map((door) => [door.id, door] as const));
  for (const [doorId, pin] of pins) {
    const door = byId.get(doorId);
    if (!door) continue;
    const who = doorWords(door);
    const board = boards.find((one) => one.position === pin.board);
    const slot = board ? slots.find((one) => one.board === board && one.port === pin.port) : undefined;
    const holder = slot ? taken.get(slotKey(slot.board, slot.port)) : undefined;
    if (slot && !holder) {
      taken.set(slotKey(slot.board, slot.port), door);
      at.set(door, { board: slot.board, port: slot.port, pinned: true });
      continue;
    }
    if (!board) lost.push({ door, why: (where) => `Board gone: you put ${who} on board ${pin.board}, and ${tag} has no board ${pin.board} now. It goes to ${where}.` });
    else if (holder) lost.push({ door, why: (where) => `Port taken: ${portOnBoard(board, pin.port)} already has ${doorWords(holder)}, so ${who} goes to ${where}. Pick a free port for ${door.lead.name}.` });
    else if (pin.port === 1 && reservedOn.has(board)) lost.push({ door, why: (where) => `Gateway chain: ${board.product.portWord} 1 on board ${board.position} carries the wireless lock gateway chain, so ${who} goes to ${where}.` });
    else lost.push({ door, why: (where) => `No such port: board ${board.position} is ${/^[AEFHILMNORSX]/.test(board.product.model) ? "an" : "a"} ${board.product.model} with ${portsOf(board, reservedOn.has(board))}, so ${who} goes to ${where}.` });
  }
  // After an issue, a door keeps the port it went out on while that port is free (bughunt 38). His
  // picks come first; a door whose port is gone falls through to Plot's fill below, and Issue names it.
  for (const [doorId, pin] of held) {
    const door = byId.get(doorId);
    if (!door || at.has(door)) continue;
    const slot = slots.find((one) => one.board.position === pin.board && one.port === pin.port);
    if (!slot || taken.has(slotKey(slot.board, slot.port))) continue;
    taken.set(slotKey(slot.board, slot.port), door);
    const own = slots[doors.indexOf(door)];
    at.set(door, { board: slot.board, port: slot.port, pinned: false, ...(own === slot ? {} : { kept: true as const }) });
  }
  // Every other door keeps the port it has with no picks at all, when that port is still free. Only a
  // door whose port he gave away moves, into the first free port: moving door 101 to board F moved
  // the ten doors after it one port each (bughunt 15).
  const queue: JobDoor[] = [];
  doors.forEach((door, i) => {
    if (at.has(door)) return;
    const own = slots[i];
    if (own && !taken.has(slotKey(own.board, own.port))) {
      taken.set(slotKey(own.board, own.port), door);
      at.set(door, { board: own.board, port: own.port, pinned: false });
    } else queue.push(door);
  });
  // A door he moved out of the way swaps with the door he moved: it takes that door's own port first,
  // so each pick moves one other door, not a chain of them.
  const baseline = new Map(doors.map((door, i) => [door, slots[i]] as const));
  const free = slots.filter((slot) => !taken.has(slotKey(slot.board, slot.port)));
  const take = (slot: (typeof slots)[number], door: JobDoor) => {
    free.splice(free.indexOf(slot), 1);
    taken.set(slotKey(slot.board, slot.port), door);
    at.set(door, { board: slot.board, port: slot.port, pinned: false });
  };
  for (const door of queue) {
    const own = baseline.get(door);
    const holder = own ? taken.get(slotKey(own.board, own.port)) : undefined;
    const swap = holder ? baseline.get(holder) : undefined;
    const slot = (swap && free.includes(swap) ? swap : undefined) ?? free[0];
    if (slot) take(slot, door);
  }
  const notes = lost.map(({ door, why }) => {
    const got = at.get(door);
    return { door: door.name, text: why(got ? portOnBoard(got.board, got.port) : "no port, since every port is taken") };
  });
  return { at, notes };
}
