import type { TerminalRole, TypicalSpec } from "../typical-gen/types.ts";
import { builtinWirings } from "./builtins.ts";

/**
 * A job saved before terminals carried roles still gets checked: each
 * terminal without a role takes the role the same product's built-in part
 * definition gives the same terminal (matched by product and terminal name,
 * never by guessing from the words). A terminal the catalog does not know
 * stays without a role and out of the power checks.
 */

type Known = { role: TerminalRole; contact?: string };

let catalog: Map<string, Known> | null = null;

const keyOf = (productId: string, terminal: string) => `${productId}\u0000${terminal}`;

function known(): Map<string, Known> {
  if (catalog) return catalog;
  catalog = new Map();
  for (const { spec } of builtinWirings()) {
    for (const p of spec.parts) {
      for (const t of p.terminals) {
        const key = keyOf(p.productId, t.name);
        if (t.role && !catalog.has(key)) catalog.set(key, { role: t.role, ...(t.contact ? { contact: t.contact } : {}) });
      }
    }
  }
  return catalog;
}

export function withCatalogRoles(spec: TypicalSpec): TypicalSpec {
  if (spec.parts.every((p) => p.terminals.every((t) => t.role))) return spec;
  const map = known();
  const parts = spec.parts.map((p) => {
    if (p.terminals.every((t) => t.role)) return p;
    const terminals = p.terminals.map((t) => {
      if (t.role) return t;
      const k = map.get(keyOf(p.productId, t.name));
      return k ? { ...t, ...k } : t;
    });
    return { ...p, terminals };
  });
  return { ...spec, parts };
}
