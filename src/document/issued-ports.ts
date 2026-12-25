/**
 * The panel port each door went out on in the set's last issue (bughunt 38). Removing a door after an
 * issue freed LP1502 Reader 2 on ACP-1-01, so the Main Entry slid there from MR52 Reader 1, the MR52
 * left the panel, and an installer who wired revision 0 had to rewire. Now each issue keeps the ports it
 * printed, as it keeps the cable tags (cable-tag-changes.ts) and the door numbers (issued-numbers.ts),
 * and the panel build holds each door on its port while that port is still there. Empty before the first
 * issue, or for an issue recorded before Plot kept its ports. Made by Claude 2026-10-14; Isaiah may overrule.
 */

export type IssuedPort = {
  /** The ACP Device the door landed on. */
  readonly panel: string;
  /** The panel's tag then, for the words: "ACP-1-01". */
  readonly panelTag: string;
  /** Board position letter: "B". */
  readonly board: string;
  /** The board's model: "MR52". */
  readonly model: string;
  /** 1-based door port on the board. */
  readonly port: number;
  /** "Reader 1". */
  readonly portText: string;
  /** The lock power output it went out on, when it had one. */
  readonly lock?: { readonly supply: string; readonly output: number };
};

/** Door lead Device id to the port it went out on. */
export type PortSnapshot = Readonly<Record<string, IssuedPort>>;

const NONE: ReadonlyMap<string, IssuedPort> = new Map();
const cache = new WeakMap<object, ReadonlyMap<string, IssuedPort>>();

const short = (value: unknown, max: number): string => (typeof value === "string" ? value.slice(0, max) : "");
const whole = (value: unknown): number | null => (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 999 ? value : null);

/** A snapshot read back from a job file; bad rows are dropped. */
export function parsePortSnapshot(value: unknown): Record<string, IssuedPort> | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const out: Record<string, IssuedPort> = {};
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!id || typeof raw !== "object" || raw === null) continue;
    const row = raw as Record<string, unknown>;
    const port = whole(row.port);
    const panel = short(row.panel, 80);
    const board = short(row.board, 4);
    if (port === null || !panel || !board) continue;
    const lockRaw = row.lock as Record<string, unknown> | undefined;
    const output = whole(lockRaw?.output);
    const supply = short(lockRaw?.supply, 40);
    out[id.slice(0, 80)] = {
      panel, panelTag: short(row.panelTag, 40), board, model: short(row.model, 40), port, portText: short(row.portText, 40),
      ...(supply && output !== null ? { lock: { supply, output } } : {}),
    };
  }
  return out;
}

type IssueLike = { readonly number: string; readonly doorPorts?: PortSnapshot };

/** The ports the set's last issue went out with, by door lead id. Empty before the first issue. */
export function issuedPorts(host: { readonly issues?: readonly IssueLike[] }): ReadonlyMap<string, IssuedPort> {
  const issues = host.issues;
  const last = issues?.at(-1);
  if (!issues || !last?.doorPorts) return NONE;
  const hit = cache.get(issues);
  if (hit) return hit;
  const out = new Map(Object.entries(last.doorPorts));
  cache.set(issues, out);
  return out;
}

/** The revision the last issue went out as, for Issue's words. */
export function lastRevision(host: { readonly issues?: readonly IssueLike[] }): string {
  return host.issues?.at(-1)?.number ?? "";
}
