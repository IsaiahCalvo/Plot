import type { Landing, PanelBuild } from "./build.ts";
import { portOnBoard } from "./hand-build.ts";

/**
 * Where a door dropped on a board lands (a door dragged on the H page,
 * panel-door-drag.ts): the board's first free door port, past the port a
 * wireless gateway chain holds, or why it can't land there.
 */
export function portFor(build: PanelBuild, landing: Landing, position: string): { port: number; words: string } | { why: string } {
  const board = build.boards.find((one) => one.position === position);
  if (!board) return { why: `Board ${position} is not on ${build.panel.tag}` };
  if (landing.board === board) return { why: `Already on board ${position}` };
  const held = new Set(build.landings.filter((one) => one.board === board && one !== landing).map((one) => one.port));
  const reserved = build.landings.some((one) => one.board === board && one.pimBus !== undefined && !one.aux);
  for (let port = reserved ? 2 : 1; port <= board.product.doors; port += 1) {
    if (!held.has(port)) return { port, words: portOnBoard(board, port) };
  }
  return { why: `Board ${position} is full: drop on a door's row to swap` };
}

/** Two doors trade ports: each pinned where the other was, as one undo step (a door dropped on another door's row). */
export function swapPorts(build: PanelBuild, a: Landing, b: Landing): { readonly actions: readonly { type: "setPanelPort"; doorId: string; board: string; port: number }[]; readonly words: string } | { readonly why: string } {
  if (a === b) return { why: "That is the same door" };
  if (!a.board || !b.board) return { why: "That door has no port" };
  if (a.pimBus !== undefined || a.aux || b.pimBus !== undefined || b.aux) return { why: "A gateway chain keeps its port" };
  if (!build.landings.includes(a) || !build.landings.includes(b)) return { why: "Those doors are on different panels" };
  return {
    actions: [
      { type: "setPanelPort", doorId: a.door.id, board: b.board.position, port: b.port },
      { type: "setPanelPort", doorId: b.door.id, board: a.board.position, port: a.port },
    ],
    words: `${a.door.name} ⇄ ${b.door.name}`,
  };
}

