/**
 * A library symbol: plan-view line art from a free set Plot is allowed to ship
 * (docs/research/symbol-library-sources.md). Coordinates are the source's own
 * units inside a `w` x `h` box; `worldW` and `worldH` are its real size in
 * inches. Each part is one path of absolute M, L, C and Z only.
 */

/** paper hides what is under it (a desk over a rug); ink is solid black. */
export type SymbolFill = "paper" | "ink" | null;

export type SymbolPart = {
  readonly d: string;
  readonly fill: SymbolFill;
  readonly stroke: boolean;
};

export type LibrarySymbol = {
  readonly id: string;
  readonly set: string;
  readonly name: string;
  readonly category: string;
  readonly words: string;
  readonly w: number;
  readonly h: number;
  readonly worldW: number;
  readonly worldH: number;
  readonly parts: readonly SymbolPart[];
};

export type LibrarySet = {
  readonly id: string;
  readonly name: string;
  readonly author: string;
  readonly licence: string;
  readonly source: string;
};
